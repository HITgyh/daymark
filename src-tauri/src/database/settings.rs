use std::collections::BTreeMap;

use rusqlite::{params, Connection};

use crate::error::{AppError, AppResult};

use super::models::{default_startup_behavior, Settings};
use super::tasks;

pub fn get(conn: &Connection) -> AppResult<Settings> {
    let map = raw_map(conn)?;
    let category = map
        .get("default_category_id")
        .cloned()
        .unwrap_or_else(|| "cat-inbox".to_string());
    let category = if tasks::ensure_category(conn, &category).is_ok() {
        category
    } else {
        "cat-inbox".to_string()
    };
    Ok(Settings {
        theme: map
            .get("theme")
            .cloned()
            .filter(|theme| matches!(theme.as_str(), "light" | "dark" | "system"))
            .unwrap_or_else(|| "system".into()),
        always_on_top: flag(&map, "always_on_top", true),
        launch_at_startup: flag(&map, "launch_at_startup", true),
        default_category_id: category,
        startup_behavior: map
            .get("startup_behavior")
            .cloned()
            .filter(|value| matches!(value.as_str(), "silent" | "widget" | "manager"))
            .unwrap_or_else(default_startup_behavior),
        language: map
            .get("language")
            .cloned()
            .filter(|value| matches!(value.as_str(), "en" | "zh"))
            .unwrap_or_else(|| "en".into()),
        widget_width: number(&map, "widget_width"),
        widget_height: number(&map, "widget_height"),
        widget_x: number(&map, "widget_x"),
        widget_y: number(&map, "widget_y"),
    })
}

pub fn save(conn: &Connection, settings: &Settings) -> AppResult<Settings> {
    if !matches!(settings.theme.as_str(), "light" | "dark" | "system") {
        return Err(AppError::validation("theme must be light, dark, or system"));
    }
    if !matches!(settings.startup_behavior.as_str(), "silent" | "widget" | "manager") {
        return Err(AppError::validation(
            "startup behavior must be silent, widget, or manager",
        ));
    }
    if !matches!(settings.language.as_str(), "en" | "zh") {
        return Err(AppError::validation("language must be en or zh"));
    }
    tasks::ensure_category(conn, &settings.default_category_id)?;
    for value in [
        settings.widget_width,
        settings.widget_height,
        settings.widget_x,
        settings.widget_y,
    ]
    .into_iter()
    .flatten()
    {
        if value < -100_000 || value > 100_000 {
            return Err(AppError::validation("window bounds are out of range"));
        }
    }
    if let Some(width) = settings.widget_width {
        if width < 240 {
            return Err(AppError::validation("widget width is too small"));
        }
    }
    if let Some(height) = settings.widget_height {
        if height < 200 {
            return Err(AppError::validation("widget height is too small"));
        }
    }

    let tx = conn.unchecked_transaction()?;
    set_value(&tx, "theme", &settings.theme)?;
    set_value(
        &tx,
        "always_on_top",
        if settings.always_on_top { "true" } else { "false" },
    )?;
    set_value(
        &tx,
        "launch_at_startup",
        if settings.launch_at_startup { "true" } else { "false" },
    )?;
    set_value(
        &tx,
        "default_category_id",
        &settings.default_category_id,
    )?;
    set_value(&tx, "startup_behavior", &settings.startup_behavior)?;
    set_value(&tx, "language", &settings.language)?;
    // Window bounds are owned by save_widget_bounds. The manager's settings
    // snapshot may be older than the latest resize, so saving preferences must
    // not overwrite the bounds mirrored from the widget.
    tx.commit()?;
    get(conn)
}

pub fn save_widget_bounds(
    conn: &Connection,
    width: i64,
    height: i64,
    x: i64,
    y: i64,
) -> AppResult<()> {
    if width < 240 || height < 200 {
        return Err(AppError::validation("widget bounds are too small"));
    }
    let tx = conn.unchecked_transaction()?;
    set_value(&tx, "widget_width", &width.to_string())?;
    set_value(&tx, "widget_height", &height.to_string())?;
    set_value(&tx, "widget_x", &x.to_string())?;
    set_value(&tx, "widget_y", &y.to_string())?;
    tx.commit()?;
    Ok(())
}

pub fn raw_map(conn: &Connection) -> AppResult<BTreeMap<String, String>> {
    let mut stmt = conn.prepare("SELECT key, value FROM settings")?;
    let rows = stmt.query_map([], |row| {
        Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
    })?;
    let mut map = BTreeMap::new();
    for row in rows {
        let (key, value) = row?;
        map.insert(key, value);
    }
    Ok(map)
}

pub fn set_value(conn: &Connection, key: &str, value: &str) -> AppResult<()> {
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

fn flag(map: &BTreeMap<String, String>, key: &str, default: bool) -> bool {
    map.get(key)
        .map(|value| value == "true")
        .unwrap_or(default)
}

fn number(map: &BTreeMap<String, String>, key: &str) -> Option<i64> {
    map.get(key).and_then(|value| value.parse().ok())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::open_in_memory;

    #[test]
    fn defaults_are_stable() {
        let conn = open_in_memory().unwrap();
        let settings = get(&conn).unwrap();
        assert_eq!(settings.theme, "system");
        assert!(settings.always_on_top);
        assert!(settings.launch_at_startup);
        assert_eq!(settings.default_category_id, "cat-inbox");
        let expected_startup = if cfg!(target_os = "macos") {
            "silent"
        } else {
            "widget"
        };
        assert_eq!(settings.startup_behavior, expected_startup);
        assert_eq!(settings.language, "en");
    }

    #[test]
    fn settings_roundtrip_and_validation() {
        let conn = open_in_memory().unwrap();
        let mut settings = get(&conn).unwrap();
        settings.theme = "dark".into();
        settings.always_on_top = false;
        settings.default_category_id = "cat-work".into();
        settings.startup_behavior = "manager".into();
        settings.language = "zh".into();
        let saved = save(&conn, &settings).unwrap();
        assert_eq!(saved.theme, "dark");
        assert!(!saved.always_on_top);
        assert_eq!(saved.default_category_id, "cat-work");
        assert_eq!(saved.startup_behavior, "manager");
        assert_eq!(saved.language, "zh");

        settings.theme = "neon".into();
        assert!(save(&conn, &settings).is_err());
        settings.theme = "light".into();
        settings.default_category_id = "missing".into();
        assert!(save(&conn, &settings).is_err());
        let mut restored = get(&conn).unwrap();
        restored.startup_behavior = "sometimes".into();
        assert!(save(&conn, &restored).is_err());
        restored.startup_behavior = "silent".into();
        restored.language = "fr".into();
        assert!(save(&conn, &restored).is_err());
    }

    #[test]
    fn widget_bounds_roundtrip() {
        let conn = open_in_memory().unwrap();
        save_widget_bounds(&conn, 360, 560, 120, 80).unwrap();
        let settings = get(&conn).unwrap();
        assert_eq!(settings.widget_width, Some(360));
        assert_eq!(settings.widget_height, Some(560));
        assert_eq!(settings.widget_x, Some(120));
        assert_eq!(settings.widget_y, Some(80));
    }

    #[test]
    fn saving_preferences_does_not_clobber_widget_bounds() {
        let conn = open_in_memory().unwrap();
        save_widget_bounds(&conn, 360, 560, 120, 80).unwrap();
        let mut stale = get(&conn).unwrap();
        stale.widget_width = None;
        stale.widget_height = None;
        stale.widget_x = None;
        stale.widget_y = None;
        stale.theme = "dark".into();
        save(&conn, &stale).unwrap();

        let reloaded = get(&conn).unwrap();
        assert_eq!(reloaded.theme, "dark");
        assert_eq!(reloaded.widget_width, Some(360));
        assert_eq!(reloaded.widget_x, Some(120));
    }
}
