import { describe, expect, it, vi } from "vitest";

import {
  bookingContactQuery,
  bookingCustomerQuery,
  bookingOwnerQuery,
  bookingTime,
  bookingTimeData,
  normalizeSource,
  normalizeStatus,
  parseItems,
  toBooking,
} from "@/lib/domain/booking-record";
import type { Row } from "@/lib/domain/crud";

function row(data: Record<string, unknown>): Row {
  return { $id: "bk1", $createdAt: "2026-12-01T10:00:00.000Z", ...data } as Row;
}

describe("booking time representation", () => {
  it("prefers the v2 columns", () => {
    expect(bookingTime({ start: 100, end: 200, start_minute: 600, end_minute: 660 })).toEqual({
      start: 600,
      end: 660,
    });
  });

  it("falls back to the legacy columns", () => {
    expect(bookingTime({ start: 100, end: 200 })).toEqual({ start: 100, end: 200 });
  });

  it("writes every representation through one helper", () => {
    expect(bookingTimeData(600, 660)).toEqual({
      start: 600,
      end: 660,
      start_minute: 600,
      end_minute: 660,
    });
  });

  it("builds one dual-schema scope query", () => {
    expect(bookingOwnerQuery("b1")).toContain("barber_id");
    expect(bookingOwnerQuery("b1")).toContain("barber");
    expect(bookingCustomerQuery("tg_1")).toContain("customer_id");
    expect(bookingCustomerQuery("tg_1")).toContain("user");
    expect(bookingContactQuery("c1")).toContain("contact_id");
    expect(bookingContactQuery("c1")).toContain("contact");
  });
});

describe("toBooking", () => {
  it("reads current fields and keeps the item snapshot", () => {
    const booking = toBooking(
      row({
        customer_id: "tg_1",
        user: "legacy-user",
        contact_id: "c1",
        barber_id: "b1",
        service: "s1",
        items: JSON.stringify([
          { service: "s1", name: "Haircut", price: 50_000, time: 45 },
          { service: "s2", name: "Beard", price: 20_000, time: 20 },
        ]),
        date: "2026-12-10",
        start: 100,
        end: 200,
        start_minute: 600,
        end_minute: 665,
        price: 1,
        total_price: 70_000,
        status: "booked",
        private: "legacy",
        private_note: "staff note",
      }),
    );

    expect(booking.user).toBe("tg_1");
    expect(booking.contact).toBe("c1");
    expect(booking.barber).toBe("b1");
    expect(booking.start).toBe(600);
    expect(booking.end).toBe(665);
    expect(booking.price).toBe(70_000);
    expect(booking.status).toBe("confirmed");
    expect(booking.private).toBe("staff note");
    expect(booking.items).toEqual(["s1", "s2"]);
    expect(booking.itemDetails).toEqual([
      { service: "s1", name: "Haircut", price: 50_000, time: 45 },
      { service: "s2", name: "Beard", price: 20_000, time: 20 },
    ]);
  });

  it("reads a legacy row without inventing v2 data", () => {
    const booking = toBooking(
      row({
        user: "u1",
        contact: "c1",
        barber: "b1",
        service: "s1",
        items: "s1,s2",
        start: 540,
        end: 600,
        price: 30_000,
        status: "done",
      }),
    );

    expect(booking.user).toBe("u1");
    expect(booking.start).toBe(540);
    expect(booking.end).toBe(600);
    expect(booking.price).toBe(30_000);
    expect(booking.status).toBe("completed");
    expect(booking.itemDetails.map((item) => item.name)).toEqual(["s1", "s2"]);
  });
});

describe("item parsing", () => {
  it("handles JSON, a bare id and a comma list", () => {
    expect(parseItems('[{"service":"s1","name":"Cut","price":10,"time":5}]')).toEqual([
      { service: "s1", name: "Cut", price: 10, time: 5 },
    ]);
    expect(parseItems("s1")).toEqual([{ service: "s1", name: "s1", price: 0, time: 0 }]);
    expect(parseItems("s1,s2").map((item) => item.service)).toEqual(["s1", "s2"]);
    expect(parseItems(null)).toEqual([]);
    expect(parseItems("")).toEqual([]);
  });
});

describe("normalizers", () => {
  it("maps legacy statuses", () => {
    expect(normalizeStatus("accepted")).toBe("confirmed");
    expect(normalizeStatus("done")).toBe("completed");
    expect(normalizeStatus("cancel")).toBe("cancelled");
    expect(normalizeStatus("noshow")).toBe("no_show");
  });

  it("treats an unknown status as cancelled but reports it", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(normalizeStatus("mystery")).toBe("cancelled");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("maps sources", () => {
    expect(normalizeSource("walkin")).toBe("staff");
    expect(normalizeSource("admin")).toBe("admin");
    expect(normalizeSource("")).toBe("online");
  });
});
