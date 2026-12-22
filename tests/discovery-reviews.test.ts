import { describe, expect, it } from "vitest";

import { summarizeReviewStats } from "@/lib/domain/discovery";
import type { Row } from "@/lib/domain/crud";

const review = (input: {
  id: string;
  barber?: string;
  barberId?: string;
  state?: string;
  status?: string;
  rate?: number;
}) =>
  ({
    $id: input.id,
    barber: input.barber,
    barber_id: input.barberId,
    state: input.state,
    status: input.status,
    rating: input.rate,
  }) as unknown as Row;

describe("summarizeReviewStats", () => {
  it("counts published reviews and sums their stars per workspace", () => {
    const stats = summarizeReviewStats([
      review({ id: "r1", barberId: "b1", status: "published", rate: 5 }),
      review({ id: "r2", barberId: "b1", status: "published", rate: 3 }),
      review({ id: "r3", barber: "b2", state: "published", rate: 4 }),
    ]);

    expect(stats.get("b1")).toEqual({ count: 2, total: 8 });
    expect(stats.get("b2")).toEqual({ count: 1, total: 4 });
  });

  it("ignores hidden and pending reviews", () => {
    const stats = summarizeReviewStats([
      review({ id: "r1", barberId: "b1", status: "published", rate: 5 }),
      review({ id: "r2", barberId: "b1", status: "hidden", rate: 1 }),
      review({ id: "r3", barberId: "b1", state: "pending", rate: 1 }),
    ]);

    expect(stats.get("b1")).toEqual({ count: 1, total: 5 });
  });

  it("counts a row read through both owner columns only once", () => {
    const row = review({ id: "r1", barber: "b1", barberId: "b1", status: "published", rate: 4 });
    const stats = summarizeReviewStats([row, row]);

    expect(stats.get("b1")).toEqual({ count: 1, total: 4 });
  });

  it("clamps a high rating and ignores an unknown (zero) one, like the profile", () => {
    const stats = summarizeReviewStats([
      review({ id: "r1", barberId: "b1", status: "published", rate: 9 }),
      review({ id: "r2", barberId: "b1", status: "published", rate: -2 }),
    ]);

    expect(stats.get("b1")).toEqual({ count: 1, total: 5 });
  });
});
