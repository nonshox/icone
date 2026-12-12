import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { proxy } from "@/proxy";

function request(path: string, session = true): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    headers: session ? { cookie: "icone_session=secret" } : {},
  });
}

describe("proxy context and workspace preferences", () => {
  it("redirects anonymous requests to sign-in", () => {
    const response = proxy(request("/workspace", false));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/sign-in");
    expect(response.headers.get("location")).toContain("next=%2Fworkspace");
  });

  it("redirects legacy workspace URLs to the stable tab path", () => {
    const response = proxy(request("/workspace/ali/services?date=2026-12-10"));

    expect(response.status).toBe(307);
    const target = new URL(response.headers.get("location")!);
    expect(target.pathname).toBe("/workspace/services");
    expect(target.searchParams.get("legacy")).toBe("ali");
    expect(target.searchParams.get("date")).toBe("2026-12-10");
  });

  it("does not redirect a reserved tab name", () => {
    for (const tab of ["profile", "analytics", "schedule"]) {
      expect(proxy(request(`/workspace/${tab}`)).status).toBe(200);
    }
  });

  it("records a barber context on the stable workspace route", () => {
    const response = proxy(request("/workspace/services"));
    expect(response.cookies.get("icone_context")?.value).toBe("barber");
    expect(response.cookies.get("icone_workspace")).toBeUndefined();
  });

  it("records customer and admin contexts on their routes", () => {
    expect(proxy(request("/account")).cookies.get("icone_context")?.value).toBe("customer");
    expect(proxy(request("/bookings")).cookies.get("icone_context")?.value).toBe("customer");
    expect(proxy(request("/admin/users")).cookies.get("icone_context")?.value).toBe("admin");
  });

  it("does not change context on public pages", () => {
    expect(proxy(request("/book")).cookies.get("icone_context")).toBeUndefined();
  });

  it("lets a guest manage link through but still guards /bookings", () => {
    expect(proxy(request("/bookings/bk1?token=signed", false)).status).toBe(200);
    expect(proxy(request("/bookings/bk1", false)).status).toBe(307);
  });
});
