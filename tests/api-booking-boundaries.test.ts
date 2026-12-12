import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  list: vi.fn(),
  toBooking: vi.fn(),
  book: vi.fn(),
  normalizeStatus: vi.fn((value: string) => value),
  reschedule: vi.fn(),
  toBookingRow: vi.fn(),
  toBookingRows: vi.fn(),
  appointmentDetail: vi.fn(),
  cancelByCustomer: vi.fn(),
  customerCanCancel: vi.fn(() => true),
  transition: vi.fn(),
  notify: vi.fn(),
  notifyMany: vi.fn(),
  appointmentParams: vi.fn(),
  getBarber: vi.fn(),
  reviewForBooking: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({
  requireUser: mocks.requireUser,
  requireCap: vi.fn(),
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({ list: mocks.list }));

vi.mock("@/lib/domain/booking", () => ({
  toBooking: mocks.toBooking,
  book: mocks.book,
  normalizeStatus: mocks.normalizeStatus,
  reschedule: mocks.reschedule,
}));

vi.mock("@/lib/domain/appointment", () => ({
  toBookingRow: mocks.toBookingRow,
  toBookingRows: mocks.toBookingRows,
  appointmentDetail: mocks.appointmentDetail,
  cancelByCustomer: mocks.cancelByCustomer,
  customerCanCancel: mocks.customerCanCancel,
  transition: mocks.transition,
}));

vi.mock("@/lib/domain/notify", () => ({
  notify: mocks.notify,
  notifyMany: mocks.notifyMany,
  appointmentParams: mocks.appointmentParams,
}));

vi.mock("@/lib/domain/professional", () => ({
  getBarber: mocks.getBarber,
  toBarber: (row: unknown) => row,
}));

vi.mock("@/lib/domain/review", () => ({ reviewForBooking: mocks.reviewForBooking }));

vi.mock("@/lib/domain/account", () => ({
  ensureProfile: vi.fn(),
  getProfile: vi.fn(),
  setRole: vi.fn(),
}));

vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ ok: true, remaining: 1, retryAfter: 0 })),
  clientIp: () => "1.2.3.4",
}));

import { GET as listBookings, POST as createBooking } from "@/app/api/bookings/route";
import { GET as getBooking, PATCH as updateBooking } from "@/app/api/bookings/[id]/route";
import { apiError } from "@/lib/http";
import { guestBookingToken } from "@/lib/guest-booking";

import { makeActor, makeBarber, makeBookingRow } from "./fixtures";

const customer = makeActor({ userId: "tg_1" });
const barber = makeActor({ userId: "tg_barber", role: "barber", barberId: "b1" });
const admin = makeActor({ userId: "tg_admin", role: "admin" });

function signedIn(actor: ReturnType<typeof makeActor>) {
  mocks.requireUser.mockResolvedValue({ ok: true, actor });
}

function context(id = "bk1") {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  process.env.GUEST_SECRET = "g".repeat(32);
  mocks.requireUser.mockReset();
  mocks.list.mockReset();
  mocks.toBookingRows.mockReset();
  mocks.toBooking.mockReset();
  mocks.appointmentDetail.mockReset();
  mocks.reviewForBooking.mockReset();
  mocks.toBooking.mockImplementation((row: unknown) => row);
  mocks.list.mockImplementation(async (table: string) =>
    table === "reviews" ? [] : [{ id: "raw" }],
  );
});

afterEach(() => {
  delete process.env.GUEST_SECRET;
});

describe("GET /api/bookings (customer scopes)", () => {
  it("serializes the customer's own visit without internal fields", async () => {
    signedIn(customer);
    mocks.toBookingRows.mockResolvedValue([makeBookingRow()]);

    const response = await listBookings(new NextRequest("http://localhost/api/bookings"));
    const body = await response.json();
    const json = JSON.stringify(body);

    expect(response.status).toBe(200);
    expect(body.bookings[0]).not.toHaveProperty("private");
    expect(body.bookings[0]).not.toHaveProperty("contact");
    expect(body.bookings[0]).not.toHaveProperty("createdby");
    expect(json).not.toContain("staff-only note");
    expect(json).not.toContain("contact-1");

    // Both schema generations: a legacy row may only carry `user`.
    const bookingQuery = mocks.list.mock.calls
      .find((call) => call[0] === "bookings")?.[1]
      .join(" ");
    expect(bookingQuery).toContain("customer_id");
    expect(bookingQuery).toContain("user");
  });

  it("rejects an anonymous caller", async () => {
    mocks.requireUser.mockResolvedValue({
      ok: false,
      response: apiError("Sign in to continue.", 401, "signed_out"),
    });

    const response = await listBookings(new NextRequest("http://localhost/api/bookings"));
    expect(response.status).toBe(401);
  });
});

describe("GET /api/bookings?date= (staff agenda)", () => {
  it("keeps the operational fields a professional needs", async () => {
    signedIn(barber);
    mocks.toBookingRows.mockResolvedValue([makeBookingRow({ barber: "b1" })]);

    const response = await listBookings(
      new NextRequest("http://localhost/api/bookings?date=2026-12-10"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.bookings[0].private).toBe("staff-only note");
    expect(body.bookings[0].customerPhone).toBe("+998901112233");
    expect(body.bookings[0].customerName).toBe("Customer One");
  });

  it("refuses a customer", async () => {
    signedIn(customer);

    const response = await listBookings(
      new NextRequest("http://localhost/api/bookings?date=2026-12-10"),
    );
    expect(response.status).toBe(403);
  });
});

describe("GET /api/bookings?scope=workspace", () => {
  it("returns the active workspace's visits with staff fields", async () => {
    signedIn(barber);
    mocks.toBookingRows.mockResolvedValue([makeBookingRow({ barber: "b1" })]);

    const response = await listBookings(
      new NextRequest("http://localhost/api/bookings?scope=workspace"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.bookings[0].private).toBe("staff-only note");
    expect(body.bookings[0].customerName).toBe("Customer One");
  });

  it("refuses another professional's workspace", async () => {
    signedIn(barber);

    const response = await listBookings(
      new NextRequest("http://localhost/api/bookings?scope=workspace&barber=b2"),
    );
    expect(response.status).toBe(403);
  });

  it("refuses a customer", async () => {
    signedIn(customer);

    const response = await listBookings(
      new NextRequest("http://localhost/api/bookings?scope=workspace"),
    );
    expect(response.status).toBe(403);
  });
});

describe("GET /api/bookings/:id", () => {
  it("lets a barber act as a customer at another chair", async () => {
    signedIn(barber);
    mocks.appointmentDetail.mockResolvedValue({
      booking: makeBookingRow({ user: "tg_barber", barber: "b2" }),
      history: [{ id: "e1", actor: "tg_staff", note: "internal" }],
    });
    mocks.reviewForBooking.mockResolvedValue(null);

    const response = await getBooking(
      new NextRequest("http://localhost/api/bookings/bk1"),
      context(),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.booking).not.toHaveProperty("private");
    expect(body.history).toEqual([]);
  });

  it("refuses an unrelated customer", async () => {
    signedIn(customer);
    mocks.appointmentDetail.mockResolvedValue({
      booking: makeBookingRow({ user: "tg_2" }),
      history: [],
    });

    const response = await getBooking(
      new NextRequest("http://localhost/api/bookings/bk1"),
      context(),
    );
    expect(response.status).toBe(403);
  });

  it("gives staff on the chair the internal view", async () => {
    signedIn(barber);
    mocks.appointmentDetail.mockResolvedValue({
      booking: makeBookingRow({ user: "tg_other", barber: "b1" }),
      history: [{ id: "e1", actor: "tg_staff", note: "internal" }],
    });
    mocks.reviewForBooking.mockResolvedValue(null);

    const response = await getBooking(
      new NextRequest("http://localhost/api/bookings/bk1"),
      context(),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.booking.private).toBe("staff-only note");
    expect(body.history).toHaveLength(1);
  });

  it("lets an administrator read any booking", async () => {
    signedIn(admin);
    mocks.appointmentDetail.mockResolvedValue({
      booking: makeBookingRow({ user: "tg_other", barber: "b2" }),
      history: [],
    });
    mocks.reviewForBooking.mockResolvedValue(null);

    const response = await getBooking(
      new NextRequest("http://localhost/api/bookings/bk1"),
      context(),
    );
    expect(response.status).toBe(200);
  });
});

describe("guest manage link", () => {
  const signedOut = {
    ok: false as const,
    response: apiError("Sign in to continue.", 401, "signed_out"),
  };
  const guestRow = () => makeBookingRow({ user: "" });

  it("lets a guest read their booking with the signed token", async () => {
    mocks.requireUser.mockResolvedValue(signedOut);
    mocks.appointmentDetail.mockResolvedValue({ booking: guestRow(), history: [] });
    mocks.reviewForBooking.mockResolvedValue(null);

    const token = guestBookingToken("bk1");
    const response = await getBooking(
      new NextRequest(`http://localhost/api/bookings/bk1?token=${token}`),
      context(),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.booking).not.toHaveProperty("private");
  });

  it("rejects a guest without a valid token", async () => {
    mocks.requireUser.mockResolvedValue(signedOut);
    mocks.appointmentDetail.mockResolvedValue({ booking: guestRow(), history: [] });

    const response = await getBooking(
      new NextRequest("http://localhost/api/bookings/bk1?token=wrong"),
      context(),
    );

    expect(response.status).toBe(403);
  });

  it("never exposes an account booking through a guest token", async () => {
    mocks.requireUser.mockResolvedValue(signedOut);
    mocks.appointmentDetail.mockResolvedValue({
      booking: makeBookingRow({ user: "tg_other" }),
      history: [],
    });

    const token = guestBookingToken("bk1");
    const response = await getBooking(
      new NextRequest(`http://localhost/api/bookings/bk1?token=${token}`),
      context(),
    );

    expect(response.status).toBe(403);
  });

  it("lets a guest cancel with the token", async () => {
    mocks.requireUser.mockResolvedValue(signedOut);
    mocks.appointmentDetail.mockResolvedValue({ booking: guestRow(), history: [] });
    mocks.getBarber.mockResolvedValue(makeBarber());
    mocks.cancelByCustomer.mockResolvedValue({
      ok: true,
      booking: makeBookingRow({ user: "", status: "cancelled" }),
    });
    mocks.toBookingRow.mockResolvedValue(makeBookingRow({ user: "", status: "cancelled" }));
    mocks.reviewForBooking.mockResolvedValue(null);
    mocks.notifyMany.mockResolvedValue(1);

    const token = guestBookingToken("bk1");
    const response = await updateBooking(
      new NextRequest(`http://localhost/api/bookings/bk1?token=${token}`, {
        method: "PATCH",
        headers: {
          origin: "http://localhost",
          host: "localhost",
          "content-type": "application/json",
        },
        body: JSON.stringify({ status: "cancelled" }),
      }),
      context(),
    );

    expect(response.status).toBe(200);
    expect(mocks.cancelByCustomer).toHaveBeenCalledWith(
      expect.anything(),
      "guest",
      expect.any(Number),
    );
  });
});

describe("guest booking", () => {
  const signedOut = {
    ok: false as const,
    response: apiError("Sign in to continue.", 401, "signed_out"),
  };
  const request = (body: unknown) =>
    new NextRequest("http://localhost/api/bookings", {
      method: "POST",
      headers: {
        origin: "http://localhost",
        host: "localhost",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const valid = {
    barber: "b1",
    services: ["s1"],
    date: "2030-01-01",
    start: 600,
    name: "Guest One",
    phone: "+998901112233",
  };

  it("books without an account and returns a manage path", async () => {
    mocks.requireUser.mockResolvedValue(signedOut);
    mocks.book.mockResolvedValue({ ok: true, booking: makeBookingRow({ user: "" }) });
    mocks.toBookingRow.mockResolvedValue(makeBookingRow({ user: "" }));
    mocks.getBarber.mockResolvedValue(makeBarber());
    mocks.notifyMany.mockResolvedValue(1);

    const response = await createBooking(request(valid));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mocks.book).toHaveBeenCalledWith(
      expect.objectContaining({
        user: "",
        customerName: "Guest One",
        customerPhone: "998901112233",
      }),
    );
    expect(body.managePath).toMatch(/^\/bookings\/.+token=/);
  });

  it("requires a name and phone for a guest", async () => {
    mocks.requireUser.mockResolvedValue(signedOut);

    const response = await createBooking(request({ ...valid, phone: "" }));

    expect(response.status).toBe(400);
    expect(mocks.book).not.toHaveBeenCalled();
  });
});
