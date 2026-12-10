import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getActor: vi.fn(),
  getCurrentUser: vi.fn(),
  context: { value: undefined as string | undefined },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "icone_context" && mocks.context.value
        ? { value: mocks.context.value }
        : undefined,
  }),
}));

vi.mock("@/lib/domain/access", () => ({
  getActor: mocks.getActor,
  can: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/lib/domain/account", () => ({ updateProfile: vi.fn() }));
vi.mock("@/lib/appwrite/server", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn() }));

import { GET } from "@/app/api/me/route";

import { makeActor, makeBarber } from "./fixtures";

beforeEach(() => {
  mocks.getActor.mockReset();
  mocks.getCurrentUser.mockReset();
  mocks.context.value = undefined;
  mocks.getCurrentUser.mockResolvedValue({
    id: "tg_1",
    name: "Ali",
    phone: null,
    telegramId: "1",
  });
});

describe("GET /api/me", () => {
  it("returns a clean guest payload", async () => {
    mocks.getActor.mockResolvedValue(null);
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.context.value = "admin";

    const body = await (await GET()).json();

    expect(body).toMatchObject({
      ok: true,
      profile: null,
      user: null,
      professional: false,
      workspaces: [],
      activeWorkspace: null,
      capabilities: [],
      context: null,
      home: "/",
    });
  });

  it("returns only the caller's workspaces and server-derived capabilities", async () => {
    const actor = makeActor({ userId: "tg_1", role: "admin", barberId: "b1" });
    actor.workspaces = [makeBarber({ id: "b1", slug: "ali", name: "Ali" })];
    actor.barber = actor.workspaces[0];
    mocks.getActor.mockResolvedValue(actor);
    mocks.context.value = "admin";

    const body = await (await GET()).json();

    expect(body.capabilities).toEqual(["admin"]);
    expect(body.context).toBe("admin");
    expect(body.home).toBe("/admin");
    expect(body.workspaces).toEqual([
      { id: "b1", slug: "ali", name: "Ali", state: "active" },
    ]);
    expect(body.activeWorkspace).toEqual({ id: "b1", slug: "ali", name: "Ali" });
    // No account id or contact data in the workspace summary.
    expect(Object.keys(body.workspaces[0]).sort()).toEqual([
      "id",
      "name",
      "slug",
      "state",
    ]);
  });

  it("lists multiple workspaces with the route-selected one active", async () => {
    const actor = makeActor({ userId: "tg_1", role: "barber", barberId: "b2" });
    actor.workspaces = [
      makeBarber({ id: "b1", slug: "first", name: "First" }),
      makeBarber({ id: "b2", slug: "second", name: "Second" }),
    ];
    actor.barber = actor.workspaces[1];
    mocks.getActor.mockResolvedValue(actor);
    mocks.context.value = "barber";

    const body = await (await GET()).json();

    expect(body.workspaces.map((workspace: { id: string }) => workspace.id)).toEqual([
      "b1",
      "b2",
    ]);
    expect(body.activeWorkspace.id).toBe("b2");
    expect(body.capabilities).toEqual([]);
    expect(body.context).toBe("barber");
    expect(body.home).toBe("/workspace");
  });

  it("replaces an unauthorized saved context", async () => {
    const actor = makeActor({ userId: "tg_1" });
    mocks.getActor.mockResolvedValue(actor);
    mocks.context.value = "admin";

    const body = await (await GET()).json();

    expect(body.context).toBe("customer");
    expect(body.home).toBe("/account");
  });
});
