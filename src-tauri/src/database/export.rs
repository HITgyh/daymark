use std::collections::HashSet;

use rusqlite::{params, Connection};

use crate::dates;
use crate::error::{AppError, AppResult};

use super::models::{Category, ExportBundle, RecurrenceSeries, Task, TaskQuery};
use super::{categories, ensure_defaults, series, settings, tasks};

pub const EXPORT_VERSION: u32 = 3;

pub struct ImportCounts {
    pub categories: usize,
    pub tasks: usize,
    pub series: usize,
}

pub fn export_bundle(conn: &Connection) -> AppResult<ExportBundle> {
    Ok(ExportBundle {
        version: EXPORT_VERSION,
        exported_at: dates::utc_now_iso(),
        categories: categories::list(conn)?,
        tasks: tasks::list(
            conn,
            &TaskQuery {
                include_completed: true,
                order_by_due: true,
                ..Default::default()
            },
        )?,
        series: series::list(conn)?,
        settings: settings::raw_map(conn)?,
    })
}

pub fn to_json(conn: &Connection) -> AppResult<String> {
    Ok(serde_json::to_string_pretty(&export_bundle(conn)?)?)
}

pub fn import_json(conn: &Connection, json: &str, mode: &str) -> AppResult<ImportCounts> {
    if mode != "replace" && mode != "merge" {
        return Err(AppError::validation("import mode must be replace or merge"));
    }
    let bundle: ExportBundle = serde_json::from_str(json)
        .map_err(|err| AppError::validation(format!("invalid backup file: {err}")))?;
    validate(conn, &bundle, mode)?;

    let counts = ImportCounts {
        categories: bundle.categories.len(),
        tasks: bundle.tasks.len(),
        series: bundle.series.len(),
    };

    let tx = conn.unchecked_transaction()?;
    if mode == "replace" {
        tx.execute_batch(
            "DELETE FROM tasks;
             DELETE FROM recurrence_exceptions;
             DELETE FROM recurrence_series;
             DELETE FROM categories;
             DELETE FROM settings;",
        )?;
    }
    for category in &bundle.categories {
        insert_category(&tx, category, mode)?;
    }
    // Imported categories may be a subset; make sure Inbox still exists
    // without overwriting anything the backup brought along.
    ensure_defaults(&tx)?;
    for item in &bundle.series {
        insert_series(&tx, item, mode)?;
    }
    for task in &bundle.tasks {
        insert_task(&tx, task, mode)?;
    }
    for (key, value) in &bundle.settings {
        if key == "notifications_enabled" {
            continue;
        }
        if mode == "replace" {
            settings::set_value(&tx, key, value)?;
        } else {
            tx.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?1, ?2)",
                params![key, value],
            )?;
        }
    }
    // Drop settings keys from older backups that no longer exist in Daymark.
    tx.execute(
        "DELETE FROM settings WHERE key = 'notifications_enabled'",
        [],
    )?;

    // Fill any instances added by series since the export. This runs inside the
    // import transaction, so it must not open a nested transaction itself.
    let imported_series = series::list(&tx)?;
    for item in imported_series.iter().filter(|item| item.is_active) {
        series::materialize_series(&tx, item, dates::today_local())?;
    }
    ensure_defaults(&tx)?;
    tx.commit()?;
    Ok(counts)
}

fn validate(conn: &Connection, bundle: &ExportBundle, mode: &str) -> AppResult<()> {
    if bundle.version > EXPORT_VERSION {
        return Err(AppError::validation(
            "this backup was created by a newer version of Daymark",
        ));
    }
    let mut category_ids = HashSet::new();
    let mut category_names = HashSet::new();
    for category in &bundle.categories {
        if category.id.trim().is_empty() || category.name.trim().is_empty() {
            return Err(AppError::validation("backup contains an invalid category"));
        }
        let color = category.color.trim();
        if color.len() != 7
            || !color.starts_with('#')
            || !color[1..].chars().all(|c| c.is_ascii_hexdigit())
        {
            return Err(AppError::validation(
                "backup contains an invalid category color",
            ));
        }
        if !category_ids.insert(category.id.clone()) {
            return Err(AppError::validation(
                "backup contains duplicate category ids",
            ));
        }
        if !category_names.insert(category.name.to_lowercase()) {
            return Err(AppError::validation(
                "backup contains duplicate category names",
            ));
        }
    }

    let mut series_ids = HashSet::new();
    for item in &bundle.series {
        if !series_ids.insert(item.id.clone()) {
            return Err(AppError::validation("backup contains duplicate series ids"));
        }
        if dates::parse_date(&item.start_date).is_none() {
            return Err(AppError::validation(
                "backup contains an invalid series date",
            ));
        }
        if let Some(end) = item.end_date.as_deref() {
            if dates::parse_date(end).is_none() {
                return Err(AppError::validation(
                    "backup contains an invalid series date",
                ));
            }
        }
        category_ref(conn, &category_ids, &item.category_id, mode)?;
    }

    let mut task_ids = HashSet::new();
    let mut instance_keys = HashSet::new();
    for task in &bundle.tasks {
        if !task_ids.insert(task.id.clone()) {
            return Err(AppError::validation("backup contains duplicate task ids"));
        }
        if task.title.trim().is_empty()
            || match &task.due_date {
                Some(date) => dates::parse_date(date).is_none(),
                None => {
                    bundle.version < 3
                        || task.due_time.is_some()
                        || task.recurrence_series_id.is_some()
                }
            }
        {
            return Err(AppError::validation("backup contains an invalid task"));
        }
        if let Some(time) = task.due_time.as_deref() {
            if dates::parse_time(time).is_none() {
                return Err(AppError::validation("backup contains an invalid task time"));
            }
        }
        if let Some(start) = task.start_date.as_deref() {
            if dates::parse_date(start).is_none() {
                return Err(AppError::validation("backup contains an invalid task date"));
            }
        }
        category_ref(conn, &category_ids, &task.category_id, mode)?;
        if let Some(series_id) = task.recurrence_series_id.as_deref() {
            if !series_ids.contains(series_id) {
                let exists: bool = if mode == "merge" {
                    conn.query_row(
                        "SELECT EXISTS(SELECT 1 FROM recurrence_series WHERE id = ?1)",
                        params![series_id],
                        |row| row.get(0),
                    )?
                } else {
                    false
                };
                if !exists {
                    return Err(AppError::validation(
                        "backup contains a task that references a missing series",
                    ));
                }
            }
            if let Some(instance_date) = task.recurrence_instance_date.as_deref() {
                if dates::parse_date(instance_date).is_none() {
                    return Err(AppError::validation(
                        "backup contains an invalid recurrence instance date",
                    ));
                }
                let key = format!("{series_id}|{instance_date}");
                if !instance_keys.insert(key) {
                    return Err(AppError::validation(
                        "backup contains duplicate recurrence instances",
                    ));
                }
            }
        }
    }
    Ok(())
}

fn category_ref(
    conn: &Connection,
    bundle_categories: &HashSet<String>,
    category_id: &str,
    mode: &str,
) -> AppResult<()> {
    if bundle_categories.contains(category_id) {
        return Ok(());
    }
    if mode == "merge"
        && conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM categories WHERE id = ?1)",
            params![category_id],
            |row| row.get::<_, bool>(0),
        )?
    {
        return Ok(());
    }
    Err(AppError::validation(
        "backup references a category that is not included",
    ))
}

fn insert_category(conn: &Connection, category: &Category, mode: &str) -> AppResult<()> {
    let sql = if mode == "merge" {
        "INSERT INTO categories (id, name, color, is_default, sort_order, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, color = excluded.color,
           is_default = excluded.is_default, sort_order = excluded.sort_order"
    } else {
        "INSERT INTO categories (id, name, color, is_default, sort_order, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
    };
    conn.execute(
        sql,
        params![
            category.id,
            category.name,
            category.color,
            category.is_default as i64,
            category.sort_order,
            category.created_at
        ],
    )?;
    Ok(())
}

fn insert_series(conn: &Connection, item: &RecurrenceSeries, mode: &str) -> AppResult<()> {
    let sql = if mode == "merge" {
        "INSERT INTO recurrence_series
         (id, title, description, category_id, priority, recurrence_type, interval,
          weekdays, day_of_month, start_date, end_date, due_time, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
         ON CONFLICT(id) DO UPDATE SET title = excluded.title,
           description = excluded.description, category_id = excluded.category_id,
           priority = excluded.priority, recurrence_type = excluded.recurrence_type,
           interval = excluded.interval, weekdays = excluded.weekdays,
           day_of_month = excluded.day_of_month, start_date = excluded.start_date,
           end_date = excluded.end_date, due_time = excluded.due_time,
           is_active = excluded.is_active, updated_at = excluded.updated_at"
    } else {
        "INSERT INTO recurrence_series
         (id, title, description, category_id, priority, recurrence_type, interval,
          weekdays, day_of_month, start_date, end_date, due_time, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)"
    };
    conn.execute(
        sql,
        params![
            item.id,
            item.title,
            item.description,
            item.category_id,
            item.priority.as_str(),
            item.recurrence_type.as_str(),
            item.interval,
            super::encode_weekdays(&item.weekdays),
            item.day_of_month,
            item.start_date,
            item.end_date,
            item.due_time,
            item.is_active as i64,
            item.created_at,
            item.updated_at
        ],
    )?;
    Ok(())
}

fn insert_task(conn: &Connection, task: &Task, mode: &str) -> AppResult<()> {
    let sql = if mode == "merge" {
        "INSERT INTO tasks
         (id, title, description, due_date, start_date, due_time, category_id, priority,
          status, completed_at, created_at, updated_at, recurrence_series_id,
          recurrence_instance_date)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
         ON CONFLICT(id) DO UPDATE SET title = excluded.title,
           description = excluded.description, due_date = excluded.due_date,
           start_date = excluded.start_date, due_time = excluded.due_time,
           category_id = excluded.category_id, priority = excluded.priority,
           status = excluded.status, completed_at = excluded.completed_at,
           updated_at = excluded.updated_at,
           recurrence_series_id = excluded.recurrence_series_id,
           recurrence_instance_date = excluded.recurrence_instance_date"
    } else {
        "INSERT INTO tasks
         (id, title, description, due_date, start_date, due_time, category_id, priority,
          status, completed_at, created_at, updated_at, recurrence_series_id,
          recurrence_instance_date)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)"
    };
    conn.execute(
        sql,
        params![
            task.id,
            task.title,
            task.description,
            task.due_date,
            task.start_date,
            task.due_time,
            task.category_id,
            task.priority.as_str(),
            task.status.as_str(),
            task.completed_at,
            task.created_at,
            task.updated_at,
            task.recurrence_series_id,
            task.recurrence_instance_date
        ],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::models::CreateTaskInput;
    use crate::database::open_in_memory;

    #[test]
    fn export_import_roundtrip_restores_everything() {
        let source = open_in_memory().unwrap();
        let task = tasks::create(
            &source,
            CreateTaskInput {
                title: "Buy milk".into(),
                description: Some("Two bottles".into()),
                due_date: Some("2026-04-01".into()),
                start_date: None,
                due_time: Some("18:30".into()),
                category_id: Some("cat-personal".into()),
                priority: None,
            },
            "cat-inbox",
        )
        .unwrap();
        let json = to_json(&source).unwrap();
        assert!(!json.contains("reminders"));

        let target = open_in_memory().unwrap();
        let counts = import_json(&target, &json, "replace").unwrap();
        assert!(counts.tasks >= 1);
        let restored = tasks::get(&target, &task.id).unwrap().unwrap();
        assert_eq!(restored.title, "Buy milk");
        assert_eq!(restored.due_time.as_deref(), Some("18:30"));
        let categories = categories::list(&target).unwrap();
        assert_eq!(categories.len(), 5);
    }

    #[test]
    fn broken_backup_is_rejected_without_touching_data() {
        let conn = open_in_memory().unwrap();
        let task = tasks::create(
            &conn,
            CreateTaskInput {
                title: "Keep me".into(),
                description: None,
                due_date: None,
                start_date: None,
                due_time: None,
                category_id: None,
                priority: None,
            },
            "cat-inbox",
        )
        .unwrap();

        let broken = r#"{
          "version": 2,
          "exportedAt": "2026-01-01T00:00:00Z",
          "categories": [],
          "tasks": [{
            "id": "broken", "title": "No category", "description": "",
            "dueDate": "2026-01-01", "startDate": null, "dueTime": null,
            "categoryId": "missing", "priority": "medium", "status": "pending",
            "completedAt": null, "createdAt": "2026-01-01T00:00:00Z",
            "updatedAt": "2026-01-01T00:00:00Z",
            "recurrenceSeriesId": null, "recurrenceInstanceDate": null
          }],
          "series": [], "settings": {}
        }"#;
        assert!(import_json(&conn, broken, "replace").is_err());
        assert!(tasks::get(&conn, &task.id).unwrap().is_some());
    }

    #[test]
    fn old_backups_with_reminders_still_import() {
        let conn = open_in_memory().unwrap();
        let legacy = r##"{
          "version": 1,
          "exportedAt": "2026-01-01T00:00:00Z",
          "categories": [
            {"id": "cat-inbox", "name": "Inbox", "color": "#7A8494", "isDefault": true,
             "sortOrder": 0, "createdAt": "2026-01-01T00:00:00Z"}
          ],
          "tasks": [{
            "id": "legacy-task", "title": "Old task", "description": "",
            "dueDate": "2026-01-02", "startDate": null, "dueTime": null,
            "categoryId": "cat-inbox", "priority": "medium", "status": "pending",
            "completedAt": null, "createdAt": "2026-01-01T00:00:00Z",
            "updatedAt": "2026-01-01T00:00:00Z",
            "recurrenceSeriesId": null, "recurrenceInstanceDate": null,
            "reminder": {"id": "r1", "taskId": "legacy-task", "remindAt": "2026-01-02T01:00:00Z",
              "offsetMinutes": 0, "status": "pending", "triggeredAt": null,
              "createdAt": "2026-01-01T00:00:00Z"}
          }],
          "series": [],
          "reminders": [{"id": "r1", "taskId": "legacy-task", "remindAt": "2026-01-02T01:00:00Z",
            "offsetMinutes": 0, "status": "pending", "triggeredAt": null,
            "createdAt": "2026-01-01T00:00:00Z"}],
          "settings": {"theme": "light", "notifications_enabled": "true"}
        }"##;
        let counts = import_json(&conn, legacy, "replace").unwrap();
        assert_eq!(counts.tasks, 1);
        assert!(tasks::get(&conn, "legacy-task").unwrap().is_some());
        let stale: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM settings WHERE key = 'notifications_enabled'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(stale, 0);
    }

    #[test]
    fn import_with_a_series_materializes_instances() {
        let source = open_in_memory().unwrap();
        let today = dates::today_string();
        series::create(
            &source,
            crate::database::models::RecurrenceInput {
                title: "Daily standup".into(),
                description: None,
                category_id: "cat-work".into(),
                priority: None,
                recurrence_type: crate::database::models::RecurrenceType::Daily,
                interval: Some(1),
                weekdays: None,
                day_of_month: None,
                start_date: today,
                end_date: None,
                due_time: Some("09:00".into()),
            },
        )
        .unwrap();
        let json = to_json(&source).unwrap();

        let target = open_in_memory().unwrap();
        let counts = import_json(&target, &json, "replace").unwrap();
        assert_eq!(counts.series, 1);
        let series_id = series::list(&target).unwrap()[0].id.clone();
        let restored = tasks::list(
            &target,
            &TaskQuery {
                series_id: Some(series_id),
                include_completed: true,
                order_by_due: true,
                ..Default::default()
            },
        )
        .unwrap();
        assert!(!restored.is_empty());
    }

    #[test]
    fn merge_keeps_existing_settings() {
        let source = open_in_memory().unwrap();
        let mut settings = settings::get(&source).unwrap();
        settings.theme = "dark".into();
        settings::save(&source, &settings).unwrap();
        let json = to_json(&source).unwrap();

        let target = open_in_memory().unwrap();
        import_json(&target, &json, "merge").unwrap();
        // Merge imports missing keys only; the target keeps its own theme.
        assert_eq!(settings::get(&target).unwrap().theme, "system");
    }
}
