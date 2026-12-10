import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: mocks.rateLimit,
  clientIp: () => "1.2.3.4",
}));

import { POST } from "@/app/api/context/select/route";

import { makeActor, makeBarber } from "./fixtures";

const active = makeBarber({ id: "ws_1", slug: "ali", name: "Ali Barber" });
const suspended = makeBarber({ id: "ws_2", slug: "closed", name: "Closed", state: "suspended" });

function actor(role: "barber" | "admin" = "barber") {
  const value = makeActor({ userId: "tg_1", role, barberId: "ws_1" });
  value.workspaces = [active, suspended];
  value.barber = active;
  return value;
}

const post = (body: unknown, origin = "http://localhost") =>
  new NextRequest("http://localhost/api/context/select", {
    method: "POST",
    headers: { origin, host: "localhost" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  mocks.requireUser.mockReset();
  mocks.rateLimit.mockReset();
  mocks.requireUser.mockResolvedValue({ ok: true, actor: actor() });
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
});

describe("POST /api/context/select", () => {
  it("changes to customer in place", async () => {
    const response = await POST(post({ context: "customer" }));
    expect(response.status).toBe(200);
    expect(response.cookies.get("icone_context")?.value).toBe("customer");
  });

  it("changes to barber and persists the workspace", async () => {
    const response = await POST(post({ context: "barber" }));
    expect(response.status).toBe(200);
    expect(response.cookies.get("icone_context")?.value).toBe("barber");
    expect(response.cookies.get("icone_workspace")?.value).toBe("ali");
  });

  it("refuses a foreign or suspended workspace", async () => {
    for (const key of ["foreign", "closed"]) {
      const response = await POST(post({ context: "barber", workspace: key }));
      expect(response.status).toBe(404);
    }
  });

  it("allows admin only with the server-side capability", async () => {
    const refused = await POST(post({ context: "admin" }));
    expect(refused.status).toBe(403);

    mocks.requireUser.mockResolvedValue({ ok: true, actor: actor("admin") });
    const allowed = await POST(post({ context: "admin" }));
    expect(allowed.status).toBe(200);
    expect(allowed.cookies.get("icone_context")?.value).toBe("admin");
  });

  it("refuses a cross-origin write", async () => {
    const response = await POST(post({ context: "customer" }, "https://evil.example"));
    expect(response.status).toBe(403);
  });

  it("is rate limited", async () => {
    mocks.rateLimit.mockResolvedValue({ ok: false, remaining: 0, retryAfter: 30 });
    const response = await POST(post({ context: "customer" }));
    expect(response.status).toBe(429);
  });
});
