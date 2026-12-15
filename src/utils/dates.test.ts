import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  dayLabel,
  formatLongDate,
  formatTime,
  overdueDays,
  shortDate,
  toDate,
  toISODate,
  weekdayIndex,
  weekdayName,
} from "./dates";

describe("date utilities", () => {
  it("round-trips ISO dates as local calendar dates", () => {
    expect(toISODate(toDate("2026-03-08"))).toBe("2026-03-08");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysISO("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysISO("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("computes overdue days from the calendar, not milliseconds", () => {
    expect(overdueDays("2026-03-01", "2026-03-04")).toBe(3);
    expect(overdueDays("2026-03-04", "2026-03-04")).toBe(0);
    expect(overdueDays("2026-03-10", "2026-03-04")).toBe(0);
  });

  it("labels today, tomorrow, and other days", () => {
    expect(dayLabel("2026-03-04", "2026-03-04")).toBe("Today");
    expect(dayLabel("2026-03-05", "2026-03-04")).toBe("Tomorrow");
    expect(dayLabel("2026-03-01", "2026-03-04")).toBe("Sun, Mar 1");
    expect(dayLabel("2026-03-09", "2026-03-04")).toBe("Mon, Mar 9");
  });

  it("uses ISO weekday numbering", () => {
    expect(weekdayIndex("2026-03-02")).toBe(1); // Monday
    expect(weekdayIndex("2026-03-08")).toBe(7); // Sunday
  });

  it("formats wall-clock times", () => {
    expect(formatTime("09:05")).toBe("09:05");
    expect(formatTime(null)).toBe("");
  });

  it("localizes date labels in Chinese", () => {
    expect(dayLabel("2026-03-04", "2026-03-04", "zh")).toBe("今天");
    expect(dayLabel("2026-03-05", "2026-03-04", "zh")).toBe("明天");
    expect(shortDate("2026-03-04", "zh")).toBe("3月4日");
    expect(weekdayName("2026-03-04", "zh")).toBe("星期三");
    expect(formatLongDate("2026-03-04", "zh")).toBe("3月4日 星期三");
  });
});
