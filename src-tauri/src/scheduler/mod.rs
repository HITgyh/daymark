use std::thread;
use std::time::Duration as StdDuration;

use chrono::Local;
use tauri::{AppHandle, Emitter, Manager};

use crate::database::series;
use crate::dates;
use crate::AppState;

pub const EVENT_DAY_CHANGED: &str = "daymark:day-changed";

/// Keeps the local-day views and recurring task instances up to date. Runs on a
/// Rust thread so midnight rollover and timezone changes work while both
/// windows are hidden and never depend on webview timers.
pub fn spawn(app: AppHandle) {
    let _ = thread::Builder::new()
        .name("daymark-day-roller".into())
        .spawn(move || {
            let mut last_date = dates::today_local();
            let mut last_offset = Local::now().offset().local_minus_utc();

            maintain(&app);

            loop {
                thread::sleep(StdDuration::from_secs(15));
                let now = Local::now();
                let today = now.date_naive();
                let offset = now.offset().local_minus_utc();
                if today != last_date || offset != last_offset {
                    last_date = today;
                    last_offset = offset;
                    maintain(&app);
                    let _ = app.emit(EVENT_DAY_CHANGED, dates::format_date(today));
                }
            }
        });
}

fn maintain(app: &AppHandle) {
    let state = app.state::<AppState>();
    let Ok(conn) = state.db.lock() else {
        return;
    };
    if let Err(error) = series::materialize_all(&conn, dates::today_local()) {
        eprintln!("daymark: could not materialize recurring tasks: {error}");
    }
}
