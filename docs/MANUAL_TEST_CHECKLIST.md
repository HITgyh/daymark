# Manual acceptance checklist

Automated tests cover date/overdue rules, midnight rollover, recurrence
expansion, series materialization, persistence, migrations, import/export,
widget rows, task editor and settings actions. The items below still need a
human in an interactive Windows session (tray visuals, login-time autostart,
multi-monitor DPI, MSI flow).

## Install and launch

- [ ] Run `src-tauri/target/release/bundle/nsis/Daymark_0.1.0_x64-setup.exe`
      (per-user, no admin required).
- [ ] Optionally verify the MSI (per-machine, may prompt for admin):
      `src-tauri/target/release/bundle/msi/Daymark_0.1.0_x64_en-US.msi`.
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
- [ ] Complete it; it stays visible with a line-through and progress updates.
- [ ] With today's tasks all completed and no other tasks, the widget still shows
      TODAY (it must not switch to the next two days).
- [ ] Add a task dated yesterday; it appears in OVERDUE with its original date
      and "1d overdue". Completing it removes it from OVERDUE.
- [ ] With no tasks today, the widget shows "Nothing planned for today."
      plus tomorrow/day-after tasks grouped by date.
- [ ] Leave the app running across midnight, or change the system date: TODAY,
      OVERDUE and the future groups update without restarting.

## Tasks, categories, priorities

- [ ] Create/edit a task with notes, time, category and priority. Confirm there
      is no reminder field in the editor or metadata.
- [ ] Create a custom category, recolor it, rename it.
- [ ] Try to delete a built-in category: not possible.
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

- [ ] Open `src-tauri/target/release/bundle/dmg/Daymark_0.1.0_<arch>.dmg` and
      drag **Daymark** onto **Applications**.
- [ ] Because local builds are ad-hoc signed and not notarized, confirm
      Gatekeeper's warning can be bypassed as documented: right-click → Open,
      or `xattr -dr com.apple.quarantine /Applications/Daymark.app`.
- [ ] Launch Daymark from Applications. The Dock shows the Daymark icon and a
      check-mark icon appears in the menu bar.
- [ ] On first run the widget appears near the top-right of the primary
      display, below the menu bar; it has transparent rounded corners with no
      white/opaque rectangle behind them.
- [ ] Manager opens from the widget gear and from the menu bar icon menu.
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
- [ ] Click the widget X; it hides but the process, Dock icon and menu bar icon
      remain.
- [ ] Click **Hide to menu bar** in the more menu; the widget hides.
- [ ] Close the Manager window with the red close button or Cmd+W; it hides and
      reopens from the menu bar icon or widget gear.

## Menu bar and Dock

- [ ] Left-click the menu bar icon: the menu opens (Show Widget, Open Manager,
      Add Task, Settings, Quit Daymark). The icon renders as a crisp
      monochrome glyph, inverted correctly in both light and dark menu bars.
- [ ] Show Widget, Open Manager, Add Task, Settings and Quit Daymark all work
      from the menu.
- [ ] Opening the Manager from the menu bar brings the window to the front and
      gives it keyboard focus.
- [ ] Click the Dock icon with all windows hidden: the widget reappears.
- [ ] Click the Dock icon while the Manager is open: the Manager is focused.
- [ ] Cmd+Q quits the process; Cmd+W hides the focused window.

## macOS conventions

- [ ] In the task editor and search inputs, Cmd+C / Cmd+V / Cmd+X / Cmd+A /
      Cmd+Z work (native Edit menu).
- [ ] Theme Light/Dark/System updates the Manager title bar and controls;
      System follows the macOS appearance and updates when it changes.
- [ ] Settings text no longer mentions Windows.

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
- [ ] Log out and back in with the toggle on: Daymark starts automatically.
- [ ] Log out and back in with the toggle off: Daymark does not start.

## Uninstall

- [ ] Move `/Applications/Daymark.app` to the Trash.
- [ ] `~/Library/Application Support/com.daymark.app` still exists (user data
      is preserved); delete it manually to remove tasks, settings and backups.
- [ ] Remove any leftover Daymark launch agent in `~/Library/LaunchAgents/` if
      autostart was enabled.
