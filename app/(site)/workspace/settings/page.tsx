import { BarberAccount } from "@/components/barber/barber-account";
import { BarberSettings } from "@/components/barber/barber-settings";
import { WorkspacePage } from "@/components/workspace/workspace-page";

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
    <WorkspacePage
      path="/workspace/settings"
      searchParams={searchParams}
      titleKey="work.settings.pageTitle"
      descriptionKey="work.settings.pageHint"
    >
      {() => (
        <div className="space-y-5 sm:space-y-6">
          <BarberAccount initialTab="profile" onlyTab />
          <BarberSettings />
        </div>
      )}
    </WorkspacePage>
  );
}
