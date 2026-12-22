import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, first, list, num, str, update, type Row } from "./crud";
import { toBooking } from "./booking";
import { getProfiles } from "./account";
import type { Review } from "./types";

const SIZES = { note: 280 } as const;

/**
 * One canonical review state.
 *
 * The collection has carried several vocabularies (`open` was the old default,
 * `published`/`hidden`/`pending` are current). Everything is normalized here so
 * visibility, counts and moderation can never disagree.
 */
export function normalizeReviewState(value: string): Review["state"] {
  const state = value.trim().toLowerCase();
  if (state === "published" || state === "open" || state === "approved" || state === "active") {
    return "published";
  }
  if (state === "hidden" || state === "rejected" || state === "removed" || state === "blocked") {
    return "hidden";
  }
  return "pending";
}

export function toReview(row: Row): Review {
  return {
    id: row.$id,
    user: str(row.customer_id) || str(row.user),
    barber: str(row.barber_id) || str(row.barber),
    booking: str(row.booking_id) || str(row.booking),
    // A missing rating is unknown (0), never a perfect score.
    rate: Math.min(5, Math.max(0, num(row.rating ?? row.rate))),
    note: str(row.comment) || str(row.note),
    reply: str(row.reply),
    state: normalizeReviewState(str(row.status) || str(row.state)),
    created: row.$createdAt,
    userName: "",
    repliedAt: num(row.replied_at),
  };
}

export function isVisible(review: Review): boolean {
  return review.state === "published";
}

/**
 * Reviews for one workspace across both owner-column generations. A v2-only
 * query hides rows written before the rename (they would also escape the
 * one-review-per-booking check).
 */
async function reviewRows(barberId: string, limit: number, offset = 0): Promise<Row[]> {
  const [current, legacy] = await Promise.all([
    list(TABLES.reviews, [
      Query.equal("barber_id", barberId),
      Query.orderDesc("$createdAt"),
      Query.limit(limit),
      Query.offset(offset),
    ]),
    list(TABLES.reviews, [
      Query.equal("barber", barberId),
      Query.orderDesc("$createdAt"),
      Query.limit(limit),
      Query.offset(offset),
    ]),
  ]);
  return [...new Map([...current, ...legacy].map((row) => [row.$id, row])).values()];
}

export async function listReviews(
  barberId: string,
  options: { visibleOnly?: boolean; limit?: number } = {},
): Promise<Review[]> {
  const reviews = (await reviewRows(barberId, options.limit ?? 50))
    .map(toReview)
    .sort((a, b) => (a.created < b.created ? 1 : -1));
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
  const [current, legacy] = await Promise.all([
    first(TABLES.reviews, [Query.equal("booking_id", bookingId)]),
    first(TABLES.reviews, [Query.equal("booking", bookingId)]),
  ]);
  const row = current ?? legacy;
  return row ? toReview(row) : null;
}

export type RatingSummary = { average: number; count: number; distribution: number[] };

/**
 * Every visible review for one chair, paged.
 *
 * `listReviews` is capped for display; an aggregate built from only the first
 * page would quietly understate a busy professional's rating.
 */
async function visibleReviews(barberId: string): Promise<Review[]> {
  const out: Review[] = [];
  const page = 100;
  for (let offset = 0; offset < 5000; offset += page) {
    const rows = await reviewRows(barberId, page, offset);
    out.push(...rows.map(toReview).filter(isVisible));
    if (rows.length < page) break;
  }
  return out;
}

export async function ratingSummary(barberId: string): Promise<RatingSummary> {
  const reviews = await visibleReviews(barberId);
  const distribution = [0, 0, 0, 0, 0];
  let count = 0;
  let total = 0;
  for (const review of reviews) {
    // A legacy row without a rating is visible but cannot move the average.
    if (review.rate <= 0) continue;
    const index = Math.min(4, Math.max(0, Math.round(review.rate) - 1));
    distribution[index] += 1;
    count += 1;
    total += review.rate;
  }
  return { average: count > 0 ? Math.round((total / count) * 10) / 10 : 0, count, distribution };
}

export async function createReview(input: {
  user: string;
  bookingId: string;
  rate: number;
  note?: string;
}): Promise<
  { ok: true; review: Review } | { ok: false; status: number; code: string; message: string }
> {
  const row = await first(TABLES.bookings, [Query.equal("$id", input.bookingId)]);
  if (!row)
    return {
      ok: false,
      status: 404,
      code: "no_booking",
      message: "That appointment no longer exists.",
    };

  const booking = toBooking(row);
  if (booking.user !== input.user) {
    return { ok: false, status: 403, code: "not_yours", message: "That appointment is not yours." };
  }
  if (booking.status !== "completed") {
    return {
      ok: false,
      status: 409,
      code: "not_finished",
      message: "You can review an appointment once it is finished.",
    };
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
    const code =
      error && typeof error === "object" && "code" in error
        ? Number((error as { code?: unknown }).code)
        : 0;
    if (code === 409)
      return {
        ok: false,
        status: 409,
        code: "already",
        message: "You already reviewed this visit.",
      };
    throw error;
  }
}

export async function setReviewState(id: string, state: Review["state"]): Promise<Review> {
  const canonical = normalizeReviewState(state);
  const row = await update(TABLES.reviews, id, { status: canonical, state: canonical });
  return toReview(row);
}

/**
 * Recompute and store one chair's public rating.
 *
 * The stored column is a cache for list screens and maps; every detail view
 * derives the average from published reviews on read. Deployments without the
 * column still get the computed value (the update is best effort).
 */
export async function refreshBarberRating(barberId: string): Promise<number> {
  if (!barberId) return 0;
  const summary = await ratingSummary(barberId);
  try {
    await update(TABLES.barbers, barberId, { rating: summary.average });
  } catch (error) {
    console.error("[review] rating column unavailable", barberId, error);
  }
  return summary.average;
}
