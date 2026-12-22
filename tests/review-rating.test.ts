import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ list: vi.fn(), update: vi.fn() }));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  update: mocks.update,
  first: vi.fn(),
  create: vi.fn(),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

import { normalizeReviewState, refreshBarberRating } from "@/lib/domain/review";

const review = (id: string, rate: number, state = "published") => ({
  $id: id,
  $createdAt: "2026-12-01T09:00:00.000Z",
  barber_id: "b1",
  customer_id: "u1",
  booking_id: `bk-${id}`,
  rating: rate,
  status: state,
  state,
});

beforeEach(() => {
  mocks.list.mockReset();
  mocks.update.mockReset();
  mocks.update.mockImplementation(async (_table: string, _id: string, data: object) => ({
    $id: "b1",
    ...data,
  }));
});

describe("refreshBarberRating", () => {
  it("stores the published average and returns it", async () => {
    mocks.list.mockResolvedValue([
      review("r1", 5),
      review("r2", 4),
      review("r3", 1, "hidden"),
      review("r4", 0),
    ]);

    const rating = await refreshBarberRating("b1");

    expect(rating).toBe(4.5);
    expect(mocks.update).toHaveBeenCalledWith("barbers", "b1", { rating: 4.5 });
  });

  it("still returns the average when the stored column does not exist", async () => {
    mocks.list.mockResolvedValue([review("r1", 5)]);
    mocks.update.mockRejectedValue(new Error("unknown attribute"));

    await expect(refreshBarberRating("b1")).resolves.toBe(5);
  });

  it("does nothing for an empty id", async () => {
    await expect(refreshBarberRating("")).resolves.toBe(0);
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("counts every page, not only the newest 100 reviews", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => review(`r${index}`, 4));
    // Two queries per page: v2 owner column, then legacy owner column.
    mocks.list
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([review("last", 5)])
      .mockResolvedValueOnce([]);

    const rating = await refreshBarberRating("b1");

    expect(rating).toBe(4);
    expect(mocks.update).toHaveBeenCalledWith("barbers", "b1", { rating: 4 });
    // Two pages × two owner-column queries.
    expect(mocks.list).toHaveBeenCalledTimes(4);
  });
});

describe("normalizeReviewState", () => {
  it("maps every legacy spelling onto the three canonical states", () => {
    expect(normalizeReviewState("published")).toBe("published");
    expect(normalizeReviewState("open")).toBe("published");
    expect(normalizeReviewState("approved")).toBe("published");
    expect(normalizeReviewState("hidden")).toBe("hidden");
    expect(normalizeReviewState("rejected")).toBe("hidden");
    expect(normalizeReviewState("pending")).toBe("pending");
    expect(normalizeReviewState("")).toBe("pending");
    expect(normalizeReviewState("something-else")).toBe("pending");
  });
});
