import { routeMetadata } from "@/lib/metadata";
import { BarberSettings } from "@/components/barber/barber-settings";
import { BarberShell } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";

export const metadata = routeMetadata({
  path: "/barber/settings",
  titleKey: "nav.settings",
  descriptionKey: "work.settings.profileHint",
  private: true,
});

/** Profile, location, policies, notifications, and schedule in one place. */
export default function BarberSettingsPage() {
  return (
    <BarberShell
      title={<T k="nav.settings" />}
      breadcrumbs={[
        { label: <T k="nav.workspace" />, href: "/barber" },
        { label: <T k="nav.settings" /> },
      ]}
    >
      <BarberSettings />
    </BarberShell>
  );
}
