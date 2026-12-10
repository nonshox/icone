import { BarberAccount } from "@/components/barber/barber-account";
import { BarberSettings } from "@/components/barber/barber-settings";
import { WorkspacePage } from "@/components/workspace/workspace-page";
import { T } from "@/components/i18n/t";

/**
 * The barber's settings page: public profile editing plus booking/location
 * preferences. Profile editing lives here instead of a separate page.
 */
export default function WorkspaceSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage path="/workspace/settings" searchParams={searchParams}>
      {() => (
        <div className="space-y-5 sm:space-y-6">
          <header className="max-w-2xl space-y-1.5">
            <p className="eyebrow-brand">
              <T k="workspace.nav.settings" />
            </p>
            <h1 className="page-title text-2xl sm:text-3xl">
              <T k="work.settings.pageTitle" />
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              <T k="work.settings.pageHint" />
            </p>
          </header>

          <BarberAccount initialTab="profile" onlyTab />
          <BarberSettings />
        </div>
      )}
    </WorkspacePage>
  );
}
