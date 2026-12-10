import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  rateLimit: vi.fn(),
  withLocks: vi.fn(),
  linkBarberOwner: vi.fn(),
  unlinkBarberOwner: vi.fn(),
  audit: vi.fn(),
  listUsers: vi.fn(),
  setUserState: vi.fn(),
  list: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: mocks.rateLimit,
  clientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/domain/booking-lock", () => ({ withBookingLeases: mocks.withLocks }));
vi.mock("@/lib/domain/professional", () => ({
  linkBarberOwner: mocks.linkBarberOwner,
  unlinkBarberOwner: mocks.unlinkBarberOwner,
}));
vi.mock("@/lib/domain/admin", () => ({
  listUsers: mocks.listUsers,
  setUserState: mocks.setUserState,
}));
vi.mock("@/lib/domain/audit", () => ({ audit: mocks.audit }));
vi.mock("@/lib/domain/crud", () => ({ list: mocks.list, update: mocks.update }));

import { DELETE, PATCH } from "@/app/api/admin/users/route";
import { apiError } from "@/lib/http";

const admin = { ok: true as const, actor: { userId: "admin1" } };

const request = (method: "PATCH" | "DELETE", url: string, body?: unknown) =>
  new NextRequest(url, {
    method,
    headers: { origin: "http://localhost", host: "localhost" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
  mocks.withLocks.mockImplementation(
    async (keys: string[], fn: (guard: { keys: string[]; assert: () => Promise<void> }) => Promise<unknown>) => ({
      ok: true,
      value: await fn({ keys, assert: async () => undefined }),
    }),
  );
  mocks.linkBarberOwner.mockResolvedValue({ ok: true, barber: { id: "b1", user: "u1" } });
  mocks.unlinkBarberOwner.mockResolvedValue({ ok: true, barber: { id: "b1", user: "" } });
});

describe("PATCH /api/admin/users chair link", () => {
  it("refuses a non-admin", async () => {
    mocks.requireAdmin.mockResolvedValue({
      ok: false,
      response: apiError("Admin access only.", 403, "forbidden"),
    });

    const response = await PATCH(
      request("PATCH", "http://localhost/api/admin/users", { userId: "u1", barber: "b1" }),
    );

    expect(response.status).toBe(403);
    expect(mocks.linkBarberOwner).not.toHaveBeenCalled();
  });

  it("links a workspace", async () => {
    const response = await PATCH(
      request("PATCH", "http://localhost/api/admin/users", { userId: "u1", barber: "b1" }),
    );

    expect(response.status).toBe(200);
    expect(mocks.linkBarberOwner).toHaveBeenCalledWith({
      barber: "b1",
      user: "u1",
      reassign: undefined,
    });
  });

  it("is idempotent for a repeated link", async () => {
    const call = () =>
      PATCH(
        request("PATCH", "http://localhost/api/admin/users", { userId: "u1", barber: "b1" }),
      );

    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(200);
    expect(mocks.linkBarberOwner).toHaveBeenCalledTimes(2);
  });

  it("reports a required transfer", async () => {
    mocks.linkBarberOwner.mockResolvedValue({
      ok: false,
      code: "reassign_required",
      message: "Confirm the transfer first.",
    });

    const response = await PATCH(
      request("PATCH", "http://localhost/api/admin/users", { userId: "u2", barber: "b1" }),
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("reassign_required");
  });

  it("passes reassign through when the admin confirmed", async () => {
    await PATCH(
      request("PATCH", "http://localhost/api/admin/users", {
        userId: "u2",
        barber: "b1",
        reassign: true,
      }),
    );

    expect(mocks.linkBarberOwner).toHaveBeenCalledWith({
      barber: "b1",
      user: "u2",
      reassign: true,
    });
  });

  it("reports a suspended account", async () => {
    mocks.linkBarberOwner.mockResolvedValue({
      ok: false,
      code: "suspended",
      message: "Reactivate first.",
    });

    const response = await PATCH(
      request("PATCH", "http://localhost/api/admin/users", { userId: "u1", barber: "b1" }),
    );
    expect(response.status).toBe(409);
  });

  it("reports a concurrent chair change", async () => {
    mocks.withLocks.mockResolvedValue({ ok: false, busy: true });

    const response = await PATCH(
      request("PATCH", "http://localhost/api/admin/users", { userId: "u1", barber: "b1" }),
    );
    expect(response.status).toBe(409);
  });
});

describe("DELETE /api/admin/users workspace unlink", () => {
  it("unlinks a workspace", async () => {
    const response = await DELETE(
      request("DELETE", "http://localhost/api/admin/users?barber=b1"),
    );

    expect(response.status).toBe(200);
    expect(mocks.unlinkBarberOwner).toHaveBeenCalledWith("b1");
  });

  it("refuses while future bookings exist", async () => {
    mocks.unlinkBarberOwner.mockResolvedValue({
      ok: false,
      code: "future_bookings",
      message: "3 upcoming bookings.",
      futureBookings: 3,
    });

    const response = await DELETE(
      request("DELETE", "http://localhost/api/admin/users?barber=b1"),
    );
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("future_bookings");
  });

  it("refuses a non-admin", async () => {
    mocks.requireAdmin.mockResolvedValue({
      ok: false,
      response: apiError("Admin access only.", 403, "forbidden"),
    });

    const response = await DELETE(
      request("DELETE", "http://localhost/api/admin/users?barber=b1"),
    );
    expect(response.status).toBe(403);
  });

  it("reports a concurrent unlink", async () => {
    mocks.withLocks.mockResolvedValue({ ok: false, busy: true });

    const response = await DELETE(
      request("DELETE", "http://localhost/api/admin/users?barber=b1"),
    );
    expect(response.status).toBe(409);
  });
});
