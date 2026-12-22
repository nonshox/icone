import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getBooking: vi.fn(),
  logStatus: vi.fn(),
  toBooking: vi.fn(),
  getBarbers: vi.fn(),
  cancelReminders: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  withBookingLeases: vi.fn(),
}));

vi.mock("@/lib/domain/booking", () => ({
  getBooking: mocks.getBooking,
  logStatus: mocks.logStatus,
  toBooking: mocks.toBooking,
}));

vi.mock("@/lib/domain/booking-lock", () => ({ withBookingLeases: mocks.withBookingLeases }));

vi.mock("@/lib/domain/professional", () => ({ getBarbers: mocks.getBarbers }));
vi.mock("@/lib/domain/reminders", () => ({ cancelReminders: mocks.cancelReminders }));

vi.mock("@/lib/domain/crud", () => ({
  count: mocks.count,
  update: mocks.update,
  bool: vi.fn(),
  create: vi.fn(),
  first: vi.fn(),
  getMany: vi.fn(),
  list: vi.fn(),
  num: vi.fn(),
  str: vi.fn(),
}));

import { allowedTransitions, canTransition, transition } from "@/lib/domain/appointment";

import { makeBookingRow } from "./fixtures";

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.getBooking.mockResolvedValue(makeBookingRow({ status: "confirmed" }));
  mocks.logStatus.mockResolvedValue("log-1");
  mocks.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1);
  mocks.update.mockResolvedValue(makeBookingRow({ status: "cancelled" }));
  mocks.toBooking.mockReturnValue(makeBookingRow({ status: "cancelled" }));
  mocks.cancelReminders.mockResolvedValue(0);
  mocks.withBookingLeases.mockImplementation(
    async (_keys: string[], fn: (guard: unknown) => Promise<unknown>) => ({
      ok: true,
      value: await fn({ keys: [], assert: async () => undefined }),
    }),
  );
});

describe("canTransition", () => {
  it("allows the lifecycle edges", () => {
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("pending", "cancelled")).toBe(true);
    expect(canTransition("confirmed", "completed")).toBe(true);
    expect(canTransition("confirmed", "no_show")).toBe(true);
  });

  it("rejects skips and terminal changes", () => {
    expect(canTransition("pending", "completed")).toBe(false);
    expect(canTransition("cancelled", "confirmed")).toBe(false);
    expect(canTransition("completed", "cancelled")).toBe(false);
  });

  it("exposes exactly the edges the machine accepts", () => {
    const statuses = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;
    for (const from of statuses) {
      for (const to of statuses) {
        expect(allowedTransitions(from).includes(to)).toBe(canTransition(from, to));
      }
    }
  });
});

describe("transition", () => {
  it("cancels the queued reminders when the visit becomes terminal", async () => {
    const booking = makeBookingRow({ status: "confirmed" });
    const result = await transition({ booking, to: "cancelled", by: "tg_1" });

    expect(result.ok).toBe(true);
    expect(mocks.update).toHaveBeenCalled();
    expect(mocks.cancelReminders).toHaveBeenCalledWith(booking.id);
  });

  it("rejects an invalid transition before writing anything", async () => {
    const booking = makeBookingRow({ status: "pending" });
    mocks.getBooking.mockResolvedValue(booking);
    const result = await transition({ booking, to: "completed", by: "tg_1" });

    expect(result).toMatchObject({ ok: false, status: 409, code: "bad_transition" });
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.cancelReminders).not.toHaveBeenCalled();
  });

  it("refuses a concurrent claim", async () => {
    mocks.count.mockReset();
    mocks.count.mockResolvedValueOnce(0).mockResolvedValueOnce(2);

    const booking = makeBookingRow({ status: "confirmed" });
    const result = await transition({ booking, to: "cancelled", by: "tg_1" });

    expect(result).toMatchObject({ ok: false, status: 409, code: "transition_conflict" });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("is idempotent in a terminal state and still settles reminders", async () => {
    const booking = makeBookingRow({ status: "cancelled" });
    mocks.getBooking.mockResolvedValue(booking);

    const result = await transition({ booking, to: "cancelled", by: "tg_1" });

    expect(result.ok).toBe(true);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.cancelReminders).toHaveBeenCalledWith(booking.id);
  });
});
