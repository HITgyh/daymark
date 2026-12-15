#[cfg(target_os = "macos")]
use std::sync::Mutex;
#[cfg(target_os = "macos")]
use std::time::{Duration, Instant};

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

pub const EVENT_ADD_TASK: &str = "daymark:add-task";
pub const EVENT_NAVIGATE: &str = "daymark:navigate";

#[cfg(target_os = "macos")]
pub const PANEL_WIDTH: f64 = 360.0;
#[cfg(target_os = "macos")]
pub const PANEL_DEFAULT_HEIGHT: f64 = 240.0;

/// Set when the panel hides itself because it lost focus. A status item click
/// blurs the panel right before the tray click event arrives, so this
/// timestamp lets that click close the panel instead of immediately
/// re-opening it.
#[cfg(target_os = "macos")]
static LAST_PANEL_AUTOHIDE: Mutex<Option<Instant>> = Mutex::new(None);

fn build_menu(app: &AppHandle, language: &str) -> tauri::Result<Menu<tauri::Wry>> {
    let zh = language == "zh";
    let show_widget_item = MenuItem::with_id(
        app,
        "show_widget",
        if zh { "打开悬浮窗" } else { "Show Widget" },
        true,
        None::<&str>,
    )?;
    let open_manager_item = MenuItem::with_id(
        app,
        "open_manager",
        if zh { "打开管理窗口" } else { "Open Manager" },
        true,
        None::<&str>,
    )?;
    let add_task_item = MenuItem::with_id(
        app,
        "add_task",
        if zh { "添加任务" } else { "Add Task" },
        true,
        None::<&str>,
    )?;
    let settings_item = MenuItem::with_id(
        app,
        "settings",
        if zh { "设置" } else { "Settings" },
        true,
        None::<&str>,
    )?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(
        app,
        "quit",
        if zh { "退出 Daymark" } else { "Quit Daymark" },
        true,
        None::<&str>,
    )?;
    Menu::with_items(
        app,
        &[
            &show_widget_item,
            &open_manager_item,
            &add_task_item,
            &settings_item,
            &separator,
            &quit_item,
        ],
    )
}

/// Rebuilds the native tray menu in the selected language.
pub fn refresh_language(app: &AppHandle, language: &str) -> tauri::Result<()> {
    let menu = build_menu(app, language)?;
    if let Some(tray) = app.tray_by_id("daymark") {
        tray.set_menu(Some(menu))?;
    }
    Ok(())
}

pub fn setup(app: &AppHandle, language: &str) -> tauri::Result<()> {
    let menu = build_menu(app, language)?;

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
        // macOS: left click toggles the read-only tasks panel, right click
        // opens the native menu. Windows/Linux: left click toggles the widget,
        // right click opens the menu.
        .show_menu_on_left_click(false)
        .show_menu_on_right_click(true)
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

fn toggle_on_tray_left_click(app: &AppHandle, event: &TrayIconEvent) {
    if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        rect,
        ..
    } = event
    {
        #[cfg(target_os = "macos")]
        {
            toggle_panel(app, rect);
        }
        #[cfg(not(target_os = "macos"))]
        {
            let _ = rect;
            toggle_widget(app);
        }
    }
}

// ---------------------------------------------------------------------------
// macOS menu bar tasks panel
// ---------------------------------------------------------------------------

#[cfg(target_os = "macos")]
fn toggle_panel(app: &AppHandle, rect: &tauri::Rect) {
    let Some(panel) = app.get_webview_window("panel") else {
        return;
    };
    if panel.is_visible().unwrap_or(false) {
        let _ = panel.hide();
        return;
    }
    if let Ok(guard) = LAST_PANEL_AUTOHIDE.lock() {
        if guard.is_some_and(|hidden_at| hidden_at.elapsed() < Duration::from_millis(350)) {
            return;
        }
    }
    position_panel(app, &panel, rect);
    let _ = panel.show();
    let _ = panel.set_focus();
}

#[cfg(target_os = "macos")]
pub fn hide_panel(app: &AppHandle) {
    if let Some(panel) = app.get_webview_window("panel") {
        if panel.is_visible().unwrap_or(false) {
            let _ = panel.hide();
        }
    }
}

/// Called when the panel window loses focus: hide it and remember when, so a
/// status item click that caused the blur toggles the panel closed instead of
/// opening it right back up.
#[cfg(target_os = "macos")]
pub fn on_panel_blur(app: &AppHandle) {
    if let Some(panel) = app.get_webview_window("panel") {
        if panel.is_visible().unwrap_or(false) {
            if let Ok(mut guard) = LAST_PANEL_AUTOHIDE.lock() {
                *guard = Some(Instant::now());
            }
            let _ = panel.hide();
        }
    }
}

#[cfg(target_os = "macos")]
fn rect_physical(rect: &tauri::Rect, scale: f64) -> (f64, f64, f64, f64) {
    let (x, y) = match rect.position {
        tauri::Position::Physical(position) => (position.x as f64, position.y as f64),
        tauri::Position::Logical(position) => (position.x * scale, position.y * scale),
    };
    let (width, height) = match rect.size {
        tauri::Size::Physical(size) => (size.width as f64, size.height as f64),
        tauri::Size::Logical(size) => (size.width * scale, size.height * scale),
    };
    (x, y, width, height)
}

/// Finds the bounds of the monitor that contains the menu bar icon, falling
/// back to the primary monitor.
#[cfg(target_os = "macos")]
fn monitor_at(app: &AppHandle, x: f64, y: f64) -> Option<(i32, i32, u32, u32)> {
    if let Ok(monitors) = app.available_monitors() {
        for monitor in monitors {
            let origin = monitor.position();
            let size = monitor.size();
            let left = origin.x as f64;
            let top = origin.y as f64;
            if x >= left
                && x <= left + size.width as f64
                && y >= top
                && y <= top + size.height as f64
            {
                return Some((origin.x, origin.y, size.width, size.height));
            }
        }
    }
    app.primary_monitor()
        .ok()
        .flatten()
        .map(|monitor| {
            (
                monitor.position().x,
                monitor.position().y,
                monitor.size().width,
                monitor.size().height,
            )
        })
}

/// Places the panel centered below the menu bar icon, clamped to the display.
#[cfg(target_os = "macos")]
fn position_panel(app: &AppHandle, panel: &tauri::WebviewWindow, rect: &tauri::Rect) {
    let scale = panel.scale_factor().unwrap_or(1.0);
    let (icon_x, icon_y, icon_width, icon_height) = rect_physical(rect, scale);
    let current = panel.outer_size().ok();
    let width = current
        .map(|size| size.width as f64)
        .unwrap_or(PANEL_WIDTH * scale);
    let height = current
        .map(|size| size.height as f64)
        .unwrap_or(PANEL_DEFAULT_HEIGHT * scale);

    let margin = 8.0 * scale;
    let mut x = icon_x + icon_width / 2.0 - width / 2.0;
    let mut y = icon_y + icon_height + 6.0 * scale;

    if let Some((mx, my, mw, mh)) = monitor_at(app, icon_x, icon_y) {
        let min_x = mx as f64 + margin;
        let max_x = (mx as f64 + mw as f64 - width - margin).max(min_x);
        let min_y = my as f64 + margin;
        let max_y = (my as f64 + mh as f64 - height - margin).max(min_y);
        x = x.clamp(min_x, max_x);
        y = y.clamp(min_y, max_y);
    }

    let _ = panel.set_position(tauri::PhysicalPosition::new(
        x.round() as i32,
        y.round() as i32,
    ));
}

// ---------------------------------------------------------------------------
// Window visibility and Dock icon (activation policy)
// ---------------------------------------------------------------------------

/// macOS hides the Dock icon (Accessory) while no main window is visible, so
/// Daymark behaves like a silent menu bar app. The Dock icon comes back as
/// soon as the widget or manager window is shown.
pub fn sync_activation_policy(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        let any_visible = ["widget", "manager"].iter().any(|label| {
            app.get_webview_window(label)
                .map(|window| window.is_visible().unwrap_or(false))
                .unwrap_or(false)
        });
        let policy = if any_visible {
            tauri::ActivationPolicy::Regular
        } else {
            tauri::ActivationPolicy::Accessory
        };
        let _ = app.set_activation_policy(policy);
    }
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

pub fn show_widget(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    {
        hide_panel(app);
        let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    }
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
    sync_activation_policy(app);
}

pub fn toggle_widget(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("widget") {
        if window.is_visible().unwrap_or(false) {
            hide_widget(app);
        } else {
            show_widget(app);
        }
    }
}

pub fn show_manager(app: &AppHandle, section: Option<&str>) {
    #[cfg(target_os = "macos")]
    {
        hide_panel(app);
        let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    }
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
