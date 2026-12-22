"use client";

export const keys = {
  me: ["me"] as const,
  barbers: ["barbers"] as const,
  /** /book results ? one key per fully built /api/search URL. */
  bookingSearchRoot: ["booking-search"] as const,
  bookingSearch: (query: string) => ["booking-search", query] as const,
  services: ["services"] as const,
  availabilityRoot: ["availability"] as const,
  availability: (barber: string, date: string, services: string[]) =>
    ["availability", barber, date, [...services]] as const,
  availabilityQuoteRoot: ["availability-quote"] as const,
  availabilityQuote: (barber: string, date: string, services: string[], scope = "") =>
    ["availability-quote", barber, date, [...services], scope] as const,
  bookingsRoot: ["bookings"] as const,
  bookings: (scope = "all", from = "") => ["bookings", scope, from] as const,
  booking: (id: string) => ["booking", id] as const,
  agendaRoot: ["agenda"] as const,
  agenda: (date: string, barber: string) => ["agenda", date, barber] as const,
  reviewsRoot: ["reviews"] as const,
  reviews: (barber: string) => ["reviews", barber] as const,
  notifications: ["notifications"] as const,
  settings: ["settings"] as const,
};
