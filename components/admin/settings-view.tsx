"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { useAdminBarbers, useSetBarberFeatured } from "@/lib/api/admin-queries";

import { Empty, FormError, LoadingRows, Section, message } from "./admin-ui";

export function SettingsView() {
  const t = useT();
  const barbers = useAdminBarbers();
  const feature = useSetBarberFeatured();

  const error = barbers.error ? message(barbers.error, t("admin.loadError")) : null;

  return (
    <div className="space-y-4">
      <FormError text={error} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          title={<T k="admin.featuredListings" />}
          description={<T k="admin.featuredDesc" />}
        >
          {barbers.isPending ? (
            <LoadingRows />
          ) : (barbers.data ?? []).length === 0 ? (
            <Empty>
              <T k="admin.noBarbers" />
            </Empty>
          ) : (
            <ul className="divide-y divide-border/60">
              {(barbers.data ?? []).map((barber) => (
                <li key={barber.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="truncate text-sm">{barber.name}</span>
                  <Button
                    type="button"
                    size="xs"
                    variant={barber.featured ? "secondary" : "outline"}
                    disabled={feature.isPending}
                    onClick={() =>
                      feature.mutate(
                        { id: barber.id, featured: !barber.featured },
                        {
                          onSuccess: () => toast.success(t("admin.saved")),
                          onError: (cause) => toast.error(message(cause, t("admin.saveError"))),
                        },
                      )
                    }
                  >
                    {barber.featured ? t("admin.featured") : t("admin.feature")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={<T k="admin.bookingPolicies" />}>
          {barbers.isPending ? (
            <LoadingRows />
          ) : (barbers.data ?? []).length === 0 ? (
            <Empty>
              <T k="admin.noBarbers" />
            </Empty>
          ) : (
            <ul className="divide-y divide-border/60">
              {(barbers.data ?? []).map((barber) => (
                <li key={barber.id} className="py-2.5 text-sm">
                  <span className="font-medium">{barber.name}</span>
                  <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                    {barber.policy || t("admin.noPolicy")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
