//! Local-date business rules. All user-facing dates are local calendar dates
//! (`YYYY-MM-DD`), while audit timestamps are stored as UTC RFC 3339 strings.

use chrono::{Duration, Local, NaiveDate, NaiveTime, SecondsFormat, Utc};

pub fn utc_now_iso() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Secs, true)
}

pub fn today_local() -> NaiveDate {
    Local::now().date_naive()
}

#[cfg(test)]
pub fn today_string() -> String {
    today_local().format("%Y-%m-%d").to_string()
}

pub fn parse_date(value: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d").ok()
}

pub fn parse_time(value: &str) -> Option<NaiveTime> {
    NaiveTime::parse_from_str(value, "%H:%M")
        .ok()
        .or_else(|| NaiveTime::parse_from_str(value, "%H:%M:%S").ok())
}

pub fn format_date(date: NaiveDate) -> String {
    date.format("%Y-%m-%d").to_string()
}

pub fn weekday_iso(date: NaiveDate) -> u32 {
    use chrono::Datelike;
    date.weekday().number_from_monday()
}

pub fn add_days(date: NaiveDate, days: i64) -> NaiveDate {
    date + Duration::days(days)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Timelike;

    #[test]
    fn dates_and_times_roundtrip() {
        let date = parse_date("2026-02-28").unwrap();
        assert_eq!(format_date(date), "2026-02-28");
        assert_eq!(parse_time("09:05").unwrap().hour(), 9);
        assert_eq!(weekday_iso(parse_date("2026-01-05").unwrap()), 1); // Monday
    }

    #[test]
    fn bad_dates_are_rejected() {
        assert!(parse_date("not-a-date").is_none());
        assert!(parse_date("2026-13-01").is_none());
        assert!(parse_date("2026-02-30").is_none());
    }

    #[test]
    fn adding_days_crosses_month_and_year_boundaries() {
        let date = parse_date("2026-12-31").unwrap();
        assert_eq!(format_date(add_days(date, 1)), "2027-01-01");
        let leap = parse_date("2028-02-28").unwrap();
        assert_eq!(format_date(add_days(leap, 1)), "2028-02-29");
    }
}
