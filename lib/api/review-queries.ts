"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Review } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./query-keys";

export function useReviews(barber: string) {
  return useQuery({
    queryKey: keys.reviews(barber),
    queryFn: () =>
      api<{ reviews: Review[] }>(`/api/reviews?barber=${barber}`).then((r) => r.reviews),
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
      // back on a stale list read. `bookingsRoot` also holds infinite queries
      // (`{ pages, pageParams }`), so both shapes must be handled: mapping an
      // infinite page as if it were an array throws inside onSuccess and makes
      // a successful review look failed.
      type Row = { id: string; reviewed?: boolean };
      type InfiniteRows = { pages: Row[][]; pageParams: unknown[] };
      const mark = (row: Row) => (row.id === input.booking ? { ...row, reviewed: true } : row);
      queryClient.setQueriesData<unknown>({ queryKey: keys.bookingsRoot }, (data: unknown) => {
        if (Array.isArray(data)) return (data as Row[]).map(mark);
        if (data && typeof data === "object" && Array.isArray((data as InfiniteRows).pages)) {
          const infinite = data as InfiniteRows;
          return {
            ...infinite,
            pages: infinite.pages.map((page) => (Array.isArray(page) ? page.map(mark) : page)),
          };
        }
        return data;
      });
      queryClient.setQueryData<{ id: string; reviewed?: boolean }>(
        keys.booking(input.booking),
        (row) => (row ? { ...row, reviewed: true } : row),
      );
      void queryClient.invalidateQueries({ queryKey: keys.booking(input.booking) });
      void queryClient.invalidateQueries({ queryKey: keys.bookingsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.reviewsRoot });
      void queryClient.invalidateQueries({ queryKey: keys.barbers });
    },
  });
}
