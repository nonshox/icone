import { BarberSettings } from "@/components/barber/barber-settings";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/settings",
  titleKey: "nav.settings",
  descriptionKey: "meta.private.description",
  private: true,
});

export default function SettingsPage() {
  return (
    <BarberShell title={<T k="nav.settings" />} signInNext="/settings">
      <BarberSettings />
    </BarberShell>
  );
}
