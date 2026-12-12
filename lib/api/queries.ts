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
export { useMe, useProfile } from "./session-queries";
export type { AvailabilityInput, AvailabilityQuote } from "./discovery-queries";
export {
  availabilityQuery,
  SEARCH_PAGE_SIZE,
  useAvailability,
  useAvailabilityQuote,
  useBarberByKey,
  useBarberServices,
  useBarbers,
  useBookingSearch,
  useInfiniteBookingSearch,
  useServices,
} from "./discovery-queries";
export {
  bookingKeys,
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
