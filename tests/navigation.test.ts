import { describe, expect, it } from "vitest";

import {
  bookingHref,
  publicPortfolioHref,
  publicProfileHref,
  publicServiceHref,
  visibleNavSections,
} from "@/lib/navigation";

describe("navigation", () => {
  it("builds canonical public profile hrefs from the slug", () => {
    expect(publicProfileHref({ id: "abc", slug: "ali-barber" })).toBe("/b/ali-barber");
    expect(publicPortfolioHref({ id: "abc", slug: "ali-barber" })).toBe(
      "/b/ali-barber/portfolio",
    );
    expect(publicServiceHref({ id: "abc", slug: "ali-barber" }, "s1")).toBe(
      "/b/ali-barber/services/s1",
    );
    // Never publish the Telegram-derived account id when a slug exists.
    expect(publicProfileHref({ id: "tg_123", slug: "ali-barber" })).not.toContain("tg_123");
  });

  it("keeps a legacy id only as a compatibility key", () => {
    expect(publicProfileHref({ id: "abc" })).toBe("/b/abc");
    expect(bookingHref({ id: "abc" })).toBe("/book?barber=abc");
    expect(bookingHref({ id: "abc", slug: "ali-barber" })).toBe("/book?barber=ali-barber");
  });

  it("filters nav sections by role", () => {
    const guest = visibleNavSections({});
    expect(guest.some((s) => s.audience === "customer")).toBe(true);
    expect(guest.some((s) => s.audience === "professional")).toBe(false);
    expect(guest.some((s) => s.adminOnly)).toBe(false);
    expect(guest.some((s) => s.footerOnly)).toBe(false);

    const pro = visibleNavSections({ professional: true });
    expect(pro.some((s) => s.audience === "professional")).toBe(true);

    const admin = visibleNavSections({ professional: true, admin: true });
    expect(admin.some((s) => s.adminOnly)).toBe(true);
  });
});
