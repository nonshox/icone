import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { guestBookingPath, guestBookingToken, isValidGuestBookingToken } from "@/lib/guest-booking";

const originalGuest = process.env.GUEST_SECRET;
const originalWebhook = process.env.TELEGRAM_WEBHOOK_SECRET;

beforeEach(() => {
  process.env.GUEST_SECRET = "g".repeat(32);
});

afterEach(() => {
  if (originalGuest === undefined) delete process.env.GUEST_SECRET;
  else process.env.GUEST_SECRET = originalGuest;
  if (originalWebhook === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
  else process.env.TELEGRAM_WEBHOOK_SECRET = originalWebhook;
});

describe("guest booking token", () => {
  it("is deterministic and specific to one booking", () => {
    const token = guestBookingToken("bk1");
    expect(token).toBe(guestBookingToken("bk1"));
    expect(token).not.toBe(guestBookingToken("bk2"));
    expect(token.length).toBe(32);
    expect(isValidGuestBookingToken("bk1", token)).toBe(true);
  });

  it("rejects a tampered token or another booking's token", () => {
    const token = guestBookingToken("bk1");
    expect(isValidGuestBookingToken("bk1", `${token.slice(0, -1)}x`)).toBe(false);
    expect(isValidGuestBookingToken("bk2", token)).toBe(false);
    expect(isValidGuestBookingToken("bk1", "")).toBe(false);
  });

  it("builds the manage path with the token", () => {
    expect(guestBookingPath("bk1")).toBe(
      `/bookings/bk1?token=${encodeURIComponent(guestBookingToken("bk1"))}`,
    );
  });

  it("falls back to the webhook secret and stays disabled with no secret", () => {
    delete process.env.GUEST_SECRET;
    process.env.TELEGRAM_WEBHOOK_SECRET = "w".repeat(32);
    expect(guestBookingToken("bk1")).not.toBe("");

    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    expect(guestBookingToken("bk1")).toBe("");
    expect(guestBookingPath("bk1")).toBe("/bookings/bk1");
  });
});
