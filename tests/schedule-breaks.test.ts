import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  get: mocks.get,
  remove: mocks.remove,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  clean: (value: unknown) => String(value ?? ""),
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

import { parseBreakKey, removeBreakForOwner } from "@/lib/domain/schedule";

describe("parseBreakKey", () => {
  it("parses the legacy synthetic break id", () => {
    expect(parseBreakKey("break:1:600:660")).toEqual({ day: 1, start: 600, end: 660 });
    expect(parseBreakKey(" break:6:0:1440 ")).toEqual({ day: 6, start: 0, end: 1440 });
  });

  it("rejects malformed or impossible ids", () => {
    // The previous regex used `(d+)` instead of `(\d+)`, so even this valid
    // shape never matched. Keep the real shape in the suite.
    expect(parseBreakKey("break:1:660:600")).toBeNull();
    expect(parseBreakKey("break:7:600:660")).toBeNull();
    expect(parseBreakKey("break:1:-1:660")).toBeNull();
    expect(parseBreakKey("break:1:600:1441")).toBeNull();
    expect(parseBreakKey("break:1:600")).toBeNull();
    expect(parseBreakKey("not-a-break")).toBeNull();
    expect(parseBreakKey("")).toBeNull();
  });
});

describe("removeBreakForOwner", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.remove.mockReset();
  });

  it("removes a break that belongs to the workspace", async () => {
    mocks.get.mockResolvedValue({ $id: "brk1", owner: "barber-a" });

    await expect(removeBreakForOwner("barber-a", "brk1")).resolves.toBe(true);
    expect(mocks.remove).toHaveBeenCalledWith("breaks", "brk1");
  });

  it("refuses another professional's break", async () => {
    mocks.get.mockResolvedValue({ $id: "brk1", owner: "barber-b" });

    await expect(removeBreakForOwner("barber-a", "brk1")).resolves.toBe(false);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("refuses a missing break", async () => {
    mocks.get.mockResolvedValue(null);

    await expect(removeBreakForOwner("barber-a", "brk1")).resolves.toBe(false);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("refuses an invalid document id before querying", async () => {
    await expect(removeBreakForOwner("barber-a", "break:1:600:660")).resolves.toBe(false);
    await expect(removeBreakForOwner("barber-a", "x".repeat(37))).resolves.toBe(false);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("still accepts a legacy row keyed by barber_id", async () => {
    mocks.get.mockResolvedValue({ $id: "brk1", barber_id: "barber-a" });

    await expect(removeBreakForOwner("barber-a", "brk1")).resolves.toBe(true);
    expect(mocks.remove).toHaveBeenCalledWith("breaks", "brk1");
  });
});
