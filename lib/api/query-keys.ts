"use client";

export const keys = {
  barbers: ["barbers"] as const,
  /** /book results ? one key per fully built /api/search URL. */
  bookingSearch: (query: string) => ["booking-search", query] as const,
  services: ["services"] as const,
  availability: (barber: string, date: string, services: string[]) =>
    ["availability", barber, date, [...services]] as const,
  availabilityQuote: (
    barber: string,
    date: string,
    services: string[],
    scope = "",
  ) => ["availability-quote", barber, date, [...services], scope] as const,
  bookings: (scope = "all", from = "") => ["bookings", scope, from] as const,
  booking: (id: string) => ["booking", id] as const,
  agenda: (date: string, barber: string) => ["agenda", date, barber] as const,
  reviews: (barber: string) => ["reviews", barber] as const,
  me: ["me"] as const,
};
