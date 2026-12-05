import { describe, expect, it } from "vitest";

import { bookingRedirectHref } from "@/lib/domain/booking-link";

describe("bookingRedirectHref", () => {
  it("builds canonical booking URL", () => {
    expect(bookingRedirectHref({ barber: "b1", name: "Ali" })).toBe("/book?barber=b1");
  });

  it("forwards draft and search params", () => {
    const params = new URLSearchParams({
      services: "s1",
      date: "2026-12-05",
      start: "600",
      q: "fade",
      city: "tashkent",
    });
    const href = bookingRedirectHref({ barber: "b1", name: "Ali" }, params);
    expect(href).toContain("/book?");
    expect(href).toContain("barber=b1");
    expect(href).toContain("services=s1");
    expect(href).toContain("date=2026-12-05");
    expect(href).toContain("start=600");
    expect(href).toContain("q=fade");
    expect(href).toContain("city=tashkent");
  });
});
