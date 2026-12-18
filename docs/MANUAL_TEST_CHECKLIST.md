# Manual acceptance checklist

Automated tests cover date/overdue rules, midnight rollover, recurrence
expansion, series materialization, persistence, migrations, import/export,
widget rows, task editor and settings actions. The items below still need a
human in an interactive Windows session (tray visuals, login-time autostart,
multi-monitor DPI, MSI flow).

## Install and launch

- [ ] Run `src-tauri/target/release/bundle/nsis/Daymark_0.1.1_x64-setup.exe`
      (per-user, no admin required).
- [ ] Optionally verify the MSI (per-machine, may prompt for admin):
      `src-tauri/target/release/bundle/msi/Daymark_0.1.1_x64_en-US.msi`.
- [ ] Installer completes; desktop and Start Menu shortcuts exist.
- [ ] Launch Daymark; the widget appears near the top-right of the primary
      monitor on first run.
- [ ] Widget shows today's date/weekday from the system clock.
- [ ] Manager opens from the widget settings gear and from the tray.

## Widget behaviour

- [ ] Drag the widget by its header; restart; position is restored.
- [ ] Resize from edges/corners; restart; size is restored.
- [ ] Move the widget to another monitor, exit and restart; it reopens there.
- [ ] Disconnect the display where the widget was last placed, restart; the
      widget falls back to the primary monitor (not off-screen).
- [ ] Toggle "Always on top" from the more menu; it stays above other windows
      when enabled and does not when disabled.
- [ ] Close the widget with X; it hides but the process and tray icon remain.
- [ ] Tray left-click toggles the widget; tray menu items (Show Widget, Open
      Manager, Add Task, Settings, Quit) work.
- [ ] Close the Manager window; it hides to tray and reopens from the tray/gear.

## Today / Overdue / Upcoming

- [ ] Add a task for today via the footer input + Enter. It appears in TODAY.
- [ ] Complete it. Check progress, expand Completed, and reopen the task.
- [ ] With today finished, verify the preview shows up to six pending tasks
      across dates, including tasks 5, 10 and 45 days away.
- [ ] Switch to Work, add a task, restart and verify Work is remembered.
- [ ] Confirm that the task is also in Unscheduled. Set a date and verify it
      leaves Unscheduled but stays in Work. Clear the date and verify time clears.
- [ ] Add a task dated yesterday; it appears in OVERDUE with its original date
      and "1d overdue". Completing it removes it from OVERDUE.
- [ ] With no tasks today, the widget shows "Nothing planned for today."
      plus the next six pending tasks grouped by date.
- [ ] Leave the app running across midnight, or change the system date: TODAY,
      OVERDUE and the future groups update without restarting.

## Tasks, categories, priorities

- [ ] Create/edit a task with notes, time, category and priority. Confirm there
      is no reminder field in the editor or metadata.
- [ ] Create a custom category, recolor it, rename it.
- [ ] Verify Inbox is protected. Delete another starter list and verify it stays deleted after export and restore.
- [ ] Delete a custom category with tasks: choose a migration target; tasks move
      and none are lost.
- [ ] Search in the widget and in Manager → All Tasks.

## Repeating tasks

- [ ] Create a daily task; instances appear for the next 30 days.
- [ ] Complete one instance; other instances stay pending.
- [ ] Create a weekly task on Mon/Wed/Fri; only those weekdays are generated.
- [ ] Create a monthly task for day 31; February shows Feb 28 (or 29 in a leap
      year), March returns to the 31st.
- [ ] Edit a series rule; future pending instances change, completed history is
      kept, and no duplicate dates appear.
- [ ] Delete one instance; it does not reappear after restart.
- [ ] Delete a series with "keep existing tasks": future instances stop, past and
      completed tasks remain.
- [ ] Restart the app repeatedly: no duplicate instances are created.

## System integration

- [ ] Settings → Launch at startup on; sign out and back in; Daymark starts.
- [ ] Turn it off; sign out/in; Daymark does not start.
- [ ] Launch the app twice; no second process appears and the existing widget is
      focused/shown.
- [ ] Theme Light/Dark/System applies to both windows and to the Manager title
      bar; System follows Windows.
- [ ] Switch Windows theme while Daymark is open; System mode updates.

## Data safety

- [ ] Settings → Export data; inspect the JSON: contains tasks, categories,
      series and settings (no reminders array).
- [ ] Settings → Import data → Merge; data is added, existing settings kept.
- [ ] Settings → Import data → Replace; current data is replaced and a backup
      file appears under `%APPDATA%\com.daymark.app\backups`.
- [ ] Import an invalid/truncated JSON file; the app reports an error and the
      current data is untouched.
- [ ] Settings → Back up database now; a `.db` backup is created.
- [ ] Restart the app; all data is still present.

## Uninstall

- [ ] Uninstall from Settings → Apps. The NSIS uninstaller shows the message
      that user data is preserved.
- [ ] `%APPDATA%\com.daymark.app` still exists after uninstall.

---

# macOS acceptance checklist

Items specific to the macOS build (Apple Silicon or Intel). Automated tests and
the ad-hoc signed `.app`/`.dmg` build are verified in CI; the interactive items
below need a human at a Mac.

## Install and launch

- [ ] Open `src-tauri/target/release/bundle/dmg/Daymark_0.1.1_<arch>.dmg` and
      drag **Daymark** onto **Applications**.
- [ ] Because local builds are ad-hoc signed and not notarized, confirm
      Gatekeeper's warning can be bypassed as documented: right-click → Open,
      or `xattr -dr com.apple.quarantine /Applications/Daymark.app`.
- [ ] Launch Daymark from Applications. It starts **silently**: no window
      appears, no Dock icon appears, and only a check-mark icon appears in the
      menu bar. The previously active app keeps focus.
- [ ] Click the menu bar icon to open the tasks panel, then **Open Widget**: the
      widget appears (restored to its last position/size) and the Dock icon
      appears while the widget is open. It has transparent rounded corners with
      no white/opaque rectangle behind them.
- [ ] Hide the widget (X or **Hide to menu bar**): when the Manager is also
      hidden, the Dock icon disappears again.
- [ ] Manager opens from the widget gear and from the panel's **Open Manager**
      button (or right-click menu).
- [ ] Data is created at
      `~/Library/Application Support/com.daymark.app/daymark.db`.

## Widget behaviour

- [ ] Drag the widget by its header; restart; position is restored.
- [ ] Double-click the widget header: the window must not zoom or maximize.
- [ ] Resize from edges/corners; restart; size is restored.
- [ ] Move the widget to another display, quit, restart; it reopens there.
- [ ] Disconnect the display where the widget was last placed, restart; the
      widget falls back to the primary display (not off-screen).
- [ ] Toggle "Always on top" from the more menu; behaviour matches the setting.
- [ ] Click the widget X; it hides but the process and menu bar icon remain.
- [ ] Click **Hide to menu bar** in the more menu; the widget hides.
- [ ] Close the Manager window with the red close button or Cmd+W; it hides and
      reopens from the menu bar icon or widget gear.

## Menu bar panel and Dock

- [ ] Left-click the menu bar icon: a compact panel opens centered below the
      icon showing Today / Overdue / Upcoming read-only task rows (completed
      tasks struck through; overdue dates shown) and four buttons: Open Widget,
      Open Today, Settings and Quit App. It never adds a Dock icon while open.
      The icon renders as a crisp monochrome glyph, inverted correctly in both
      light and dark menu bars.
- [ ] With no tasks the panel is compact (~195pt tall); adding tasks grows it
      to fit, and long lists scroll inside a clamped height without a stray
      scrollbar when everything fits.
- [ ] Clicking the menu bar icon again closes the panel; clicking anywhere
      outside closes it; pressing Escape closes it.
- [ ] Stop the cursor on the menu bar icon while the panel is open and click it:
      the panel closes and does not reopen.
- [ ] **Open Widget** shows the floating widget; **Open Today** opens the
      manager window on its Today page; **Settings** opens Manager → Settings.
      Each hides the panel and gives the window focus; the Dock icon appears
      while either window is open and disappears once all pages are
      closed/hidden. **Quit App** terminates the process.
- [ ] Right-click the menu bar icon: the native menu opens (Show Widget, Open
      Manager, Add Task, Settings, Quit Daymark) and all items work.
- [ ] Opening the Manager from the menu bar brings the window to the front and
      gives it keyboard focus.
- [ ] Click the Dock icon while the Manager/widget is open: the window is
      focused. With all pages closed there is no Dock icon and Cmd+Tab does not
      list Daymark.
- [ ] Cmd+Q quits the process; Cmd+W hides the focused window.

## macOS conventions

- [ ] In the task editor and search inputs, Cmd+C / Cmd+V / Cmd+X / Cmd+A /
      Cmd+Z work (native Edit menu).
- [ ] Theme Light/Dark/System updates the Manager title bar and controls;
      System follows the macOS appearance and updates when it changes.
- [ ] Settings text no longer mentions Windows.

## Startup behavior and language

- [ ] Settings → Startup → On launch offers Silent (menu bar only), Open widget
      and Open Manager (Today). Change the option, quit, and launch again:
      - Silent: no window, no Dock icon, only the menu bar icon, previous app
        keeps focus.
      - Open widget: the widget appears (restored to its last bounds) with a
        Dock icon.
      - Open Manager (Today): the manager window opens on the Today page with a
        Dock icon.
- [ ] Settings → Appearance → Language switches between English and 简体中文
      immediately. Widget, Manager, Settings, dialogs, the menu bar panel,
      dates/weekday labels, priority labels and untouched preset category
      names (收件箱/学习/工作/个人/健康) all follow the selected language; the
      choice persists after restart.
- [ ] Renaming or recoloring a preset category works in both languages; a
      renamed category keeps its custom name instead of being auto-translated.

## Today / Overdue / Upcoming and data safety

- [ ] Re-run the platform-neutral sections above (quick add, complete,
      overdue, upcoming, categories, repeating tasks, search, export/import,
      backup) on macOS; behaviour matches Windows.
- [ ] Database backup appears under
      `~/Library/Application Support/com.daymark.app/backups/`.

## Autostart

- [ ] Settings → Launch at startup off then on; confirm
      `~/Library/LaunchAgents/` contains the Daymark launch agent plist when on
      and it is removed when off.
- [ ] Log out and back in with the toggle on: Daymark starts automatically in
      the background — menu bar icon only, no window, no Dock icon, no focus
      steal.
- [ ] Log out and back in with the toggle off: Daymark does not start.

## Uninstall

- [ ] Move `/Applications/Daymark.app` to the Trash.
- [ ] `~/Library/Application Support/com.daymark.app` still exists (user data
      is preserved); delete it manually to remove tasks, settings and backups.
- [ ] Remove any leftover Daymark launch agent in `~/Library/LaunchAgents/` if
      autostart was enabled.
