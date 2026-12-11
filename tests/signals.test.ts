import { AppwriteException } from "node-appwrite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ update: vi.fn(), create: vi.fn() }));

vi.mock("@/lib/domain/crud", () => ({
  update: mocks.update,
  create: mocks.create,
}));

import { signalToken, signalUser } from "@/lib/signals";

const originalSecret = process.env.SIGNAL_SECRET;
const SECRET = "s".repeat(32);

beforeEach(() => {
  process.env.SIGNAL_SECRET = SECRET;
  mocks.update.mockReset();
  mocks.create.mockReset();
  mocks.update.mockResolvedValue({ $id: "signal" });
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env.SIGNAL_SECRET;
  else process.env.SIGNAL_SECRET = originalSecret;
});

describe("signalToken", () => {
  it("is deterministic, per-account and shaped like an Appwrite id", () => {
    const token = signalToken("tg_1");

    expect(token).toBe(signalToken("tg_1"));
    expect(token).not.toBe(signalToken("tg_2"));
    expect(token).toMatch(/^[0-9a-f]{36}$/);
    expect(token).not.toContain("tg_1");
  });

  it("is empty without a secret so Realtime simply stays off", () => {
    delete process.env.SIGNAL_SECRET;
    expect(signalToken("tg_1")).toBe("");
  });
});

describe("signalUser", () => {
  it("bumps the account's signal document", async () => {
    await signalUser("tg_1", "booked");

    expect(mocks.update).toHaveBeenCalledWith(
      "signals",
      signalToken("tg_1"),
      expect.objectContaining({ kind: "booked" }),
    );
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("creates the document the first time", async () => {
    mocks.update.mockRejectedValue(new AppwriteException("Not found", 404));

    await signalUser("tg_1", "review.new");

    expect(mocks.create).toHaveBeenCalledWith(
      "signals",
      expect.objectContaining({ kind: "review.new" }),
      signalToken("tg_1"),
    );
  });

  it("ignores a concurrent create and never throws", async () => {
    mocks.update.mockRejectedValue(new AppwriteException("Not found", 404));
    mocks.create.mockRejectedValue(new AppwriteException("Conflict", 409));

    await expect(signalUser("tg_1", "booked")).resolves.toBeUndefined();
  });

  it("does nothing when Realtime is not configured", async () => {
    delete process.env.SIGNAL_SECRET;

    await signalUser("tg_1", "booked");

    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
