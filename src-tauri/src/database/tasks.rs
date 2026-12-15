use std::collections::BTreeMap;

use chrono::NaiveDate;
use rusqlite::{params, params_from_iter, types::Value, Connection, OptionalExtension};
use uuid::Uuid;

use crate::dates::{self, parse_date};
use crate::error::{AppError, AppResult};

use super::models::{
    CreateTaskInput, Task, TaskQuery, TaskStatus, UpcomingGroup, UpdateTaskInput, WidgetData,
};
use super::{map_task, TASK_ORDER, TASK_SELECT};

pub fn get(conn: &Connection, id: &str) -> AppResult<Option<Task>> {
    let sql = format!("{TASK_SELECT} WHERE t.id = ?1");
    let mut stmt = conn.prepare(&sql)?;
    let task = stmt.query_row(params![id], |row| map_task(row)).optional()?;
    Ok(task)
}

pub fn list(conn: &Connection, query: &TaskQuery) -> AppResult<Vec<Task>> {
    let mut sql = String::from(TASK_SELECT);
    let mut clauses: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    if !query.include_completed {
        clauses.push("t.status = 'pending'".into());
    }
    if let Some(status) = query.status {
        clauses.push("t.status = ?".into());
        values.push(Value::Text(status.as_str().into()));
    }
    if let Some(category_id) = query.category_id.as_deref() {
        clauses.push("t.category_id = ?".into());
        values.push(Value::Text(category_id.to_string()));
    }
    if let Some(series_id) = query.series_id.as_deref() {
        clauses.push("t.recurrence_series_id = ?".into());
        values.push(Value::Text(series_id.to_string()));
    }
    if let Some(search) = query.search.as_deref() {
        let term = format!("%{}%", search.trim());
        clauses.push("(t.title LIKE ? OR t.description LIKE ?)".into());
        values.push(Value::Text(term.clone()));
        values.push(Value::Text(term));
    }
    if let Some(from) = query.from_date.as_deref() {
        clauses.push("t.due_date >= ?".into());
        values.push(Value::Text(from.to_string()));
    }
    if let Some(to) = query.to_date.as_deref() {
        clauses.push("t.due_date <= ?".into());
        values.push(Value::Text(to.to_string()));
    }

    if !clauses.is_empty() {
        sql.push_str(" WHERE ");
        sql.push_str(&clauses.join(" AND "));
    }
    if query.order_by_due {
        sql.push_str(
            " ORDER BY t.due_date ASC,
              CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END ASC,
              CASE WHEN t.due_time IS NULL THEN 1 ELSE 0 END ASC,
              t.due_time ASC, t.created_at ASC",
        );
    } else {
        sql.push_str(TASK_ORDER);
    }

    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params_from_iter(values.iter()), |row| map_task(row))?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn create(conn: &Connection, input: CreateTaskInput, default_category: &str) -> AppResult<Task> {
    let title = validate_title(&input.title)?;
    let due_date = input
        .due_date
        .clone()
        .unwrap_or_else(dates::today_string);
    validate_date(&due_date, "due date")?;
    if let Some(start) = input.start_date.as_deref() {
        validate_date(start, "start date")?;
    }
    if let Some(time) = input.due_time.as_deref() {
        validate_time(time)?;
    }
    let category_id = input
        .category_id
        .clone()
        .unwrap_or_else(|| default_category.to_string());
    ensure_category(conn, &category_id)?;
    let priority = input.priority.unwrap_or_default();

    let id = Uuid::new_v4().to_string();
    let now = dates::utc_now_iso();
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "INSERT INTO tasks
         (id, title, description, due_date, start_date, due_time, category_id, priority,
          status, completed_at, created_at, updated_at, recurrence_series_id,
          recurrence_instance_date)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'pending', NULL, ?9, ?9, NULL, NULL)",
        params![
            id,
            title,
            input.description.unwrap_or_default().trim().to_string(),
            due_date,
            input.start_date,
            input.due_time,
            category_id,
            priority.as_str(),
            now
        ],
    )?;
    tx.commit()?;
    get(conn, &id)?.ok_or_else(|| AppError::validation("task was not created"))
}

pub fn update(conn: &Connection, input: UpdateTaskInput) -> AppResult<Task> {
    let title = validate_title(&input.title)?;
    validate_date(&input.due_date, "due date")?;
    if let Some(start) = input.start_date.as_deref() {
        validate_date(start, "start date")?;
    }
    if let Some(time) = input.due_time.as_deref() {
        validate_time(time)?;
    }
    ensure_category(conn, &input.category_id)?;

    let existing = get(conn, &input.id)?
        .ok_or_else(|| AppError::validation("task not found"))?;
    let priority = input.priority.unwrap_or(existing.priority);

    let now = dates::utc_now_iso();
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "UPDATE tasks SET title = ?1, description = ?2, due_date = ?3, start_date = ?4,
            due_time = ?5, category_id = ?6, priority = ?7, updated_at = ?8
         WHERE id = ?9",
        params![
            title,
            input.description.unwrap_or_default().trim().to_string(),
            input.due_date,
            input.start_date,
            input.due_time,
            input.category_id,
            priority.as_str(),
            now,
            input.id
        ],
    )?;
    tx.commit()?;
    get(conn, &input.id)?.ok_or_else(|| AppError::validation("task not found"))
}

pub fn set_completed(conn: &Connection, id: &str, completed: bool) -> AppResult<Task> {
    let now = dates::utc_now_iso();
    let tx = conn.unchecked_transaction()?;
    let changed = if completed {
        tx.execute(
            "UPDATE tasks SET status = 'completed', completed_at = ?1, updated_at = ?1 WHERE id = ?2",
            params![now, id],
        )?
    } else {
        tx.execute(
            "UPDATE tasks SET status = 'pending', completed_at = NULL, updated_at = ?1 WHERE id = ?2",
            params![now, id],
        )?
    };
    if changed == 0 {
        return Err(AppError::validation("task not found"));
    }
    tx.commit()?;
    get(conn, id)?.ok_or_else(|| AppError::validation("task not found"))
}

pub fn delete(conn: &Connection, id: &str) -> AppResult<()> {
    let task = get(conn, id)?.ok_or_else(|| AppError::validation("task not found"))?;
    let tx = conn.unchecked_transaction()?;
    if let (Some(series_id), Some(instance_date)) = (
        task.recurrence_series_id.as_deref(),
        task.recurrence_instance_date.as_deref(),
    ) {
        // Remember the deletion so materialization never resurrects this instance.
        tx.execute(
            "INSERT OR IGNORE INTO recurrence_exceptions (series_id, instance_date, created_at)
             VALUES (?1, ?2, ?3)",
            params![series_id, instance_date, dates::utc_now_iso()],
        )?;
    }
    tx.execute("DELETE FROM tasks WHERE id = ?1", params![id])?;
    tx.commit()?;
    Ok(())
}

pub fn widget_data(conn: &Connection, today: NaiveDate) -> AppResult<WidgetData> {
    let today_str = dates::format_date(today);
    let tomorrow = dates::add_days(today, 1);
    let day_after = dates::add_days(today, 2);

    let today_tasks = query_for_date(conn, &today_str)?;
    let overdue_tasks = query_overdue(conn, &today_str)?;
    let has_today_plans = !today_tasks.is_empty();

    let mut upcoming_groups = Vec::new();
    if !has_today_plans {
        let mut grouped: BTreeMap<String, Vec<Task>> = BTreeMap::new();
        for task in query_for_dates(conn, &tomorrow, &day_after)? {
            grouped.entry(task.due_date.clone()).or_default().push(task);
        }
        for (date, tasks) in grouped {
            upcoming_groups.push(UpcomingGroup {
                date,
                count: tasks.len() as i64,
                tasks,
            });
        }
    }

    let today_completed = today_tasks
        .iter()
        .filter(|task| task.status == TaskStatus::Completed)
        .count() as i64;

    Ok(WidgetData {
        today: today_str,
        has_today_plans,
        today_total: today_tasks.len() as i64,
        today_completed,
        today_tasks,
        overdue_tasks,
        show_upcoming: !has_today_plans && !upcoming_groups.is_empty(),
        upcoming_groups,
    })
}

pub fn query_for_date(conn: &Connection, date: &str) -> AppResult<Vec<Task>> {
    let sql = format!("{TASK_SELECT} WHERE t.due_date = ?1 {TASK_ORDER}");
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params![date], |row| map_task(row))?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn query_overdue(conn: &Connection, today: &str) -> AppResult<Vec<Task>> {
    let sql = format!(
        "{TASK_SELECT}
         WHERE t.due_date < ?1 AND t.status = 'pending'
         ORDER BY t.due_date ASC,
           CASE WHEN t.due_time IS NULL THEN 1 ELSE 0 END ASC,
           t.due_time ASC, t.created_at ASC"
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(params![today], |row| map_task(row))?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

fn query_for_dates(
    conn: &Connection,
    from: &NaiveDate,
    to: &NaiveDate,
) -> AppResult<Vec<Task>> {
    let sql = format!(
        "{TASK_SELECT}
         WHERE t.due_date IN (?1, ?2)
         ORDER BY t.due_date ASC,
           CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END ASC,
           CASE WHEN t.due_time IS NULL THEN 1 ELSE 0 END ASC,
           t.due_time ASC, t.created_at ASC"
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(
        params![dates::format_date(*from), dates::format_date(*to)],
        |row| map_task(row),
    )?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn validate_title(title: &str) -> AppResult<String> {
    let title = title.trim();
    if title.is_empty() {
        return Err(AppError::validation("task title cannot be empty"));
    }
    if title.chars().count() > 500 {
        return Err(AppError::validation(
            "task title must be 500 characters or fewer",
        ));
    }
    Ok(title.to_string())
}

pub fn validate_date(value: &str, field: &str) -> AppResult<()> {
    if parse_date(value).is_none() {
        return Err(AppError::validation(format!(
            "{field} must be a valid date (YYYY-MM-DD)"
        )));
    }
    Ok(())
}

pub fn validate_time(value: &str) -> AppResult<()> {
    if dates::parse_time(value).is_none() {
        return Err(AppError::validation(
            "time must use the HH:MM 24-hour format",
        ));
    }
    Ok(())
}

pub fn ensure_category(conn: &Connection, category_id: &str) -> AppResult<()> {
    let exists: Option<String> = conn
        .query_row(
            "SELECT id FROM categories WHERE id = ?1",
            params![category_id],
            |row| row.get(0),
        )
        .optional()?;
    if exists.is_none() {
        return Err(AppError::validation("category not found"));
    }
    Ok(())
}

pub fn default_category(conn: &Connection) -> AppResult<String> {
    let value: Option<String> = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'default_category_id'",
            [],
            |row| row.get(0),
        )
        .optional()?;
    if let Some(value) = value {
        if ensure_category(conn, &value).is_ok() {
            return Ok(value);
        }
    }
    Ok("cat-inbox".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::{open_in_memory, Priority};

    fn date(offset: i64) -> String {
        dates::format_date(dates::add_days(dates::today_local(), offset))
    }

    fn add(conn: &Connection, title: &str, due: &str) -> Task {
        create(
            conn,
            CreateTaskInput {
                title: title.into(),
                description: None,
                due_date: Some(due.into()),
                start_date: None,
                due_time: None,
                category_id: Some("cat-inbox".into()),
                priority: Some(Priority::Medium),
            },
            "cat-inbox",
        )
        .unwrap()
    }

    #[test]
    fn today_with_completed_tasks_still_counts_as_planned() {
        let conn = open_in_memory().unwrap();
        let today = dates::today_local();
        let task = add(&conn, "Finished", &dates::format_date(today));
        set_completed(&conn, &task.id, true).unwrap();

        let data = widget_data(&conn, today).unwrap();
        assert!(data.has_today_plans);
        assert_eq!(data.today_total, 1);
        assert_eq!(data.today_completed, 1);
        assert!(data.upcoming_groups.is_empty());
        assert!(!data.show_upcoming);
    }

    #[test]
    fn empty_today_shows_tomorrow_and_day_after() {
        let conn = open_in_memory().unwrap();
        let today = dates::today_local();
        add(&conn, "Tomorrow", &date(1));
        add(&conn, "Day after", &date(2));
        add(&conn, "Later", &date(5));

        let data = widget_data(&conn, today).unwrap();
        assert!(!data.has_today_plans);
        assert!(data.show_upcoming);
        assert_eq!(data.upcoming_groups.len(), 2);
        assert_eq!(data.upcoming_groups[0].date, date(1));
        assert_eq!(data.upcoming_groups[1].date, date(2));
        assert_eq!(data.upcoming_groups[0].count, 1);
    }

    #[test]
    fn overdue_is_independent_of_today_emptiness() {
        let conn = open_in_memory().unwrap();
        let today = dates::today_local();
        add(&conn, "Late", &date(-3));
        add(&conn, "Late too", &date(-1));

        let data = widget_data(&conn, today).unwrap();
        assert!(data.overdue_tasks.len() == 2);
        // Oldest due date first.
        assert_eq!(data.overdue_tasks[0].due_date, date(-3));
        assert!(!data.show_upcoming);
    }

    #[test]
    fn completed_overdue_task_disappears_from_overdue() {
        let conn = open_in_memory().unwrap();
        let today = dates::today_local();
        let task = add(&conn, "Late", &date(-2));
        set_completed(&conn, &task.id, true).unwrap();

        let data = widget_data(&conn, today).unwrap();
        assert!(data.overdue_tasks.is_empty());
    }

    #[test]
    fn today_tasks_sort_pending_first_then_by_time() {
        let conn = open_in_memory().unwrap();
        let today = dates::format_date(dates::today_local());
        add(&conn, "No time", &today);
        let timed = add(&conn, "At nine", &today);
        update(
            &conn,
            UpdateTaskInput {
                id: timed.id,
                title: timed.title,
                description: None,
                due_date: today.clone(),
                start_date: None,
                due_time: Some("09:00".into()),
                category_id: "cat-inbox".into(),
                priority: None,
            },
        )
        .unwrap();

        let data = widget_data(&conn, dates::today_local()).unwrap();
        assert_eq!(data.today_tasks[0].title, "At nine");
        assert_eq!(data.today_tasks[1].title, "No time");
    }

    #[test]
    fn crossing_midnight_moves_unfinished_today_into_overdue() {
        let conn = open_in_memory().unwrap();
        let today = dates::today_local();
        let due = dates::format_date(today);
        let task = add(&conn, "Night task", &due);

        let before = widget_data(&conn, today).unwrap();
        assert_eq!(before.today_tasks.len(), 1);
        assert!(before.overdue_tasks.is_empty());

        let tomorrow = dates::add_days(today, 1);
        let after = widget_data(&conn, tomorrow).unwrap();
        assert!(after.today_tasks.is_empty());
        assert!(after.overdue_tasks.iter().any(|item| item.id == task.id));
        // The original due date is preserved; it is not rewritten to today.
        assert_eq!(after.overdue_tasks[0].due_date, due);
    }

    #[test]
    fn deleting_a_task_is_permanent() {
        let conn = open_in_memory().unwrap();
        let today = dates::today_local();
        let task = add(&conn, "Delete me", &date(0));
        delete(&conn, &task.id).unwrap();
        assert!(get(&conn, &task.id).unwrap().is_none());
        assert!(widget_data(&conn, today).unwrap().today_tasks.is_empty());
    }

    #[test]
    fn new_task_defaults_to_today_and_medium_priority() {
        let conn = open_in_memory().unwrap();
        let task = create(
            &conn,
            CreateTaskInput {
                title: "  Defaults  ".into(),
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
        assert_eq!(task.title, "Defaults");
        assert_eq!(task.due_date, dates::today_string());
        assert_eq!(task.priority, Priority::Medium);
        assert_eq!(task.category_id, "cat-inbox");
    }
}
