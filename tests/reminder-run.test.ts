import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getMany: vi.fn(),
  getBooking: vi.fn(),
  reconcile: vi.fn(),
  ensureReminder: vi.fn(),
  ensureReminders: vi.fn(),
  listDueNow: vi.fn(),
  listUnsettled: vi.fn(),
  markSent: vi.fn(),
  markSending: vi.fn(),
  getReminder: vi.fn(),
  notify: vi.fn(),
  getBarbers: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  getMany: mocks.getMany,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

vi.mock("@/lib/domain/booking", () => ({
  getBooking: mocks.getBooking,
  reconcileBookings: mocks.reconcile,
}));

vi.mock("@/lib/domain/booking-lock", () => ({
  withBookingLeases: async (
    keys: string[],
    fn: (guard: { keys: string[]; assert: () => Promise<void> }) => Promise<unknown>,
  ) => ({ ok: true, value: await fn({ keys, assert: async () => undefined }) }),
}));

vi.mock("@/lib/domain/reminders", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/domain/reminders")>();
  return {
    ...actual,
    ensureReminder: mocks.ensureReminder,
    ensureReminders: mocks.ensureReminders,
    listDueNow: mocks.listDueNow,
    listUnsettled: mocks.listUnsettled,
    markSent: mocks.markSent,
    markSending: mocks.markSending,
    getReminder: mocks.getReminder,
  };
});

vi.mock("@/lib/domain/notify", () => ({
  chatOf: (userId: string) => (userId.startsWith("tg_") ? Number(userId.slice(3)) : null),
  notify: mocks.notify,
}));

vi.mock("@/lib/domain/professional", () => ({ getBarbers: mocks.getBarbers }));

import { runReminders } from "@/lib/domain/reminder-run";
import { shopInstant } from "@/lib/domain/time";

import { makeBookingRow } from "./fixtures";

const DATE = "2030-01-01";

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.list.mockResolvedValue([]);
  mocks.getMany.mockImplementation(async (_table: string, ids: string[]) =>
    Promise.all(ids.map(async (id) => ({ ...((await mocks.getBooking(id)) ?? {}), $id: id }))),
  );
  mocks.ensureReminders.mockResolvedValue(0);
  mocks.listDueNow.mockResolvedValue([]);
  mocks.listUnsettled.mockResolvedValue([]);
  mocks.reconcile.mockResolvedValue(0);
  mocks.notify.mockResolvedValue(true);
  mocks.markSent.mockResolvedValue(undefined);
  mocks.markSending.mockResolvedValue(undefined);
  mocks.getReminder.mockResolvedValue({ id: "r1", state: "pending" });
  mocks.getBarbers.mockResolvedValue(new Map([["b1", { name: "Ali Barber" }]]));
});

describe("runReminders planning", () => {
  it("uses the authoritative v2 start when queueing", async () => {
    mocks.list.mockResolvedValue([
      {
        $id: "bk1",
        date: DATE,
        status: "confirmed",
        customer_id: "tg_1",
        start: 300,
        start_minute: 600,
        end_minute: 660,
      },
    ]);

    await runReminders();

    expect(mocks.ensureReminders).toHaveBeenCalledWith([
      expect.objectContaining({
        user: "tg_1",
        booking: "bk1",
        date: DATE,
        at: 480,
      }),
    ]);
  });

  it("settles a legacy reminder without due_at", async () => {
    mocks.listUnsettled.mockResolvedValue([
      {
        id: "r-legacy",
        user: "tg_1",
        booking: "bk1",
        date: "",
        at: 0,
        state: "pending",
        tries: 0,
        dueAt: 0,
        kind: "reminder",
      },
    ]);
    mocks.getBooking.mockResolvedValue(
      makeBookingRow({ id: "bk1", date: DATE, start: 600, end: 660 }),
    );

    const counts = await runReminders();

    expect(mocks.ensureReminder).toHaveBeenCalledWith(
      expect.objectContaining({ booking: "bk1", date: DATE, at: 480 }),
    );
    expect(counts.skipped).toBe(1);
  });
});

describe("runReminders delivery", () => {
  it("re-queues a reminder whose booking moved instead of sending it", async () => {
    mocks.listDueNow.mockResolvedValue([
      {
        id: "r1",
        user: "tg_1",
        booking: "bk1",
        date: DATE,
        at: 480,
        state: "pending",
        tries: 0,
        dueAt: shopInstant(DATE, 480),
        kind: "reminder",
      },
    ]);
    mocks.getBooking.mockResolvedValue(
      makeBookingRow({ id: "bk1", date: DATE, start: 630, end: 690 }),
    );

    const counts = await runReminders();

    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.markSent).not.toHaveBeenCalled();
    expect(mocks.ensureReminder).toHaveBeenCalledWith(
      expect.objectContaining({ booking: "bk1", at: 510 }),
    );
    expect(counts.skipped).toBe(1);
  });

  it("delivers a matching reminder and closes the row", async () => {
    mocks.listDueNow.mockResolvedValue([
      {
        id: "r1",
        user: "tg_1",
        booking: "bk1",
        date: DATE,
        at: 510,
        state: "pending",
        tries: 0,
        dueAt: shopInstant(DATE, 510),
        kind: "reminder",
      },
    ]);
    mocks.getBooking.mockResolvedValue(
      makeBookingRow({ id: "bk1", date: DATE, start: 630, end: 690 }),
    );

    const counts = await runReminders();

    expect(mocks.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "tg_1", key: "reminder" }),
    );
    expect(mocks.markSent).toHaveBeenCalledWith("r1");
    expect(counts.sent).toBe(1);
  });

  it("does not send twice when another run already closed the row", async () => {
    mocks.listDueNow.mockResolvedValue([
      {
        id: "r1",
        user: "tg_1",
        booking: "bk1",
        date: DATE,
        at: 510,
        state: "pending",
        tries: 0,
        dueAt: shopInstant(DATE, 510),
        kind: "reminder",
      },
    ]);
    mocks.getBooking.mockResolvedValue(
      makeBookingRow({ id: "bk1", date: DATE, start: 630, end: 690 }),
    );
    mocks.getReminder.mockResolvedValue({ id: "r1", state: "sent" });

    const counts = await runReminders();

    expect(mocks.notify).not.toHaveBeenCalled();
    expect(counts.skipped).toBe(1);
  });

  it("closes a reminder whose booking was cancelled", async () => {
    mocks.listDueNow.mockResolvedValue([
      {
        id: "r1",
        user: "tg_1",
        booking: "bk1",
        date: DATE,
        at: 510,
        state: "pending",
        tries: 0,
        dueAt: shopInstant(DATE, 510),
        kind: "reminder",
      },
    ]);
    mocks.getBooking.mockResolvedValue(makeBookingRow({ id: "bk1", status: "cancelled" }));

    const counts = await runReminders();

    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.markSent).toHaveBeenCalledWith("r1");
    expect(counts.skipped).toBe(1);
  });

  it("runs reconciliation only when asked", async () => {
    await runReminders();
    expect(mocks.reconcile).not.toHaveBeenCalled();

    await runReminders({ reconcile: true });
    expect(mocks.reconcile).toHaveBeenCalledTimes(1);
  });
});
