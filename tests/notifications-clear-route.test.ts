import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  remove: mocks.remove,
  get: vi.fn(),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
}));
vi.mock("@/lib/domain/notify", () => ({
  listNotifications: vi.fn(),
  markRead: vi.fn(),
  unreadCount: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: mocks.rateLimit,
  clientIp: () => "1.2.3.4",
}));

import { DELETE } from "@/app/api/notifications/route";
import { apiError } from "@/lib/http";

import { makeActor } from "./fixtures";

const request = (origin = "http://localhost") =>
  new NextRequest("http://localhost/api/notifications", {
    method: "DELETE",
    headers: { origin, host: "localhost" },
  });

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.requireUser.mockResolvedValue({ ok: true, actor: makeActor({ userId: "tg_1" }) });
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
  mocks.remove.mockResolvedValue(undefined);
});

describe("DELETE /api/notifications", () => {
  it("removes only the caller's read rows, across both schema generations", async () => {
    mocks.list
      .mockResolvedValueOnce([{ $id: "n1" }, { $id: "n2" }])
      .mockResolvedValueOnce([{ $id: "n1" }, { $id: "n3" }]);

    const response = await DELETE(request());
    const body = await response.json();

    expect(body.removed).toBe(3);
    const removed = mocks.remove.mock.calls.map((call) => call[1]).sort();
    expect(removed).toEqual(["n1", "n2", "n3"]);

    const [currentQuery, legacyQuery] = mocks.list.mock.calls.map((call) => call[1].join(" "));
    expect(currentQuery).toContain("user_id");
    expect(currentQuery).toContain("tg_1");
    expect(legacyQuery).toContain("user");
    expect(legacyQuery).toContain("tg_1");
  });

  it("continues past the first page when clearing read rows", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({ $id: `n${index}` }));
    mocks.list
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ $id: "n100" }]);

    const response = await DELETE(request());
    const body = await response.json();

    expect(body.removed).toBe(101);
    expect(mocks.list).toHaveBeenCalledTimes(3);
    expect(mocks.list.mock.calls[2][1].join(" ")).toContain("cursorAfter");
    expect(mocks.remove).toHaveBeenCalledTimes(101);
  });

  it("refuses an unauthenticated caller", async () => {
    mocks.requireUser.mockResolvedValue({
      ok: false,
      response: apiError("Sign in to continue.", 401, "signed_out"),
    });

    expect((await DELETE(request())).status).toBe(401);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("refuses a cross-origin delete", async () => {
    expect((await DELETE(request("https://evil.example"))).status).toBe(403);
  });

  it("is rate limited", async () => {
    mocks.rateLimit.mockResolvedValue({ ok: false, remaining: 0, retryAfter: 10 });
    expect((await DELETE(request())).status).toBe(429);
  });
});
