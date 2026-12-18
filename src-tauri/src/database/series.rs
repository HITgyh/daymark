use std::collections::HashSet;

use chrono::NaiveDate;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::dates;
use crate::error::{AppError, AppResult};
use crate::recurrence::{self, RecurrenceRule};

use super::models::{
    Priority, RecurrenceInput, RecurrenceSeries, RecurrenceType, UpdateSeriesInput,
};
use super::{map_series, tasks};

const HORIZON_DAYS: i64 = 30;

pub fn list(conn: &Connection) -> AppResult<Vec<RecurrenceSeries>> {
    let mut stmt = conn.prepare(
        "SELECT id, title, description, category_id, priority, recurrence_type, interval,
                weekdays, day_of_month, start_date, end_date, due_time, is_active,
                created_at, updated_at
         FROM recurrence_series ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |row| map_series(row))?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn get(conn: &Connection, id: &str) -> AppResult<Option<RecurrenceSeries>> {
    let mut stmt = conn.prepare(
        "SELECT id, title, description, category_id, priority, recurrence_type, interval,
                weekdays, day_of_month, start_date, end_date, due_time, is_active,
                created_at, updated_at
         FROM recurrence_series WHERE id = ?1",
    )?;
    let series = stmt
        .query_row(params![id], |row| map_series(row))
        .optional()?;
    Ok(series)
}

pub fn create(conn: &Connection, input: RecurrenceInput) -> AppResult<RecurrenceSeries> {
    create_at(conn, input, dates::today_local())
}

pub fn create_at(
    conn: &Connection,
    input: RecurrenceInput,
    today: NaiveDate,
) -> AppResult<RecurrenceSeries> {
    let normalized = normalize(conn, &input)?;
    let id = Uuid::new_v4().to_string();
    let now = dates::utc_now_iso();
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "INSERT INTO recurrence_series
         (id, title, description, category_id, priority, recurrence_type, interval,
          weekdays, day_of_month, start_date, end_date, due_time, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 1, ?13, ?13)",
        params![
            id,
            normalized.title,
            normalized.description,
            normalized.category_id,
            normalized.priority.as_str(),
            normalized.recurrence_type.as_str(),
            normalized.interval,
            super::encode_weekdays(&normalized.weekdays),
            normalized.day_of_month,
            normalized.start_date,
            normalized.end_date,
            normalized.due_time,
            now
        ],
    )?;
    let series = get(&tx, &id)?.ok_or_else(|| AppError::validation("series was not created"))?;
    materialize_series(&tx, &series, today)?;
    tx.commit()?;
    get(conn, &id)?.ok_or_else(|| AppError::validation("series was not created"))
}

pub fn update(conn: &Connection, input: UpdateSeriesInput) -> AppResult<RecurrenceSeries> {
    update_at(conn, input, dates::today_local())
}

pub fn update_at(
    conn: &Connection,
    input: UpdateSeriesInput,
    today: NaiveDate,
) -> AppResult<RecurrenceSeries> {
    if get(conn, &input.id)?.is_none() {
        return Err(AppError::validation("recurring series not found"));
    }
    let normalized = normalize(conn, &input.input)?;
    let now = dates::utc_now_iso();
    let today_str = dates::format_date(today);
    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "UPDATE recurrence_series SET title = ?1, description = ?2, category_id = ?3,
            priority = ?4, recurrence_type = ?5, interval = ?6, weekdays = ?7,
            day_of_month = ?8, start_date = ?9, end_date = ?10, due_time = ?11,
            updated_at = ?12
         WHERE id = ?13",
        params![
            normalized.title,
            normalized.description,
            normalized.category_id,
            normalized.priority.as_str(),
            normalized.recurrence_type.as_str(),
            normalized.interval,
            super::encode_weekdays(&normalized.weekdays),
            normalized.day_of_month,
            normalized.start_date,
            normalized.end_date,
            normalized.due_time,
            now,
            input.id
        ],
    )?;

    // Keep today's pending instance in sync with the new series metadata.
    tx.execute(
        "UPDATE tasks SET title = ?1, description = ?2, category_id = ?3, priority = ?4,
            due_time = ?5, updated_at = ?6
         WHERE recurrence_series_id = ?7 AND status = 'pending' AND due_date = ?8",
        params![
            normalized.title,
            normalized.description,
            normalized.category_id,
            normalized.priority.as_str(),
            normalized.due_time,
            now,
            input.id,
            today_str
        ],
    )?;

    // Rebuild the future: pending instances after today are regenerated from
    // the new rule. Completed history and today's instance stay untouched.
    tx.execute(
        "DELETE FROM tasks
         WHERE recurrence_series_id = ?1 AND status = 'pending'
           AND recurrence_instance_date > ?2",
        params![input.id, today_str],
    )?;

    let series =
        get(&tx, &input.id)?.ok_or_else(|| AppError::validation("recurring series not found"))?;
    materialize_series(&tx, &series, today)?;
    tx.commit()?;
    get(conn, &input.id)?.ok_or_else(|| AppError::validation("recurring series not found"))
}

/// Deletes a series. `mode = "keep"` removes only pending future instances and
/// detaches the remaining tasks; `mode = "all"` removes every instance too.
pub fn delete(conn: &Connection, id: &str, mode: &str) -> AppResult<()> {
    delete_at(conn, id, mode, dates::today_local())
}

pub fn delete_at(conn: &Connection, id: &str, mode: &str, today: NaiveDate) -> AppResult<()> {
    if get(conn, id)?.is_none() {
        return Err(AppError::validation("recurring series not found"));
    }
    if mode != "keep" && mode != "all" {
        return Err(AppError::validation("delete mode must be keep or all"));
    }
    let today_str = dates::format_date(today);
    let tx = conn.unchecked_transaction()?;
    if mode == "all" {
        tx.execute(
            "DELETE FROM tasks WHERE recurrence_series_id = ?1",
            params![id],
        )?;
    } else {
        tx.execute(
            "DELETE FROM tasks
             WHERE recurrence_series_id = ?1 AND status = 'pending'
               AND recurrence_instance_date > ?2",
            params![id, today_str],
        )?;
    }
    tx.execute("DELETE FROM recurrence_series WHERE id = ?1", params![id])?;
    tx.commit()?;
    Ok(())
}

/// Generates all missing instances for every active series.
pub fn materialize_all(conn: &Connection, today: NaiveDate) -> AppResult<usize> {
    let series = list(conn)?;
    if series.is_empty() {
        return Ok(0);
    }
    let tx = conn.unchecked_transaction()?;
    let mut inserted = 0;
    for item in series.iter().filter(|s| s.is_active) {
        inserted += materialize_series(&tx, item, today)?;
    }
    tx.commit()?;
    Ok(inserted)
}

pub fn materialize_series(
    conn: &Connection,
    series: &RecurrenceSeries,
    today: NaiveDate,
) -> AppResult<usize> {
    if !series.is_active {
        return Ok(0);
    }
    let start = dates::parse_date(&series.start_date)
        .ok_or_else(|| AppError::validation("series start date is invalid"))?;
    let end = series.end_date.as_deref().and_then(dates::parse_date);
    let horizon = dates::add_days(today, HORIZON_DAYS);
    let window_end = end.map(|end| end.min(horizon)).unwrap_or(horizon);
    let window_start = today.max(start);
    if end.is_some_and(|last| last < window_start) {
        return Ok(0);
    }

    let rule = RecurrenceRule {
        recurrence_type: series.recurrence_type,
        interval: series.interval.max(1),
        weekdays: series.weekdays.clone(),
        day_of_month: series.day_of_month,
        start_date: start,
        end_date: end,
    };
    let mut dates = recurrence::occurrences(&rule, window_start, window_end);
    let mut exceptions: HashSet<String> = HashSet::new();
    {
        let mut stmt =
            conn.prepare("SELECT instance_date FROM recurrence_exceptions WHERE series_id = ?1")?;
        let rows = stmt.query_map(params![series.id], |row| row.get::<_, String>(0))?;
        for row in rows {
            exceptions.insert(row?);
        }
    }

    // Sparse series may have no instance within the usual 30-day window.
    // Keep enough pending instances for a full preview without expanding indefinitely.
    let mut unavailable = exceptions.clone();
    let mut stmt = conn.prepare(
        "SELECT recurrence_instance_date FROM tasks WHERE recurrence_series_id = ?1
         AND recurrence_instance_date > ?2 AND (status = 'completed' OR due_date <= ?2)",
    )?;
    let rows = stmt.query_map(params![series.id, dates::format_date(today)], |row| {
        row.get::<_, String>(0)
    })?;
    for row in rows {
        unavailable.insert(row?);
    }
    let mut count = dates
        .iter()
        .filter(|day| **day > today && !unavailable.contains(&dates::format_date(**day)))
        .count();
    let last = end.unwrap_or_else(|| NaiveDate::from_ymd_opt(9999, 12, 31).unwrap());
    let mut cursor = horizon.max(start.pred_opt().unwrap_or(start));
    let period = match rule.recurrence_type {
        RecurrenceType::Daily | RecurrenceType::Custom => 1,
        RecurrenceType::Weekly => 7,
        RecurrenceType::Monthly => 31,
        RecurrenceType::Yearly => 366,
    };
    while count < 6 && cursor < last {
        let span = (period * rule.interval.clamp(1, 3650) * 6).min((last - cursor).num_days());
        let until = dates::add_days(cursor, span);
        for day in recurrence::occurrences(&rule, dates::add_days(cursor, 1), until) {
            if unavailable.contains(&dates::format_date(day)) {
                continue;
            }
            dates.push(day);
            count += 1;
            if count == 6 {
                break;
            }
        }
        cursor = until;
    }

    let now = dates::utc_now_iso();
    let mut inserted = 0;
    for date in dates {
        let date_str = dates::format_date(date);
        if exceptions.contains(&date_str) {
            continue;
        }
        let changed = conn.execute(
            "INSERT OR IGNORE INTO tasks
             (id, title, description, due_date, start_date, due_time, category_id,
              priority, status, completed_at, created_at, updated_at,
              recurrence_series_id, recurrence_instance_date)
             VALUES (?1, ?2, ?3, ?4, NULL, ?5, ?6, ?7, 'pending', NULL, ?8, ?8, ?9, ?4)",
            params![
                Uuid::new_v4().to_string(),
                series.title,
                series.description,
                date_str,
                series.due_time,
                series.category_id,
                series.priority.as_str(),
                now,
                series.id
            ],
        )?;
        inserted += changed;
    }
    Ok(inserted)
}

struct Normalized {
    title: String,
    description: String,
    category_id: String,
    priority: Priority,
    recurrence_type: RecurrenceType,
    interval: i64,
    weekdays: Vec<u32>,
    day_of_month: Option<u32>,
    start_date: String,
    end_date: Option<String>,
    due_time: Option<String>,
}

fn normalize(conn: &Connection, input: &RecurrenceInput) -> AppResult<Normalized> {
    let title = tasks::validate_title(&input.title)?;
    tasks::ensure_category(conn, &input.category_id)?;
    tasks::validate_date(&input.start_date, "start date")?;
    if let Some(end) = input.end_date.as_deref() {
        tasks::validate_date(end, "end date")?;
        if end < input.start_date.as_str() {
            return Err(AppError::validation(
                "end date cannot be earlier than the start date",
            ));
        }
    }
    if let Some(time) = input.due_time.as_deref() {
        tasks::validate_time(time)?;
    }
    let interval = input.interval.unwrap_or(1);
    if !(1..=3650).contains(&interval) {
        return Err(AppError::validation(
            "repeat interval must be between 1 and 3650",
        ));
    }
    let start = dates::parse_date(&input.start_date)
        .ok_or_else(|| AppError::validation("start date is invalid"))?;

    let mut weekdays = input.weekdays_or_empty();
    weekdays.sort_unstable();
    weekdays.dedup();
    let mut day_of_month = input.day_of_month;

    match input.recurrence_type {
        RecurrenceType::Weekly => {
            if weekdays.is_empty() {
                weekdays.push(dates::weekday_iso(start));
            }
        }
        RecurrenceType::Monthly => {
            let day = day_of_month.unwrap_or_else(|| {
                use chrono::Datelike;
                start.day()
            });
            if !(1..=31).contains(&day) {
                return Err(AppError::validation(
                    "day of month must be between 1 and 31",
                ));
            }
            day_of_month = Some(day);
            weekdays.clear();
        }
        RecurrenceType::Yearly => {
            day_of_month = None;
            weekdays.clear();
        }
        RecurrenceType::Daily | RecurrenceType::Custom => {
            day_of_month = None;
            weekdays.clear();
        }
    }

    Ok(Normalized {
        title,
        description: input
            .description
            .clone()
            .unwrap_or_default()
            .trim()
            .to_string(),
        category_id: input.category_id.clone(),
        priority: input.priority.unwrap_or_default(),
        recurrence_type: input.recurrence_type,
        interval,
        weekdays,
        day_of_month,
        start_date: input.start_date.clone(),
        end_date: input.end_date.clone(),
        due_time: input.due_time.clone(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::models::TaskQuery;
    use crate::database::open_in_memory;

    fn date(value: &str) -> NaiveDate {
        dates::parse_date(value).unwrap()
    }

    fn input(
        kind: RecurrenceType,
        start: &str,
        end: Option<&str>,
        weekdays: Vec<u32>,
        day_of_month: Option<u32>,
        interval: i64,
    ) -> RecurrenceInput {
        RecurrenceInput {
            title: "Standup".into(),
            description: None,
            category_id: "cat-work".into(),
            priority: Some(Priority::High),
            recurrence_type: kind,
            interval: Some(interval),
            weekdays: Some(weekdays),
            day_of_month,
            start_date: start.into(),
            end_date: end.map(str::to_string),
            due_time: Some("09:30".into()),
        }
    }

    fn instances(conn: &Connection, series_id: &str) -> Vec<crate::database::models::Task> {
        tasks::list(
            conn,
            &TaskQuery {
                series_id: Some(series_id.into()),
                include_completed: true,
                order_by_due: true,
                ..Default::default()
            },
        )
        .unwrap()
    }

    #[test]
    fn daily_series_materializes_thirty_one_days_and_is_idempotent() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-01-01");
        let series = create_at(
            &conn,
            input(RecurrenceType::Daily, "2026-01-01", None, vec![], None, 1),
            today,
        )
        .unwrap();
        assert_eq!(instances(&conn, &series.id).len(), 31);

        let added = materialize_all(&conn, today).unwrap();
        assert_eq!(added, 0);
        assert_eq!(instances(&conn, &series.id).len(), 31);
    }

    #[test]
    fn distant_yearly_series_is_visible_before_the_rolling_window() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-01-01");
        let series = create_at(
            &conn,
            input(RecurrenceType::Yearly, "2027-05-01", None, vec![], None, 1),
            today,
        )
        .unwrap();
        assert_eq!(instances(&conn, &series.id).len(), 6);
        assert_eq!(
            tasks::widget_data(&conn, today).unwrap().upcoming_groups[0].date,
            "2027-05-01"
        );
        let first = instances(&conn, &series.id).remove(0);
        tasks::delete_at(&conn, &first.id, today).unwrap();
        let data = tasks::widget_data(&conn, today).unwrap();
        assert_eq!(data.upcoming_groups.len(), 6);
        assert_eq!(data.upcoming_groups[0].date, "2028-05-01");
        assert_eq!(materialize_all(&conn, today).unwrap(), 0);
    }

    #[test]
    fn weekly_series_creates_only_selected_weekdays() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-03-02"); // Monday
        let series = create_at(
            &conn,
            input(
                RecurrenceType::Weekly,
                "2026-03-02",
                None,
                vec![1, 3, 5],
                None,
                1,
            ),
            today,
        )
        .unwrap();
        let tasks = instances(&conn, &series.id);
        assert!(tasks.iter().all(|task| {
            let date = dates::parse_date(task.due_date.as_deref().unwrap()).unwrap();
            [1, 3, 5].contains(&dates::weekday_iso(date))
        }));
        assert_eq!(tasks.len(), 14); // Mon/Wed/Fri across the 31-day horizon
    }

    #[test]
    fn monthly_day_31_clamps_to_end_of_month() {
        let conn = open_in_memory().unwrap();
        let series = create_at(
            &conn,
            input(
                RecurrenceType::Monthly,
                "2026-01-01",
                None,
                vec![],
                Some(31),
                1,
            ),
            date("2026-02-01"),
        )
        .unwrap();
        let dates: Vec<String> = instances(&conn, &series.id)
            .into_iter()
            .filter_map(|task| task.due_date)
            .collect();
        assert!(dates.contains(&"2026-02-28".to_string()));
    }

    #[test]
    fn end_date_stops_generation() {
        let conn = open_in_memory().unwrap();
        let series = create_at(
            &conn,
            input(
                RecurrenceType::Daily,
                "2026-01-01",
                Some("2026-01-05"),
                vec![],
                None,
                1,
            ),
            date("2026-01-01"),
        )
        .unwrap();
        let tasks = instances(&conn, &series.id);
        assert_eq!(tasks.len(), 5);
        assert_eq!(
            tasks.last().unwrap().due_date.as_deref(),
            Some("2026-01-05")
        );
    }

    #[test]
    fn deleting_an_instance_does_not_resurrect_it() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-01-01");
        let series = create_at(
            &conn,
            input(RecurrenceType::Daily, "2026-01-01", None, vec![], None, 1),
            today,
        )
        .unwrap();
        let target = instances(&conn, &series.id)
            .into_iter()
            .find(|task| task.due_date.as_deref() == Some("2026-01-10"))
            .unwrap();
        tasks::delete_at(&conn, &target.id, today).unwrap();

        materialize_all(&conn, today).unwrap();
        let remaining = instances(&conn, &series.id);
        assert_eq!(remaining.len(), 30);
        assert!(!remaining.iter().any(|task| task.id == target.id));
    }

    #[test]
    fn editing_rule_regenerates_future_without_duplicates() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-01-01");
        let series = create_at(
            &conn,
            input(RecurrenceType::Daily, "2026-01-01", None, vec![], None, 1),
            today,
        )
        .unwrap();
        let updated = update_at(
            &conn,
            UpdateSeriesInput {
                id: series.id.clone(),
                input: input(RecurrenceType::Weekly, "2026-01-01", None, vec![1], None, 1),
            },
            today,
        )
        .unwrap();
        assert_eq!(updated.recurrence_type, RecurrenceType::Weekly);
        let tasks = instances(&conn, &series.id);
        // No duplicate instance dates and only Mondays remain in the future.
        let mut seen = HashSet::new();
        for task in &tasks {
            assert!(seen.insert(task.due_date.clone()));
        }
        assert!(tasks
            .iter()
            .filter(|task| task.due_date.as_deref() > Some("2026-01-01"))
            .all(|task| {
                let date = dates::parse_date(task.due_date.as_deref().unwrap()).unwrap();
                dates::weekday_iso(date) == 1
            }));
    }

    #[test]
    fn deleting_series_in_keep_mode_detaches_history() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-01-01");
        let series = create_at(
            &conn,
            input(RecurrenceType::Daily, "2026-01-01", None, vec![], None, 1),
            today,
        )
        .unwrap();
        let first = instances(&conn, &series.id).into_iter().next().unwrap();
        tasks::set_completed(&conn, &first.id, true).unwrap();

        delete_at(&conn, &series.id, "keep", today).unwrap();
        let remaining: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM tasks WHERE title = 'Standup'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(remaining, 1);
        let kept = tasks::get(&conn, &first.id).unwrap().unwrap();
        assert!(kept.recurrence_series_id.is_none());
        assert!(get(&conn, &series.id).unwrap().is_none());
    }

    #[test]
    fn deleting_series_in_all_mode_removes_every_instance() {
        let conn = open_in_memory().unwrap();
        let today = date("2026-01-01");
        let series = create_at(
            &conn,
            input(RecurrenceType::Daily, "2026-01-01", None, vec![], None, 1),
            today,
        )
        .unwrap();
        delete_at(&conn, &series.id, "all", today).unwrap();
        let remaining: i64 = conn
            .query_row("SELECT COUNT(*) FROM tasks", [], |row| row.get(0))
            .unwrap();
        assert_eq!(remaining, 0);
    }
}
