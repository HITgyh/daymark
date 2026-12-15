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
