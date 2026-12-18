use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::dates::utc_now_iso;
use crate::error::{AppError, AppResult};

use super::map_category;
use super::models::{Category, CategoryView};

pub fn list(conn: &Connection) -> AppResult<Vec<Category>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, color, is_default, sort_order, created_at
         FROM categories ORDER BY sort_order ASC, name COLLATE NOCASE ASC",
    )?;
    let rows = stmt.query_map([], |row| map_category(row))?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn list_with_counts(conn: &Connection) -> AppResult<Vec<CategoryView>> {
    let mut stmt = conn.prepare(
        "SELECT c.id, c.name, c.color, c.is_default, c.sort_order, c.created_at,
                (SELECT COUNT(*) FROM tasks t WHERE t.category_id = c.id) AS task_count,
                (SELECT COUNT(*) FROM tasks t WHERE t.category_id = c.id AND t.status = 'pending') AS pending_count
         FROM categories c ORDER BY c.sort_order ASC, c.name COLLATE NOCASE ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(CategoryView {
            category: map_category(row)?,
            task_count: row.get(6)?,
            pending_count: row.get(7)?,
        })
    })?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn get(conn: &Connection, id: &str) -> AppResult<Option<Category>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, color, is_default, sort_order, created_at FROM categories WHERE id = ?1",
    )?;
    let category = stmt
        .query_row(params![id], |row| map_category(row))
        .optional()?;
    Ok(category)
}

pub fn create(conn: &Connection, name: &str, color: &str) -> AppResult<Category> {
    let name = validate_name(conn, name, None)?;
    let color = validate_color(color)?;
    let sort_order: i64 = conn.query_row(
        "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM categories",
        [],
        |row| row.get(0),
    )?;
    let id = Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO categories (id, name, color, is_default, sort_order, created_at)
         VALUES (?1, ?2, ?3, 0, ?4, ?5)",
        params![id, name, color, sort_order, utc_now_iso()],
    )?;
    get(conn, &id)?.ok_or_else(|| AppError::validation("category was not created"))
}

pub fn update(conn: &Connection, id: &str, name: &str, color: &str) -> AppResult<Category> {
    if get(conn, id)?.is_none() {
        return Err(AppError::validation("category not found"));
    }
    let name = validate_name(conn, name, Some(id))?;
    let color = validate_color(color)?;
    conn.execute(
        "UPDATE categories SET name = ?1, color = ?2 WHERE id = ?3",
        params![name, color, id],
    )?;
    get(conn, id)?.ok_or_else(|| AppError::validation("category not found"))
}

pub fn delete(conn: &Connection, id: &str, migrate_to: &str) -> AppResult<()> {
    let category = get(conn, id)?.ok_or_else(|| AppError::validation("category not found"))?;
    if category.id == "cat-inbox" {
        return Err(AppError::validation("Inbox cannot be deleted"));
    }
    if id == migrate_to {
        return Err(AppError::validation(
            "choose a different category to keep the tasks in",
        ));
    }
    if get(conn, migrate_to)?.is_none() {
        return Err(AppError::validation("target category not found"));
    }

    let tx = conn.unchecked_transaction()?;
    tx.execute(
        "UPDATE tasks SET category_id = ?1, updated_at = ?2 WHERE category_id = ?3",
        params![migrate_to, utc_now_iso(), id],
    )?;
    tx.execute(
        "UPDATE recurrence_series SET category_id = ?1, updated_at = ?2 WHERE category_id = ?3",
        params![migrate_to, utc_now_iso(), id],
    )?;
    tx.execute(
        "UPDATE settings SET value = ?1 WHERE key = 'default_category_id' AND value = ?2",
        params![migrate_to, id],
    )?;
    tx.execute("DELETE FROM categories WHERE id = ?1", params![id])?;
    tx.commit()?;
    Ok(())
}

fn validate_name(conn: &Connection, name: &str, except_id: Option<&str>) -> AppResult<String> {
    let name = name.trim();
    if name.is_empty() {
        return Err(AppError::validation("category name cannot be empty"));
    }
    if name.chars().count() > 40 {
        return Err(AppError::validation(
            "category name must be 40 characters or fewer",
        ));
    }
    let duplicate: Option<String> = conn
        .query_row(
            "SELECT id FROM categories WHERE lower(name) = lower(?1) AND id != COALESCE(?2, '')",
            params![name, except_id],
            |row| row.get(0),
        )
        .optional()?;
    if duplicate.is_some() {
        return Err(AppError::validation("a category with that name exists"));
    }
    Ok(name.to_string())
}

fn validate_color(color: &str) -> AppResult<String> {
    let color = color.trim();
    let valid = color.len() == 7
        && color.starts_with('#')
        && color[1..].chars().all(|c| c.is_ascii_hexdigit());
    if !valid {
        return Err(AppError::validation(
            "color must be a hex value like #5B82D9",
        ));
    }
    Ok(color.to_string())
}
