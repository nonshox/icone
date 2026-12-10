import { describe, expect, it } from "vitest";

import { reschedulePoint } from "@/lib/client/reschedule";

describe("reschedulePoint", () => {
  it("accepts the HH:MM values the dashboard time input produces", () => {
    expect(reschedulePoint("2026-12-10", "09:30")).toEqual({ date: "2026-12-10", start: 570 });
    expect(reschedulePoint("2026-12-10", "00:00")).toEqual({ date: "2026-12-10", start: 0 });
    expect(reschedulePoint("2026-12-10", "23:59")).toEqual({ date: "2026-12-10", start: 1439 });
  });

  it("rejects malformed times and dates", () => {
    // The old dashboard regex never matched a real HH:MM value; these cases
    // pin the grammar so that regression cannot come back silently.
    expect(reschedulePoint("2026-12-10", "9:30")).toBeNull();
    expect(reschedulePoint("2026-12-10", "24:00")).toBeNull();
    expect(reschedulePoint("2026-12-10", "09:60")).toBeNull();
    expect(reschedulePoint("2026-12-10", "")).toBeNull();
    expect(reschedulePoint("", "09:30")).toBeNull();
    expect(reschedulePoint("2026-02-30", "09:30")).toBeNull();
  });
});
