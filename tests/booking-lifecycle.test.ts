import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withLocks: vi.fn(),
  isBookableDate: vi.fn(),
  isFree: vi.fn(),
  getSlots: vi.fn(),
  busyFor: vi.fn(),
  loadDayContext: vi.fn(),
  intervalFits: vi.fn(),
  slotsOf: vi.fn(),
  getBarber: vi.fn(),
  isBookable: vi.fn(),
  resolveOffer: vi.fn(),
  resolveOffers: vi.fn(),
  servicesFor: vi.fn(),
  syncReminders: vi.fn(),
  create: vi.fn(),
  list: vi.fn(),
  first: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
  count: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/domain/booking-lock", () => ({
  withBookingLeases: mocks.withLocks,
}));

vi.mock("@/lib/domain/availability", () => ({
  HORIZON_DAYS: 60,
  LEAD_MINUTES: 30,
  isBookableDate: mocks.isBookableDate,
  isFree: mocks.isFree,
  getSlots: mocks.getSlots,
  busyFor: mocks.busyFor,
  loadDayContext: mocks.loadDayContext,
  intervalFits: mocks.intervalFits,
  slotsOf: mocks.slotsOf,
}));

vi.mock("@/lib/domain/catalog", () => ({
  resolveOffer: mocks.resolveOffer,
  resolveOffers: mocks.resolveOffers,
  servicesFor: mocks.servicesFor,
}));

vi.mock("@/lib/domain/professional", () => ({
  getBarber: mocks.getBarber,
  isBookable: mocks.isBookable,
}));

vi.mock("@/lib/domain/reminders", () => ({
  syncRemindersForBooking: mocks.syncReminders,
}));

vi.mock("@/lib/domain/crud", () => ({
  create: mocks.create,
  list: mocks.list,
  first: mocks.first,
  get: mocks.get,
  update: mocks.update,
  count: mocks.count,
  remove: mocks.remove,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

import { book, reschedule } from "@/lib/domain/booking";
import type { Booking, OfferedService } from "@/lib/domain/types";

import { makeBarber } from "./fixtures";

const offer: OfferedService = {
  id: "s1",
  barber: "b1",
  name: "Haircut",
  note: "",
  price: 50_000,
  time: 60,
  buffer: 0,
  active: true,
  image: "",
  category: "Hair",
  featured: false,
  sort: 0,
  ownPrice: 50_000,
  ownTime: 60,
  assigned: true,
};

const createdRow = {
  $id: "bk-new",
  $createdAt: "2026-12-01T10:00:00.000Z",
  date: "2030-01-01",
  status: "confirmed",
  barber_id: "b1",
  customer_id: "tg_1",
  start: 600,
  end: 670,
  start_minute: 600,
  end_minute: 670,
  price: 50_000,
  total_price: 50_000,
  items: JSON.stringify([{ service: "s1", name: "Haircut", price: 50_000, time: 60 }]),
};

const existingRow = {
  ...createdRow,
  $id: "bk-old",
  $createdAt: "2026-11-01T10:00:00.000Z",
  start: 620,
  end: 700,
  start_minute: 620,
  end_minute: 700,
};

const booking: Booking = {
  id: "bk-old",
  user: "tg_1",
  barber: "b1",
  service: "s1",
  items: ["s1"],
  itemDetails: [{ service: "s1", name: "Haircut", price: 50_000, time: 60 }],
  date: "2030-01-01",
  start: 600,
  end: 660,
  price: 50_000,
  status: "confirmed",
  source: "online",
  note: "",
  private: "",
  createdby: "tg_1",
  created: "2026-11-01T10:00:00.000Z",
  customerName: "Customer One",
  customerPhone: "+998901112233",
};

const bookingRow = {
  $id: booking.id,
  $createdAt: booking.created,
  customer_id: booking.user,
  barber_id: booking.barber,
  service: booking.service,
  items: JSON.stringify(booking.itemDetails),
  date: booking.date,
  start: booking.start,
  end: booking.end,
  start_minute: booking.start,
  end_minute: booking.end,
  price: booking.price,
  total_price: booking.price,
  status: booking.status,
  customer_phone: booking.customerPhone,
};

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.withLocks.mockImplementation(
    async (
      keys: string[],
      fn: (guard: { keys: string[]; assert: () => Promise<void> }) => Promise<unknown>,
    ) => ({
      ok: true,
      value: await fn({ keys, assert: async () => undefined }),
    }),
  );
  mocks.isBookableDate.mockReturnValue(true);
  mocks.loadDayContext.mockResolvedValue({ windows: [], busy: [] });
  mocks.intervalFits.mockReturnValue(true);
  mocks.slotsOf.mockReturnValue([{ start: 660, end: 730, label: "11:00" }]);
  mocks.busyFor.mockResolvedValue([]);
  mocks.getBarber.mockResolvedValue(makeBarber());
  mocks.isBookable.mockReturnValue(true);
  mocks.resolveOffer.mockResolvedValue(offer);
  mocks.resolveOffers.mockResolvedValue([offer]);
  mocks.servicesFor.mockResolvedValue([offer]);
  mocks.syncReminders.mockResolvedValue(undefined);
  mocks.create.mockResolvedValue(createdRow);
  mocks.update.mockResolvedValue({
    ...createdRow,
    start: 660,
    end: 730,
    start_minute: 660,
    end_minute: 730,
  });
});

describe("book", () => {
  it("writes one time representation and the customer snapshot", async () => {
    mocks.list.mockResolvedValueOnce([]).mockResolvedValue([createdRow]);

    const result = await book({
      user: "tg_1",
      customerName: "Customer One",
      customerPhone: "+998901112233",
      barber: "b1",
      services: ["s1"],
      date: "2030-01-01",
      start: 600,
    });

    expect(result.ok).toBe(true);
    expect(mocks.create).toHaveBeenCalledWith(
      "bookings",
      expect.objectContaining({
        start: 600,
        start_minute: 600,
        end: 670,
        end_minute: 670,
        price: 50_000,
        total_price: 50_000,
        customer_phone: "+998901112233",
      }),
    );
    expect(mocks.syncReminders).toHaveBeenCalled();
  });

  it("refuses a start that is not on the barber's slot grid", async () => {
    const result = await book({
      user: "tg_1",
      barber: "b1",
      services: ["s1"],
      date: "2030-01-01",
      start: 607,
    });

    expect(result).toMatchObject({ ok: false, status: 400, code: "bad_time" });
    expect(mocks.intervalFits).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("refuses a customer who already holds an overlapping visit", async () => {
    mocks.list.mockResolvedValue([existingRow]);

    const result = await book({
      user: "tg_1",
      barber: "b1",
      services: ["s1"],
      date: "2030-01-01",
      start: 600,
    });

    expect(result).toMatchObject({ ok: false, status: 409, code: "already_booked" });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("returns busy without writing when another writer holds the lease", async () => {
    mocks.withLocks.mockResolvedValueOnce({ ok: false, busy: true });

    const result = await book({
      user: "tg_1",
      barber: "b1",
      services: ["s1"],
      date: "2030-01-01",
      start: 600,
    });

    expect(result).toMatchObject({ ok: false, status: 409, code: "busy" });
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("reschedule", () => {
  it("refuses a terminal booking", async () => {
    mocks.first.mockResolvedValue(null);

    const result = await reschedule({
      booking: { ...booking, status: "cancelled" },
      date: "2030-01-01",
      start: 660,
      by: "tg_1",
    });

    expect(result).toMatchObject({ ok: false, status: 409, code: "bad_status" });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("writes both time representations after re-checking the slot", async () => {
    mocks.first.mockResolvedValue(bookingRow);
    mocks.list.mockResolvedValue([]);

    const result = await reschedule({
      booking,
      date: "2030-01-01",
      start: 660,
      by: "tg_1",
    });

    expect(result.ok).toBe(true);
    expect(mocks.update).toHaveBeenCalledWith(
      "bookings",
      booking.id,
      expect.objectContaining({
        start: 660,
        start_minute: 660,
        end: 730,
        end_minute: 730,
      }),
    );
    expect(mocks.syncReminders).toHaveBeenCalled();
  });
});
