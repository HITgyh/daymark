pub mod categories;
pub mod export;
pub mod models;
pub mod series;
pub mod settings;
pub mod tasks;

pub use models::*;

use std::path::{Path, PathBuf};

use rusqlite::{Connection, Row};
use tauri::{AppHandle, Manager};

use crate::error::AppResult;

pub const SCHEMA_VERSION: i64 = 3;

pub fn db_path(app: &AppHandle) -> Result<PathBuf, Box<dyn std::error::Error>> {
    let dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    Ok(dir.join("daymark.db"))
}

pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    configure(&conn)?;
    Ok(conn)
}

#[cfg(test)]
pub fn open_in_memory() -> AppResult<Connection> {
    let conn = Connection::open_in_memory()?;
    configure(&conn)?;
    migrate(&conn)?;
    Ok(conn)
}

fn configure(conn: &Connection) -> rusqlite::Result<()> {
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;
    conn.busy_timeout(std::time::Duration::from_secs(5))?;
    Ok(())
}

pub fn migrate(conn: &Connection) -> AppResult<()> {
    let current: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if current >= SCHEMA_VERSION {
        return Ok(());
    }

    let tx = conn.unchecked_transaction()?;
    if current < 1 {
        tx.execute_batch(SCHEMA_V1)?;
    }
    if current < 2 {
        tx.execute_batch(MIGRATION_V2)?;
    }
    tx.execute_batch(MIGRATION_V3)?;
    if current == 0 {
        tx.execute_batch(STARTER_LISTS)?;
    }
    ensure_defaults(&tx)?;
    tx.pragma_update(None, "user_version", SCHEMA_VERSION)?;
    tx.commit()?;
    Ok(())
}

/// Re-creates the Inbox and settings keys when missing. Used after a
/// migration and after an import that replaces the database contents.
pub fn ensure_defaults(conn: &Connection) -> AppResult<()> {
    conn.execute_batch(DEFAULT_ROWS)?;
    Ok(())
}

/// Column list shared by every task query.
pub const TASK_SELECT: &str = "
SELECT
    t.id, t.title, t.description, t.due_date, t.start_date, t.due_time,
    t.category_id, t.priority, t.status, t.completed_at, t.created_at,
    t.updated_at, t.recurrence_series_id, t.recurrence_instance_date
FROM tasks t
";

pub const TASK_ORDER: &str = "
ORDER BY
    CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END ASC,
    CASE WHEN t.due_time IS NULL THEN 1 ELSE 0 END ASC,
    t.due_time ASC,
    t.created_at ASC
";

pub(crate) fn map_category(row: &Row<'_>) -> rusqlite::Result<Category> {
    Ok(Category {
        id: row.get(0)?,
        name: row.get(1)?,
        color: row.get(2)?,
        is_default: row.get::<_, i64>(3)? != 0,
        sort_order: row.get(4)?,
        created_at: row.get(5)?,
    })
}

pub(crate) fn map_task(row: &Row<'_>) -> rusqlite::Result<Task> {
    let priority: String = row.get(7)?;
    let status: String = row.get(8)?;
    Ok(Task {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        due_date: row.get(3)?,
        start_date: row.get(4)?,
        due_time: row.get(5)?,
        category_id: row.get(6)?,
        priority: Priority::parse(&priority),
        status: TaskStatus::parse(&status),
        completed_at: row.get(9)?,
        created_at: row.get(10)?,
        updated_at: row.get(11)?,
        recurrence_series_id: row.get(12)?,
        recurrence_instance_date: row.get(13)?,
    })
}

pub(crate) fn map_series(row: &Row<'_>) -> rusqlite::Result<RecurrenceSeries> {
    let priority: String = row.get(4)?;
    let recurrence_type: String = row.get(5)?;
    let weekdays: String = row.get(7)?;
    Ok(RecurrenceSeries {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        category_id: row.get(3)?,
        priority: Priority::parse(&priority),
        recurrence_type: RecurrenceType::parse(&recurrence_type).unwrap_or(RecurrenceType::Daily),
        interval: row.get(6)?,
        weekdays: parse_weekdays(&weekdays),
        day_of_month: row.get(8)?,
        start_date: row.get(9)?,
        end_date: row.get(10)?,
        due_time: row.get(11)?,
        is_active: row.get::<_, i64>(12)? != 0,
        created_at: row.get(13)?,
        updated_at: row.get(14)?,
    })
}

pub(crate) fn parse_weekdays(value: &str) -> Vec<u32> {
    serde_json::from_str::<Vec<u32>>(value).unwrap_or_default()
}

pub(crate) fn encode_weekdays(days: &[u32]) -> String {
    serde_json::to_string(days).unwrap_or_else(|_| "[]".into())
}

const SCHEMA_V1: &str = r#"
CREATE TABLE IF NOT EXISTS categories (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE,
    color       TEXT NOT NULL,
    is_default  INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recurrence_series (
    id              TEXT PRIMARY KEY,
    title           TEXT NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    category_id     TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    priority        TEXT NOT NULL DEFAULT 'medium',
    recurrence_type TEXT NOT NULL,
    interval        INTEGER NOT NULL DEFAULT 1,
    weekdays        TEXT NOT NULL DEFAULT '[]',
    day_of_month    INTEGER,
    start_date      TEXT NOT NULL,
    end_date        TEXT,
    due_time        TEXT,
    is_active       INTEGER NOT NULL DEFAULT 1,
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
    id                       TEXT PRIMARY KEY,
    title                    TEXT NOT NULL,
    description              TEXT NOT NULL DEFAULT '',
    due_date                 TEXT NOT NULL,
    start_date               TEXT,
    due_time                 TEXT,
    category_id              TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    priority                 TEXT NOT NULL DEFAULT 'medium'
                             CHECK (priority IN ('low', 'medium', 'high')),
    status                   TEXT NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending', 'completed')),
    completed_at             TEXT,
    created_at               TEXT NOT NULL,
    updated_at               TEXT NOT NULL,
    recurrence_series_id     TEXT REFERENCES recurrence_series(id) ON DELETE SET NULL,
    recurrence_instance_date TEXT
);

CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_category ON tasks(category_id);
CREATE INDEX IF NOT EXISTS idx_tasks_series ON tasks(recurrence_series_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_series_instance
    ON tasks(recurrence_series_id, recurrence_instance_date)
    WHERE recurrence_series_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS recurrence_exceptions (
    series_id     TEXT NOT NULL REFERENCES recurrence_series(id) ON DELETE CASCADE,
    instance_date TEXT NOT NULL,
    created_at    TEXT NOT NULL,
    PRIMARY KEY (series_id, instance_date)
);

CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
"#;

/// v2: the reminder feature was removed. Existing v1 databases drop the
/// reminders table and the obsolete notification setting; old exports remain
/// importable because unknown JSON fields are ignored.
const MIGRATION_V2: &str = r#"
DROP TABLE IF EXISTS reminders;
DELETE FROM settings WHERE key = 'notifications_enabled';
"#;

// Rebuild without the NOT NULL constraint, retaining column order and indexes.
const MIGRATION_V3: &str = r#"
ALTER TABLE tasks RENAME TO tasks_v2;
CREATE TABLE IF NOT EXISTS tasks (
    id                       TEXT PRIMARY KEY,
    title                    TEXT NOT NULL,
    description              TEXT NOT NULL DEFAULT '',
    due_date                 TEXT,
    start_date               TEXT,
    due_time                 TEXT,
    category_id              TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    priority                 TEXT NOT NULL DEFAULT 'medium'
                             CHECK (priority IN ('low', 'medium', 'high')),
    status                   TEXT NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending', 'completed')),
    completed_at             TEXT,
    created_at               TEXT NOT NULL,
    updated_at               TEXT NOT NULL,
    recurrence_series_id     TEXT REFERENCES recurrence_series(id) ON DELETE SET NULL,
    recurrence_instance_date TEXT
);

INSERT INTO tasks SELECT * FROM tasks_v2;
DROP TABLE tasks_v2;
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_category ON tasks(category_id);
CREATE INDEX IF NOT EXISTS idx_tasks_series ON tasks(recurrence_series_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_series_instance
    ON tasks(recurrence_series_id, recurrence_instance_date)
    WHERE recurrence_series_id IS NOT NULL;

"#;

const STARTER_LISTS: &str = r#"
INSERT OR IGNORE INTO categories (id, name, color, is_default, sort_order, created_at) VALUES
    ('cat-study',    'Study',    '#5B82D9', 1, 1, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    ('cat-work',     'Work',     '#6F72C9', 1, 2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    ('cat-personal', 'Personal', '#C77D9B', 1, 3, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    ('cat-health',   'Health',   '#4E9A82', 1, 4, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));
"#;

const DEFAULT_ROWS: &str = r#"
INSERT OR IGNORE INTO categories (id, name, color, is_default, sort_order, created_at) VALUES
    ('cat-inbox',    'Inbox',    '#7A8494', 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

INSERT OR IGNORE INTO settings (key, value) VALUES
    ('theme', 'system'),
    ('always_on_top', 'true'),
    ('launch_at_startup', 'true'),
    ('default_category_id', 'cat-inbox');
"#;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migration_preserves_v2_tasks_and_allows_clearing_dates() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(SCHEMA_V1).unwrap();
        conn.execute_batch(DEFAULT_ROWS).unwrap();
        conn.execute_batch(
            "PRAGMA user_version = 2;
            INSERT INTO tasks(id,title,due_date,category_id,created_at,updated_at)
            VALUES ('a','keep','2026-01-01','cat-inbox','a','a');",
        )
        .unwrap();
        migrate(&conn).unwrap();
        assert_eq!(
            tasks::get(&conn, "a").unwrap().unwrap().due_date.as_deref(),
            Some("2026-01-01")
        );
        conn.execute("UPDATE tasks SET due_date = NULL", [])
            .unwrap();
        let query = models::TaskQuery {
            unscheduled: true,
            ..Default::default()
        };
        assert_eq!(tasks::list(&conn, &query).unwrap()[0].title, "keep");
        let json = export::to_json(&conn).unwrap();
        export::import_json(&conn, &json, "replace").unwrap();
        assert!(tasks::get(&conn, "a").unwrap().unwrap().due_date.is_none());
    }

    #[test]
    fn deleted_starter_list_stays_deleted_after_restore() {
        let conn = open_in_memory().unwrap();
        assert!(categories::delete(&conn, "cat-inbox", "cat-work").is_err());
        categories::delete(&conn, "cat-work", "cat-inbox").unwrap();
        let json = export::to_json(&conn).unwrap();
        export::import_json(&conn, &json, "replace").unwrap();
        assert!(categories::get(&conn, "cat-work").unwrap().is_none());
    }

    #[test]
    fn migration_creates_defaults_once() {
        let conn = open_in_memory().unwrap();
        let categories: i64 = conn
            .query_row("SELECT COUNT(*) FROM categories", [], |row| row.get(0))
            .unwrap();
        let settings: i64 = conn
            .query_row("SELECT COUNT(*) FROM settings", [], |row| row.get(0))
            .unwrap();
        assert_eq!(categories, 5);
        assert_eq!(settings, 4);
        // Migrating again is a no-op.
        migrate(&conn).unwrap();
        let again: i64 = conn
            .query_row("SELECT COUNT(*) FROM categories", [], |row| row.get(0))
            .unwrap();
        assert_eq!(again, 5);
    }

    #[test]
    fn migration_v2_removes_reminders_from_v1_databases() {
        let conn = open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE reminders (id TEXT PRIMARY KEY, task_id TEXT);
             INSERT INTO settings (key, value) VALUES ('notifications_enabled', 'true');",
        )
        .unwrap();
        conn.pragma_update(None, "user_version", 1).unwrap();

        migrate(&conn).unwrap();

        let has_table: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'reminders')",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert!(!has_table);
        let stale_setting: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM settings WHERE key = 'notifications_enabled'",
                [],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(stale_setting, 0);
        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, SCHEMA_VERSION);
    }

    #[test]
    fn foreign_keys_are_enforced() {
        let conn = open_in_memory().unwrap();
        let result = conn.execute(
            "INSERT INTO tasks (id, title, due_date, category_id, created_at, updated_at)
             VALUES ('t1', 'x', '2026-01-01', 'missing', 'now', 'now')",
            [],
        );
        assert!(result.is_err());
    }
}
