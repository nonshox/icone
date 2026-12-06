"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type Professional = {
  id: string;
  name: string;
  user: string;
  city: string;
  district: string;
  rating: number;
  verified: boolean;
  state: string;
  active: boolean;
  created: string;
};

export type ProfessionalUpdate = {
  id: string;
  kind: "barber";
  verified?: boolean;
  state?: "pending" | "draft" | "active" | "suspended";
};

export const platformKeys = {
  professionals: (verified?: boolean, q?: string) =>
    ["platform", "professionals", verified ?? "", q ?? ""] as const,
};

export function useAdminProfessionals(verified?: boolean, q?: string) {
  const params = new URLSearchParams();
  if (typeof verified === "boolean") params.set("verified", String(verified));
  if (q) params.set("q", q);
  const suffix = params.toString();

  return useQuery({
    queryKey: platformKeys.professionals(verified, q),
    queryFn: () =>
      api<{ professionals: Professional[] }>(
        `/api/admin/professionals${suffix ? `?${suffix}` : ""}`,
      ).then((result) => result.professionals),
    staleTime: 15_000,
  });
}

export function useUpdateProfessional() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfessionalUpdate) =>
      api<{ ok: true }>("/api/admin/professionals", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["platform", "professionals"] });
      void client.invalidateQueries({ queryKey: ["admin", "barbers"] });
    },
  });
}
