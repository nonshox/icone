"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { publicConfig } from "@/lib/public-config";

type RealtimeTicket = { token: string; databaseId: string; collectionId: string };

/** Query roots refreshed when this account's signal document changes. */
const REFRESH_KEYS: ReadonlyArray<readonly string[]> = [
  keys.notifications,
  keys.bookingsRoot,
  keys.agendaRoot,
  keys.reviewsRoot,
  keys.barbers,
  ["barber"],
  ["admin"],
  ["platform"],
  ["walkin"],
];

/**
 * Live updates through Appwrite Realtime.
 *
 * The browser cannot authenticate as the Appwrite user (the session secret is
 * HttpOnly), so it subscribes to the public signal collection and reacts only
 * to its own HMAC token. Every notification writes a signal server-side. When
 * Realtime or the signal collection is unavailable this renders nothing and
 * the existing polling keeps working.
 */
export function RealtimeSync() {
  const queryClient = useQueryClient();
  const ticket = useQuery({
    queryKey: ["realtime", "ticket"],
    queryFn: () => api<{ realtime: RealtimeTicket | null }>("/api/realtime/token"),
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: false,
  });
  const config = ticket.data?.realtime ?? null;
  const token = config?.token ?? "";
  const databaseId = config?.databaseId ?? "";
  const collectionId = config?.collectionId ?? "";

  useEffect(() => {
    if (!token || !databaseId || !collectionId) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;

    void (async () => {
      try {
        const { Client } = await import("appwrite");
        if (disposed) return;
        const client = new Client()
          .setEndpoint(publicConfig.appwriteEndpoint)
          .setProject(publicConfig.appwriteProjectId);

        unsubscribe = client.subscribe(
          `databases.${databaseId}.collections.${collectionId}.documents`,
          (event) => {
            const payload = event.payload as { $id?: string } | undefined;
            if (payload?.$id !== token) return;
            for (const queryKey of REFRESH_KEYS) {
              void queryClient.invalidateQueries({ queryKey });
            }
          },
        );
      } catch (error) {
        // Enhancement only: polling remains the fallback on any failure.
        console.warn("[realtime] subscription unavailable", error);
      }
    })();

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, [collectionId, databaseId, queryClient, token]);

  return null;
}
