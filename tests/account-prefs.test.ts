import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  getMany: vi.fn(),
  createOrGet: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  get: mocks.get,
  getMany: mocks.getMany,
  createOrGet: mocks.createOrGet,
  update: mocks.update,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
  clean: (value: unknown, size = 64) =>
    String(value ?? "")
      .trim()
      .slice(0, size),
}));

import { setPrefs, toProfile } from "@/lib/domain/account";

const base = {
  $id: "u1",
  name: "Ali",
  phone: "",
  role: "client",
  locale: "uz",
  state: "active",
  booking: true,
  reminder: true,
};

beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.get.mockResolvedValue(base);
  mocks.update.mockImplementation(
    async (_table: string, _id: string, data: Record<string, unknown>) => ({ ...base, ...data }),
  );
});

describe("account preferences on the deployed schema", () => {
  it("reads booking and reminder from their dedicated columns", () => {
    const profile = toProfile({
      ...base,
      booking: false,
      reminder: true,
    } as never);
    expect(profile.prefs.booking).toBe(false);
    expect(profile.prefs.reminder).toBe(true);
  });

  it("reads the updates toggle from the preferences JSON", () => {
    expect(toProfile({ ...base, preferences: '{"updates":false}' } as never).prefs.updates).toBe(
      false,
    );
    expect(toProfile({ ...base, preferences: "{}" } as never).prefs.updates).toBe(true);
    expect(toProfile({ ...base, preferences: "not-json" } as never).prefs.updates).toBe(true);
  });

  it("persists updates in the JSON mirror and the two typed columns", async () => {
    const profile = await setPrefs("u1", {
      booking: true,
      reminder: false,
      updates: false,
      phoneVerified: true,
    });

    const data = mocks.update.mock.calls[0][2] as Record<string, unknown>;
    expect(data).not.toHaveProperty("updates");
    expect(data).toMatchObject({ booking: true, reminder: false });
    expect(JSON.parse(String(data.preferences))).toMatchObject({ updates: false });
    expect(profile.prefs.booking).toBe(true);
    expect(profile.prefs.reminder).toBe(false);
    expect(profile.prefs.updates).toBe(false);
  });
});
