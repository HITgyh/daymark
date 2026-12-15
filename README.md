# Daymark

Daymark is a lightweight, local-first desktop todo widget for Windows 11. The
widget stays on your desktop, shows today's plans, exposes overdue work, and
switches to the next two days only when today has no plans at all. It supports
repeating tasks, categories, search, backup/restore, a full manager window,
system tray integration and launch at startup.

Built with **Tauri 2 + Rust + React 19 + TypeScript + SQLite**. No account, no
cloud, no telemetry.

## Features

- **Desktop widget** — frameless, draggable, resizable, optional always-on-top,
  remembers its position and size, light/dark/system theme, hides to tray.
- **Today / Overdue / Upcoming** — today's tasks (including completed ones),
  independently detected overdue tasks sorted by original due date, and the next
  two days shown only when today has no tasks. Updates automatically across
  midnight and timezone changes while both windows are hidden.
- **Tasks** — title, notes, due date/time, optional start date, category,
  priority (low/medium/high), edit and delete.
- **Categories** — five presets (Inbox, Study, Work, Personal, Health) plus
  custom categories; deleting a category requires moving its tasks first.
- **Repeating tasks** — daily, weekly (multiple weekdays), monthly (31st clamps
  to month end), yearly (leap days handled), custom intervals; series +
  individual instances with independent completion state; 30-day rolling
  materialization; per-instance deletion or whole-series deletion.
- **Manager window** — Today, Upcoming, All Tasks (search/filter), Categories,
  Settings.
- **Data safety** — JSON export/import with validation and pre-import backup,
  manual SQLite backups, transactional writes, versioned schema migrations.
- **System integration** — tray menu, single instance, autostart, desktop and
  Start Menu shortcuts, window-state restore with on-screen validation.
- **Themes** — light, dark or follow Windows; the native title bar follows the
  selected in-app theme.

> The reminder/notification feature was intentionally removed. Daymark is a
> quiet planner: tasks have due dates and times, but the app does not schedule
> alerts or Windows notifications.

## Requirements

- Windows 11 (tested with WebView2 Runtime 158)
- Node.js 20+ (tested with 24.11.1) and npm
- Rust stable MSVC toolchain (tested with 1.99.1) + Visual Studio Build Tools
  with the "Desktop development with C++" workload
- Network access on the first installer build (Tauri downloads NSIS/WiX
  tooling)

## Development

```bash
npm install
npm run tauri dev
```

`tauri dev` starts Vite on port 1420 and launches both windows. The widget is
shown first; use the tray icon or the widget's settings button to open the
manager. Dev builds do not register Windows autostart entries.

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite only (browser preview has no native APIs). |
| `npm run tauri dev` | Full desktop app in development mode. |
| `npm run build` | TypeScript check + production frontend build. |
| `npm test` | Frontend unit and component tests (Vitest, 18 tests). |
| `cd src-tauri && cargo test` | Backend tests against real in-memory SQLite (40 tests). |
| `npm run tauri build` | Release build + NSIS and MSI installers. |

## Testing

```bash
npm test
cd src-tauri && cargo test
```

Frontend tests cover date utilities, `WidgetTaskRow` interactions, the task
editor (create/edit/validation/recurrence, no reminder fields) and the Settings
view (theme, autostart toggle, database path).

Backend tests cover date/overdue rules, midnight rollover, the recurrence
engine (daily/weekly/monthly-31/leap-year/custom/end date), series
materialization and idempotency, instance deletion exceptions, persistence,
schema migration v1 → v2, export/import round-trip, legacy backup compatibility,
validation and rollback.

CI (`.github/workflows/ci.yml`) runs on `windows-latest`: `npm ci`, `npm test`,
`npm run build`, `cargo test`, `npm run tauri build`, and uploads both
installers as artifacts.

## Build and install

```bash
npm run tauri build
```

Outputs:

```
src-tauri/target/release/bundle/nsis/Daymark_0.1.0_x64-setup.exe
src-tauri/target/release/bundle/msi/Daymark_0.1.0_x64_en-US.msi
```

- **NSIS (recommended)** — per-user install, creates desktop and Start Menu
  shortcuts, no administrator rights required. The uninstaller tells you where
  your data is kept.
- **MSI** — per-machine install (may prompt for administrator rights), also
  creates shortcuts.

Both installers are currently **not code-signed**, so Windows SmartScreen may
show a warning; choose "More info → Run anyway" for a local build. To sign
releases, configure an Authenticode certificate and Tauri's
`bundle.windows.certificateThumbprint` / `signCommand` (or CI secrets) — no
certificate is bundled with this repository.

### Uninstall and user data

Uninstalling removes the application binaries and shortcuts. **User data is
preserved** at `%APPDATA%\com.daymark.app`; delete that folder manually if you
also want to remove tasks, settings and backups.

## Where data lives

| Data | Path |
| --- | --- |
| SQLite database | `%APPDATA%\com.daymark.app\daymark.db` |
| WAL sidecars | `daymark.db-wal`, `daymark.db-shm` (same folder) |
| Automatic/manual backups | `%APPDATA%\com.daymark.app\backups\` |
| Window state | `%APPDATA%\com.daymark.app\.window-state.json` |

The widget's latest bounds are also saved live to the `settings` table, so the
app restores the last position/size even after a crash; saved bounds that are
no longer on any connected display fall back to the top-right of the primary
monitor. Dated plan fields are local calendar dates; audit timestamps are UTC
RFC 3339 strings. Details are in [docs/DATABASE.md](docs/DATABASE.md).

## How to use Daymark

1. **Quick add** — type a title in the widget footer and press Enter. The task
   lands on today, in your default category, with medium priority.
2. **Complete** — click the round checkbox. Today's progress updates
   immediately; completed tasks stay visible with a line-through.
3. **Overdue** — tasks past their due date appear in the OVERDUE section with
   their original date and days late. They are never silently moved to today.
4. **Upcoming** — if today has no plans (even if all of today's tasks are
   completed, today still counts as planned), tomorrow and the day after are
   shown grouped by date.
5. **Edit details** — click a task to change notes, date, time, category or
   priority. A repeating instance can switch to "Edit rule" to change the
   series; deleted instances stay deleted.
6. **Search** — the widget magnifier filters the visible sections; the manager's
   All Tasks view searches everything with category/status filters.
7. **Categories** — Manager → Categories. Built-ins can be renamed/recolored but
   not deleted; deleting a custom category requires choosing where its tasks go.
8. **Settings** — theme, always-on-top, launch at startup, default category,
   JSON export/import, database backup, database path.

## Autostart

Manager → Settings → **Launch at startup**. This calls the Tauri autostart
plugin, which writes a per-user Windows startup entry
(`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`). Turn the toggle off to
remove it. The setting is stored in SQLite and survives restarts. Development
builds never enable autostart automatically, and manual toggling in dev points
the entry at the dev binary.

## Tray

- **Show Widget** — show/focus the widget.
- **Open Manager** — open the manager window.
- **Add Task** — show the widget and focus quick add.
- **Settings** — open Manager → Settings.
- **Quit Daymark** — the only action that terminates the app.
- Left-click the tray icon to toggle the widget.

Closing either window hides it to the tray.

## Project structure

```
src/                     React frontend
  components/            widget, tasks, categories, manager, common, ui
  pages/                 WidgetPage.tsx, ManagerPage.tsx
  hooks/  stores/  services/  types/  utils/  styles/  test/
src-tauri/               Rust backend
  src/commands/          invoke handlers
  src/database/          schema, DAOs, export/import
  src/recurrence/        occurrence engine
  src/scheduler/         midnight/timezone rollover + recurrence materialization
  src/tray/              tray icon/menu
  capabilities/          Tauri permissions
docs/                    architecture, database, manual checklist
scripts/                 icon generation
.github/workflows/       CI pipeline
```

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE.md](docs/DATABASE.md)
- [docs/MANUAL_TEST_CHECKLIST.md](docs/MANUAL_TEST_CHECKLIST.md)

## Test results

Recorded on 2026-12-15:

- `cargo test` — **40 passed, 0 failed**.
- `npm test` — **18 passed, 0 failed** across 4 files (date logic + component
  tests for widget rows, task editor, settings).
- `npm run build` — **passed** (TypeScript strict check + Vite production build).
- `npm run tauri build` — **passed**; NSIS installer (~1.97 MiB) and MSI
  installer (~2.64 MiB) produced.
- **Database migration** — existing v1 database upgraded to v2 on first launch:
  the `reminders` table and obsolete `notifications_enabled` setting were
  removed, and the user's tasks were preserved.
- **System integration (automated against the installed build)**:
  - second launch reuses the single process and re-shows the widget;
  - widget hide command hides the window and a second launch restores it;
  - manager closes to tray (hidden, process alive) and reopens via the app;
  - autostart toggle adds/removes the Run registry entry and persists;
  - desktop and Start Menu shortcuts are created;
  - native title bar follows the app light/dark theme;
  - widget bounds restore from the live database mirror, including stale-state
    and off-screen fallback handling.

Remaining manual checks (interactive Windows session required): tray icon/menu
visual interaction, login-time autostart after a real sign-out, multi-monitor
DPI edge cases, and the MSI per-machine install flow. See
[docs/MANUAL_TEST_CHECKLIST.md](docs/MANUAL_TEST_CHECKLIST.md).

## Known limitations

- No reminder/notification system by design (removed in schema v2).
- The widget starts at 360×560, remembers the size the user drags, and scrolls
  when content grows. It does not auto-shrink to fit a shorter task list.
- The manager window position/size is restored by the window-state plugin on
  graceful exit; after a forced kill it reopens with its default layout.
- Uninstalling preserves user data by design; the NSIS uninstaller shows a
  message explaining where it lives.
- If the SQLite file is corrupted, Daymark refuses to start rather than deleting
  data automatically. The file stays in `%APPDATA%\com.daymark.app` for manual
  recovery; restore a backup or an exported JSON file to recover.
- Installers are unsigned; code signing must be configured with your own
  certificate.
- No cloud sync, accounts, collaboration or AI features by design.

## License

Private project. All rights reserved.
