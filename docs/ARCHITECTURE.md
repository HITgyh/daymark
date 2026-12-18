# Daymark architecture

Daymark is a Tauri 2 desktop application with a Rust backend and a React 19 +
TypeScript frontend. It shares one SQLite database and one Rust-side
day-rollover scheduler across up to three native windows: the widget, the
manager, and (on macOS) the menu bar tasks panel.

## Process and window model

```
OS login / user launch
        │
        ▼
  Daymark (single instance)
   ├── widget window   frameless, transparent, always-on-top, 360×560 default
   ├── manager window  standard frame, 1020×700, hidden until opened
   ├── panel window    macOS only: frameless menu bar tasks popup, hidden until clicked
   ├── tray / menu bar icon  left click panel (macOS) or widget; right click menu
   └── Rust scheduler  thread ticking every 15 seconds
```

* Tauri creates windows declared in `tauri.conf.json` **before** running the
  setup hook. Daymark therefore marks both windows `"create": false` and builds
  them inside `setup`, after `AppState` is managed. This prevents the release
  frontend (which loads faster than the dev server) from invoking commands while
  the state is still missing. The macOS panel window is built the same way in
  `create_panel_window`.
* On macOS startup is silent: the widget and manager are created hidden, the
  panel is hidden, and the app switches to the `Accessory` activation policy,
  so only the menu bar icon is visible (no window, no Dock icon, no focus
  steal). On Windows/Linux the widget is still shown at launch.
* The widget is the primary surface. Closing it hides it to the tray; it is
  never destroyed. The manager window behaves the same way, and the panel hides
  on close/blur. Only the tray **Quit Daymark** action terminates the process.
* `tauri-plugin-single-instance` redirects every second launch to the existing
  process and shows the widget.
* The windows are separate webviews with separate frontend stores. They stay in
  sync through the database and the `daymark:data-changed` event emitted after
  every backend mutation.

## Layers

### Frontend (`src/`)

| Area | Responsibility |
| --- | --- |
| `types/` | DTOs mirroring the Rust serialized models (camelCase). |
| `services/api.ts` | Thin typed wrappers around Tauri `invoke` commands. |
| `stores/appStore.ts` | Single Zustand store: settings, categories, widget data, manager query/results, editor state, toasts, event listeners, theme application. |
| `utils/dates.ts` | Local calendar-date helpers built on `date-fns`. |
| `pages/WidgetPage.tsx` | The desktop widget: Today, Overdue, next six tasks, list switcher, search, quick add. |
| `pages/ManagerPage.tsx` | Today / Upcoming / All Tasks / Categories / Settings. |
| `pages/PanelPage.tsx` | macOS menu bar panel: read-only Today / Overdue / Upcoming list, natural-height reporting (`resize_panel`), Open Widget / Open Today / Settings / Quit App actions, Esc to hide. |
| `lib/i18n.ts`, `lib/useI18n.ts` | English/简体中文 catalogs, `translate(language, key, params)` interpolation, React hook bound to the `language` setting, and `categoryDisplayName` for preset category labels. |
| `components/tasks/TaskEditorDialog.tsx` | Shared create/edit dialog, recurrence configuration, delete flows. |
| `components/ui/` | Styled primitives (Button, Dialog, Input, Toggle, Toast, ConfirmDialog). |
| `components/common/` | Category dot, priority badge, empty state. |

All business decisions that affect persisted data (overdue detection, "today
has plans", recurrence expansion, import validation) live in Rust, not in React.

### Backend (`src-tauri/src/`)

| Module | Responsibility |
| --- | --- |
| `lib.rs` | Tauri builder, plugins, state, window lifecycle, geometry restore, startup preferences. |
| `commands/` | All `invoke` handlers; each locks the single SQLite connection, delegates, emits change events. |
| `database/` | Connection setup, migrations, DAO modules, export/import. |
| `dates.rs` | Local-date parsing/formatting and UTC audit timestamps. |
| `recurrence/engine.rs` | Pure occurrence expansion for daily/weekly/monthly/yearly/custom rules. |
| `scheduler/` | Day-rollover thread: detects local date / UTC offset changes and materializes recurring instances. |
| `tray/` | Tray icon, menu, window show/hide helpers. |

The database connection is a `Mutex<Connection>` in `AppState`; it is opened in
WAL mode with foreign keys enabled and a 5-second busy timeout.

## Widget display rules

The backend implements `tasks::widget_data(conn, today)`:

1. **Today** contains every task whose `due_date = today`, completed or not.
   `hasTodayPlans` is true whenever at least one such row exists. Completed tasks are collapsible.
2. **Overdue** contains tasks with `due_date < today AND status = 'pending'`.
   It is independent of the today/upcoming switch. Sorting is oldest due date
   first. Overdue tasks are never rewritten to today.
3. **Upcoming preview** shows up to six pending future tasks by date, time,
   priority and creation order when no task is pending today. The macOS menu
   panel retains the two-day preview only for empty days.
4. **Unscheduled** selects NULL due dates across lists. An Inbox task can
   have any due date. Both windows use the same defaults for each view.

Ordering inside a day: pending before completed, timed tasks by time, untimed
tasks after timed ones, then creation time.

## Recurring tasks

A series stores the rule; every occurrence is a real row in `tasks` with
`recurrence_series_id` and `recurrence_instance_date`. A partial unique index on
`(recurrence_series_id, recurrence_instance_date)` makes materialization
idempotent across restarts, day changes and concurrent triggers.

`series::materialize_series` expands the rule over `[max(today, start_date),
min(today + 30 days, end_date)]` and inserts missing instances with
`INSERT OR IGNORE`. Sparse series also generate enough future occurrences for a six-task preview, respecting exceptions and end dates. Materialization runs at startup, on the scheduler's date or
UTC offset change, after creating/editing a series, and after importing data.

* Monthly day 31 clamps to the month's last day; yearly Feb 29 clamps in
  non-leap years.
* Weekly rules use an interval grid anchored at the week containing
  `start_date`, and support multiple ISO weekdays.
* Deleting one instance writes a `recurrence_exceptions` row so materialization
  never resurrects it.
* Editing a rule updates today's pending instance metadata, deletes future
  pending instances, and regenerates them from the new rule. Completed history
  is never touched.
* Deleting a series offers two modes: `keep` (remove pending future instances,
  detach history and today's task) and `all` (remove every instance).

## Date rollover scheduler

The `scheduler` thread wakes every 15 seconds and compares the local calendar
date and UTC offset against its previous values. When either changes it
materializes recurring instances and emits `daymark:day-changed` so both
windows reload. Running on a Rust thread means midnight rollover and timezone
changes work while both webviews are hidden and never depend on webview timers.

There are **no reminders or notifications**: the notification plugin, reminder
table, reminder settings/UI and the reminder scheduler were removed in schema
version 2. Tasks still carry optional due dates and times.

## System integration

* **Tray**: core Tauri tray icon with the menu Show Widget, Open Manager, Add
  Task, Settings, Quit. On Windows and Linux, left click toggles the widget and
  right click opens the menu. On macOS the icon lives in the menu bar, uses a
  monochrome template image (`icons/tray-template@2x.png`, automatically
  inverted for light/dark menu bars): left click toggles the read-only tasks
  panel and right click opens the native menu.
* **macOS menu bar panel**: a separate frameless, transparent, always-on-top
  `panel` window sized by the frontend (`resize_panel`, clamped in Rust). Each
  left click positions it centered below the menu bar icon (clamped to the
  icon's monitor), shows and focuses it. The read-only list shows Today /
  Overdue / Upcoming; the footer has Open Widget, Open Today
  (`show_manager("today")`), Settings (`show_manager("settings")`) and Quit App.
  It hides on Escape, on `Focused(false)` blur, and when the icon is clicked
  again. Because clicking the status item blurs the panel just before the tray
  click event arrives, `tray::on_panel_blur` records a timestamp so
  `toggle_panel` treats that near-immediate click as a close instead of
  re-opening it. Showing the widget or manager hides the panel first.
* **Dock icon / activation policy**: `tray::sync_activation_policy` sets macOS
  `ActivationPolicy::Regular` while the widget or manager window is visible and
  `ActivationPolicy::Accessory` when both are hidden, so the Dock icon (and
  Cmd+Tab entry) appears only while a page is open. Showing a window switches
  to Regular before focusing; hiding/closing one re-syncs the policy. The panel
  never changes the policy, so it works without adding a Dock icon.
* **Autostart**: `tauri-plugin-autostart`. The setting defaults to on; the
  backend enables the startup entry on the first production launch, and the
  settings toggle calls the plugin directly. On Windows this is the
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` registry entry; on macOS
  the plugin uses `MacosLauncher::LaunchAgent` and writes a per-user launch
  agent under `~/Library/LaunchAgents/`. Development builds never register
  themselves.
* **Window state**: `tauri-plugin-window-state` restores manager size/position
  on graceful exit. For the widget, the frontend also saves bounds live to the
  `settings` table (debounced on move/resize). On launch the DB bounds win when
  present and visible on a connected monitor; otherwise the plugin's snapshot is
  used; otherwise the widget is placed on the top-right of the primary monitor.
  This keeps the widget on screen after a crash, a stale state file, or a
  disconnected monitor.
* **Single instance**: a second launch focuses/shows the widget without
  spawning another process.
* **Transparency**: the widget window is transparent; the UI paints a rounded
  surface directly to the window edge (no outer drop shadow). No click-through.
  On macOS transparent windows require `app.macOSPrivateApi: true` and the
  matching `macos-private-api` Cargo feature on the `tauri` dependency. Both
  live in the shared `tauri.conf.json` / `Cargo.toml` (Tauri's build script
  validates that the config flag and Cargo feature stay in sync on every
  platform; the feature is a no-op on Windows). `src-tauri/tauri.macos.conf.json`
  selects the `app`/`dmg` bundle targets, the minimum system version and
  ad-hoc signing; the shared `tauri.conf.json` keeps the Windows targets
  (`nsis`/`msi`). See **Dock icon / activation policy** above for the dynamic
  macOS activation policy.
* **macOS application menu**: `setup_macos_menu` in `lib.rs` installs App, Edit
  and Window menus. The Edit menu is required for Cmd+C/V/X/A/Z inside the
  webview's text inputs. Cmd+W closes (hides) the focused window, Cmd+Q quits.
* **Dock reopen**: `RunEvent::Reopen` (only delivered while a Dock icon exists)
  shows the widget when no windows are visible, or focuses the open
  manager/widget window.
* **Themes**: the UI toggles a `.dark` class from CSS variables; the native
  manager title bar follows the selected theme via `Window::set_theme`
  (`system` passes `null` so the title bar follows the OS).

## Events

| Event | Emitted by | Meaning |
| --- | --- | --- |
| `daymark:data-changed` | every mutating command | Refetch widget, categories, series, settings and the active manager query. |
| `daymark:day-changed` | scheduler | Local date or UTC offset changed; refetch everything. |
| `daymark:add-task` | tray | Focus the widget quick-add input. |
| `daymark:navigate` | tray | Switch the manager section. |

## Data safety

* Every multi-row mutation and every import runs in a SQLite transaction.
* Import validates the whole JSON bundle before opening the transaction: unique
  ids, valid dates/times, category and series references. An invalid file
  leaves the database untouched.
* `replace` clears tables inside the transaction; `merge` upserts by id and
  keeps existing settings. Both re-create missing preset categories and then
  materialize recurrence instances.
* Exports are version 2 (without reminders). Older version-1 backups that still
  contain `reminders`, nested task reminder objects and the obsolete
  `notifications_enabled` setting are accepted; unknown fields are ignored and
  the obsolete setting is dropped.
* The current database is backed up with `VACUUM INTO` before an import, and the
  Settings page exposes a manual backup. Backups live next to the database in a
  `backups/` folder unless the user picks another path.
