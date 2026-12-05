import { describe, expect, it } from "vitest";

import { bookingHref, publicProfileHref, visibleNavSections } from "@/lib/navigation";

describe("navigation", () => {
  it("builds public hrefs", () => {
    expect(publicProfileHref("abc")).toBe("/barbers/abc");
    expect(bookingHref("my-shop")).toBe("/b/my-shop");
    expect(bookingHref("")).toBe("/b/");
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
