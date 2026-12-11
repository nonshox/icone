import { describe, expect, it } from "vitest";

import { matchesLocation, type LocationFilter } from "@/lib/domain/discovery-location";

function filter(overrides: Partial<LocationFilter> = {}): LocationFilter {
  return {
    locationNames: new Set(),
    districtNames: new Set(),
    regionNames: new Set(),
    ...overrides,
  };
}

describe("matchesLocation", () => {
  it("matches by stored id when the schema has one", () => {
    expect(
      matchesLocation(
        { city: "Tashkent", district: "Chilonzor", cityId: "toshkent", districtId: "chilonzor" },
        filter({ cityId: "toshkent", districtId: "chilonzor" }),
      ),
    ).toBe(true);
  });

  it("falls back to names when the id columns are absent", () => {
    const candidate = { city: "Tashkent", district: "Chilonzor" };

    expect(
      matchesLocation(
        candidate,
        filter({ cityId: "toshkent", locationNames: new Set(["Tashkent"]) }),
      ),
    ).toBe(true);
    expect(
      matchesLocation(
        candidate,
        filter({ districtId: "chilonzor", districtNames: new Set(["Chilonzor"]) }),
      ),
    ).toBe(true);
  });

  it("still rejects a city that matches neither id nor name", () => {
    expect(
      matchesLocation(
        { city: "Samarqand", district: "Urgut" },
        filter({ cityId: "toshkent", locationNames: new Set(["Toshkent"]) }),
      ),
    ).toBe(false);
  });

  it("matches a region by its name when the region id is absent", () => {
    expect(
      matchesLocation(
        { city: "Tashkent", district: "Yunusobod" },
        filter({
          regionId: "toshkent-shahri",
          regionNames: new Set(["Toshkent shahri", "Tashkent"]),
        }),
      ),
    ).toBe(true);
  });

  it("accepts everything when no location filter is selected", () => {
    expect(matchesLocation({ city: "X", district: "Y" }, filter())).toBe(true);
  });
});
