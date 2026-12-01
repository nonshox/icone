import { addDays } from "@/lib/domain/time";

import { currentWindow, type DiscoveryFilters } from "./config";

/** Tashkent date the Today / Tomorrow segment asks for. */
export function targetDate(filters: DiscoveryFilters, today: string): string {
  if (!today) return "";
  return filters.day === "today" ? today : addDays(today, 1);
}

/**
 * The one link out of the home screen: every chosen control is encoded in the
 * `/book` URL. The date comes from `useShopDate()` — no clock is read here.
 */
export function bookPath(filters: DiscoveryFilters, today: string): string {
  const params = new URLSearchParams();
  const window = currentWindow(filters);

  params.set("q", filters.q.trim());
  params.set("city", filters.city);
  params.set("district", filters.district);
  params.set("lat", filters.lat === null ? "" : String(filters.lat));
  params.set("lng", filters.lng === null ? "" : String(filters.lng));
  if (filters.radius !== null) params.set("radius", String(filters.radius));
  params.set("from", String(window.from));
  params.set("to", String(window.to));
  params.set("date", targetDate(filters, today));

  return `/book?${params.toString()}`;
}
