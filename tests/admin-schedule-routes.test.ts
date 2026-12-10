import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  get: vi.fn(),
  getBarber: vi.fn(),
  allHours: vi.fn(),
  getHours: vi.fn(),
  setHours: vi.fn(),
  ownedHour: vi.fn(),
  allDays: vi.fn(),
  ownedDay: vi.fn(),
  clearDay: vi.fn(),
  setDay: vi.fn(),
  allBreaks: vi.fn(),
  ownedBreak: vi.fn(),
  addBreak: vi.fn(),
  removeBreak: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("@/lib/api/guard", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/domain/crud", () => ({ get: mocks.get }));
vi.mock("@/lib/domain/professional", () => ({ getBarber: mocks.getBarber }));
vi.mock("@/lib/domain/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/domain/schedule", () => ({
  allHours: mocks.allHours,
  getHours: mocks.getHours,
  setHours: mocks.setHours,
  ownedHour: mocks.ownedHour,
  allDays: mocks.allDays,
  ownedDay: mocks.ownedDay,
  clearDay: mocks.clearDay,
  setDay: mocks.setDay,
  allBreaks: mocks.allBreaks,
  ownedBreak: mocks.ownedBreak,
  addBreak: mocks.addBreak,
  removeBreak: mocks.removeBreak,
}));
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: mocks.rateLimit,
  clientIp: () => "1.2.3.4",
}));

import { DELETE as deleteHour, GET as getHoursRoute } from "@/app/api/admin/hours/route";
import { DELETE as deleteDay } from "@/app/api/admin/days/route";
import { POST as createBreak } from "@/app/api/admin/breaks/route";
import { apiError } from "@/lib/http";

import { makeBarber } from "./fixtures";

const admin = { ok: true as const, actor: { userId: "admin1" } };
const write = (url: string, body?: unknown) =>
  new NextRequest(url, {
    method: body === undefined ? "DELETE" : "POST",
    headers: { origin: "http://localhost", host: "localhost" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.rateLimit.mockResolvedValue({ ok: true, remaining: 1, retryAfter: 0 });
  mocks.getHours.mockResolvedValue([{ day: 1, start: 600, end: 660 }]);
  mocks.ownedHour.mockImplementation((row: Record<string, unknown>) => ({
    id: row.$id,
    owner: row.owner,
    day: row.day,
    start: row.start,
    end: row.end,
  }));
  mocks.ownedDay.mockImplementation((row: Record<string, unknown>) => ({
    id: row.$id,
    owner: row.owner,
    date: row.date,
  }));
  mocks.ownedBreak.mockImplementation((row: Record<string, unknown>) => ({
    id: row.$id,
    owner: row.owner,
  }));
});

describe("admin schedule authorization", () => {
  it("returns the guard response when the caller is not an admin", async () => {
    mocks.requireAdmin.mockResolvedValue({
      ok: false,
      response: apiError("Admin access only.", 403, "forbidden"),
    });

    const response = await getHoursRoute();
    expect(response.status).toBe(403);
  });
});

describe("admin hours", () => {
  it("deletes one window from its owner, not from another barber", async () => {
    mocks.get.mockResolvedValue({ $id: "h1", owner: "b1", day: 1, start: 600, end: 660 });
    mocks.getHours.mockResolvedValue([
      { day: 1, start: 600, end: 660 },
      { day: 2, start: 600, end: 700 },
    ]);

    const response = await deleteHour(write("http://localhost/api/admin/hours?id=h1"));

    expect(response.status).toBe(200);
    expect(mocks.setHours).toHaveBeenCalledWith("b1", [{ day: 2, start: 600, end: 700 }]);
  });

  it("rejects an overnight window at the API boundary", async () => {
    mocks.getBarber.mockResolvedValue(makeBarber());

    const response = await createBreak(
      write("http://localhost/api/admin/breaks", {
        barber: "b1",
        day: 1,
        start: 1320,
        end: 120,
      }),
    );

    expect(response.status).toBe(400);
  });
});

describe("admin days", () => {
  it("clears the override of the row's owner and date", async () => {
    mocks.get.mockResolvedValue({ $id: "d1", owner: "b1", date: "2026-12-10" });

    const response = await deleteDay(write("http://localhost/api/admin/days?id=d1"));

    expect(response.status).toBe(200);
    expect(mocks.clearDay).toHaveBeenCalledWith("b1", "2026-12-10");
  });
});

describe("admin breaks", () => {
  it("reports a break outside working hours", async () => {
    mocks.getBarber.mockResolvedValue(makeBarber());
    mocks.addBreak.mockResolvedValue({ ok: false, code: "outside_hours" });

    const response = await createBreak(
      write("http://localhost/api/admin/breaks", {
        barber: "b1",
        day: 1,
        start: 600,
        end: 660,
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("outside_hours");
  });
});
