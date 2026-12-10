import { describe, expect, it } from "vitest";

import { duration, priceOf, visitPrice, visitTime } from "@/lib/domain/pricing";

describe("pricing", () => {
  it("rounds and clamps service price", () => {
    expect(priceOf({ price: 50000, time: 30 })).toBe(50000);
    expect(priceOf({ price: -10, time: 30 })).toBe(0);
    expect(priceOf({ price: 99.6, time: 30 })).toBe(100);
  });

  it("sums visit price", () => {
    expect(
      visitPrice([
        { price: 50000, time: 30 },
        { price: 30000, time: 20 },
      ]),
    ).toBe(80000);
    expect(visitPrice([])).toBe(0);
  });

  it("computes visit time including last buffer", () => {
    expect(
      visitTime([
        { price: 50000, time: 30, buffer: 10 },
        { price: 30000, time: 20, buffer: 15 },
      ]),
    ).toBe(65);
    expect(visitTime([{ price: 1, time: 30 }])).toBe(30);
    expect(visitTime([])).toBe(0);
  });

  it("uses the longest buffer in the visit and the barber buffer", () => {
    expect(
      visitTime([
        { price: 1, time: 30, buffer: 20 },
        { price: 1, time: 20, buffer: 5 },
      ]),
    ).toBe(70);
    expect(visitTime([{ price: 1, time: 50, buffer: 20 }], 30)).toBe(80);
  });

  it("clamps duration", () => {
    expect(duration(600, 660)).toBe(60);
    expect(duration(660, 600)).toBe(0);
    expect(duration(0, 2000)).toBe(1440);
  });
});
