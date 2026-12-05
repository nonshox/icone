"use client";

import { useQuery } from "@tanstack/react-query";

import type { SearchResult } from "@/lib/domain/discovery";
import type { Barber, Service, Slot } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./query-keys";

export function useBarbers() {
  return useQuery({
    queryKey: keys.barbers,
    queryFn: () => api<{ barbers: Barber[] }>("/api/barbers").then((r) => r.barbers),
    staleTime: 5 * 60_000,
  });
}

/**
 * The results feed behind /book. The caller owns the exact /api/search URL, so
 * the response shape stays `{ ok, results: SearchResult[] }` end to end ? this
 * hook only unwraps the envelope and never reshapes a row.
 */
export function useBookingSearch(query: string) {
  return useQuery({
    queryKey: keys.bookingSearch(query),
    queryFn: () => api<{ results: SearchResult[] }>(query).then((r) => r.results),
    staleTime: 30_000,
  });
}

export function useServices() {
  return useQuery({
    queryKey: keys.services,
    queryFn: () =>
      api<{ services: Service[] }>("/api/services").then((r) => r.services),
    staleTime: 5 * 60_000,
  });
}

export type AvailabilityInput = {
  barber: string;
  date: string;
  /** Every service in the visit. The whole duration is used for the slots. */
  services?: string[];
  /** Legacy single-service callers keep working unchanged. */
  service?: string;
};

/** The server's answer for a whole visit: real slots plus resolved totals. */
export type AvailabilityQuote = {
  barber: string;
  barberName: string;
  slots: Slot[];
  /** Total minutes the visit occupies, buffer included. */
  time: number;
  /** Total price in UZS for this barber's offer. */
  price: number;
  services: Array<{ id: string; name: string; price: number; time: number }>;
};

function availabilityIds(input: AvailabilityInput): string[] {
  const ids = input.services?.length
    ? input.services
    : input.service
      ? [input.service]
      : [];
  return [...new Set(ids.filter(Boolean))];
}

/**
 * One canonical query string for every availability read. Exported so the
 * booking form's recovery searches use exactly the same grammar as the hooks.
 * Service ids are resolved here from `services` (or legacy `service`), so no
 * caller can drift from the parsed draft.
 */
export function availabilityQuery(input: AvailabilityInput): string {
  const query = new URLSearchParams({ barber: input.barber, date: input.date });
  availabilityIds(input).forEach((id) => query.append("services", id));
  return query.toString();
}

/** Slots only ? the shape older callers expect. */
export function useAvailability(input: AvailabilityInput) {
  const ids = availabilityIds(input);
  return useQuery({
    queryKey: keys.availability(input.barber, input.date, ids),
    queryFn: () =>
      api<{ slots: Slot[] }>(`/api/availability?${availabilityQuery(input)}`).then(
        (r) => r.slots,
      ),
    enabled: Boolean(input.barber && input.date && ids.length > 0),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

/** Slots plus the server-resolved price and duration of the whole visit. */
export function useAvailabilityQuote(input: AvailabilityInput) {
  const ids = availabilityIds(input);
  return useQuery({
    queryKey: keys.availabilityQuote(input.barber, input.date, ids),
    queryFn: () =>
      api<AvailabilityQuote>(`/api/availability?${availabilityQuery(input)}`),
    enabled: Boolean(input.barber && input.date && ids.length > 0),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}
