import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

import { computeStats } from "@/lib/domain/stats";

const row = (input: {
  id: string;
  user: string;
  status: string;
  price: number;
  start: number;
}) => ({
  $id: input.id,
  $createdAt: "2026-12-01T09:00:00.000Z",
  customer_id: input.user,
  barber_id: "b1",
  service: "s1",
  items: JSON.stringify([{ service: "s1", name: "Cut", price: input.price, time: 60 }]),
  itemDetails: undefined,
  date: "2026-12-02",
  start: input.start,
  start_minute: input.start,
  end: input.start + 60,
  end_minute: input.start + 60,
  price: input.price,
  total_price: input.price,
  status: input.status,
});

describe("computeStats", () => {
  beforeEach(() => {
    mocks.list.mockReset();
    mocks.list.mockImplementation(async (table: string) => {
      if (table === "bookings") {
        return [
          row({ id: "b1", user: "u1", status: "completed", price: 50_000, start: 600 }),
          row({ id: "b2", user: "u1", status: "completed", price: 70_000, start: 660 }),
          row({ id: "b3", user: "u2", status: "cancelled", price: 30_000, start: 700 }),
          row({ id: "b4", user: "u3", status: "no_show", price: 40_000, start: 720 }),
        ];
      }
      if (table === "barbers") return [{ $id: "b1", name: "Ali" }];
      return [{ $id: "s1", name: "Cut" }];
    });
  });

  it("derives revenue, ticket, retention and hourly load from real rows", async () => {
    const stats = await computeStats({
      range: { from: "2026-12-01", to: "2026-12-03" },
      barber: "b1",
    });

    expect(stats.total).toBe(4);
    expect(stats.completed).toBe(2);
    expect(stats.revenue).toBe(120_000);
    expect(stats.avgTicket).toBe(60_000);
    expect(stats.uniqueCustomers).toBe(3);
    expect(stats.returningCustomers).toBe(1);
    expect(stats.retention).toBe(33.3);
    expect(stats.byHour).toEqual([
      { label: "10:00", value: 1 },
      { label: "11:00", value: 1 },
    ]);
    expect(stats.byService).toEqual([{ label: "Cut", value: 4 }]);
  });

  it("returns zero-value analytics for an empty window", async () => {
    mocks.list.mockImplementation(async (table: string) => (table === "bookings" ? [] : []));

    const stats = await computeStats({
      range: { from: "2026-12-01", to: "2026-12-03" },
      barber: "b1",
    });

    expect(stats.total).toBe(0);
    expect(stats.revenue).toBe(0);
    expect(stats.avgTicket).toBe(0);
    expect(stats.byHour).toEqual([]);
  });
});
