import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getBarber: vi.fn(),
  isBookable: vi.fn(),
  resolveOffers: vi.fn(),
  getDay: vi.fn(),
  getHours: vi.fn(),
  getBreaks: vi.fn(),
  list: vi.fn(),
}));

vi.mock("@/lib/domain/professional", () => ({
  getBarber: mocks.getBarber,
  isBookable: mocks.isBookable,
}));
vi.mock("@/lib/domain/catalog", () => ({ resolveOffers: mocks.resolveOffers }));
vi.mock("@/lib/domain/schedule", () => ({
  getDay: mocks.getDay,
  getHours: mocks.getHours,
  getBreaks: mocks.getBreaks,
}));
vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

import { firstOpening } from "@/lib/domain/availability";
import { addDays, today } from "@/lib/domain/time";

import { makeBarber } from "./fixtures";

const offer = {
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

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.getBarber.mockImplementation(async (id: string) => makeBarber({ id, buffer: 0 }));
  mocks.isBookable.mockReturnValue(true);
  mocks.resolveOffers.mockResolvedValue([offer]);
  mocks.getDay.mockResolvedValue({
    date: addDays(today(), 1),
    open: true,
    start: 600,
    end: 1200,
    note: "",
  });
  mocks.getHours.mockResolvedValue([]);
  mocks.getBreaks.mockResolvedValue([]);
  mocks.list.mockResolvedValue([]);
});

describe("firstOpening", () => {
  it("skips barbers who do not offer the requested service", async () => {
    mocks.resolveOffers.mockImplementation(async (barber: string) =>
      barber === "b1" ? [offer] : null,
    );

    const opening = await firstOpening({
      barbers: ["b2", "b1"],
      services: ["s1"],
      from: addDays(today(), 1),
      days: 1,
    });

    expect(opening).toMatchObject({ barber: "b1", start: 600, end: 660 });
  });

  it("returns null when nobody can perform the visit", async () => {
    mocks.resolveOffers.mockResolvedValue(null);

    await expect(
      firstOpening({ barbers: ["b1"], services: ["s1"], from: addDays(today(), 1), days: 1 }),
    ).resolves.toBeNull();
  });

  it("returns null on a closed day", async () => {
    mocks.getDay.mockResolvedValue({
      date: addDays(today(), 1),
      open: false,
      start: 0,
      end: 0,
      note: "",
    });

    await expect(
      firstOpening({ barbers: ["b1"], services: ["s1"], from: addDays(today(), 1), days: 1 }),
    ).resolves.toBeNull();
  });
});
