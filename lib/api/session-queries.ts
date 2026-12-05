"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Profile, SessionUser } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./query-keys";

/** The full /api/me response, including the solo professional signal. */
export type MeResponse = {
  profile: Profile | null;
  user: SessionUser | null;
  /** True when the account has an approved barber profile. */
  professional: boolean;
};

const meQuery = {
  queryKey: keys.me,
  queryFn: () => api<MeResponse>("/api/me"),
  // A 401 for a guest is expected, not a failed request worth retrying.
  retry: false,
} as const;

/** Shared cached read behind both the role-aware navigation and the profile. */
export function useMe() {
  return useQuery(meQuery);
}

export function useProfile() {
  return useQuery({
    ...meQuery,
    select: (response: MeResponse) => response.profile,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { name?: string; phone?: string }) =>
      api<{ profile: Profile }>("/api/me", {
        method: "PATCH",
        body: JSON.stringify(input),
      }).then((r) => r.profile),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.me });
      void queryClient.invalidateQueries({ queryKey: keys.settings });
    },
  });
}
