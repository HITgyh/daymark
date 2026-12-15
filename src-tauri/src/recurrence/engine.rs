use chrono::{Datelike, Duration, NaiveDate};

use crate::database::models::RecurrenceType;

const MAX_OCCURRENCES: usize = 512;

#[derive(Debug, Clone)]
pub struct RecurrenceRule {
    pub recurrence_type: RecurrenceType,
    pub interval: i64,
    /// ISO weekdays, 1 = Monday .. 7 = Sunday.
    pub weekdays: Vec<u32>,
    pub day_of_month: Option<u32>,
    pub start_date: NaiveDate,
    pub end_date: Option<NaiveDate>,
}

/// Expands a rule into the occurrence dates inside the inclusive window
/// `[from, to]`. The result is sorted and deduplicated.
pub fn occurrences(rule: &RecurrenceRule, from: NaiveDate, to: NaiveDate) -> Vec<NaiveDate> {
    if from > to || rule.interval < 1 {
        return Vec::new();
    }
    let mut dates = match rule.recurrence_type {
        RecurrenceType::Daily | RecurrenceType::Custom => {
            daily_occurrences(rule, from, to)
        }
        RecurrenceType::Weekly => weekly_occurrences(rule, from, to),
        RecurrenceType::Monthly => monthly_occurrences(rule, from, to),
        RecurrenceType::Yearly => yearly_occurrences(rule, from, to),
    };
    dates.sort_unstable();
    dates.dedup();
    dates.truncate(MAX_OCCURRENCES);
    dates
}

fn allowed(date: NaiveDate, rule: &RecurrenceRule, from: NaiveDate, to: NaiveDate) -> bool {
    date >= rule.start_date
        && date >= from
        && date <= to
        && rule.end_date.map(|end| date <= end).unwrap_or(true)
}

fn daily_occurrences(rule: &RecurrenceRule, from: NaiveDate, to: NaiveDate) -> Vec<NaiveDate> {
    let interval = rule.interval.max(1);
    let mut result = Vec::new();
    let days_since_start = (from - rule.start_date).num_days();
    let mut step = if days_since_start <= 0 {
        0
    } else {
        (days_since_start + interval - 1) / interval
    };
    loop {
        let date = rule.start_date + Duration::days(step * interval);
        if date > to {
            break;
        }
        if allowed(date, rule, from, to) {
            result.push(date);
        }
        step += 1;
        if result.len() >= MAX_OCCURRENCES {
            break;
        }
    }
    result
}

fn weekly_occurrences(rule: &RecurrenceRule, from: NaiveDate, to: NaiveDate) -> Vec<NaiveDate> {
    let interval = rule.interval.max(1);
    let mut weekdays = rule.weekdays.clone();
    weekdays.retain(|day| (1..=7).contains(day));
    if weekdays.is_empty() {
        weekdays.push(weekday_iso(rule.start_date));
    }
    weekdays.sort_unstable();
    weekdays.dedup();

    let start_monday = monday_of(rule.start_date);
    let from_monday = monday_of(from);
    let mut week = ((from_monday - start_monday).num_days() / 7).max(0);
    // Align to the interval grid.
    week -= week % interval;

    let mut result = Vec::new();
    loop {
        let week_start = start_monday + Duration::days(week * 7);
        if week_start > to {
            break;
        }
        if week % interval == 0 {
            for day in &weekdays {
                let date = week_start + Duration::days((*day - 1) as i64);
                if allowed(date, rule, from, to) {
                    result.push(date);
                }
            }
        }
        week += 1;
        if result.len() >= MAX_OCCURRENCES || week_start > to + Duration::days(7) {
            break;
        }
    }
    result
}

fn monthly_occurrences(rule: &RecurrenceRule, from: NaiveDate, to: NaiveDate) -> Vec<NaiveDate> {
    let interval = rule.interval.max(1);
    let day = rule.day_of_month.unwrap_or_else(|| rule.start_date.day());
    let start_index = month_index(rule.start_date.year(), rule.start_date.month());
    let from_index = month_index(from.year(), from.month());
    let mut step = ((from_index - start_index) / interval).max(0);
    if start_index + step * interval < from_index {
        step += 1;
    }

    let mut result = Vec::new();
    loop {
        let index = start_index + step * interval;
        let (year, month) = index_to_month(index);
        let date = NaiveDate::from_ymd_opt(year, month, day.min(days_in_month(year, month)))
            .expect("valid clamped monthly date");
        if date > to && date > rule.start_date {
            break;
        }
        if allowed(date, rule, from, to) {
            result.push(date);
        }
        step += 1;
        if result.len() >= MAX_OCCURRENCES {
            break;
        }
    }
    result
}

fn yearly_occurrences(rule: &RecurrenceRule, from: NaiveDate, to: NaiveDate) -> Vec<NaiveDate> {
    let interval = rule.interval.max(1);
    let month = rule.start_date.month();
    let day = rule.start_date.day();
    let start_year = rule.start_date.year();
    let year_offset = ((from.year() as i64 - start_year as i64) / interval).max(0) * interval;
    let mut year = start_year + year_offset as i32;
    if year < from.year() {
        year += interval as i32;
    }

    let mut result = Vec::new();
    loop {
        let date = NaiveDate::from_ymd_opt(year, month, day.min(days_in_month(year, month)))
            .expect("valid clamped yearly date");
        if date > to && date > rule.start_date {
            break;
        }
        if allowed(date, rule, from, to) {
            result.push(date);
        }
        year += interval as i32;
        if result.len() >= MAX_OCCURRENCES {
            break;
        }
    }
    result
}

fn weekday_iso(date: NaiveDate) -> u32 {
    date.weekday().number_from_monday()
}

fn monday_of(date: NaiveDate) -> NaiveDate {
    date - Duration::days((weekday_iso(date) - 1) as i64)
}

fn month_index(year: i32, month: u32) -> i64 {
    year as i64 * 12 + (month as i64 - 1)
}

fn index_to_month(index: i64) -> (i32, u32) {
    let year = index.div_euclid(12) as i32;
    let month = (index.rem_euclid(12) as u32) + 1;
    (year, month)
}

fn days_in_month(year: i32, month: u32) -> u32 {
    let (next_year, next_month) = if month == 12 {
        (year + 1, 1)
    } else {
        (year, month + 1)
    };
    let first_next = NaiveDate::from_ymd_opt(next_year, next_month, 1)
        .expect("valid first day of following month");
    (first_next - Duration::days(1)).day()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn date(value: &str) -> NaiveDate {
        NaiveDate::parse_from_str(value, "%Y-%m-%d").unwrap()
    }

    fn rule(
        recurrence_type: RecurrenceType,
        interval: i64,
        weekdays: Vec<u32>,
        day_of_month: Option<u32>,
        start: &str,
        end: Option<&str>,
    ) -> RecurrenceRule {
        RecurrenceRule {
            recurrence_type,
            interval,
            weekdays,
            day_of_month,
            start_date: date(start),
            end_date: end.map(date),
        }
    }

    #[test]
    fn daily_repeats_every_day() {
        let r = rule(RecurrenceType::Daily, 1, vec![], None, "2026-03-01", None);
        let dates = occurrences(&r, date("2026-03-01"), date("2026-03-04"));
        assert_eq!(
            dates,
            vec![
                date("2026-03-01"),
                date("2026-03-02"),
                date("2026-03-03"),
                date("2026-03-04")
            ]
        );
    }

    #[test]
    fn custom_interval_counts_from_start() {
        let r = rule(RecurrenceType::Custom, 3, vec![], None, "2026-03-01", None);
        let dates = occurrences(&r, date("2026-03-02"), date("2026-03-10"));
        assert_eq!(
            dates,
            vec![date("2026-03-04"), date("2026-03-07"), date("2026-03-10")]
        );
    }

    #[test]
    fn weekly_selected_weekdays_respect_interval() {
        let r = rule(
            RecurrenceType::Weekly,
            1,
            vec![1, 3, 5],
            None,
            "2026-03-02",
            None,
        );
        let dates = occurrences(&r, date("2026-03-02"), date("2026-03-08"));
        assert_eq!(
            dates,
            vec![
                date("2026-03-02"), // Monday
                date("2026-03-04"), // Wednesday
                date("2026-03-06"), // Friday
            ]
        );
    }

    #[test]
    fn weekly_interval_skips_weeks() {
        let r = rule(
            RecurrenceType::Weekly,
            2,
            vec![1],
            None,
            "2026-03-02",
            None,
        );
        let dates = occurrences(&r, date("2026-03-02"), date("2026-03-20"));
        assert_eq!(
            dates,
            vec![date("2026-03-02"), date("2026-03-16")]
        );
    }

    #[test]
    fn monthly_day_31_uses_last_day_of_short_months() {
        let r = rule(
            RecurrenceType::Monthly,
            1,
            vec![],
            Some(31),
            "2026-01-01",
            None,
        );
        let dates = occurrences(&r, date("2026-01-01"), date("2026-04-30"));
        assert_eq!(
            dates,
            vec![
                date("2026-01-31"),
                date("2026-02-28"),
                date("2026-03-31"),
                date("2026-04-30"),
            ]
        );
    }

    #[test]
    fn monthly_not_before_start_date() {
        let r = rule(
            RecurrenceType::Monthly,
            1,
            vec![],
            Some(15),
            "2026-01-20",
            None,
        );
        let dates = occurrences(&r, date("2026-01-01"), date("2026-03-31"));
        assert_eq!(dates, vec![date("2026-02-15"), date("2026-03-15")]);
    }

    #[test]
    fn yearly_leap_day_falls_back_to_last_day() {
        let r = rule(RecurrenceType::Yearly, 1, vec![], None, "2028-02-29", None);
        let dates = occurrences(&r, date("2028-01-01"), date("2030-12-31"));
        assert_eq!(
            dates,
            vec![date("2028-02-29"), date("2029-02-28"), date("2030-02-28")]
        );
    }

    #[test]
    fn end_date_is_inclusive() {
        let r = rule(
            RecurrenceType::Daily,
            1,
            vec![],
            None,
            "2026-03-01",
            Some("2026-03-03"),
        );
        let dates = occurrences(&r, date("2026-03-01"), date("2026-03-10"));
        assert_eq!(
            dates,
            vec![date("2026-03-01"), date("2026-03-02"), date("2026-03-03")]
        );
    }

    #[test]
    fn window_is_respected() {
        let r = rule(RecurrenceType::Daily, 1, vec![], None, "2026-03-01", None);
        let dates = occurrences(&r, date("2026-03-05"), date("2026-03-07"));
        assert_eq!(
            dates,
            vec![date("2026-03-05"), date("2026-03-06"), date("2026-03-07")]
        );
    }
}
