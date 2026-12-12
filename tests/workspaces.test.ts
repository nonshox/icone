import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  get: mocks.get,
  update: mocks.update,
  count: mocks.count,
  create: mocks.create,
  getMany: vi.fn(),
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
  bool: (value: unknown, fallback = false) => (typeof value === "boolean" ? value : fallback),
  json: (_value: unknown, fallback: unknown) => fallback,
  clean: (value: unknown) => String(value ?? "").trim(),
}));

vi.mock("@/lib/domain/account", () => ({ getProfile: mocks.getProfile }));

import {
  barberForUser,
  barbersForUser,
  createBarber,
  linkBarberOwner,
  toBarber,
  unlinkBarberOwner,
} from "@/lib/domain/professional";

import { makeProfile } from "./fixtures";

const activeBarber = (id: string, user?: string) => ({
  $id: id,
  ...(user === undefined ? {} : { user }),
  status: "active",
  name: "Ali Barber",
});

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.list.mockResolvedValue([]);
  mocks.get.mockResolvedValue(null);
  mocks.update.mockImplementation(
    async (_table: string, id: string, data: Record<string, unknown>) => ({
      $id: id,
      status: "active",
      name: "Ali Barber",
      ...data,
    }),
  );
  mocks.count.mockResolvedValue(0);
  mocks.getProfile.mockResolvedValue(makeProfile());
});

describe("workspace resolution", () => {
  it("returns every workspace for an account, primary first", async () => {
    mocks.list.mockResolvedValue([
      { $id: "ws2", user: "u1", status: "active" },
      { $id: "ws3", user: "u1", status: "active" },
      { $id: "u1", status: "active" },
    ]);

    const rows = await barbersForUser("u1");

    expect(rows.map((row) => row.id)).toEqual(["u1", "ws2", "ws3"]);
    expect(mocks.list).toHaveBeenCalledTimes(1);
  });

  it("does not treat an explicitly unlinked legacy row as owned", async () => {
    mocks.list.mockResolvedValue([{ $id: "u2", user: "", status: "active" }]);
    await expect(barbersForUser("u2")).resolves.toEqual([]);
  });

  it("does not claim a legacy row linked to somebody else", async () => {
    mocks.list.mockResolvedValue([{ $id: "u3", user: "other", status: "active" }]);
    await expect(barbersForUser("u3")).resolves.toEqual([]);
  });

  it("picks the deterministic primary workspace", async () => {
    mocks.list.mockResolvedValue([
      { $id: "ws9", user: "u9", status: "active" },
      { $id: "ws8", user: "u9", status: "active" },
      { $id: "u9", status: "active" },
    ]);

    const primary = await barberForUser("u9");
    expect(primary?.id).toBe("u9");
  });

  it("reads the owner link, with legacy and unlinked fallbacks", () => {
    expect(toBarber({ $id: "ws1", status: "active" } as never).user).toBe("ws1");
    expect(toBarber({ $id: "ws1", user: "u1", status: "active" } as never).user).toBe("u1");
    expect(toBarber({ $id: "ws1", user: "", status: "active" } as never).user).toBe("");
  });

  it("writes the single place id, never the retired columns", async () => {
    mocks.create.mockResolvedValue({ $id: "ws-new", status: "pending", name: "Ali", slug: "ali" });

    await createBarber({ user: "u-new", name: "Ali", placeId: "toshkent-shahri" });

    const data = mocks.create.mock.calls[0][1] as Record<string, unknown>;
    expect(data.placeId).toBe("toshkent-shahri");
    expect(data).not.toHaveProperty("cityId");
    expect(data).not.toHaveProperty("districtId");
    expect(data).not.toHaveProperty("regionId");
    expect(data).not.toHaveProperty("address");
  });

  it("resolves a public slug collision with a suffix", async () => {
    mocks.list.mockResolvedValueOnce([{ $id: "other", slug: "ali" }]).mockResolvedValueOnce([]);
    mocks.create.mockResolvedValue({
      $id: "ws-new",
      status: "pending",
      name: "Ali",
      slug: "ali-2",
    });

    await createBarber({ user: "u-new", name: "Ali" });

    const data = mocks.create.mock.calls[0][1] as Record<string, unknown>;
    expect(data.slug).toBe("ali-2");
  });

  it("never reuses an existing workspace document id", async () => {
    mocks.get.mockResolvedValue({ $id: "u-new" });
    mocks.create.mockResolvedValue({
      $id: "generated",
      status: "pending",
      name: "Ali",
      slug: "ali",
    });

    await createBarber({ user: "u-new", name: "Ali" });

    expect(mocks.create.mock.calls[0][2]).not.toBe("u-new");
  });
});

describe("linkBarberOwner", () => {
  it("rejects a missing workspace", async () => {
    await expect(linkBarberOwner({ barber: "b-missing", user: "u1" })).resolves.toMatchObject({
      ok: false,
      code: "no_barber",
    });
  });

  it("rejects a missing account", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-no-user"));
    mocks.getProfile.mockResolvedValue(null);

    await expect(linkBarberOwner({ barber: "b-no-user", user: "u1" })).resolves.toMatchObject({
      ok: false,
      code: "no_user",
    });
  });

  it("rejects a suspended account or workspace", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-suspended-user"));
    mocks.getProfile.mockResolvedValue(makeProfile({ state: "suspended" }));
    await expect(
      linkBarberOwner({ barber: "b-suspended-user", user: "u1" }),
    ).resolves.toMatchObject({ ok: false, code: "suspended" });

    mocks.get.mockResolvedValue({ $id: "b-suspended-ws", status: "suspended" });
    mocks.getProfile.mockResolvedValue(makeProfile());
    await expect(linkBarberOwner({ barber: "b-suspended-ws", user: "u1" })).resolves.toMatchObject({
      ok: false,
      code: "suspended",
    });
  });

  it("is idempotent for the same owner", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-same", "u1"));

    await expect(linkBarberOwner({ barber: "b-same", user: "u1" })).resolves.toMatchObject({
      ok: true,
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("backfills the explicit owner on a legacy row", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-legacy"));

    await expect(linkBarberOwner({ barber: "b-legacy", user: "b-legacy" })).resolves.toMatchObject({
      ok: true,
    });
    expect(mocks.update).toHaveBeenCalledWith("barbers", "b-legacy", { user: "b-legacy" });
  });

  it("requires an explicit transfer when another account owns the workspace", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-transfer", "u1"));

    await expect(linkBarberOwner({ barber: "b-transfer", user: "u2" })).resolves.toMatchObject({
      ok: false,
      code: "reassign_required",
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("allows an admin-confirmed transfer", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-reassign", "u1"));

    await expect(
      linkBarberOwner({ barber: "b-reassign", user: "u2", reassign: true }),
    ).resolves.toMatchObject({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith("barbers", "b-reassign", { user: "u2" });
  });
});

describe("unlinkBarberOwner", () => {
  it("rejects a missing workspace", async () => {
    await expect(unlinkBarberOwner("b-none")).resolves.toMatchObject({
      ok: false,
      code: "no_barber",
    });
  });

  it("is idempotent when already unlinked", async () => {
    mocks.get.mockResolvedValue({ $id: "b-unlinked", user: "", status: "active" });

    await expect(unlinkBarberOwner("b-unlinked")).resolves.toMatchObject({ ok: true });
    expect(mocks.count).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("refuses while upcoming bookings exist", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-busy", "u1"));
    mocks.count.mockResolvedValue(3);

    await expect(unlinkBarberOwner("b-busy")).resolves.toMatchObject({
      ok: false,
      code: "future_bookings",
      futureBookings: 3,
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("clears only the owner link and keeps the workspace", async () => {
    mocks.get.mockResolvedValue(activeBarber("b-free", "u1"));

    await expect(unlinkBarberOwner("b-free")).resolves.toMatchObject({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith("barbers", "b-free", { user: "" });
    expect(mocks.update.mock.calls.every((call) => call[0] === "barbers")).toBe(true);
  });
});
