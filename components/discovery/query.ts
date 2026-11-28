import type { SearchResult } from "@/lib/domain/discovery";
import { addDays } from "@/lib/domain/time";

import { currentWindow, type DiscoveryFilters } from "./config";

/**
 * The single query string for the home feed. Every first-class control maps to
 * a documented `/api/search` parameter; `day` is applied to the returned
 * `next.date` below because the endpoint reports the next opening, not a
 * date-partitioned feed.
 */
export function searchPath(filters: DiscoveryFilters, limit = 24): string {
  const params = new URLSearchParams();
  const text = filters.q.trim();
  if (text) params.set("q", text);
  if (filters.city) params.set("city", filters.city);
  if (filters.district) params.set("district", filters.district);
  if (filters.verified) params.set("verified", "1");
  if (filters.openNow) params.set("open", "1");

  if (filters.lat !== null && filters.lng !== null) {
    params.set("lat", String(filters.lat));
    params.set("lng", String(filters.lng));
    params.set("radius", String(filters.radius));
  }

  const window = currentWindow(filters);
  params.set("from", String(window.from));
  params.set("to", String(window.to));
  params.set("sort", "soonest");
  params.set("limit", String(limit));

  return `/api/search?${params.toString()}`;
}

/** Tashkent date the Today / Tomorrow segment asks for. */
export function targetDate(filters: DiscoveryFilters, today: string): string {
  return filters.day === "today" ? today : addDays(today, 1);
}

/**
 * The endpoint's from/to window filters free slots on the next available date;
 * the day segment narrows that to one concrete date on the client. No clock is
 * read here — the date comes from `useShopDate()`.
 */
export function matchesDay(
  row: SearchResult,
  filters: DiscoveryFilters,
  today: string,
): boolean {
  if (!today) return true;
  return row.next?.date === targetDate(filters, today);
}

/** Human label for a result's next opening, using localized day words. */
export function nextWhen(
  date: string,
  today: string,
  tomorrowLabel: string,
  todayLabel: string,
): string {
  if (date === today) return todayLabel;
  if (today && date === addDays(today, 1)) return tomorrowLabel;
  return date;
}
