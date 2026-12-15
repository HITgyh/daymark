mod commands;
mod database;
mod dates;
mod error;
mod recurrence;
mod scheduler;
mod tray;

use std::sync::Mutex;

use rusqlite::Connection;
use tauri::{Manager, WebviewWindowBuilder};
use tauri_plugin_autostart::ManagerExt;

pub struct AppState {
    pub db: Mutex<Connection>,
    pub db_path: std::path::PathBuf,
}

/// Do not restore the previous visibility: the widget should always start
/// visible even if the app was quit while hidden to the tray.
fn window_state_flags() -> tauri_plugin_window_state::StateFlags {
    use tauri_plugin_window_state::StateFlags;
    StateFlags::all() & !StateFlags::VISIBLE
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Single instance must be registered first.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::show_widget(app);
        }))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(window_state_flags())
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Tauri creates windows declared in tauri.conf.json *before* this
            // hook runs. The windows are marked `create: false` and built here
            // after the state is managed, otherwise the release frontend can
            // invoke commands before `AppState` exists and boot with
            // "state not managed".
            let db_path = database::db_path(app.handle())?;
            let conn = database::open(&db_path)?;
            database::migrate(&conn)?;
            app.manage(AppState {
                db: Mutex::new(conn),
                db_path,
            });

            #[cfg(target_os = "macos")]
            setup_macos_menu(app)?;
            tray::setup(app.handle())?;
            create_windows(app.handle())?;
            position_widget_on_launch(app.handle());
            apply_startup_preferences(app.handle());
            scheduler::spawn(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                // Closing either window hides it; only the tray Quit action
                // actually terminates the application.
                if matches!(window.label(), "widget" | "manager") {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_categories,
            commands::create_category,
            commands::update_category,
            commands::delete_category,
            commands::get_widget_data,
            commands::list_tasks,
            commands::get_task,
            commands::create_task,
            commands::update_task,
            commands::set_task_completed,
            commands::delete_task,
            commands::list_recurrence_series,
            commands::create_recurrence_series,
            commands::update_recurrence_series,
            commands::delete_recurrence_series,
            commands::materialize_recurrences,
            commands::get_settings,
            commands::save_settings,
            commands::save_widget_bounds,
            commands::show_widget,
            commands::hide_widget,
            commands::toggle_widget,
            commands::show_manager,
            commands::set_always_on_top,
            commands::quit_app,
            commands::get_database_path,
            commands::export_data,
            commands::import_data,
            commands::backup_database,
        ])
        .build(tauri::generate_context!())
        .expect("error while running Daymark")
        .run(|app_handle, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen {
                has_visible_windows,
                ..
            } = event
            {
                tray::handle_reopen(app_handle, has_visible_windows);
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (app_handle, event);
        });
}

/// macOS only: installs the native application menu. Without an Edit menu,
/// Cmd+C/V/X/A/Z do not work inside the webview's text inputs, and the Window
/// menu provides the standard Minimize/Zoom/Close items.
#[cfg(target_os = "macos")]
fn setup_macos_menu(app: &tauri::App) -> tauri::Result<()> {
    use tauri::menu::{AboutMetadata, MenuBuilder, SubmenuBuilder};

    let about_metadata = AboutMetadata {
        name: Some("Daymark".into()),
        version: Some(env!("CARGO_PKG_VERSION").into()),
        copyright: Some("Copyright © 2026 Daymark".into()),
        ..Default::default()
    };
    let app_menu = SubmenuBuilder::new(app, "Daymark")
        .about_with_text("About Daymark", Some(about_metadata))
        .separator()
        .services()
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .quit()
        .build()?;
    let edit_menu = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;
    let window_menu = SubmenuBuilder::new(app, "Window")
        .minimize()
        .maximize()
        .separator()
        .close_window()
        .build()?;
    let menu = MenuBuilder::new(app)
        .item(&app_menu)
        .item(&edit_menu)
        .item(&window_menu)
        .build()?;
    app.set_menu(menu)?;
    Ok(())
}

/// Creates the widget and manager windows after `AppState` is managed.
fn create_windows(app: &tauri::AppHandle) -> tauri::Result<()> {
    for label in ["widget", "manager"] {
        if app.get_webview_window(label).is_some() {
            continue;
        }
        if let Some(config) = app
            .config()
            .app
            .windows
            .iter()
            .find(|window| window.label == label)
        {
            let builder = WebviewWindowBuilder::from_config(app, config)?;
            let window = builder.build()?;
            #[cfg(target_os = "macos")]
            if label == "widget" {
                // The frameless widget is dragged via its header; disabling
                // maximize stops macOS from zooming it on a title-bar double
                // click while keeping edge/corner resizing intact.
                let _ = window.set_maximizable(false);
            }
        }
    }
    Ok(())
}

/// Restores the widget geometry when the window-state plugin has no saved
/// layout (for example after a crash or a forced kill), otherwise places the
/// widget on the top-right of the primary monitor on first launch.
fn position_widget_on_launch(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("widget") else {
        return;
    };
    let state = app.state::<AppState>();
    let saved = {
        let Ok(conn) = state.db.lock() else {
            return;
        };
        database::settings::get(&conn).ok().and_then(|settings| {
            match (
                settings.widget_width,
                settings.widget_height,
                settings.widget_x,
                settings.widget_y,
            ) {
                (Some(width), Some(height), Some(x), Some(y)) => {
                    Some((width, height, x, y))
                }
                _ => None,
            }
        })
    };
    let plugin_state_exists = app
        .path()
        .app_config_dir()
        .map(|dir| dir.join(".window-state.json").exists())
        .unwrap_or(false);

    // The live bounds saved by the frontend on move/resize are fresher than
    // the plugin's exit-time snapshot, so they win when present and on-screen.
    if let Some((width, height, x, y)) = saved {
        let width = width.clamp(300, 4000) as u32;
        let height = height.clamp(240, 4000) as u32;
        if rect_is_visible(&window, x, y, width as i64, height as i64) {
            let _ = window.set_size(tauri::PhysicalSize::new(width, height));
            let _ = window.set_position(tauri::PhysicalPosition::new(x as i32, y as i32));
            return;
        }
        // Live bounds exist but are off-screen: treat the plugin snapshot as
        // stale too and fall through to primary-monitor placement.
    } else if plugin_state_exists {
        // No live bounds are available; let the plugin's restored layout stand.
        return;
    }

    // First launch, or the saved position is no longer on any connected
    // display: place the widget on the top-right of the primary monitor.
    let monitor = window
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| window.current_monitor().ok().flatten());
    let Some(monitor) = monitor else {
        return;
    };
    let scale = monitor.scale_factor();
    let screen = monitor.size();
    let origin = monitor.position();
    let size = window
        .outer_size()
        .unwrap_or(tauri::PhysicalSize::new(360, 560));
    let margin = (24.0 * scale) as i32;
    let top = (72.0 * scale) as i32;
    let max_x = (screen.width as i32 - size.width as i32 - margin).max(0);
    let max_y = (screen.height as i32 - size.height as i32).max(0);
    let x = origin.x + max_x;
    let y = origin.y + top.min(max_y);
    let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
    if let Ok(conn) = state.db.lock() {
        let _ = database::settings::save_widget_bounds(
            &conn,
            size.width as i64,
            size.height as i64,
            x as i64,
            y as i64,
        );
    };
}

/// True when the widget rectangle overlaps some connected monitor enough to be
/// grabbed and dragged back on screen.
fn rect_is_visible(
    window: &tauri::WebviewWindow,
    x: i64,
    y: i64,
    width: i64,
    height: i64,
) -> bool {
    let Ok(monitors) = window.available_monitors() else {
        return false;
    };
    monitors.iter().any(|monitor| {
        let position = monitor.position();
        let size = monitor.size();
        let left = position.x as i64;
        let top = position.y as i64;
        let right = left + size.width as i64;
        let bottom = top + size.height as i64;
        let overlap_x = (x + width).min(right) - x.max(left);
        let overlap_y = (y + height).min(bottom) - y.max(top);
        overlap_x > 80 && overlap_y > 60
    })
}

fn apply_startup_preferences(app: &tauri::AppHandle) {
    // Never register the dev binary as a startup entry.
    if tauri::is_dev() {
        return;
    }
    let state = app.state::<AppState>();
    let Ok(conn) = state.db.lock() else {
        return;
    };
    let launch_at_startup = database::settings::get(&conn)
        .map(|settings| settings.launch_at_startup)
        .unwrap_or(false);
    if launch_at_startup {
        if let Err(error) = app.autolaunch().enable() {
            eprintln!("daymark: could not enable launch at startup: {error}");
        }
    }
    if let Some(window) = app.get_webview_window("widget") {
        if let Ok(settings) = database::settings::get(&conn) {
            let _ = window.set_always_on_top(settings.always_on_top);
        }
    };
}
