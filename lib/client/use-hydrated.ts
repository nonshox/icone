"use client";

import { useSyncExternalStore } from "react";

/**
 * False while the server HTML is reused and during the hydration render, true
 * afterwards.
 *
 * The nav chrome streams inside a Suspense boundary, so its markup can hydrate
 * after `/api/me` has already resolved. Rendering query-dependent chrome during
 * that hydration pass would mismatch the server skeleton; gate it on this flag
 * so the first client render matches and the real UI arrives one tick later.
 */
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
}
