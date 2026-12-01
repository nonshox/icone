"use client";

import { useSyncExternalStore } from "react";

import { shopClock, today } from "@/lib/domain/time";

const subscribe = () => () => {};
const getSnapshot = () => today();
// During prerender there is no reliable local shop date — render nothing and
// let the first client render fill it in. Avoids hydration mismatches.
const getServerSnapshot = () => "";

/** Today's date in Tashkent, safe to use while prerendering. */
export function useShopDate(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | undefined;

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  if (!clockTimer) {
    clockTimer = setInterval(() => {
      clockListeners.forEach((notify) => notify());
    }, 15_000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };
}

function getClockSnapshot(): string {
  const { date, minutes } = shopClock();
  return `${date}|${minutes}`;
}

/** Current Tashkent date and minute, refreshed while a time-sensitive screen is open. */
export function useShopClock(): { date: string; minutes: number } | null {
  const snapshot = useSyncExternalStore(subscribeClock, getClockSnapshot, getServerSnapshot);
  if (!snapshot) return null;
  const [date, minutes] = snapshot.split("|");
  return { date, minutes: Number(minutes) };
}
