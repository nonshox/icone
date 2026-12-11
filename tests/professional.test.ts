import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toBarber, yearsSince } from "@/lib/domain/professional";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("yearsSince", () => {
  it("counts whole years from a stored YYYY-MM start", () => {
    expect(yearsSince("2020-06")).toBe(6);
    expect(yearsSince("2026-12")).toBe(0);
  });

  it("never goes negative for a future or malformed start", () => {
    expect(yearsSince("2027-01")).toBe(0);
    expect(yearsSince("")).toBe(0);
    expect(yearsSince("not-a-date")).toBe(0);
  });
});

describe("toBarber", () => {
  it("derives experience from `started` when no years column exists", () => {
    const barber = toBarber({ $id: "b1", name: "Ali", started: "2020-06" } as never);
    expect(barber.years).toBe(6);
  });

  it("prefers an explicit stored years value", () => {
    const barber = toBarber({ $id: "b1", name: "Ali", started: "2020-06", years: 2 } as never);
    expect(barber.years).toBe(2);
  });

  it("reads the stored rating snapshot and clamps it to 0..5", () => {
    expect(toBarber({ $id: "b1", rating: 4.5 } as never).rating).toBe(4.5);
    expect(toBarber({ $id: "b1", rating: 9 } as never).rating).toBe(5);
    expect(toBarber({ $id: "b1", rating: -1 } as never).rating).toBe(0);
  });
});
