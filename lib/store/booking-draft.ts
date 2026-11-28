import { create } from "zustand";

/**
 * Ephemeral booking draft. The server owns availability and prices, so nothing
 * here is trusted or sent as a price. One URL grammar seeds it (`DraftSync`);
 * see docs/API.md.
 *
 * `barber` is "" (no choice yet), "any" (the shop picks the first qualified
 * employee) or a real id. A shop defaults to "any"; an explicit barber always
 * wins. `date` starts empty so a prerendered shell never bakes in the build day.
 */
type DraftData = {
  services: string[];
  barber: string;
  business: string;
  branch: string;
  date: string;
  start: number | null;
  note: string;
};

type BookingDraft = DraftData & {
  setServices: (services: string[]) => void;
  toggleService: (service: string) => void;
  setBarber: (barber: string) => void;
  setDate: (date: string) => void;
  setStart: (start: number | null) => void;
  setNote: (note: string) => void;
  /** Replace fields in one update (deep links, sign-in return, recovery). */
  hydrate: (input: Partial<DraftData>) => void;
  /** Seed a fresh draft from an existing visit (rebook). */
  seed: (input: { barber: string; services: string[] }) => void;
  reset: () => void;
};

const initial: DraftData = {
  services: [],
  barber: "",
  business: "",
  branch: "",
  date: "",
  start: null,
  note: "",
};

/** Drop duplicates and empty ids without changing the performed order. */
function clean(services: string[]): string[] {
  return [...new Set(services.map((id) => String(id).trim()).filter(Boolean))].slice(0, 10);
}

export const useBookingDraft = create<BookingDraft>((set) => ({
  ...initial,
  setServices: (services) => set({ services: clean(services), start: null }),
  toggleService: (service) =>
    set((state) => {
      const id = String(service).trim();
      if (!id) return state;
      return {
        services: state.services.includes(id)
          ? state.services.filter((item) => item !== id)
          : clean([...state.services, id]),
        start: null,
      };
    }),
  setBarber: (barber) => set({ barber, start: null }),
  setDate: (date) => set({ date, start: null }),
  setStart: (start) => set({ start }),
  setNote: (note) => set({ note }),
  hydrate: (input) =>
    set((state) => {
      const next = { ...state, ...input };
      if (input.services) next.services = clean(input.services);
      // A slot belongs to one barber/services/date; drop it when any changes
      // unless the caller supplied the new slot in the same update.
      if (
        input.start === undefined &&
        (input.services !== undefined ||
          input.barber !== undefined ||
          input.date !== undefined)
      ) {
        next.start = null;
      }
      return next;
    }),
  seed: ({ barber, services }) => set({ ...initial, barber, services: clean(services) }),
  reset: () => set(initial),
}));
