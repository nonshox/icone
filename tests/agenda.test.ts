import { describe, expect, it } from "vitest";

import { buildAgenda } from "@/lib/domain/agenda";
import type { Status } from "@/lib/domain/types";

import { makeBookingRow } from "./fixtures";

const allowed = (status: Status): Status[] =>
  status === "confirmed"
    ? ["completed", "cancelled"]
    : status === "pending"
      ? ["confirmed", "cancelled"]
      : [];

describe("buildAgenda", () => {
  const date = "2026-12-10";
  const result = buildAgenda({
    date,
    today: date,
    nowMinutes: 680,
    workspace: { id: "b1", name: "Ali Barber", step: 15, buffer: 10, cutoff: 120 },
    windows: [{ start: 600, end: 720 }],
    breaks: [{ id: "br1", day: 4, start: 690, end: 700, note: "" }],
    allowed,
    bookings: [
      makeBookingRow({ id: "b1", start: 600, end: 670, status: "confirmed" }),
      makeBookingRow({ id: "b2", start: 630, end: 690, status: "pending" }),
      makeBookingRow({ id: "b3", start: 700, end: 730, status: "cancelled" }),
      makeBookingRow({ id: "b4", start: 540, end: 600, status: "completed" }),
    ],
  });

  it("derives service end, buffer and overrun", () => {
    const booking = result.bookings.find((row) => row.id === "b1")!;
    expect(booking.serviceEnd).toBe(660);
    expect(booking.bufferMinutes).toBe(10);
    expect(booking.overrunMinutes).toBe(10);
  });

  it("marks the earlier side of an overlap", () => {
    expect(result.bookings.find((row) => row.id === "b1")?.conflictsWithNext).toBe(true);
    expect(result.bookings.find((row) => row.id === "b2")?.conflictsWithNext).toBe(false);
  });

  it("exposes domain-allowed actions instead of a client table", () => {
    expect(result.bookings.find((row) => row.id === "b1")?.allowedTransitions).toEqual([
      "completed",
      "cancelled",
    ]);
    expect(result.bookings.find((row) => row.id === "b3")?.allowedTransitions).toEqual([]);
  });

  it("summarizes the day from real rows", () => {
    expect(result.summary.bookedMinutes).toBe(130);
    expect(result.summary.workingMinutes).toBe(120);
    expect(result.summary.utilizationPct).toBe(108);
    expect(result.summary.revenueUzs).toBe(100_000);
    expect(result.summary).toMatchObject({
      confirmed: 1,
      pending: 1,
      cancelled: 1,
      completed: 1,
    });
    // b1 already ended at 680, so the current/next visit is b2.
    expect(result.summary.next?.id).toBe("b2");
  });

  it("keeps the timetable data together", () => {
    expect(result.windows).toEqual([{ start: 600, end: 720 }]);
    expect(result.breaks).toHaveLength(1);
    expect(result.nowMinutes).toBe(680);
  });
});
