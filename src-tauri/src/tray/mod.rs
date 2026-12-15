use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

#[cfg(not(target_os = "macos"))]
use tauri::tray::{MouseButton, MouseButtonState};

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

    // macOS menu bar icons should be monochrome template images so the system
    // can invert them for light and dark menu bars. The @2x (44px) asset is
    // drawn at 22pt by tray-icon, giving a crisp Retina menu bar glyph. Other
    // platforms use the full-color app icon.
    #[cfg(target_os = "macos")]
    let icon = tauri::image::Image::from_bytes(include_bytes!("../../icons/tray-template@2x.png"))
        .expect("bundled menu bar icon is a valid PNG");
    #[cfg(not(target_os = "macos"))]
    let icon = app.default_window_icon().cloned().unwrap_or_else(|| {
        tauri::image::Image::from_bytes(include_bytes!("../../icons/32x32.png"))
            .expect("bundled tray icon is a valid PNG")
    });

    let builder = TrayIconBuilder::with_id("daymark")
        .tooltip("Daymark")
        .menu(&menu)
        // macOS convention: clicking the menu bar icon opens the menu.
        // Windows: left click toggles the widget, right click opens the menu.
        .show_menu_on_left_click(cfg!(target_os = "macos"))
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
            toggle_on_tray_left_click(tray.app_handle(), &event);
        });

    // `icon_templated` also works on other platforms (it falls back to a
    // regular icon), but only macOS passes the monochrome template image.
    #[cfg(target_os = "macos")]
    let builder = builder.icon_templated(icon);
    #[cfg(not(target_os = "macos"))]
    let builder = builder.icon(icon);

    builder.build(app)?;
    Ok(())
}

#[cfg(not(target_os = "macos"))]
fn toggle_on_tray_left_click(app: &AppHandle, event: &TrayIconEvent) {
    if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
    } = event
    {
        toggle_widget(app);
    }
}

#[cfg(target_os = "macos")]
fn toggle_on_tray_left_click(_app: &AppHandle, _event: &TrayIconEvent) {}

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

/// macOS calls this when the Dock icon is clicked. With no visible windows,
/// bring the widget back; otherwise focus the window that is already open.
#[cfg(target_os = "macos")]
pub fn handle_reopen(app: &AppHandle, has_visible_windows: bool) {
    if has_visible_windows {
        for label in ["manager", "widget"] {
            if let Some(window) = app.get_webview_window(label) {
                if window.is_visible().unwrap_or(false) {
                    let _ = window.set_focus();
                    return;
                }
            }
        }
    }
    show_widget(app);
}
