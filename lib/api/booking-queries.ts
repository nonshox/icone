"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { BookingRow, Status } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./query-keys";
import { useCreateReview } from "./review-queries";

export const bookingKeys = {
  detail: (id: string) => keys.booking(id),
};

export function useBookings(options?: { scope?: "upcoming" | "past"; from?: string }) {
  const scope = options?.scope ?? "all";
  const from = options?.from ?? "";
  return useQuery({
    queryKey: keys.bookings(scope, from),
    queryFn: () => {
      const params = new URLSearchParams();
      if (scope === "upcoming" || scope === "past") {
        params.set("scope", scope);
        params.set("from", from);
      }
      const qs = params.toString();
      return api<{ bookings: BookingRow[] }>(`/api/bookings${qs ? `?${qs}` : ""}`).then(
        (r) => r.bookings,
      );
    },
    enabled: (scope !== "upcoming" && scope !== "past") || Boolean(from),
    staleTime: 10_000,
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}

/**
 * One day of the staff calendar. An empty `barber` lets the server scope the
 * agenda to the signed-in professional (or every chair for an admin).
 */
export function useAgenda(date: string, barber = "") {
  return useQuery({
    queryKey: keys.agenda(date, barber),
    queryFn: () =>
      api<{ bookings: BookingRow[] }>(
        `/api/bookings?date=${date}${barber ? `&barber=${barber}` : ""}`,
      ).then((r) => r.bookings),
    enabled: Boolean(date),
    staleTime: 5_000,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });
}

/** One visit. The detail route already resolves its `reviewed` flag. */
export function useBooking(id: string) {
  return useQuery({
    queryKey: bookingKeys.detail(id),
    queryFn: async () => {
      const { booking } = await api<{ booking: BookingRow }>(
        `/api/bookings/${encodeURIComponent(id)}`,
      );
      return booking;
    },
    enabled: Boolean(id),
    staleTime: 5_000,
    refetchInterval: 10_000,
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
    refetchInterval: 15_000,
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
    }) =>
      api<{ booking: BookingRow }>("/api/bookings", {
        method: "POST",
        body: JSON.stringify(input),
      }).then((r) => r.booking),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.agendaRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityQuoteRoot });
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
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.agendaRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityRoot });
      void queryClient.invalidateQueries({ queryKey: keys.availabilityQuoteRoot });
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
    },
  });
}

/** Kept as a named alias so visit views read consistently. */
export const useReviewBooking = useCreateReview;
