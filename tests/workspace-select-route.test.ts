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

import { GET, POST } from "@/app/api/workspace/select/route";
import { apiError } from "@/lib/http";

import { makeActor, makeBarber } from "./fixtures";

const active = makeBarber({ id: "ws_1", slug: "ali", name: "Ali Barber" });
const suspended = makeBarber({ id: "ws_2", slug: "closed", name: "Closed", state: "suspended" });

function actor() {
  const value = makeActor({ userId: "tg_1" });
  value.workspaces = [active, suspended];
  value.barber = active;
  return value;
}

const get = (query: string) => new NextRequest(`http://localhost/api/workspace/select${query}`);

const post = (body: unknown, origin = "http://localhost") =>
  new NextRequest("http://localhost/api/workspace/select", {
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

describe("GET /api/workspace/select", () => {
  it("persists an owned workspace and redirects to the safe next path", async () => {
    const response = await GET(get("?workspace=ali&next=/workspace/services"));

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/workspace/services");
    expect(response.cookies.get("icone_workspace")?.value).toBe("ali");
    expect(response.cookies.get("icone_context")?.value).toBe("barber");
  });

  it("ignores a foreign or suspended workspace", async () => {
    for (const key of ["foreign", "closed"]) {
      const response = await GET(get(`?workspace=${key}&next=/workspace/settings`));
      expect(new URL(response.headers.get("location")!).pathname).toBe("/workspace/settings");
      expect(response.cookies.get("icone_workspace")).toBeUndefined();
    }
  });

  it("keeps the redirect inside the workspace", async () => {
    const response = await GET(get("?workspace=ali&next=https://evil.example"));
    expect(new URL(response.headers.get("location")!).pathname).toBe("/workspace");
  });

  it("sends an anonymous caller to sign-in", async () => {
    mocks.requireUser.mockResolvedValue({
      ok: false,
      response: apiError("Sign in to continue.", 401, "signed_out"),
    });

    const response = await GET(get("?workspace=ali"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/sign-in");
  });
});

describe("POST /api/workspace/select", () => {
  it("persists an owned workspace", async () => {
    const response = await POST(post({ workspace: "ali" }));

    expect(response.status).toBe(200);
    expect(response.cookies.get("icone_workspace")?.value).toBe("ali");
    expect(response.cookies.get("icone_context")?.value).toBe("barber");
  });

  it("refuses a foreign or suspended workspace", async () => {
    for (const key of ["foreign", "closed"]) {
      const response = await POST(post({ workspace: key }));
      expect(response.status).toBe(404);
    }
  });

  it("refuses a cross-origin write", async () => {
    const response = await POST(post({ workspace: "ali" }, "https://evil.example"));
    expect(response.status).toBe(403);
  });

  it("is rate limited", async () => {
    mocks.rateLimit.mockResolvedValue({ ok: false, remaining: 0, retryAfter: 30 });
    const response = await POST(post({ workspace: "ali" }));
    expect(response.status).toBe(429);
  });
});
