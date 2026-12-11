import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  update: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  create: mocks.create,
  remove: mocks.remove,
  update: mocks.update,
  get: mocks.get,
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  clean: (value: unknown, size = 64) =>
    String(value ?? "")
      .trim()
      .slice(0, size),
}));

import {
  addBreak,
  allHours,
  clearDay,
  getBreaks,
  getDay,
  getHours,
  listDays,
  normalizeWeeklyHours,
  setDay,
  setHours,
} from "@/lib/domain/schedule";

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.list.mockResolvedValue([]);
  mocks.create.mockResolvedValue({ $id: "new-row" });
  mocks.update.mockResolvedValue({ $id: "updated" });
  mocks.remove.mockResolvedValue(undefined);
  mocks.get.mockResolvedValue(null);
});

describe("normalizeWeeklyHours", () => {
  it("merges overlapping and adjacent windows", () => {
    expect(
      normalizeWeeklyHours([
        { day: 1, start: 600, end: 720 },
        { day: 1, start: 700, end: 800 },
        { day: 1, start: 800, end: 900 },
      ]),
    ).toEqual([{ day: 1, start: 600, end: 900 }]);
  });

  it("drops overnight, out-of-range and duplicate windows", () => {
    expect(
      normalizeWeeklyHours([
        { day: 1, start: 1320, end: 120 },
        { day: 9, start: 600, end: 700 },
        { day: 2, start: 600, end: 700 },
        { day: 2, start: 600, end: 700 },
      ]),
    ).toEqual([{ day: 2, start: 600, end: 700 }]);
  });
});

describe("weekly hour storage", () => {
  it("maps a legacy weekday row into the 0–6 domain", async () => {
    mocks.list.mockResolvedValue([
      { $id: "h1", barber_id: "b1", weekday: 2, start_minute: 540, end_minute: 600 },
    ]);

    const hours = await getHours("b1");

    expect(hours).toEqual([{ day: 1, start: 540, end: 600 }]);
  });

  it("queries only attributes that exist in the deployed schedule collections", async () => {
    mocks.list.mockResolvedValue([]);

    await getHours("b1");
    await getBreaks("b1");
    await getDay("b1", "2026-12-10");
    await listDays("b1", "2026-12-10");

    for (const call of mocks.list.mock.calls) {
      const query = call[1].join(" ");
      expect(query).toContain("owner");
      expect(query).not.toContain("barber_id");
      expect(query).not.toContain("weekday");
      expect(query).not.toContain("start_minute");
      expect(query).not.toContain("end_minute");
    }
  });

  it("keeps unchanged rows, removes obsolete ones and creates new ones", async () => {
    mocks.list.mockResolvedValue([
      { $id: "h1", owner: "b1", day: 1, start: 600, end: 660 },
      { $id: "h2", owner: "b1", day: 2, start: 600, end: 660 },
    ]);

    await setHours("b1", [
      { day: 1, start: 600, end: 660 },
      { day: 3, start: 600, end: 700 },
    ]);

    expect(mocks.remove).toHaveBeenCalledWith("hours", "h2");
    expect(mocks.remove).not.toHaveBeenCalledWith("hours", "h1");
    expect(mocks.create).toHaveBeenCalledWith("hours", {
      owner: "b1",
      day: 3,
      start: 600,
      end: 700,
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("removes everything when the menu is emptied", async () => {
    mocks.list.mockResolvedValue([{ $id: "h1", owner: "b1", day: 1, start: 600, end: 660 }]);

    await setHours("b1", []);

    expect(mocks.remove).toHaveBeenCalledWith("hours", "h1");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("uses the same interpretation for the admin listing", async () => {
    const row = { $id: "h1", owner: "b1", day: 2, start: 600, end: 700 };
    mocks.list.mockResolvedValue([row]);

    const adminRows = await allHours();
    const ownerRows = await getHours("b1");

    expect(adminRows[0]).toMatchObject({ id: "h1", owner: "b1", day: 2, start: 600, end: 700 });
    expect(ownerRows[0]).toEqual({ day: 2, start: 600, end: 700 });
  });
});

describe("breaks and date overrides", () => {
  it("reads a legacy break and day override", async () => {
    mocks.list
      .mockResolvedValueOnce([
        { $id: "br1", barber_id: "b1", day: 1, start_minute: 600, end_minute: 630, note: "lunch" },
      ])
      .mockResolvedValueOnce([
        {
          $id: "d1",
          barber_id: "b1",
          date: "2026-12-10",
          is_open: false,
          start_minute: 0,
          end_minute: 0,
        },
      ]);

    expect(await getBreaks("b1")).toEqual([
      { id: "br1", day: 1, start: 600, end: 630, note: "lunch" },
    ]);
    expect(await getDay("b1", "2026-12-10")).toEqual({
      date: "2026-12-10",
      open: false,
      start: 0,
      end: 0,
      note: "",
    });
  });

  it("rejects an impossible break", async () => {
    await expect(addBreak({ owner: "b1", day: 1, start: 660, end: 600 })).resolves.toEqual({
      ok: false,
      code: "invalid",
    });
  });

  it("rejects a break overlapping another one", async () => {
    mocks.list.mockResolvedValueOnce([{ $id: "br1", day: 1, start: 600, end: 660 }]);

    await expect(addBreak({ owner: "b1", day: 1, start: 630, end: 690 })).resolves.toEqual({
      ok: false,
      code: "overlap",
    });
  });

  it("rejects a break outside the working hours", async () => {
    mocks.list.mockResolvedValueOnce([]).mockResolvedValueOnce([{ day: 1, start: 600, end: 720 }]);

    await expect(addBreak({ owner: "b1", day: 1, start: 540, end: 600 })).resolves.toEqual({
      ok: false,
      code: "outside_hours",
    });
  });

  it("accepts a break inside a window", async () => {
    mocks.list.mockResolvedValueOnce([]).mockResolvedValueOnce([{ day: 1, start: 600, end: 720 }]);

    await expect(addBreak({ owner: "b1", day: 1, start: 630, end: 660 })).resolves.toEqual({
      ok: true,
      id: "new-row",
    });
  });

  it("applies the default week when no hours were configured", async () => {
    mocks.list.mockResolvedValue([]);

    await expect(addBreak({ owner: "b1", day: 1, start: 600, end: 660 })).resolves.toEqual({
      ok: true,
      id: "new-row",
    });

    mocks.create.mockClear();
    await expect(addBreak({ owner: "b1", day: 0, start: 600, end: 660 })).resolves.toEqual({
      ok: false,
      code: "outside_hours",
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("closes a day without touching bookings", async () => {
    mocks.list.mockResolvedValue([]);

    await setDay({ owner: "b1", date: "2026-12-10", open: false });

    expect(mocks.create).toHaveBeenCalledWith(
      "days",
      expect.objectContaining({ owner: "b1", date: "2026-12-10", open: false }),
    );
    expect(mocks.create.mock.calls.every((call) => call[0] === "days")).toBe(true);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("clears an override through the owner query", async () => {
    mocks.list.mockResolvedValue([{ $id: "d1", owner: "b1", date: "2026-12-10" }]);

    await clearDay("b1", "2026-12-10");

    expect(mocks.remove).toHaveBeenCalledWith("days", "d1");
  });
});
