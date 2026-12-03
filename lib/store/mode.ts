import { create } from "zustand";

export type WorkspaceMode = "customer" | "barber";

type ModeStore = {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
};

const KEY = "icone_mode";

function readMode(): WorkspaceMode {
  if (typeof window === "undefined") return "customer";
  const stored = window.localStorage.getItem(KEY);
  if (stored === "barber" || stored === "customer") return stored;
  return window.location.pathname.startsWith("/barber") ? "barber" : "customer";
}

export const useModeStore = create<ModeStore>((set) => ({
  mode: "customer",
  setMode: (mode) => {
    if (typeof window !== "undefined") window.localStorage.setItem(KEY, mode);
    set({ mode });
  },
}));

/** Sync mode from the current path once on the client. */
export function syncModeFromPath(pathname: string): WorkspaceMode {
  const mode: WorkspaceMode = pathname.startsWith("/barber") ? "barber" : "customer";
  if (typeof window !== "undefined") window.localStorage.setItem(KEY, mode);
  useModeStore.setState({ mode });
  return mode;
}

export function initMode() {
  useModeStore.setState({ mode: readMode() });
}
