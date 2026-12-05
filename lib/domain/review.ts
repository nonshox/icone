import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, first, list, num, str, update, type Row } from "./crud";
import { toBooking } from "./booking";
import { getProfiles } from "./account";
import type { Review } from "./types";

const SIZES = { note: 280 } as const;

export function toReview(row: Row): Review {
  return {
    id: row.$id,
    user: str(row.customer_id) || str(row.user),
    barber: str(row.barber_id) || str(row.barber),
    booking: str(row.booking_id) || str(row.booking),
    rate: num(row.rating ?? row.rate, 5),
    note: str(row.comment) || str(row.note),
    reply: str(row.reply),
    state: (str(row.status ?? row.state, "pending") || "pending") as Review["state"],
    created: row.$createdAt,
    userName: "",
    repliedAt: num(row.replied_at),
  };
}

export function isVisible(review: Review): boolean {
  return review.state === "published";
}

export async function listReviews(
  barberId: string,
  options: { visibleOnly?: boolean; limit?: number } = {},
): Promise<Review[]> {
  const rows = await list(TABLES.reviews, [
    Query.equal("barber_id", barberId),
    Query.orderDesc("$createdAt"),
    Query.limit(options.limit ?? 50),
  ]);
  const reviews = rows.map(toReview);
  return options.visibleOnly === false ? reviews : reviews.filter(isVisible);
}

export async function reviewsWithAuthors(barberId: string, limit = 50): Promise<Review[]> {
  const reviews = await listReviews(barberId, { limit });
  const authors = await getProfiles(reviews.map((row) => row.user));
  return reviews.map((review) => ({
    ...review,
    userName: authors.get(review.user)?.name ?? "",
  }));
}

export async function reviewForBooking(bookingId: string): Promise<Review | null> {
  const row = await first(TABLES.reviews, [Query.equal("booking_id", bookingId)]);
  return row ? toReview(row) : null;
}

export async function reviewsByUser(userId: string): Promise<Review[]> {
  const rows = await list(TABLES.reviews, [
    Query.equal("customer_id", userId),
    Query.orderDesc("$createdAt"),
    Query.limit(100),
  ]);
  return rows.map(toReview);
}

export type RatingSummary = { average: number; count: number; distribution: number[] };

export async function ratingSummary(barberId: string): Promise<RatingSummary> {
  const reviews = await listReviews(barberId);
  const distribution = [0, 0, 0, 0, 0];
  for (const review of reviews) {
    const index = Math.min(4, Math.max(0, Math.round(review.rate) - 1));
    distribution[index] += 1;
  }
  const count = reviews.length;
  const total = reviews.reduce((sum, review) => sum + review.rate, 0);
  return { average: count > 0 ? Math.round((total / count) * 10) / 10 : 0, count, distribution };
}

export async function createReview(input: {
  user: string;
  bookingId: string;
  rate: number;
  note?: string;
}): Promise<{ ok: true; review: Review } | { ok: false; status: number; code: string; message: string }> {
  const row = await first(TABLES.bookings, [Query.equal("$id", input.bookingId)]);
  if (!row) return { ok: false, status: 404, code: "no_booking", message: "That appointment no longer exists." };

  const booking = toBooking(row);
  if (booking.user !== input.user) {
    return { ok: false, status: 403, code: "not_yours", message: "That appointment is not yours." };
  }
  if (booking.status !== "completed") {
    return { ok: false, status: 409, code: "not_finished", message: "You can review an appointment once it is finished." };
  }

  const rate = Math.min(5, Math.max(1, Math.round(input.rate)));
  const existing = await first(TABLES.reviews, [Query.equal("booking_id", booking.id)]);
  if (existing) {
    return { ok: false, status: 409, code: "already", message: "You already reviewed this visit." };
  }

  try {
    const created = await create(TABLES.reviews, {
      // original required
      user: input.user,
      barber: booking.barber,
      booking: booking.id,
      rate,
      note: clean(input.note ?? "", SIZES.note),
      state: "published",
      reply: "",
      // mixed/v2
      booking_id: booking.id,
      customer_id: input.user,
      barber_id: booking.barber,
      rating: rate,
      comment: clean(input.note ?? "", SIZES.note),
      status: "published",
      replied_at: 0,
    });
    return { ok: true, review: toReview(created) };
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? Number((error as { code?: unknown }).code) : 0;
    if (code === 409) return { ok: false, status: 409, code: "already", message: "You already reviewed this visit." };
    throw error;
  }
}

export async function setReviewState(id: string, state: Review["state"]): Promise<Review> {
  const row = await update(TABLES.reviews, id, { status: state, state });
  return toReview(row);
}

export async function refreshBarberRating(barberId: string): Promise<number> {
  void barberId;
  // v2 derives rating from published reviews; no stored rating field.
  return 0;
}

export async function pendingReview(userId: string): Promise<string[]> {
  const rows = await list(TABLES.bookings, [
    Query.equal("customer_id", userId),
    Query.equal("status", ["completed"]),
    Query.limit(100),
  ]);
  const reviews = await list(TABLES.reviews, [Query.equal("customer_id", userId), Query.limit(100)]);
  const done = new Set(reviews.map((row) => str(row.booking_id ?? row.booking)));
  return rows.map((row) => toBooking(row).id).filter((id) => !done.has(id));
}
