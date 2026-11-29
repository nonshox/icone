"use client";

import { KpiTile } from "@/components/barber/barber-ui";
import { T } from "@/components/i18n/t";
import { useBarberSettings } from "@/lib/api/barber-queries";
import { useMe } from "@/lib/api/queries";
import { useAnalytics } from "@/lib/api/team-queries";

/** Four real numbers from the analytics endpoint, shown on the workplace. */
export function WorkplaceStats() {
  const me = useMe();
  const settings = useBarberSettings();
  const business = me.data?.businessId ?? "";
  const barber = settings.data?.barber?.id ?? "";
  const analytics = useAnalytics({ business, barber, range: "month" });
  const stats = analytics.data?.stats;
  if (!stats || (!business && !barber)) return null;

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <KpiTile label={<T k="work.analytics.total" />} value={stats.total} />
      <KpiTile label={<T k="work.analytics.cancelled" />} value={stats.cancelled} />
      <KpiTile label={<T k="work.analytics.noShow" />} value={stats.noShow} />
      <KpiTile
        label={<T k="work.analytics.retention" />}
        value={`${Math.round(stats.retention)}%`}
      />
    </div>
  );
}
