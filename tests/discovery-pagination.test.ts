import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  bool: (value: unknown, fallback = false) => (typeof value === "boolean" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
}));

import { search } from "@/lib/domain/discovery";

const barber = (id: string) => ({
  $id: id,
  $createdAt: "2026-01-01T00:00:00.000Z",
  name: `Barber ${id}`,
  slug: id,
  state: "active",
  phone: "",
  telegram: "",
});

beforeEach(() => {
  mocks.list.mockReset();
  mocks.list.mockImplementation(async (table: string) => {
    if (table === "barbers") return [barber("a"), barber("b"), barber("c")];
    return [];
  });
});

describe("search pagination", () => {
  it("returns disjoint pages for the same ranked set", async () => {
    const first = await search({ limit: 2 });
    const second = await search({ limit: 2, offset: 2 });

    expect(first.map((row) => row.id)).toEqual(["a", "b"]);
    expect(second.map((row) => row.id)).toEqual(["c"]);
  });

  it("returns an empty page past the end instead of repeating rows", async () => {
    const page = await search({ limit: 2, offset: 10 });
    expect(page).toEqual([]);
  });
});
