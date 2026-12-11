import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createBarber: vi.fn(),
  setRole: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/domain/professional", () => ({
  createBarber: mocks.createBarber,
  listBarbers: vi.fn(),
}));
vi.mock("@/lib/domain/account", () => ({ setRole: mocks.setRole }));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: mocks.rateLimit,
  clientIp: () => "1.2.3.4",
}));

import { POST } from "@/app/api/barbers/route";
import { apiError } from "@/lib/http";

import { makeActor, makeBarber } from "./fixtures";

const request = (body: unknown) =>
  new NextRequest("http://localhost/api/barbers", {
    method: "POST",
    headers: { origin: "http://localhost", host: "localhost" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.requireUser.mockResolvedValue({ ok: true, actor: makeActor({ userId: "tg_1" }) });
  mocks.createBarber.mockResolvedValue(makeBarber({ id: "ws-new", user: "tg_1", slug: "second" }));
  mocks.setRole.mockResolvedValue(undefined);
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
});

describe("POST /api/barbers", () => {
  it("keeps returning the existing workspace without the explicit intent", async () => {
    const actor = makeActor({ userId: "tg_1", barberId: "b1" });
    mocks.requireUser.mockResolvedValue({ ok: true, actor });

    const response = await POST(
      request({ name: "Second", placeId: "toshkent", lat: 41.31, lng: 69.24 }),
    );
    const body = await response.json();

    expect(body.created).toBe(false);
    expect(body.barber.id).toBe("b1");
    expect(mocks.createBarber).not.toHaveBeenCalled();
  });

  it("creates an additional workspace with createNew", async () => {
    const actor = makeActor({ userId: "tg_1", barberId: "b1" });
    mocks.requireUser.mockResolvedValue({ ok: true, actor });

    const response = await POST(
      request({ placeId: "toshkent", lat: 41.31, lng: 69.24, createNew: true }),
    );

    expect(response.status).toBe(201);
    expect(mocks.createBarber).toHaveBeenCalledWith(
      expect.objectContaining({
        user: "tg_1",
        name: "Customer One",
        phone: "+998901112233",
        state: "pending",
      }),
    );
  });

  it("never takes the owner from the request body", async () => {
    const actor = makeActor({ userId: "tg_1" });
    mocks.requireUser.mockResolvedValue({ ok: true, actor });

    await POST(
      request({
        name: "Attacker",
        user: "attacker",
        placeId: "toshkent",
        lat: 41.31,
        lng: 69.24,
        createNew: true,
      }),
    );

    expect(mocks.createBarber).toHaveBeenCalledWith(expect.objectContaining({ user: "tg_1" }));
    expect(mocks.createBarber.mock.calls[0][0]).not.toHaveProperty("user", "attacker");
    expect(mocks.createBarber.mock.calls[0][0]).toMatchObject({
      name: "Customer One",
      phone: "+998901112233",
    });
  });

  it("creates the first workspace for a client and promotes the role", async () => {
    const actor = makeActor({ userId: "tg_1" });
    mocks.requireUser.mockResolvedValue({ ok: true, actor });

    const response = await POST(request({ placeId: "toshkent", lat: 41.31, lng: 69.24 }));

    expect(response.status).toBe(201);
    expect(mocks.setRole).toHaveBeenCalledWith("tg_1", "barber");
  });

  it("refuses an unauthenticated caller", async () => {
    mocks.requireUser.mockResolvedValue({
      ok: false,
      response: apiError("Sign in to continue.", 401, "signed_out"),
    });

    const response = await POST(request({ name: "First" }));
    expect(response.status).toBe(401);
    expect(mocks.createBarber).not.toHaveBeenCalled();
  });

  it("refuses a rate-limited caller", async () => {
    mocks.rateLimit.mockResolvedValue({ ok: false, remaining: 0, retryAfter: 60 });

    const response = await POST(request({ name: "First" }));
    expect(response.status).toBe(429);
    expect(mocks.createBarber).not.toHaveBeenCalled();
  });

  it("requires a selected map location", async () => {
    const response = await POST(request({ createNew: true }));
    expect(response.status).toBe(400);
    expect(mocks.createBarber).not.toHaveBeenCalled();
  });
});
