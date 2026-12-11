import { describe, expect, it } from "vitest";

import { bookPath } from "@/components/discovery/query";

const empty = {
  q: "",
  regionId: "",
  cityId: "",
  districtId: "",
  city: "",
  date: "",
};

describe("bookPath", () => {
  it("stays on the directory when nothing was chosen", () => {
    expect(bookPath(empty)).toBe("/book");
  });

  it("carries every structured choice into the URL", () => {
    const path = bookPath({
      ...empty,
      q: "  fade  ",
      regionId: "reg_1",
      cityId: "city_1",
      districtId: "dist_1",
      city: "Toshkent",
      date: "2026-12-10",
    });
    const params = new URLSearchParams(path.split("?")[1]);

    expect(path.startsWith("/book?")).toBe(true);
    expect(params.get("q")).toBe("fade");
    expect(params.get("regionId")).toBe("reg_1");
    expect(params.get("cityId")).toBe("city_1");
    expect(params.get("districtId")).toBe("dist_1");
    expect(params.get("city")).toBe("Toshkent");
    expect(params.get("date")).toBe("2026-12-10");
  });

  it("keeps a real zero coordinate instead of treating it as unset", () => {
    const path = bookPath({ ...empty, lat: 0, lng: 0 });
    const params = new URLSearchParams(path.split("?")[1]);

    expect(params.get("lat")).toBe("0");
    expect(params.get("lng")).toBe("0");
  });
});
