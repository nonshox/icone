import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  get: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/domain/crud", () => ({
  create: mocks.create,
  get: mocks.get,
  remove: mocks.remove,
  num: (value: unknown, fallback = 0) => (typeof value === "number" ? value : fallback),
}));

import {
  acquireBookingLease,
  releaseBookingLease,
  withBookingLeases,
} from "@/lib/domain/booking-lock";
import { rateLimitDocumentId } from "@/lib/rate-limit";

const key = "chair:b1:2026-12-10";
const id = rateLimitDocumentId(`booking-lease:${key}`);

/** Make release() see the owner that create() wrote for each lease id. */
function wireOwners() {
  mocks.get.mockImplementation(async (_table: string, documentId: string) => {
    const call = mocks.create.mock.calls.find((entry) => entry[2] === documentId);
    if (!call) return { count: 1, expires: Date.now() + 10_000 };
    return { count: call[1].count, expires: call[1].expires };
  });
}

beforeEach(() => {
  mocks.create.mockReset();
  mocks.get.mockReset();
  mocks.remove.mockReset();
  mocks.remove.mockResolvedValue(undefined);
});

describe("acquireBookingLease", () => {
  it("creates the lease with an owner and an expiry", async () => {
    mocks.create.mockResolvedValue({});
    const lease = await acquireBookingLease(key);

    expect(lease).not.toBeNull();
    expect(mocks.create).toHaveBeenCalledWith(
      "ratelimit",
      { count: lease!.owner, expires: expect.any(Number) },
      id,
    );
  });

  it("reports busy while a live lease exists", async () => {
    mocks.create.mockRejectedValue({ code: 409 });
    mocks.get.mockResolvedValue({ count: 1, expires: Date.now() + 10_000 });

    await expect(acquireBookingLease(key)).resolves.toBeNull();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("takes over an expired lease", async () => {
    mocks.create.mockRejectedValueOnce({ code: 409 }).mockResolvedValueOnce({});
    mocks.get.mockResolvedValue({ count: 1, expires: 0 });

    const lease = await acquireBookingLease(key);

    expect(lease).not.toBeNull();
    expect(mocks.remove).toHaveBeenCalledWith("ratelimit", id);
    expect(mocks.create).toHaveBeenCalledTimes(2);
  });

  it("gives up after repeated create races", async () => {
    mocks.create.mockRejectedValue({ code: 409 });
    mocks.get.mockResolvedValue(null);

    await expect(acquireBookingLease(key)).resolves.toBeNull();
    expect(mocks.create).toHaveBeenCalledTimes(3);
  });
});

describe("releaseBookingLease", () => {
  it("removes the lease only when owner and expiry are still ours", async () => {
    mocks.get.mockResolvedValue({ count: 42, expires: 1234 });
    await releaseBookingLease({ id, owner: 42, expires: 1234 });
    expect(mocks.remove).toHaveBeenCalledWith("ratelimit", id);
  });

  it("leaves a lease that has expired and been taken over", async () => {
    mocks.get.mockResolvedValue({ count: 99, expires: 9999 });
    await releaseBookingLease({ id, owner: 42, expires: 1234 });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("leaves a lease whose expiry was rewritten", async () => {
    mocks.get.mockResolvedValue({ count: 42, expires: 9999 });
    await releaseBookingLease({ id, owner: 42, expires: 1234 });
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});

describe("withBookingLeases", () => {
  it("runs the work and releases every lease", async () => {
    mocks.create.mockResolvedValue({});
    wireOwners();

    const result = await withBookingLeases(["b", "a"], async () => "done");

    expect(result).toEqual({ ok: true, value: "done" });
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });

  it("acquires keys in a deterministic order", async () => {
    mocks.create.mockResolvedValue({});
    wireOwners();

    await withBookingLeases(["customer:z", "chair:a"], async () => null);

    const expected = ["chair:a", "customer:z"].map((item) =>
      rateLimitDocumentId(`booking-lease:${item}`),
    );
    expect(mocks.create.mock.calls.map((call) => call[2])).toEqual(expected);
  });

  it("releases what it already holds when one key is busy", async () => {
    mocks.create.mockResolvedValueOnce({}).mockRejectedValueOnce({ code: 409 });
    wireOwners();

    const result = await withBookingLeases(["a", "b"], async () => "never");

    expect(result).toEqual({ ok: false, busy: true });
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });

  it("releases leases when the work throws", async () => {
    mocks.create.mockResolvedValue({});
    wireOwners();

    await expect(
      withBookingLeases(["a"], async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });

  it("passes a guard that succeeds while the lease is intact", async () => {
    mocks.create.mockResolvedValue({});
    wireOwners();

    let asserted = false;
    const result = await withBookingLeases(["a"], async (guard) => {
      await guard.assert();
      asserted = true;
      return "ok";
    });

    expect(asserted).toBe(true);
    expect(result).toEqual({ ok: true, value: "ok" });
  });

  it("reports busy when the lease was taken over before the write", async () => {
    mocks.create.mockResolvedValue({});
    mocks.get.mockResolvedValue({ count: 999, expires: Date.now() + 10_000 });

    const result = await withBookingLeases(["a"], async (guard) => {
      await guard.assert();
      return "should-not-run";
    });

    expect(result).toEqual({ ok: false, busy: true });
  });

  it("reports busy when the lease expired before the write", async () => {
    mocks.create.mockResolvedValue({});
    mocks.get.mockImplementation(async (_table: string, documentId: string) => {
      const call = mocks.create.mock.calls.find((entry) => entry[2] === documentId);
      return { count: call?.[1].count ?? 1, expires: 0 };
    });

    const result = await withBookingLeases(["a"], async (guard) => {
      await guard.assert();
      return "should-not-run";
    });

    expect(result).toEqual({ ok: false, busy: true });
  });
});
