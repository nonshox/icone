import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  getSupportMessage: vi.fn(),
  setSupportStatus: vi.fn(),
  listSupportMessages: vi.fn(),
  notify: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/domain/support", () => ({
  getSupportMessage: mocks.getSupportMessage,
  setSupportStatus: mocks.setSupportStatus,
  listSupportMessages: mocks.listSupportMessages,
}));
vi.mock("@/lib/domain/notify", () => ({ notify: mocks.notify }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.rateLimit }));

import { PATCH } from "@/app/api/admin/support/route";
import { apiError } from "@/lib/http";

import { makeActor } from "./fixtures";

const request = (body: unknown, origin = "http://localhost") =>
  new NextRequest("http://localhost/api/admin/support", {
    method: "PATCH",
    headers: { origin, host: "localhost", "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.requireAdmin.mockResolvedValue({ ok: true, actor: makeActor({ role: "admin" }) });
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
  mocks.notify.mockResolvedValue(true);
  mocks.setSupportStatus.mockResolvedValue(undefined);
  mocks.getSupportMessage.mockResolvedValue({
    id: "s1",
    user: "tg_42",
    name: "Ali",
    phone: "",
    message: "Help",
    status: "open",
    note: "",
    reply: "",
    created: "2026-12-01T09:00:00.000Z",
  });
});

describe("PATCH /api/admin/support", () => {
  it("notifies the stored sender, not a user id from the body", async () => {
    const response = await PATCH(request({ id: "s1", reply: "We fixed it", userId: "tg_evil" }));

    expect(response.status).toBe(200);
    expect(mocks.notify).toHaveBeenCalledTimes(1);
    expect(mocks.notify.mock.calls[0][0]).toMatchObject({
      userId: "tg_42",
      key: "message",
      params: { note: "We fixed it" },
    });
    expect(mocks.setSupportStatus).toHaveBeenCalledWith("s1", "closed", "We fixed it");
  });

  it("returns 404 for a message that no longer exists", async () => {
    mocks.getSupportMessage.mockResolvedValue(null);

    const response = await PATCH(request({ id: "s1", reply: "Hello" }));

    expect(response.status).toBe(404);
    expect(mocks.notify).not.toHaveBeenCalled();
  });

  it("closes without notifying when there is no reply", async () => {
    const response = await PATCH(request({ id: "s1", status: "closed" }));

    expect(response.status).toBe(200);
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(mocks.setSupportStatus).toHaveBeenCalledWith("s1", "closed", "");
  });

  it("refuses a cross-origin update", async () => {
    const response = await PATCH(request({ id: "s1", reply: "Hi" }, "https://evil.example"));

    expect(response.status).toBe(403);
    expect(mocks.getSupportMessage).not.toHaveBeenCalled();
  });

  it("refuses a non-admin caller", async () => {
    mocks.requireAdmin.mockResolvedValue({
      ok: false,
      response: apiError("Admins only.", 403, "forbidden"),
    });

    expect((await PATCH(request({ id: "s1", reply: "Hi" }))).status).toBe(403);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
});
