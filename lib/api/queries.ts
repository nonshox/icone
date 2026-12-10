"use client";

/**
 * Backward-compatible barrel. Prefer importing from focused modules:
 * - query-keys.ts
 * - session-queries.ts
 * - discovery-queries.ts
 * - booking-queries.ts
 * - review-queries.ts
 */
export { keys } from "./query-keys";
export type { MeResponse } from "./session-queries";
export { useMe, useProfile, useUpdateProfile } from "./session-queries";
export type { AvailabilityInput, AvailabilityQuote } from "./discovery-queries";
export {
  availabilityQuery,
  useAvailability,
  useAvailabilityQuote,
  useBarbers,
  useBookingSearch,
  useServices,
} from "./discovery-queries";
export {
  bookingKeys,
  useAgenda,
  useBooking,
  useCancelBooking,
  useCreateBooking,
  useRescheduleBooking,
  useReviewBooking,
  useSetStatus,
  useBookings,
  useWorkspaceBookings,
} from "./booking-queries";
export { useCreateReview, useReviews } from "./review-queries";
