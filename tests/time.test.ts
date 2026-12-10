import { describe, expect, it } from "vitest";

import {
  addDays,
  canCustomerCancelAt,
  formatDate,
  formatPrice,
  hasStarted,
  isDate,
  isPast,
  label,
  parseTime,
  shopClock,
  weekday,
} from "@/lib/domain/time";

describe("time", () => {
  it("formats and parses HH:MM", () => {
    expect(label(0)).toBe("00:00");
    expect(label(9 * 60 + 5)).toBe("09:05");
    expect(parseTime("09:05")).toBe(545);
    expect(parseTime("23:59")).toBe(1439);
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("bad")).toBeNull();
  });

  it("validates and shifts dates", () => {
    expect(isDate("2026-12-05")).toBe(true);
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("2026-2-5")).toBe(false);
    expect(addDays("2026-12-05", 1)).toBe("2026-12-06");
    expect(addDays("2026-12-05", -1)).toBe("2026-12-04");
  });

  it("computes weekday from UTC date", () => {
    expect(weekday("2026-12-05")).toBe(6); // Saturday
    expect(weekday("2026-12-06")).toBe(0); // Sunday
  });

  it("computes shop clock in Asia/Tashkent (UTC+5)", () => {
    const clock = shopClock(new Date("2026-12-05T19:30:00Z"));
    expect(clock.date).toBe("2026-12-06");
    expect(clock.minutes).toBe(30); // 00:30 +5
  });

  it("enforces customer cancellation cutoff", () => {
    const clock = { date: "2026-12-05", minutes: 10 * 60 };
    expect(canCustomerCancelAt("2026-12-05", 12 * 60, clock, 120)).toBe(true);
    expect(canCustomerCancelAt("2026-12-05", 11 * 60, clock, 120)).toBe(false);
    expect(canCustomerCancelAt("2026-12-04", 12 * 60, clock, 120)).toBe(false);
    expect(canCustomerCancelAt("2026-12-06", 9 * 60, clock, 120)).toBe(true);
  });

  it("detects past appointments by shop clock", () => {
    // isPast uses shopClock() internally (current time), so test a clearly past date.
    expect(isPast("2000-01-01", 600)).toBe(true);
    expect(hasStarted("2000-01-01", 600)).toBe(true);
    expect(hasStarted("2999-01-01", 600)).toBe(false);
  });

  it("formats dates and prices", () => {
    expect(formatDate("2026-12-05")).toContain("5");
    expect(formatDate("")).toBe("");
    expect(formatPrice(50000)).toContain("50");
    expect(formatPrice(50000)).toContain("UZS");
    expect(formatDate("2026-12-05", "ru-RU")).not.toBe(formatDate("2026-12-05", "en-GB"));
  });
});
