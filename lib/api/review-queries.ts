"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Review } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./query-keys";

export function useReviews(barber: string) {
  return useQuery({
    queryKey: keys.reviews(barber),
    queryFn: () =>
      api<{ reviews: Review[] }>(`/api/reviews?barber=${barber}`).then(
        (r) => r.reviews,
      ),
    enabled: Boolean(barber),
  });
}

/** The only review mutation. Both visit views share it. */
export function useCreateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { booking: string; rate: number; note?: string }) =>
      api<{ review: Review; rating: number }>("/api/reviews", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (_result, input) => {
      // Mark both caches before refetching so the review form does not flash
      // back on a stale list read.
      queryClient.setQueriesData<{ id: string; reviewed?: boolean }[]>({ queryKey: ["bookings"] }, (list) =>
        list?.map((row) =>
          row.id === input.booking ? { ...row, reviewed: true } : row,
        ),
      );
      queryClient.setQueryData<{ id: string; reviewed?: boolean }>(keys.booking(input.booking), (row) =>
        row ? { ...row, reviewed: true } : row,
      );
      void queryClient.invalidateQueries({ queryKey: keys.booking(input.booking) });
      void queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void queryClient.invalidateQueries({ queryKey: ["reviews"] });
      void queryClient.invalidateQueries({ queryKey: keys.barbers });
    },
  });
}
