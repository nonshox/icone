"use client";

import { useCallback, useMemo } from "react";

import { useServices } from "@/lib/api/queries";
import type { BookingRow } from "@/lib/domain/types";

/**
 * Visit rows carry service ids; names live in the catalogue. Resolve them on
 * the client for display only — the server remains the pricing authority.
 */
export function useServiceNames() {
  const services = useServices();
  const byId = useMemo(
    () => new Map((services.data ?? []).map((item) => [item.id, item.name])),
    [services.data],
  );

  return useCallback(
    (booking: Pick<BookingRow, "items" | "itemDetails" | "service" | "serviceName">): string => {
      // The snapshot is the historical truth: a later catalogue edit must not
      // rename a past visit. Legacy rows without snapshots fall back to ids.
      const snapshots = booking.itemDetails ?? [];
      const fromSnapshot = snapshots
        .filter((item) => item.name && item.name !== item.service)
        .map((item) => item.name);
      if (fromSnapshot.length > 0) return fromSnapshot.join(" + ");

      const ids = booking.items.length > 0 ? booking.items : [booking.service];
      const names = ids.map((id) => byId.get(id)).filter((name): name is string => Boolean(name));
      return names.length > 0 ? names.join(" + ") : booking.serviceName;
    },
    [byId],
  );
}
