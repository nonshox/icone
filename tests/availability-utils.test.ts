import { describe, expect, it } from "vitest";

import { intersect, overlaps, subtract } from "@/lib/domain/availability";

describe("availability utils", () => {
  it("intersects windows", () => {
    expect(intersect([{ start: 540, end: 720 }], [{ start: 600, end: 780 }])).toEqual([
      { start: 600, end: 720 },
    ]);
    expect(intersect([{ start: 540, end: 600 }], [{ start: 600, end: 700 }])).toEqual([]);
  });

  it("subtracts breaks from windows", () => {
    expect(subtract([{ start: 540, end: 720 }], [{ start: 600, end: 630 }])).toEqual([
      { start: 540, end: 600 },
      { start: 630, end: 720 },
    ]);
    expect(subtract([{ start: 540, end: 720 }], [])).toEqual([{ start: 540, end: 720 }]);
  });

  it("detects overlaps", () => {
    expect(overlaps(600, 660, [{ start: 630, end: 700 }])).toBe(true);
    expect(overlaps(600, 630, [{ start: 630, end: 700 }])).toBe(false);
    expect(overlaps(700, 730, [{ start: 630, end: 700 }])).toBe(false);
  });
});
