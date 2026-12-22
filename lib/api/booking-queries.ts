"use client";

import { usePolling } from "@/lib/store/realtime";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { BookingRow, Status } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./query-keys";
import { useCreateReview } from "./review-queries";

export const bookingKeys = {
  detail: (id: string) => keys.booking(id),
};

export const BOOKINGS_PAGE_SIZE = 20;

export function useBookings(options?: { scope?: "upcoming" | "past"; from?: string }) {
  const scope = options?.scope ?? "all";
  const from = options?.from ?? "";
  return useInfiniteQuery({
    queryKey: keys.bookings(scope, from),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        limit: String(BOOKINGS_PAGE_SIZE),
        offset: String(pageParam),
      });
      if (scope === "upcoming" || scope === "past") {
        params.set("scope", scope);
        params.set("from", from);
      }
      return api<{ bookings: BookingRow[] }>(`/api/bookings?${params.toString()}`).then(
        (r) => r.bookings,
      );
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.length < BOOKINGS_PAGE_SIZE ? undefined : pages.length * BOOKINGS_PAGE_SIZE,
    enabled: (scope !== "upcoming" && scope !== "past") || Boolean(from),
    staleTime: 10_000,
    refetchInterval: usePolling(15_000),
    refetchOnWindowFocus: true,
  });
}

/**
 * One visit. The detail route already resolves its `reviewed` flag. A guest
 * manage link passes its signed token instead of a session.
 */
export function useBooking(id: string, token = "") {
  return useQuery({
    queryKey: token ? [...bookingKeys.detail(id), "guest", token] : bookingKeys.detail(id),
    queryFn: async () => {
      const suffix = token ? `?token=${encodeURIComponent(token)}` : "";
      const { booking } = await api<{ booking: BookingRow }>(
        `/api/bookings/${encodeURIComponent(id)}${suffix}`,
      );
      return booking;
    },
    enabled: Boolean(id),
    staleTime: 5_000,
    refetchInterval: usePolling(10_000),
    refetchOnWindowFocus: true,
  });
}

export function useWorkspaceBookings(barber = "") {
  return useQuery({
    queryKey: ["bookings", "workspace", barber],
    queryFn: () =>
      api<{ bookings: BookingRow[] }>(
        `/api/bookings?scope=workspace${barber ? `&barber=${encodeURIComponent(barber)}` : ""}`,
      ).then((response) => response.bookings),
    staleTime: 10_000,
    refetchInterval: usePolling(15_000),
    refetchOnWindowFocus: true,
  });
}

export function useCreateBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      barber: string;
      /** Every service in the visit, in performance order. */
      services: string[];
      date: string;
      start: number;
      note?: string;
      /** Guest checkout only: the booking is made without an account. */
      name?: string;
      phone?: string;
    }) =>
      api<{ booking: BookingRow; managePath?: string }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.agendaRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityQuoteRoot });
      void queryClient.invalidateQueries({ queryKey: keys.bookingSearchRoot });
    },
  });
}

export function useSetStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; status: Status }) =>
      api<{ booking: BookingRow }>(`/api/bookings/${input.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: input.status }),
      }).then((r) => r.booking),
    onSuccess: (_booking, input) => {
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.booking(input.id) });
      void queryClient.invalidateQueries({ queryKey: keys.agendaRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityQuoteRoot });
      void queryClient.invalidateQueries({ queryKey: keys.bookingSearchRoot });
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      api<{ booking: BookingRow }>(`/api/bookings/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" }),
      }).then((response) => response.booking),
    onSuccess: (_booking, id) => {
      void queryClient.invalidateQueries({ queryKey: bookingKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.agendaRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityQuoteRoot });
      void queryClient.invalidateQueries({ queryKey: keys.bookingSearchRoot });
    },
  });
}

/** Move one of the customer's own visits to a real, server-checked slot. */
export function useRescheduleBooking() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { id: string; date: string; start: number }) =>
      api<{ booking: BookingRow }>(`/api/bookings/${encodeURIComponent(input.id)}`, {
        method: "POST",
        body: JSON.stringify({ date: input.date, start: input.start }),
      }).then((response) => response.booking),
    onSuccess: (booking, input) => {
      // Keep the detail view on the new time while the refetch is in flight.
      queryClient.setQueryData<BookingRow>(bookingKeys.detail(input.id), (row) =>
        row ? { ...row, ...booking } : row,
      );
      void queryClient.invalidateQueries({ queryKey: bookingKeys.detail(input.id) });
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.agendaRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityQuoteRoot });
      void queryClient.invalidateQueries({ queryKey: keys.bookingSearchRoot });
    },
  });
}

/** Kept as a named alias so visit views read consistently. */
export const useReviewBooking = useCreateReview;
