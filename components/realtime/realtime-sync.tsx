"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { keys } from "@/lib/api/query-keys";
import { useMe } from "@/lib/api/queries";
import { publicConfig } from "@/lib/public-config";
import { useRealtimeStore } from "@/lib/store/realtime";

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
  const setConnected = useRealtimeStore((state) => state.setConnected);
  const me = useMe();
  const ticket = useQuery({
    queryKey: ["realtime", "ticket"],
    queryFn: () => api<{ realtime: RealtimeTicket | null }>("/api/realtime/token"),
    enabled: Boolean(me.data?.user),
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
    let quiet: ReturnType<typeof setTimeout> | undefined;

    // "Connected" is only proven by a real event. Polling stays enabled until
    // then, and a quiet channel falls back to polling after five minutes.
    const markAlive = () => {
      setConnected(true);
      if (quiet) clearTimeout(quiet);
      quiet = setTimeout(() => setConnected(false), 5 * 60_000);
    };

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
            markAlive();
            for (const queryKey of REFRESH_KEYS) {
              void queryClient.invalidateQueries({ queryKey });
            }
          },
        );
      } catch (error) {
        // Enhancement only: polling remains the fallback on any failure.
        console.warn("[realtime] subscription unavailable", error);
        setConnected(false);
      }
    })();

    return () => {
      disposed = true;
      if (quiet) clearTimeout(quiet);
      unsubscribe?.();
      setConnected(false);
    };
  }, [collectionId, databaseId, queryClient, setConnected, token]);

  return null;
}
