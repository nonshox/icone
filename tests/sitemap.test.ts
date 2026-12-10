import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listBarbers: vi.fn(),
  servicesFor: vi.fn(),
  publicPortfolio: vi.fn(),
}));

vi.mock("@/lib/domain/professional", () => ({ listBarbers: mocks.listBarbers }));
vi.mock("@/lib/domain/catalog", () => ({ servicesFor: mocks.servicesFor }));
vi.mock("@/lib/domain/portfolio", () => ({ publicPortfolio: mocks.publicPortfolio }));

import sitemap from "@/app/sitemap";

import { makeBarber } from "./fixtures";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

describe("sitemap", () => {
  it("lists only canonical slug profile URLs", async () => {
    mocks.listBarbers.mockResolvedValue([
      makeBarber({ id: "tg_123", slug: "ali-barber" }),
      makeBarber({ id: "tg_no_slug", slug: "" }),
    ]);
    mocks.servicesFor.mockResolvedValue([{ id: "s1" }]);
    mocks.publicPortfolio.mockResolvedValue([{ id: "p1" }]);

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toContain(`${site}/b/ali-barber`);
    expect(urls).toContain(`${site}/b/ali-barber/portfolio`);
    expect(urls).toContain(`${site}/b/ali-barber/services/s1`);
    // The legacy id route and rows without a slug are never published.
    expect(urls.filter((url) => url.includes("/barbers/"))).toEqual([]);
    expect(urls.some((url) => url.includes("tg_"))).toBe(false);
  });
});
