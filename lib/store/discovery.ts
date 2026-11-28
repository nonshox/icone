import { create } from "zustand";

export type FocusedPlace = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

type DiscoveryStore = {
  /** The result the visitor wants to see on the shared map. */
  focused: FocusedPlace | null;
  setFocused: (place: FocusedPlace | null) => void;
};

/**
 * Ephemeral UI state only: the hand-off from a discovery result to `/map`.
 * Server data belongs to TanStack Query, never here. The same hand-off is also
 * written into the URL (`?q=&focus=`) so a reload or a shared link survives.
 */
export const useDiscoveryStore = create<DiscoveryStore>((set) => ({
  focused: null,
  setFocused: (focused) => set({ focused }),
}));
