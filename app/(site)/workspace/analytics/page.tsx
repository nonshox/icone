import { BarberAnalytics } from "@/components/barber/barber-analytics";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspaceAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage
      path="/workspace/analytics"
      searchParams={searchParams}
      titleKey="workspace.nav.analytics"
    >
      {() => <BarberAnalytics />}
    </WorkspacePage>
  );
}
