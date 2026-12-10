import { describe, expect, it } from "vitest";

import { authorizedContexts, contextWorkspace, navigationFor } from "@/lib/navigation-context";

const workspace = { id: "ws_1", slug: "ali-barber", name: "Ali Barber", state: "active" };
const second = { id: "ws_2", slug: "second", name: "Second", state: "active" };
const suspended = { id: "ws_3", slug: "closed", name: "Closed", state: "suspended" };

describe("authorizedContexts", () => {
  it("gives a customer-only account one context", () => {
    expect(authorizedContexts({})).toEqual(["customer"]);
  });

  it("adds a barber context only for a usable workspace", () => {
    expect(authorizedContexts({ workspaces: [workspace] })).toEqual(["customer", "barber"]);
    // A pending workspace is still owned and reachable by its owner.
    expect(authorizedContexts({ workspaces: [{ ...workspace, state: "pending" }] })).toEqual([
      "customer",
      "barber",
    ]);
    expect(authorizedContexts({ workspaces: [suspended] })).toEqual(["customer"]);
  });

  it("adds admin only from a server capability", () => {
    expect(authorizedContexts({ admin: false })).toEqual(["customer"]);
    expect(authorizedContexts({ admin: true })).toEqual(["customer", "admin"]);
  });

  it("supports all three contexts without duplicating them", () => {
    expect(authorizedContexts({ workspaces: [workspace], admin: true })).toEqual([
      "customer",
      "barber",
      "admin",
    ]);
  });
});

describe("navigationFor", () => {
  it("keeps customer navigation focused", () => {
    const nav = navigationFor({ mode: "customer" });
    expect(nav.primary.map((item) => item.href)).toEqual(["/book", "/bookings"]);
    expect(nav.mobile.map((item) => item.href)).toEqual(["/book", "/bookings"]);
    expect(nav.more).toEqual([]);
    expect(nav.primary.some((item) => item.href.startsWith("/workspace"))).toBe(false);
    expect(nav.primary.some((item) => item.href.startsWith("/admin"))).toBe(false);
  });

  it("builds stable workspace navigation with portfolio and no profile page", () => {
    const nav = navigationFor({ mode: "barber", workspace });

    expect(nav.primary.map((item) => item.href)).toEqual([
      "/workspace",
      "/workspace/services",
      "/workspace/portfolio",
    ]);
    expect(nav.primary.some((item) => item.href === "/workspace/appointments")).toBe(false);
    expect(nav.primary.some((item) => item.href === "/workspace/schedule")).toBe(false);
    expect(nav.primary.some((item) => item.href === "/workspace/customers")).toBe(false);
    expect(nav.primary.some((item) => item.href === "/workspace/profile")).toBe(false);
    expect(nav.primary.some((item) => item.href === "/workspace/settings")).toBe(false);
    expect(nav.mobile.map((item) => item.key)).toEqual(["overview", "services", "portfolio"]);
    expect(nav.more).toEqual([]);
  });

  it("falls back to the customer navigation when a workspace is missing", () => {
    expect(navigationFor({ mode: "barber", workspace: null }).primary[0].href).toBe("/book");
  });

  it("includes the canonical Barbers destination in admin mobile navigation", () => {
    const nav = navigationFor({ mode: "admin" });
    expect(nav.mobile.map((item) => item.href)).toContain("/admin/barbers");
    expect(nav.mobile.some((item) => item.href === "/bookings")).toBe(false);
    expect(nav.more.map((item) => item.href)).toEqual([
      "/admin/users",
      "/admin/schedule",
      "/admin/support",
      "/admin/settings",
    ]);
    expect(nav.primary.map((item) => item.href)).toContain("/admin/users");
  });
});

describe("contextWorkspace", () => {
  it("selects a requested authorized workspace and otherwise the primary", () => {
    expect(contextWorkspace([workspace, second], "second")?.id).toBe("ws_2");
    expect(contextWorkspace([workspace, second], "foreign")?.id).toBe("ws_1");
    expect(contextWorkspace([suspended], "closed")).toBeNull();
  });
});
