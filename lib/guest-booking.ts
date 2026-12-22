import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed links for bookings made without an account.
 *
 * A guest has no session, so the booking id alone is not enough proof of
 * ownership. The link carries an HMAC of the booking id; the id is random and
 * the token is unguessable. No schema change is needed.
 */

function guestSecret(): string {
  // Same minimums as the env schema; a weak secret disables guest links
  // instead of signing them with something guessable.
  const guest = (process.env.GUEST_SECRET ?? "").trim();
  if (guest.length >= 32) return guest;
  const webhook = (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").trim();
  return webhook.length >= 16 ? webhook : "";
}

/** Token for one booking, or "" when no secret is configured. */
export function guestBookingToken(bookingId: string): string {
  const secret = guestSecret();
  if (!secret || !bookingId) return "";
  return createHmac("sha256", secret)
    .update(`guest-booking:${bookingId}`)
    .digest("base64url")
    .slice(0, 32);
}

export function isValidGuestBookingToken(bookingId: string, token: string): boolean {
  const expected = guestBookingToken(bookingId);
  if (!expected || !token) return false;
  const provided = Buffer.from(token, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  return provided.length === wanted.length && timingSafeEqual(provided, wanted);
}

/** The customer-facing manage URL (also returned after a guest booking). */
export function guestBookingPath(bookingId: string): string {
  const token = guestBookingToken(bookingId);
  const base = `/bookings/${encodeURIComponent(bookingId)}`;
  return token ? `${base}?token=${encodeURIComponent(token)}` : base;
}
