import {
  addDays,
  differenceInCalendarDays,
  format,
  parse,
} from "date-fns";

/** Parses `YYYY-MM-DD` as a local calendar date (no UTC shifting). */
export function toDate(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  return toISODate(addDays(toDate(iso), days));
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function weekdayIndex(iso: string): number {
  const day = toDate(iso).getDay();
  return day === 0 ? 7 : day;
}

export function overdueDays(iso: string, today = todayISO()): number {
  return Math.max(0, differenceInCalendarDays(toDate(today), toDate(iso)));
}

export function formatLongDate(iso: string): string {
  return format(toDate(iso), "EEEE, MMMM d");
}

export function weekdayName(iso: string): string {
  return format(toDate(iso), "EEEE");
}

export function shortDate(iso: string): string {
  return format(toDate(iso), "MMM d");
}

export function weekdayShort(iso: string): string {
  return format(toDate(iso), "EEE");
}

export function monthYear(iso: string): string {
  return format(toDate(iso), "MMMM yyyy");
}

/**
 * Human label for an upcoming date relative to today: `Today`, `Tomorrow`,
 * otherwise `EEE, MMM d`.
 */
export function dayLabel(iso: string, today = todayISO()): string {
  const diff = differenceInCalendarDays(toDate(iso), toDate(today));
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return format(toDate(iso), "EEE, MMM d");
}

/** Formats `HH:MM` for display; falls back to the raw value. */
export function formatTime(time: string | null | undefined): string {
  if (!time) return "";
  const parsed = parse(time, "HH:mm", new Date(2000, 0, 1));
  if (Number.isNaN(parsed.getTime())) return time;
  return format(parsed, "HH:mm");
}

export function isToday(iso: string, today = todayISO()): boolean {
  return iso === today;
}
