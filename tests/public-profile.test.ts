import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  ensureSlug: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  list: mocks.list,
  get: mocks.get,
  str: (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback),
}));

vi.mock("@/lib/domain/professional", () => ({
  toBarber: (row: Record<string, unknown>) => ({
    id: row.$id,
    slug: typeof row.slug === "string" ? row.slug : "",
    name: typeof row.name === "string" ? row.name : "Barber",
    state: row.status === "suspended" ? "suspended" : "active",
  }),
  ensureBarberSlug: mocks.ensureSlug,
}));

import {
  isCanonicalKey,
  profilePath,
  profileUrl,
  resolvePublicProfile,
  resolvePublicProfileById,
} from "@/lib/domain/public-profile";

beforeEach(() => {
  mocks.list.mockReset();
  mocks.get.mockReset();
  mocks.ensureSlug.mockReset();
  mocks.ensureSlug.mockImplementation(async (barber: { slug?: string }) => {
    return barber.slug || "generated-slug";
  });
});

describe("resolvePublicProfile", () => {
  it("resolves a canonical slug", async () => {
    mocks.list.mockResolvedValue([{ $id: "tg_123", slug: "ali-barber", status: "active" }]);

    const profile = await resolvePublicProfile("ali-barber");

    expect(profile?.canonical).toBe("/b/ali-barber");
    expect(profile?.barber.slug).toBe("ali-barber");
  });

  it("returns nothing for an unknown key", async () => {
    mocks.list.mockResolvedValue([]);
    mocks.get.mockResolvedValue(null);

    await expect(resolvePublicProfile("nobody-here")).resolves.toBeNull();
  });

  it("does not query an id for a key that cannot be an id", async () => {
    mocks.list.mockResolvedValue([]);

    await expect(resolvePublicProfile("not a valid key")).resolves.toBeNull();
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("resolves a legacy id and reports the slug as canonical", async () => {
    mocks.list.mockResolvedValue([]);
    mocks.get.mockResolvedValue({ $id: "tg_123", slug: "ali-barber", status: "active" });

    const profile = await resolvePublicProfile("tg_123");

    expect(profile?.canonical).toBe("/b/ali-barber");
    expect(isCanonicalKey("tg_123", profile!.barber.slug)).toBe(false);
  });

  it("generates a slug for a legacy row that has none", async () => {
    mocks.list.mockResolvedValue([]);
    mocks.get.mockResolvedValue({ $id: "tg_999", slug: "", status: "active" });

    const profile = await resolvePublicProfile("tg_999");

    expect(mocks.ensureSlug).toHaveBeenCalled();
    expect(profile?.canonical).toBe("/b/generated-slug");
  });

  it("picks a deterministic record when slugs are duplicated", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.list.mockResolvedValue([
      { $id: "tg_old", slug: "ali-barber", status: "suspended" },
      { $id: "tg_new", slug: "ali-barber", status: "active" },
    ]);

    const profile = await resolvePublicProfile("ali-barber");

    expect(profile?.barber.id).toBe("tg_new");
    expect(profile?.canonical).toBe("/b/ali-barber");
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("hides a suspended profile", async () => {
    mocks.list.mockResolvedValue([{ $id: "tg_123", slug: "ali-barber", status: "suspended" }]);

    await expect(resolvePublicProfile("ali-barber")).resolves.toBeNull();
  });
});

describe("resolvePublicProfileById", () => {
  it("resolves the legacy document id directly", async () => {
    mocks.get.mockResolvedValue({ $id: "tg_123", slug: "ali-barber", status: "active" });

    const profile = await resolvePublicProfileById("tg_123");

    expect(profile?.canonical).toBe("/b/ali-barber");
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("rejects an id-shaped value that does not exist", async () => {
    mocks.get.mockResolvedValue(null);

    await expect(resolvePublicProfileById("tg_missing")).resolves.toBeNull();
  });

  it("rejects invalid identifiers without querying", async () => {
    await expect(resolvePublicProfileById("not a valid id")).resolves.toBeNull();
    expect(mocks.get).not.toHaveBeenCalled();
  });
});

describe("canonical helpers", () => {
  it("does not redirect when the key is already the slug", () => {
    expect(isCanonicalKey("ali-barber", "ali-barber")).toBe(true);
    expect(isCanonicalKey(" tg_123 ", "ali-barber")).toBe(false);
    expect(profilePath("ali-barber")).toBe("/b/ali-barber");
  });

  it("builds the canonical metadata/share URL", () => {
    expect(profileUrl("https://icone.uz/", "ali-barber")).toBe(
      "https://icone.uz/b/ali-barber",
    );
    expect(profileUrl("https://icone.uz", "ali-barber")).not.toContain("tg_");
  });
});
