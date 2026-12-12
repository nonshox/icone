import { create } from "zustand";

/**
 * Whether an Appwrite Realtime subscription is live in this tab.
 *
 * Polling hooks keep their interval as a fallback, but stop it while Realtime
 * is connected: two refresh mechanisms would double every database read.
 */
type RealtimeState = {
  connected: boolean;
  setConnected: (connected: boolean) => void;
};

export const useRealtimeStore = create<RealtimeState>((set) => ({
  connected: false,
  setConnected: (connected) => set({ connected }),
}));

/** The polling interval to use, or false when Realtime already pushes updates. */
export function usePolling(intervalMs: number): number | false {
  const connected = useRealtimeStore((state) => state.connected);
  return connected ? false : intervalMs;
}
