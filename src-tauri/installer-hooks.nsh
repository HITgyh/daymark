!macro NSIS_HOOK_PREUNINSTALL
  IfSilent daymark_skip_uninstall_message
  MessageBox MB_OK|MB_ICONINFORMATION "Daymark will be uninstalled.$\r$\n$\r$\nYour tasks, categories, settings and backups in %APPDATA%\com.daymark.app are kept.$\r$\n$\r$\nDelete that folder manually if you also want to remove your data."
  daymark_skip_uninstall_message:
!macroend
