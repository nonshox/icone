import { describe, expect, it } from "vitest";

import { matchPlace, resolvePlaceChain } from "@/lib/domain/directory";
import { UZ_PLACES } from "@/lib/domain/uz-places";

describe("matchPlace", () => {
  it("prefers the exact full name over a generic-tail match", () => {
    expect(matchPlace("Toshkent viloyati", UZ_PLACES, "region")?.id).toBe("toshkent-viloyati");
    expect(matchPlace("Toshkent shahri", UZ_PLACES, "region")?.id).toBe("toshkent-shahri");
  });

  it("tells Tashkent Region from Tashkent City", () => {
    expect(matchPlace("Tashkent Region", UZ_PLACES, "region")?.id).toBe("toshkent-viloyati");
    expect(matchPlace("Tashkent City", UZ_PLACES, "region")?.id).toBe("toshkent-shahri");
  });

  it("understands common English spellings", () => {
    expect(matchPlace("Tashkent", UZ_PLACES, "city")?.name).toBe("Toshkent");
  });
});

describe("resolvePlaceChain", () => {
  it("keeps Angren in Toshkent viloyati", () => {
    const chain = resolvePlaceChain({ city: "Angren", state: "Tashkent Region" }, UZ_PLACES);
    expect(chain.region?.name).toBe("Toshkent viloyati");
    expect(chain.city?.name).toBe("Angren shahri");
  });

  it("resolves a Tashkent city district to Toshkent shahri", () => {
    const chain = resolvePlaceChain(
      { city: "Tashkent", district: "Chilonzor", state: "Tashkent City" },
      UZ_PLACES,
    );
    expect(chain.region?.id).toBe("toshkent-shahri");
    expect(chain.city?.name).toBe("Toshkent");
    expect(chain.district?.name).toBe("Chilonzor tumani");
  });

  it("accepts a district directly under a region", () => {
    const chain = resolvePlaceChain({ district: "Bekobod tumani" }, UZ_PLACES);
    expect(chain.region?.name).toBe("Toshkent viloyati");
    expect(chain.district?.name).toBe("Bekobod tumani");
  });

  it("never pairs a district with a different region", () => {
    const chain = resolvePlaceChain({ city: "Samarqand", district: "Chilonzor tumani" }, UZ_PLACES);
    expect(chain.region?.name).toBe("Samarqand viloyati");
    expect(chain.district).toBeNull();
  });
});
