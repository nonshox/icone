"use client";

import { track } from "@vercel/analytics";

/**
 * Privacy-conscious product analytics.
 *
 * Only coarse, non-identifying properties are allowed: counts, enum states and
 * surface names. Never pass names, phone numbers, Telegram ids, free-text notes
 * or anything that identifies a person. Analytics must never break a flow, so
 * every failure is swallowed.
 */
export type AnalyticsEvent =
  "booking_started" | "booking_completed" | "barber_registered" | "share_opened" | "share_channel";

export type AnalyticsProps = Record<string, string | number | boolean>;

export function trackEvent(name: AnalyticsEvent, props?: AnalyticsProps): void {
  if (typeof window === "undefined") return;
  try {
    track(name, props);
  } catch {
    // Ad-blockers and embedded webviews can remove the analytics shim.
  }
}
