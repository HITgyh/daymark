# Daymark

Daymark is a lightweight, local-first desktop todo widget for Windows 11 and
macOS. The widget stays on your desktop, shows today's plans, exposes overdue
work, and previews six upcoming tasks when today's work is clear. It
supports repeating tasks, categories, search, backup/restore, a full manager
window, system tray / menu bar integration and launch at startup.

Built with **Tauri 2 + Rust + React 19 + TypeScript + SQLite**. No account, no
cloud, no telemetry.

## Features

- **Desktop widget** — frameless, draggable, resizable, optional always-on-top,
  remembers its position and size, light/dark/system theme, hides to tray (menu
  bar on macOS).
- **macOS menu bar app** — starts silently without windows and without a Dock
  icon (or choose *Open widget* / *Open Manager (Today)* under Settings →
  Startup); the Dock icon only appears while the widget or manager window is
  open. Clicking the menu bar icon opens a compact read-only tasks panel with
  **Open Widget**, **Open Today**, **Settings** and **Quit App** actions.
- **English / 简体中文** — switch the interface language in Settings; dates and
  preset category names are localized too.
- **Today / Overdue / Upcoming** — today's tasks (including completed ones),
  independently detected overdue tasks sorted by original due date, and up to six future
  pending tasks without a date cutoff when nothing is pending today. Updates automatically across
  midnight and timezone changes while both windows are hidden.
- **Tasks** — title, notes, optional due date/time, optional start date, category,
  priority (low/medium/high), edit and delete.
- **Categories** — five presets (Inbox, Study, Work, Personal, Health) plus
  custom lists. Inbox is permanent. Deleting another list moves its tasks.
- **Repeating tasks** — daily, weekly (multiple weekdays), monthly (31st clamps
  to month end), yearly (leap days handled), custom intervals; series +
  individual instances with independent completion state; 30-day rolling
  materialization with extra instances for sparse schedules; per-instance deletion or whole-series deletion.
- **Manager window** — Inbox, Today, Upcoming, Unscheduled, All Tasks (search/filter),
  Completed, individual lists, list management and Settings.
- **Data safety** — JSON export/import with validation and pre-import backup,
  manual SQLite backups, transactional writes, versioned schema migrations.
- **System integration** — tray menu (menu bar on macOS), single instance,
  autostart, desktop and Start Menu shortcuts on Windows, native macOS
  application menu, dynamic macOS Dock icon and Dock reopen, window-state
  restore with on-screen validation.
- **Themes** — light, dark or follow the system; the native title bar follows
  the selected in-app theme.

> The reminder/notification feature was intentionally removed. Daymark is a
> quiet planner: tasks have due dates and times, but the app does not schedule
> alerts or system notifications.

## Requirements

### Windows

- Windows 11 (tested with WebView2 Runtime 158)
- Node.js 20+ (tested with 24.11.1) and npm
- Rust stable MSVC toolchain (tested with 1.99.1) + Visual Studio Build Tools
  with the "Desktop development with C++" workload
- Network access on the first installer build (Tauri downloads NSIS/WiX
  tooling)

### macOS

- macOS 11 or later (tested on macOS 15.8, Apple Silicon)
- Xcode Command Line Tools (`xcode-select --install`)
- Node.js 20+ and npm
- Rust stable toolchain via [rustup](https://rustup.rs)

## Development

```bash
npm install
npm run tauri dev
```

`tauri dev` starts Vite on port 1420 and launches the app. On Windows/Linux the
widget is shown first. On macOS Daymark starts silently in the menu bar: click
the menu bar icon to open the read-only tasks panel, then **Open Widget** or
**Open Manager** (the Dock icon appears while a window is open). Dev builds do
not register autostart entries on any platform.

### Useful scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite only (browser preview has no native APIs). |
| `npm run tauri dev` | Full desktop app in development mode. |
| `npm run build` | TypeScript check + production frontend build. |
| `npm test` | Frontend unit and component tests (Vitest, 31 tests). |
| `cd src-tauri && cargo test` | Backend tests against real in-memory SQLite (40 tests). |
| `npm run tauri build` | Release build + platform bundles (NSIS/MSI on Windows, `.app`/DMG on macOS). |

## Testing

```bash
npm test
cd src-tauri && cargo test
```

Frontend tests cover date utilities (including Chinese formatting), i18n
translation and preset category localization, platform detection,
`WidgetTaskRow` interactions, the read-only macOS menu bar tasks panel, the
task editor (create/edit/validation/recurrence, no reminder fields) and the
Settings view (theme, language, startup behavior, autostart toggle, database
path).

Backend tests cover date/overdue rules, midnight rollover, the recurrence
engine (daily/weekly/monthly-31/leap-year/custom/end date), series
materialization and idempotency, instance deletion exceptions, persistence,
schema migration v1 → v2, export/import round-trip, legacy backup compatibility,
validation and rollback.

CI (`.github/workflows/ci.yml`) runs on `windows-latest` and `macos-latest`:
`npm ci`, `npm test`, `npm run build`, `cargo test`, `npm run tauri build`, and
uploads the Windows installers and the macOS DMG as artifacts.

**Releasing by tag:** push a tag matching `v*` (for example `v0.1.1`) and the
workflow builds all platform bundles and runs the final `release` job, which
creates a GitHub Release named after the pushed tag with the Windows
`.exe`/`.msi` and the macOS `.dmg` attached:

```bash
git tag v0.1.1
git push origin v0.1.1
```

Re-running the workflow for an existing tag updates that release's assets
(clobber). Manual `workflow_dispatch` runs also publish a release using
`v<version>` from `package.json`. Ordinary branch pushes and pull requests run
tests/builds only, without creating a release. Make sure `package.json` (and
`tauri.conf.json` / `Cargo.toml`) version matches the tag before tagging; the
bundled artifacts carry the package version. If the release step fails with a
permission error, enable **Settings → Actions → General → Workflow permissions →
Read and write permissions** (or add a PAT with `contents: write`).

## Build and install

```bash
npm run tauri build
```

The bundle targets are selected per platform by Tauri's merged configuration:
`src-tauri/tauri.conf.json` keeps the Windows targets and
`src-tauri/tauri.macos.conf.json` adds `app` + `dmg`, the minimum macOS
version and ad-hoc signing. The shared config enables `macOSPrivateApi` for
the transparent widget window (a no-op on Windows, which is why the matching
`macos-private-api` Cargo feature is enabled in `Cargo.toml` on all
platforms).

### Windows

Outputs:

```
src-tauri/target/release/bundle/nsis/Daymark_0.1.1_x64-setup.exe
src-tauri/target/release/bundle/msi/Daymark_0.1.1_x64_en-US.msi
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

Uninstalling removes the application binaries and shortcuts. **User data is
preserved** at `%APPDATA%\com.daymark.app`; delete that folder manually if you
also want to remove tasks, settings and backups.

### macOS

Outputs:

```
src-tauri/target/release/bundle/macos/Daymark.app
src-tauri/target/release/bundle/dmg/Daymark_0.1.1_aarch64.dmg   (Apple Silicon)
src-tauri/target/release/bundle/dmg/Daymark_0.1.1_x64.dmg       (Intel)
```

- Open the DMG and drag **Daymark** into **Applications**.
- Building from a terminal without Finder automation permission can stall in
  the DMG layout step because `bundle_dmg.sh` asks Finder to arrange the disk
  image window. Run `CI=true npm run tauri build` to skip that cosmetic step
  (GitHub Actions sets `CI=true` automatically); the DMG still contains
  `Daymark.app` and the Applications link.
- Builds are **ad-hoc signed** (`bundle.macOS.signingIdentity: "-"`) and not
  notarized, so Gatekeeper blocks a downloaded copy on first launch. For a
  local build, right-click the app → **Open** → **Open**, or clear the
  quarantine flag:

  ```bash
  xattr -dr com.apple.quarantine /Applications/Daymark.app
  ```

- To ship a signed and notarized release later, provide an Apple Developer ID
  certificate, set `bundle.macOS.signingIdentity` (or Tauri signing env vars)
  and configure notarization — no certificate is bundled with this repository.
- The widget uses a transparent window via `macOSPrivateApi`; this is required
  for the frameless rounded look and means the app cannot be submitted to the
  Mac App Store.
- Uninstall by moving `/Applications/Daymark.app` to the Trash. **User data is
  preserved** at `~/Library/Application Support/com.daymark.app`; delete that
  folder manually to remove tasks, settings and backups. If Launch at startup
  was enabled, also remove the leftover Daymark launch agent in
  `~/Library/LaunchAgents/`.

## Where data lives

| Data | Windows 11 | macOS |
| --- | --- | --- |
| SQLite database | `%APPDATA%\com.daymark.app\daymark.db` | `~/Library/Application Support/com.daymark.app/daymark.db` |
| WAL sidecars | `daymark.db-wal`, `daymark.db-shm` (same folder) | same folder |
| Automatic/manual backups | `%APPDATA%\com.daymark.app\backups\` | `~/Library/Application Support/com.daymark.app/backups/` |
| Window state | `%APPDATA%\com.daymark.app\.window-state.json` | `~/Library/Application Support/com.daymark.app/.window-state.json` |

The widget's latest bounds are also saved live to the `settings` table, so the
app restores the last position/size even after a crash; saved bounds that are
no longer on any connected display fall back to the top-right of the primary
monitor. Dated plan fields are local calendar dates; audit timestamps are UTC
RFC 3339 strings. Details are in [docs/DATABASE.md](docs/DATABASE.md).

## How to use Daymark

1. **Quick add** — type a title in the widget footer and press Enter. The task
   uses today in Today and tomorrow in Upcoming. Other views start without
   a date. Choosing a list assigns new tasks to it. The widget remembers the
   selected view across restarts.
2. **Complete** — click the round checkbox. Today's progress updates
   immediately; expand Completed to review finished work.
3. **Overdue** — tasks past their due date appear in the OVERDUE section with
   their original date and days late. They are never silently moved to today.
4. **Upcoming** — when today is empty or complete, Today previews the next
   six pending tasks grouped by date. Select Upcoming to see the full schedule.
   Unscheduled shows tasks without a due date across lists. Inbox is a list
   that can contain both dated and undated tasks.
5. **Edit details** — click a task to change notes, date, time, category or
   priority. A repeating instance can switch to "Edit rule" to change the
   series; deleted instances stay deleted.
6. **Search** — the widget magnifier filters the visible sections; the manager's
   All Tasks view searches everything with category/status filters.
7. **My lists** — use + to create a list or Manage lists to rename, recolor
   and delete lists. Choose a destination for tasks before deleting a list.
8. **Settings** — theme, interface language (English / 简体中文), always-on-top,
   launch at startup, startup behavior (silent / open widget / open Manager on
   Today), default category, JSON export/import, database backup, database
   path.

## Autostart

Manager → Settings → **Launch at startup**. This calls the Tauri autostart
plugin. On Windows it writes a per-user startup entry
(`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`); on macOS it uses a
per-user LaunchAgent under `~/Library/LaunchAgents/`. Turn the toggle off to
remove it. The setting is stored in SQLite and survives restarts. Development
builds never enable autostart automatically, and manual toggling in dev points
the entry at the dev binary.

## Tray / menu bar

Right-click menu (all platforms):

- **Show Widget** — show/focus the widget.
- **Open Manager** — open the manager window.
- **Add Task** — show the widget and focus quick add.
- **Settings** — open Manager → Settings.
- **Quit Daymark** — the only action that terminates the app.

- Windows / Linux: left-click the tray icon to toggle the widget; right-click
  opens the menu.
- macOS: the icon lives in the menu bar as a monochrome template image that
  follows the light/dark menu bar. Left-click toggles a compact **read-only
  tasks panel** below the icon showing Today / Overdue / Upcoming (including
  completed tasks and overdue dates). The panel does not edit data; its footer
  has four buttons: **Open Widget**, **Open Today** (opens the manager window
  on its Today page), **Settings** (opens Manager → Settings) and **Quit App**.
  It closes on Escape, when it loses focus, or when the menu bar icon is
  clicked again. Right-click opens the native menu above.
- macOS startup behavior (Settings → Startup → On launch): **Silent (menu bar
  only)** is the macOS default — no window, no Dock icon, no focus steal;
  **Open widget** shows the widget on launch; **Open Manager (Today)** opens
  the manager window directly on its Today page. Windows/Linux default to
  *Open widget* (their previous behavior).
- Dock icon: while no widget or manager window is visible Daymark uses the
  Accessory activation policy (menu bar only); the Dock icon appears while the
  widget or manager window is open and disappears again once both are hidden.
  The native menu bar provides App, Edit (Cmd+C/V/X/A/Z) and Window menus;
  Cmd+W hides the focused window and Cmd+Q quits.

Closing the widget or manager window hides it to the tray / menu bar.

## Project structure

```
src/                     React frontend
  components/            widget, tasks, categories, manager, common, ui
  pages/                 WidgetPage.tsx, ManagerPage.tsx, PanelPage.tsx
  hooks/  stores/  services/  types/  utils/  styles/  test/
  lib/                   platform detection and shared utilities
src-tauri/               Rust backend
  src/commands/          invoke handlers
  src/database/          schema, DAOs, export/import
  src/recurrence/        occurrence engine
  src/scheduler/         midnight/timezone rollover + recurrence materialization
  src/tray/              tray / menu bar icon and menu
  capabilities/          Tauri permissions
  tauri.conf.json        shared config (Windows bundle targets)
  tauri.macos.conf.json  macOS bundle targets, min version, ad-hoc signing
docs/                    architecture, database, manual checklist
scripts/                 app icon and menu bar icon generation
.github/workflows/       CI pipeline (Windows + macOS)
```

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE.md](docs/DATABASE.md)
- [docs/MANUAL_TEST_CHECKLIST.md](docs/MANUAL_TEST_CHECKLIST.md)

## Test results

### Windows (recorded on 2026-12-15)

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

### macOS (recorded on 2026-12-15, macOS 15.8, Apple Silicon)

- `cargo test` — **40 passed, 0 failed**.
- `npm test` — **31 passed, 0 failed** across 7 files (date logic, i18n and
  preset category localization, platform detection, widget rows, menu bar
  tasks panel, task editor, settings).
- `npm run build` — **passed**.
- `npm run tauri build` — **passed**; `Daymark.app` (4.98 MiB, ad-hoc signed,
  `codesign --verify` passes) and `Daymark_0.1.1_aarch64.dmg` (2.49 MiB)
  produced; the DMG mounts with `Daymark.app` and the `Applications` link.
- **Smoke test against the built `.app`**:
  - silent start: launch shows no window and the Dock icon is hidden
    (`NSApplicationActivationPolicyAccessory`); only the menu bar icon appears
    and focus stays with the previous app;
  - clicking the menu bar icon opens the panel centered below the icon, above
    other windows, without adding a Dock icon; height hugs the content (empty
    state, then grows when tasks are listed);
  - the panel shows Today / Overdue / Upcoming groups read-only with completed
    and overdue styling, plus Open Widget / Open Today / Settings / Quit App
    buttons (previously Open Widget / Open Manager);
  - clicking the icon again, clicking outside (focus loss), and Escape all
    close the panel; right-click still opens the native tray menu;
  - **Open Widget** shows the widget and switches to
    `NSApplicationActivationPolicyRegular` (Dock icon appears); hiding it
    returns to Accessory (Dock icon disappears);
  - **Open Today** opens the manager window on its Today page and **Settings**
    opens it on Settings; Cmd+W hides it and the Dock icon disappears again;
  - Settings → Startup behavior: Silent / Open widget / Open Manager (Today)
    persist and apply on the next launch (silent keeps no window/Dock icon;
    widget shows the widget with a Dock icon; manager opens on Today with a
    Dock icon);
  - Settings → Language switches the whole UI between English and 简体中文,
    including dates, preset category names, the menu bar panel and persisted
    toasts;
  - typing in quick add and pressing Return creates a task; the new task shows
    up in the panel; the tray **Add Task** item focuses quick add; Cmd+A/C in
    the webview input copies to the clipboard (native Edit menu);
  - Settings: theme changes persist and restyle all windows; Always on top
    toggles; Launch at startup toggles remove and re-create
    `~/Library/LaunchAgents/Daymark.plist`;
  - dragging the widget header moves it and persists bounds to SQLite; corner
    resize works and persists; position/size are restored after a restart;
  - Cmd+Q and the tray Quit Daymark item terminate the process; a second launch
    exits immediately and leaves one running process;
  - visual checks (Screen Recording enabled): widget transparent rounded
    corners in dark/light themes, native title bar following the app theme,
    menu bar template icon in light/dark menu bars, panel and tray menu
    rendering.

Remaining manual checks (interactive session required): login-time autostart
after a real sign-out, multi-monitor panel placement / DPI edge cases, MSI
per-machine flow, and the macOS DMG install / Gatekeeper flow. See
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
  data automatically. The file stays in `%APPDATA%\com.daymark.app` (Windows)
  or `~/Library/Application Support/com.daymark.app` (macOS) for manual
  recovery; restore a backup or an exported JSON file to recover.
- Installers are unsigned (Windows) and ad-hoc signed/not notarized (macOS);
  code signing must be configured with your own certificate.
- macOS: the transparent widget window uses `macOSPrivateApi`, so the app is
  not eligible for the Mac App Store. Moving `Daymark.app` after enabling Launch
  at startup can leave a stale launch agent path; toggle the setting off/on or
  remove the leftover plist in `~/Library/LaunchAgents/`.
- No cloud sync, accounts, collaboration or AI features by design.

## License

Private project. All rights reserved.
