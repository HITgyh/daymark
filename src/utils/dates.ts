import {
  addDays,
  differenceInCalendarDays,
  format,
  parse,
} from "date-fns";
import { zhCN } from "date-fns/locale";

import type { Language } from "@/types";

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

export function formatLongDate(
  iso: string,
  language: Language = "en",
): string {
  const date = toDate(iso);
  if (language === "zh") {
    return `${date.getMonth() + 1}月${date.getDate()}日 ${weekdayName(iso, language)}`;
  }
  return format(date, "EEEE, MMMM d");
}

export function weekdayName(iso: string, language: Language = "en"): string {
  const date = toDate(iso);
  return language === "zh"
    ? format(date, "EEEE", { locale: zhCN })
    : format(date, "EEEE");
}

export function shortDate(iso: string, language: Language = "en"): string {
  const date = toDate(iso);
  if (language === "zh") {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return format(date, "MMM d");
}

export function weekdayShort(iso: string, language: Language = "en"): string {
  const date = toDate(iso);
  return language === "zh"
    ? format(date, "EEE", { locale: zhCN })
    : format(date, "EEE");
}

export function monthYear(iso: string, language: Language = "en"): string {
  const date = toDate(iso);
  if (language === "zh") {
    return `${date.getFullYear()}年${date.getMonth() + 1}月`;
  }
  return format(date, "MMMM yyyy");
}

/**
 * Human label for an upcoming date relative to today: `Today`, `Tomorrow`,
 * otherwise `EEE, MMM d` (localized).
 */
export function dayLabel(
  iso: string,
  today = todayISO(),
  language: Language = "en",
): string {
  const diff = differenceInCalendarDays(toDate(iso), toDate(today));
  if (diff === 0) return language === "zh" ? "今天" : "Today";
  if (diff === 1) return language === "zh" ? "明天" : "Tomorrow";
  if (diff === -1) return language === "zh" ? "昨天" : "Yesterday";
  if (language === "zh") {
    return `${shortDate(iso, language)} ${weekdayShort(iso, language)}`;
  }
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
