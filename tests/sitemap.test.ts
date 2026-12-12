import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listBarbers: vi.fn(),
  servicesForMany: vi.fn(),
  publicPortfolioForMany: vi.fn(),
}));

vi.mock("@/lib/domain/professional", () => ({ listBarbers: mocks.listBarbers }));
vi.mock("@/lib/domain/catalog", () => ({ servicesForMany: mocks.servicesForMany }));
vi.mock("@/lib/domain/portfolio", () => ({
  publicPortfolioForMany: mocks.publicPortfolioForMany,
}));

import sitemap from "@/app/sitemap";
import { SITE_URL } from "@/lib/seo/site";

import { makeBarber } from "./fixtures";

const site = SITE_URL;

describe("sitemap", () => {
  it("lists only canonical slug profile URLs", async () => {
    mocks.listBarbers.mockResolvedValue([
      makeBarber({ id: "tg_123", slug: "ali-barber" }),
      makeBarber({
        id: "tg_sam",
        slug: "sam-barber",
        city: "Samarqand",
        region: "Samarqand viloyati",
      }),
      makeBarber({ id: "tg_no_slug", slug: "" }),
    ]);
    mocks.servicesForMany.mockResolvedValue(new Map([["tg_123", [{ id: "s1" }]]]));
    mocks.publicPortfolioForMany.mockResolvedValue(
      new Map([["tg_123", [{ id: "p1", fileId: "", url: "" }]]]),
    );

    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain(`${site}/b/ali-barber`);
    expect(urls).toContain(`${site}/b/ali-barber/portfolio`);
    expect(urls).toContain(`${site}/b/ali-barber/services/s1`);
    // The legacy id route and rows without a slug are never published.
    expect(urls.filter((url) => url.includes("/barbers/"))).toEqual([]);
    expect(urls.some((url) => url.includes("tg_"))).toBe(false);
    // City pages follow real coverage, not the static city list.
    expect(urls).toContain(`${site}/cities/toshkent`);
    expect(urls).toContain(`${site}/cities/samarqand`);
    expect(urls).not.toContain(`${site}/cities/buxoro`);
    // The HTML sitemap is a real public page and is itself listed.
    expect(urls).toContain(`${site}/sitemap`);

    // Static routes carry no fake lastmod; articles carry their real date.
    expect(entries.find((entry) => entry.url === `${site}/`)?.lastModified).toBeUndefined();
    expect(entries.find((entry) => entry.url === `${site}/blogs`)?.lastModified).toBeUndefined();
    expect(entries.find((entry) => entry.url.includes("/blogs/"))?.lastModified).toBeDefined();
  });
});
