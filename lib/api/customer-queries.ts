"use client";

import { usePolling } from "@/lib/store/realtime";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Locale, Notification, NotificationPrefs, Profile } from "@/lib/domain/types";

import { api } from "./client";
import { keys } from "./queries";

export const customerKeys = {
  notifications: keys.notifications,
  settings: keys.settings,
};

export type NotificationInbox = {
  notifications: Notification[];
  unread: number;
};

export type SettingsData = {
  profile: Profile;
  prefs: NotificationPrefs;
};

export function useNotifications(initial?: NotificationInbox) {
  return useQuery({
    queryKey: customerKeys.notifications,
    queryFn: () => api<NotificationInbox>("/api/notifications?limit=50"),
    initialData: initial,
    staleTime: 10_000,
    refetchInterval: usePolling(15_000),
    refetchOnWindowFocus: true,
  });
}

export const NOTIFICATIONS_PAGE_SIZE = 20;

/** Full inbox with pagination; the bell keeps the lighter first-page hook. */
export function useInfiniteNotifications() {
  return useInfiniteQuery({
    queryKey: [...customerKeys.notifications, "infinite"],
    queryFn: ({ pageParam }) =>
      api<NotificationInbox>(
        `/api/notifications?limit=${NOTIFICATIONS_PAGE_SIZE}&offset=${pageParam}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.notifications.length < NOTIFICATIONS_PAGE_SIZE
        ? undefined
        : pages.length * NOTIFICATIONS_PAGE_SIZE,
    staleTime: 10_000,
    refetchInterval: usePolling(15_000),
    refetchOnWindowFocus: true,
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

export function useClearReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ removed: number }>("/api/notifications", { method: "DELETE" }),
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
