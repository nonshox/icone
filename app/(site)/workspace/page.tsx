import { BarberDashboard } from "@/components/barber/barber-dashboard";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspaceOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage path="/workspace" searchParams={searchParams} titleKey="workspace.nav.overview">
      {(workspace) => <BarberDashboard workspaceId={workspace.id} />}
    </WorkspacePage>
  );
}
