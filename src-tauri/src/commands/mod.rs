use std::path::{Path, PathBuf};

use chrono::Local;
use rusqlite::Connection;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::database::models::{
    Category, CategoryView, CreateTaskInput, ImportResult, RecurrenceInput, RecurrenceSeries,
    Settings, Task, TaskQuery, UpdateSeriesInput, UpdateTaskInput, WidgetData,
};
use crate::database::{categories, export, series, settings, tasks};
use crate::dates;
use crate::error::{AppError, AppResult};
use crate::tray;
use crate::AppState;

pub const EVENT_DATA_CHANGED: &str = "daymark:data-changed";

fn with_db<T>(
    state: &State<'_, AppState>,
    action: impl FnOnce(&Connection) -> AppResult<T>,
) -> AppResult<T> {
    let conn = state
        .db
        .lock()
        .map_err(|_| AppError::validation("database lock is unavailable"))?;
    action(&conn)
}

fn data_changed(app: &AppHandle) {
    let _ = app.emit(EVENT_DATA_CHANGED, ());
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_categories(state: State<'_, AppState>) -> AppResult<Vec<CategoryView>> {
    with_db(&state, |conn| categories::list_with_counts(conn))
}

#[tauri::command]
pub fn create_category(
    state: State<'_, AppState>,
    app: AppHandle,
    name: String,
    color: String,
) -> AppResult<Category> {
    let created = with_db(&state, |conn| categories::create(conn, &name, &color))?;
    data_changed(&app);
    Ok(created)
}

#[tauri::command]
pub fn update_category(
    state: State<'_, AppState>,
    app: AppHandle,
    id: String,
    name: String,
    color: String,
) -> AppResult<Category> {
    let updated = with_db(&state, |conn| categories::update(conn, &id, &name, &color))?;
    data_changed(&app);
    Ok(updated)
}

#[tauri::command]
pub fn delete_category(
    state: State<'_, AppState>,
    app: AppHandle,
    id: String,
    migrate_to: String,
) -> AppResult<()> {
    with_db(&state, |conn| categories::delete(conn, &id, &migrate_to))?;
    data_changed(&app);
    Ok(())
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_widget_data(
    window: tauri::WebviewWindow,
    state: State<'_, AppState>,
    today: Option<String>,
) -> AppResult<WidgetData> {
    let day = today
        .as_deref()
        .and_then(dates::parse_date)
        .unwrap_or_else(dates::today_local);
    with_db(&state, |conn| {
        if window.label() == "panel" {
            tasks::widget_for_window(conn, day, true)
        } else {
            tasks::widget_data(conn, day)
        }
    })
}

#[tauri::command]
pub fn list_tasks(state: State<'_, AppState>, query: TaskQuery) -> AppResult<Vec<Task>> {
    with_db(&state, |conn| tasks::list(conn, &query))
}

#[tauri::command]
pub fn get_task(state: State<'_, AppState>, id: String) -> AppResult<Option<Task>> {
    with_db(&state, |conn| tasks::get(conn, &id))
}

#[tauri::command]
pub fn create_task(
    state: State<'_, AppState>,
    app: AppHandle,
    input: CreateTaskInput,
) -> AppResult<Task> {
    let created = with_db(&state, |conn| {
        let default = tasks::default_category(conn)?;
        tasks::create(conn, input, &default)
    })?;
    data_changed(&app);
    Ok(created)
}

#[tauri::command]
pub fn update_task(
    state: State<'_, AppState>,
    app: AppHandle,
    input: UpdateTaskInput,
) -> AppResult<Task> {
    let updated = with_db(&state, |conn| tasks::update(conn, input))?;
    data_changed(&app);
    Ok(updated)
}

#[tauri::command]
pub fn set_task_completed(
    state: State<'_, AppState>,
    app: AppHandle,
    id: String,
    completed: bool,
) -> AppResult<Task> {
    let updated = with_db(&state, |conn| tasks::set_completed(conn, &id, completed))?;
    data_changed(&app);
    Ok(updated)
}

#[tauri::command]
pub fn delete_task(state: State<'_, AppState>, app: AppHandle, id: String) -> AppResult<()> {
    with_db(&state, |conn| tasks::delete(conn, &id))?;
    data_changed(&app);
    Ok(())
}

// ---------------------------------------------------------------------------
// Recurring series
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_recurrence_series(state: State<'_, AppState>) -> AppResult<Vec<RecurrenceSeries>> {
    with_db(&state, |conn| series::list(conn))
}

#[tauri::command]
pub fn create_recurrence_series(
    state: State<'_, AppState>,
    app: AppHandle,
    input: RecurrenceInput,
) -> AppResult<RecurrenceSeries> {
    let created = with_db(&state, |conn| series::create(conn, input))?;
    data_changed(&app);
    Ok(created)
}

#[tauri::command]
pub fn update_recurrence_series(
    state: State<'_, AppState>,
    app: AppHandle,
    input: UpdateSeriesInput,
) -> AppResult<RecurrenceSeries> {
    let updated = with_db(&state, |conn| series::update(conn, input))?;
    data_changed(&app);
    Ok(updated)
}

#[tauri::command]
pub fn delete_recurrence_series(
    state: State<'_, AppState>,
    app: AppHandle,
    id: String,
    mode: String,
) -> AppResult<()> {
    with_db(&state, |conn| series::delete(conn, &id, &mode))?;
    data_changed(&app);
    Ok(())
}

#[tauri::command]
pub fn materialize_recurrences(state: State<'_, AppState>, app: AppHandle) -> AppResult<usize> {
    let inserted = with_db(&state, |conn| {
        let today = dates::today_local();
        series::materialize_all(conn, today)
    })?;
    if inserted > 0 {
        data_changed(&app);
    }
    Ok(inserted)
}

// ---------------------------------------------------------------------------
// Settings, windows, and system integration
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> AppResult<Settings> {
    with_db(&state, |conn| settings::get(conn))
}

#[tauri::command]
pub fn save_settings(
    state: State<'_, AppState>,
    app: AppHandle,
    settings: Settings,
) -> AppResult<Settings> {
    let saved = with_db(&state, |conn| settings::save(conn, &settings))?;
    if let Some(window) = app.get_webview_window("widget") {
        let _ = window.set_always_on_top(saved.always_on_top);
    }
    crate::refresh_native_language(&app, &saved.language);
    data_changed(&app);
    Ok(saved)
}

#[tauri::command]
pub fn save_widget_bounds(
    state: State<'_, AppState>,
    width: i64,
    height: i64,
    x: i64,
    y: i64,
) -> AppResult<()> {
    with_db(&state, |conn| {
        settings::save_widget_bounds(conn, width, height, x, y)
    })
}

#[tauri::command]
pub fn show_widget(app: AppHandle) {
    tray::show_widget(&app);
}

#[tauri::command]
pub fn hide_widget(app: AppHandle) {
    tray::hide_widget(&app);
}

#[tauri::command]
pub fn toggle_widget(app: AppHandle) {
    tray::toggle_widget(&app);
}

#[tauri::command]
pub fn show_manager(app: AppHandle, section: Option<String>) {
    tray::show_manager(&app, section.as_deref());
}

#[tauri::command]
pub fn set_always_on_top(app: AppHandle, enabled: bool) -> AppResult<()> {
    if let Some(window) = app.get_webview_window("widget") {
        window
            .set_always_on_top(enabled)
            .map_err(|err| AppError::validation(err.to_string()))?;
    }
    Ok(())
}

/// macOS menu bar panel: the frontend reports its natural content height so
/// the frameless panel can hug its tasks.
#[tauri::command]
pub fn resize_panel(app: AppHandle, height: f64) -> AppResult<()> {
    #[cfg(target_os = "macos")]
    {
        if let Some(panel) = app.get_webview_window("panel") {
            let height = height.clamp(160.0, 560.0);
            panel
                .set_size(tauri::LogicalSize::new(tray::PANEL_WIDTH, height))
                .map_err(|err| AppError::validation(err.to_string()))?;
        }
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (app, height);
    Ok(())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

// ---------------------------------------------------------------------------
// Data safety
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn get_database_path(state: State<'_, AppState>) -> String {
    state.db_path.to_string_lossy().to_string()
}

#[tauri::command]
pub fn export_data(state: State<'_, AppState>, path: String) -> AppResult<String> {
    let json = with_db(&state, |conn| export::to_json(conn))?;
    let target = PathBuf::from(&path);
    ensure_parent(&target)?;
    std::fs::write(&target, json)?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn import_data(
    state: State<'_, AppState>,
    app: AppHandle,
    path: String,
    mode: String,
) -> AppResult<ImportResult> {
    let content = std::fs::read_to_string(&path)?;
    let result = with_db(&state, |conn| {
        let backup_path = default_backup_path(&state.db_path)?;
        vacuum_into(conn, &backup_path)?;
        let counts = export::import_json(conn, &content, &mode)?;
        Ok(ImportResult {
            mode: mode.clone(),
            categories: counts.categories,
            tasks: counts.tasks,
            series: counts.series,
            backup_path: Some(backup_path.to_string_lossy().to_string()),
        })
    })?;
    data_changed(&app);
    Ok(result)
}

#[tauri::command]
pub fn backup_database(state: State<'_, AppState>, path: Option<String>) -> AppResult<String> {
    with_db(&state, |conn| {
        let target = match path {
            Some(path) => PathBuf::from(path),
            None => default_backup_path(&state.db_path)?,
        };
        ensure_parent(&target)?;
        if target.exists() {
            std::fs::remove_file(&target)?;
        }
        vacuum_into(conn, &target)?;
        Ok(target.to_string_lossy().to_string())
    })
}

fn default_backup_path(db_path: &Path) -> AppResult<PathBuf> {
    let dir = db_path
        .parent()
        .map(|parent| parent.join("backups"))
        .unwrap_or_else(|| PathBuf::from("backups"));
    std::fs::create_dir_all(&dir)?;
    let stem = format!("daymark-backup-{}", Local::now().format("%Y%m%d-%H%M%S"));
    let mut candidate = dir.join(format!("{stem}.db"));
    let mut counter = 1;
    while candidate.exists() {
        candidate = dir.join(format!("{stem}-{counter}.db"));
        counter += 1;
    }
    Ok(candidate)
}

fn vacuum_into(conn: &Connection, target: &Path) -> AppResult<()> {
    let escaped = target.to_string_lossy().replace('\'', "''");
    conn.execute_batch(&format!("VACUUM INTO '{escaped}'"))?;
    Ok(())
}

fn ensure_parent(path: &Path) -> AppResult<()> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent)?;
        }
    }
    Ok(())
}
