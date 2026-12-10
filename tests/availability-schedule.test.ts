import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDay: vi.fn(),
  getHours: vi.fn(),
  getBreaks: vi.fn(),
  getBarber: vi.fn(),
  list: vi.fn(),
}));

vi.mock("@/lib/domain/schedule", () => ({
  getDay: mocks.getDay,
  getHours: mocks.getHours,
  getBreaks: mocks.getBreaks,
}));

vi.mock("@/lib/domain/professional", () => ({
  getBarber: mocks.getBarber,
  isBookable: (barber: { state: string }) => barber.state === "active",
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
}));

import { getSlots, isFree } from "@/lib/domain/availability";
import { addDays, today, weekday } from "@/lib/domain/time";

import { makeBarber } from "./fixtures";

const date = addDays(today(), 10);
const day = weekday(date);

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.getBarber.mockResolvedValue(makeBarber({ state: "active", step: 15 }));
  mocks.getDay.mockResolvedValue(null);
  mocks.getHours.mockResolvedValue([{ day, start: 600, end: 720 }]);
  mocks.getBreaks.mockResolvedValue([]);
  mocks.list.mockResolvedValue([]);
});

describe("availability follows the saved schedule", () => {
  it("offers slots inside the weekly window", async () => {
    const slots = await getSlots({ barber: "b1", date, time: 60 });
    expect(slots.map((slot) => slot.start)).toEqual([600, 615, 630, 645, 660]);
  });

  it("offers nothing when a date override closes the day", async () => {
    mocks.getDay.mockResolvedValue({ date, open: false, start: 0, end: 0, note: "" });

    await expect(getSlots({ barber: "b1", date, time: 60 })).resolves.toEqual([]);
  });

  it("uses an open override instead of the weekly window", async () => {
    mocks.getDay.mockResolvedValue({ date, open: true, start: 600, end: 660, note: "" });

    const slots = await getSlots({ barber: "b1", date, time: 60 });
    expect(slots.map((slot) => slot.start)).toEqual([600]);
  });

  it("subtracts breaks", async () => {
    mocks.getBreaks.mockResolvedValue([{ day, start: 600, end: 660, note: "" }]);

    const slots = await getSlots({ barber: "b1", date, time: 60 });
    expect(slots.map((slot) => slot.start)).toEqual([660]);
  });

  it("rejects an interval outside the window before booking", async () => {
    await expect(isFree({ barber: "b1", date, start: 540, end: 600 })).resolves.toBe(false);
    await expect(isFree({ barber: "b1", date, start: 600, end: 660 })).resolves.toBe(true);
  });
});
