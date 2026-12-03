"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  Locale,
  Notification,
  NotificationPrefs,
  Profile,
} from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./queries";

export const customerKeys = {
  favorites: ["favorites"] as const,
  notifications: ["notifications"] as const,
  settings: ["settings"] as const,
};

export type Favorite = {
  id: string;
  barber: string;
  user: string;
  created: string;
  name?: string;
  photo?: string;
};

export type NotificationInbox = {
  notifications: Notification[];
  unread: number;
};

export type SettingsData = {
  profile: Profile;
  prefs: NotificationPrefs;
};

type ToggleResult = { saved: boolean; favorite: Favorite | null };

export function useFavorites(initial?: Favorite[]) {
  return useQuery({
    queryKey: customerKeys.favorites,
    queryFn: () =>
      api<{ favorites: Favorite[] }>("/api/favorites").then((r) => r.favorites),
    initialData: initial,
    staleTime: 30_000,
  });
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (barber: string) =>
      api<ToggleResult>("/api/favorites", {
        method: "POST",
        body: JSON.stringify({ barber }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerKeys.favorites });
    },
  });
}

export function useRemoveFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (barber: string) =>
      api<{ ok: true }>(`/api/favorites?barber=${encodeURIComponent(barber)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerKeys.favorites });
    },
  });
}

export function useNotifications(initial?: NotificationInbox) {
  return useQuery({
    queryKey: customerKeys.notifications,
    queryFn: () => api<NotificationInbox>("/api/notifications?limit=50"),
    initialData: initial,
    staleTime: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id?: string; all?: boolean }) =>
      api<{ count: number }>("/api/notifications", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerKeys.notifications });
    },
  });
}

export function useSettings(initial?: SettingsData) {
  return useQuery({
    queryKey: customerKeys.settings,
    queryFn: () => api<SettingsData>("/api/settings"),
    initialData: initial,
    staleTime: 30_000,
  });
}

export type SettingsInput = {
  name?: string;
  phone?: string;
  avatar?: string;
  locale?: Locale;
  prefs?: Partial<NotificationPrefs>;
};

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SettingsInput) =>
      api<SettingsData>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: customerKeys.settings });
      void queryClient.invalidateQueries({ queryKey: keys.me });
    },
  });
}
