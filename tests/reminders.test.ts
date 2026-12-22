import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  list: vi.fn(),
  update: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  create: mocks.create,
  list: mocks.list,
  update: mocks.update,
  get: mocks.get,
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
}));

import {
  cancelReminders,
  dueForBooking,
  ensureReminder,
  listDueNow,
  listUnsettled,
  markFailed,
  markSent,
  reminderDueAt,
  reminderMatchesBooking,
} from "@/lib/domain/reminders";
import { shopInstant } from "@/lib/domain/time";

let byBookingId: Array<Record<string, unknown>> = [];
let byBooking: Array<Record<string, unknown>> = [];

beforeEach(() => {
  byBookingId = [];
  byBooking = [];
  mocks.create.mockReset();
  mocks.update.mockReset();
  mocks.list.mockReset();
  mocks.list.mockImplementation(async () => {
    const index = mocks.list.mock.calls.length - 1;
    // rowsForBooking always reads the current column first, then the legacy one.
    return index % 2 === 0 ? byBookingId : byBooking;
  });
  mocks.create.mockResolvedValue({ $id: "r-new" });
  mocks.update.mockResolvedValue({ $id: "r1" });
});

describe("shop time", () => {
  it("turns a shop date and minute into an instant", () => {
    // Tashkent midnight is 19:00 UTC on the previous day.
    expect(new Date(shopInstant("2026-12-11", 0)).toISOString()).toBe("2026-12-10T19:00:00.000Z");
    expect(new Date(shopInstant("2026-12-11", 600)).toISOString()).toBe("2026-12-11T05:00:00.000Z");
  });

  it("rolls negative minutes into the previous day", () => {
    expect(new Date(shopInstant("2026-12-11", -90)).toISOString()).toBe("2026-12-10T17:30:00.000Z");
  });
});

describe("reminder time matching", () => {
  it("matches an after-midnight visit even though the due date is the day before", () => {
    const booking = { date: "2026-12-11", start: 30 };
    const dueAt = dueForBooking(booking);

    expect(dueAt).toBe(shopInstant("2026-12-11", -90));
    expect(reminderMatchesBooking({ dueAt }, booking)).toBe(true);
  });

  it("rejects a reminder from the old time after a reschedule", () => {
    const booking = { date: "2026-12-11", start: 630 };
    expect(reminderMatchesBooking({ dueAt: shopInstant("2026-12-11", 480) }, booking)).toBe(false);
    expect(reminderDueAt("2026-12-11", 510)).toBe(shopInstant("2026-12-11", 510));
  });
});

describe("ensureReminder", () => {
  it("creates one row for the current time", async () => {
    const created = await ensureReminder({
      user: "tg_1",
      booking: "bk1",
      date: "2026-12-11",
      at: 510,
    });

    expect(created).toBe(true);
    expect(mocks.create).toHaveBeenCalledWith(
      "reminders",
      expect.objectContaining({
        // v1 columns still required by the deployed schema
        user: "tg_1",
        booking: "bk1",
        date: "2026-12-11",
        at: 510,
        // canonical v2 columns
        user_id: "tg_1",
        booking_id: "bk1",
        kind: "reminder",
        due_at: shopInstant("2026-12-11", 510),
        status: "pending",
        state: "pending",
      }),
    );
  });

  it("does not rewrite an unchanged pending row", async () => {
    byBookingId = [
      {
        $id: "r1",
        kind: "reminder",
        due_at: shopInstant("2026-12-11", 510),
        status: "pending",
        user_id: "tg_1",
      },
    ];

    const created = await ensureReminder({
      user: "tg_1",
      booking: "bk1",
      date: "2026-12-11",
      at: 510,
    });

    expect(created).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("never reopens a sent row for the same due time", async () => {
    byBookingId = [
      {
        $id: "r1",
        kind: "reminder",
        due_at: shopInstant("2026-12-11", 510),
        status: "sent",
        user_id: "tg_1",
      },
    ];

    const created = await ensureReminder({
      user: "tg_1",
      booking: "bk1",
      date: "2026-12-11",
      at: 510,
    });

    expect(created).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("reopens a sent row when the booking moved", async () => {
    byBookingId = [
      { $id: "r1", due_at: shopInstant("2026-12-11", 480), status: "sent", user_id: "tg_1" },
    ];

    await ensureReminder({ user: "tg_1", booking: "bk1", date: "2026-12-11", at: 510 });

    expect(mocks.update).toHaveBeenCalledWith(
      "reminders",
      "r1",
      expect.objectContaining({ due_at: shopInstant("2026-12-11", 510), status: "pending" }),
    );
  });

  it("finds a legacy row keyed by `booking`", async () => {
    byBooking = [{ $id: "r-old", due_at: 1, status: "pending", user_id: "tg_1" }];

    await ensureReminder({ user: "tg_1", booking: "bk1", date: "2026-12-11", at: 510 });

    expect(mocks.update).toHaveBeenCalledWith(
      "reminders",
      "r-old",
      expect.objectContaining({ due_at: shopInstant("2026-12-11", 510) }),
    );
  });
});

describe("cancelReminders", () => {
  it("closes every pending row for the booking", async () => {
    byBookingId = [{ $id: "r1", status: "pending" }];

    await expect(cancelReminders("bk1")).resolves.toBe(1);
    expect(mocks.update).toHaveBeenCalledWith(
      "reminders",
      "r1",
      expect.objectContaining({ status: "cancelled", state: "cancelled" }),
    );
  });
});

describe("reminder write outcomes", () => {
  it("retires a duplicate legacy row instead of leaving two reminders", async () => {
    byBookingId = [
      {
        $id: "r-canonical",
        kind: "reminder",
        due_at: shopInstant("2026-12-11", 510),
        status: "pending",
        user_id: "tg_1",
      },
      { $id: "r-legacy", kind: "before", due_at: 1, status: "pending", user_id: "tg_1" },
    ];

    await ensureReminder({ user: "tg_1", booking: "bk1", date: "2026-12-11", at: 510 });

    expect(mocks.update).toHaveBeenCalledWith(
      "reminders",
      "r-legacy",
      expect.objectContaining({ status: "cancelled", state: "cancelled" }),
    );
  });

  it("propagates a real Appwrite write failure", async () => {
    mocks.create.mockRejectedValue({ code: 500, message: "boom" });

    await expect(
      ensureReminder({ user: "tg_1", booking: "bk1", date: "2026-12-11", at: 510 }),
    ).rejects.toMatchObject({ code: 500 });
  });

  it("converges on the winner after a 409 race", async () => {
    mocks.list
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          $id: "r-winner",
          kind: "reminder",
          due_at: 1,
          status: "pending",
          user_id: "tg_1",
        },
      ])
      .mockResolvedValueOnce([]);
    mocks.create.mockRejectedValue({ code: 409 });

    await expect(
      ensureReminder({ user: "tg_1", booking: "bk1", date: "2026-12-11", at: 510 }),
    ).resolves.toBe(false);
    expect(mocks.update).toHaveBeenCalledWith(
      "reminders",
      "r-winner",
      expect.objectContaining({ due_at: shopInstant("2026-12-11", 510) }),
    );
  });

  it("marks a row sent in both representations", async () => {
    await markSent("r1");

    expect(mocks.update).toHaveBeenCalledWith(
      "reminders",
      "r1",
      expect.objectContaining({ status: "sent", state: "sent" }),
    );
  });

  it("records retries until the max in both representations", async () => {
    await expect(markFailed("r1", 0, 2)).resolves.toBe(false);
    expect(mocks.update).toHaveBeenLastCalledWith(
      "reminders",
      "r1",
      expect.objectContaining({ attempts: 1, tries: 1 }),
    );

    await expect(markFailed("r1", 1, 2)).resolves.toBe(true);
    expect(mocks.update).toHaveBeenLastCalledWith(
      "reminders",
      "r1",
      expect.objectContaining({ status: "failed", state: "failed" }),
    );
  });
});

describe("queue selection", () => {
  it("lists due rows from the authoritative due_at", async () => {
    byBookingId = [{ $id: "r1", due_at: 100, status: "pending", user_id: "tg_1" }];

    const rows = await listDueNow(200);

    expect(rows).toHaveLength(1);
    expect(rows[0].dueAt).toBe(100);
  });

  it("lists legacy rows that have no usable due_at", async () => {
    byBookingId = [{ $id: "r-old", due_at: 0, status: "pending", user_id: "tg_1" }];

    const rows = await listUnsettled();

    expect(rows.map((row) => row.id)).toEqual(["r-old"]);
  });
});
