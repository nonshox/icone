import { describe, expect, it } from "vitest";

import {
  contextHome,
  effectiveContext,
  findWorkspace,
  navMode,
  pickActiveWorkspace,
  resolveAppContext,
  workspaceHref,
  workspaceKey,
  workspaceRoute,
} from "@/lib/workspace";

const one = { id: "tg_1", slug: "ali-barber", name: "Ali", state: "active" };
const two = { id: "ws_2", slug: "second", name: "Second", state: "active" };
const suspended = { id: "ws_3", slug: "closed", name: "Closed", state: "suspended" };

describe("workspace URL helpers", () => {
  it("prefers the slug and falls back to the id", () => {
    expect(workspaceKey(one)).toBe("ali-barber");
    expect(workspaceKey({ id: "tg_9" })).toBe("tg_9");
    expect(workspaceHref()).toBe("/workspace");
    expect(workspaceHref("/services")).toBe("/workspace/services");
  });

  it("selects the requested workspace only when authorized and usable", () => {
    expect(pickActiveWorkspace([one, two], "second")?.id).toBe("ws_2");
    expect(pickActiveWorkspace([one, two], "ali-barber")?.id).toBe("tg_1");
    expect(pickActiveWorkspace([one, two], "foreign")?.id).toBe("tg_1");
    expect(pickActiveWorkspace([one, suspended], "closed")?.id).toBe("tg_1");
    expect(pickActiveWorkspace([suspended], "closed")).toBeNull();
  });

  it("finds suspended workspaces for display but not for selection", () => {
    expect(findWorkspace([one, suspended], "closed")?.id).toBe("ws_3");
    expect(findWorkspace([one], "closed")).toBeUndefined();
  });

  it("switches context without mutating the identity or the workspace list", () => {
    const workspaces = [one, two];
    const first = pickActiveWorkspace(workspaces, "ali-barber");
    const second = pickActiveWorkspace(workspaces, "second");

    expect(first?.id).toBe("tg_1");
    expect(second?.id).toBe("ws_2");
    expect(workspaces.map((workspace) => workspace.id)).toEqual(["tg_1", "ws_2"]);
  });

  it("keeps a single workspace working", () => {
    expect(pickActiveWorkspace([one], "anything")?.id).toBe("tg_1");
  });

  it("derives the mobile/admin context from the route", () => {
    expect(navMode("/account")).toBe("customer");
    expect(navMode("/workspace")).toBe("barber");
    expect(navMode("/workspace/services")).toBe("barber");
    expect(navMode("/admin/users")).toBe("admin");
    // An admin URL wins even when the account also owns a workspace.
    expect(navMode("/admin/schedule")).toBe("admin");
  });

  it("splits stable tabs from a legacy workspace slug", () => {
    expect(workspaceRoute([])).toEqual({ tab: [], legacy: "" });
    expect(workspaceRoute(["services"])).toEqual({ tab: ["services"], legacy: "" });
    expect(workspaceRoute(["analytics"])).toEqual({ tab: ["analytics"], legacy: "" });
    // Reserved tab names win over a workspace slug.
    expect(workspaceRoute(["profile"])).toEqual({ tab: ["profile"], legacy: "" });
    expect(workspaceRoute(["shoxruh", "services"])).toEqual({
      tab: ["services"],
      legacy: "shoxruh",
    });
  });

  it("restores only authorized contexts with barber-first defaults", () => {
    expect(resolveAppContext({ saved: "admin", hasWorkspace: true, admin: true })).toBe("admin");
    expect(resolveAppContext({ saved: "admin", hasWorkspace: true, admin: false })).toBe("barber");
    expect(resolveAppContext({ saved: "barber", hasWorkspace: true, admin: true })).toBe("barber");
    expect(resolveAppContext({ saved: "barber", hasWorkspace: false, admin: true })).toBe("admin");
    expect(resolveAppContext({ saved: "customer", hasWorkspace: true, admin: true })).toBe(
      "customer",
    );
    // No preference: an approved barber defaults to Barber.
    expect(resolveAppContext({ hasWorkspace: true, admin: true })).toBe("barber");
    expect(resolveAppContext({ hasWorkspace: false, admin: true })).toBe("admin");
    expect(resolveAppContext({ hasWorkspace: false, admin: false })).toBe("customer");
  });

  it("keeps the saved context everywhere and falls back to the route", () => {
    expect(effectiveContext("/", "barber")).toBe("barber");
    expect(effectiveContext("/book", "admin")).toBe("admin");
    expect(effectiveContext("/workspace", "customer")).toBe("customer");
    expect(effectiveContext("/admin", "barber")).toBe("barber");
    expect(effectiveContext("/account", "barber")).toBe("barber");
    // No saved preference: the route supplies it, then customer.
    expect(effectiveContext("/workspace", null)).toBe("barber");
    expect(effectiveContext("/", null)).toBe("customer");
  });

  it("maps contexts to their homes", () => {
    expect(contextHome("customer")).toBe("/account");
    expect(contextHome("barber")).toBe("/workspace");
    expect(contextHome("admin")).toBe("/admin");
  });
});
