use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

pub const EVENT_ADD_TASK: &str = "daymark:add-task";
pub const EVENT_NAVIGATE: &str = "daymark:navigate";

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    let show_widget_item = MenuItem::with_id(app, "show_widget", "Show Widget", true, None::<&str>)?;
    let open_manager_item =
        MenuItem::with_id(app, "open_manager", "Open Manager", true, None::<&str>)?;
    let add_task_item = MenuItem::with_id(app, "add_task", "Add Task", true, None::<&str>)?;
    let settings_item = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit Daymark", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &show_widget_item,
            &open_manager_item,
            &add_task_item,
            &settings_item,
            &separator,
            &quit_item,
        ],
    )?;

    let icon = app.default_window_icon().cloned().unwrap_or_else(|| {
        tauri::image::Image::from_bytes(include_bytes!("../../icons/32x32.png"))
            .expect("bundled tray icon is a valid PNG")
    });

    TrayIconBuilder::with_id("daymark")
        .icon(icon)
        .tooltip("Daymark")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show_widget" => show_widget(app),
            "open_manager" => show_manager(app, None),
            "add_task" => {
                show_widget(app);
                let _ = app.emit(EVENT_ADD_TASK, ());
            }
            "settings" => show_manager(app, Some("settings")),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_widget(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

pub fn show_widget(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("widget") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn hide_widget(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("widget") {
        let _ = window.hide();
    }
}

pub fn toggle_widget(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("widget") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else {
            show_widget(app);
        }
    }
}

pub fn show_manager(app: &AppHandle, section: Option<&str>) {
    if let Some(window) = app.get_webview_window("manager") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
        if let Some(section) = section {
            let _ = app.emit(EVENT_NAVIGATE, section.to_string());
        }
    }
}
