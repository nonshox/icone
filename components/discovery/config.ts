/** Shared, pure configuration for the home discovery experience. */

export const DEFAULT_RADIUS = 3;
export const RADII = [1, 3, 5, 10] as const;

export type DayChoice = "today" | "tomorrow";
export type WindowId = "morning" | "day" | "evening";

export type TimeWindow = {
  id: WindowId;
  from: number;
  to: number;
  labelKey: string;
};

/** Minutes from midnight in Asia/Tashkent, matching the API's from/to params. */
export const TIME_WINDOWS: readonly TimeWindow[] = [
  { id: "morning", from: 8 * 60, to: 12 * 60, labelKey: "discovery.morning" },
  { id: "day", from: 12 * 60, to: 17 * 60, labelKey: "discovery.dayWindow" },
  { id: "evening", from: 17 * 60, to: 22 * 60, labelKey: "discovery.evening" },
];

export const ALL = "__all__";

export type DiscoveryFilters = {
  q: string;
  city: string;
  district: string;
  lat: number | null;
  lng: number | null;
  radius: number;
  day: DayChoice;
  windowId: WindowId;
  verified: boolean;
  openNow: boolean;
};

export const INITIAL_FILTERS: DiscoveryFilters = {
  q: "",
  city: "",
  district: "",
  lat: null,
  lng: null,
  radius: DEFAULT_RADIUS,
  day: "today",
  windowId: "day",
  verified: false,
  openNow: false,
};

export function currentWindow(filters: DiscoveryFilters): TimeWindow {
  return TIME_WINDOWS.find((window) => window.id === filters.windowId) ?? TIME_WINDOWS[1];
}
