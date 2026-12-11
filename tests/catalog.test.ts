import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

import { listBarberServices } from "@/lib/domain/catalog";

beforeEach(() => {
  mocks.list.mockReset();
  mocks.list.mockImplementation(async (_table: string, queries: string[]) => {
    const joined = queries.join(" ");
    if (joined.includes('"barber_id"')) {
      return [
        { $id: "s1", name: "Cut", barber_id: "b1", price: 50_000, duration_min: 30, sort_order: 2 },
        {
          $id: "s2",
          name: "Beard",
          barber_id: "b1",
          price: 20_000,
          duration_min: 15,
          sort_order: 1,
        },
      ];
    }
    if (joined.includes('"barber"')) {
      return [
        { $id: "s1", name: "Cut", barber: "b1", price: 50_000, time: 30, sort: 2 },
        { $id: "s3", name: "Legacy", barber: "b1", price: 10_000, time: 10, sort: 0 },
      ];
    }
    return [];
  });
});

describe("listBarberServices", () => {
  it("merges both owner columns instead of stopping at the first non-empty one", async () => {
    const services = await listBarberServices("b1");

    expect(services.map((service) => service.id)).toEqual(["s3", "s2", "s1"]);
    expect(services.map((service) => service.name)).toEqual(["Legacy", "Beard", "Cut"]);
    expect(new Set(services.map((service) => service.id)).size).toBe(3);
  });

  it("reads a v2-only menu once per column without duplicating rows", async () => {
    mocks.list.mockImplementation(async (_table: string, queries: string[]) =>
      queries.join(" ").includes('"barber_id"')
        ? [{ $id: "s1", name: "Cut", barber_id: "b1", price: 50_000, duration_min: 30 }]
        : [],
    );

    const services = await listBarberServices("b1");

    expect(services).toHaveLength(1);
    expect(services[0].id).toBe("s1");
  });
});
