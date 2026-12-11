import { StaffView } from "@/components/staff/staff-view";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspaceSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage
      path="/workspace/schedule"
      searchParams={searchParams}
      titleKey="workspace.nav.schedule"
    >
      {() => <StaffView />}
    </WorkspacePage>
  );
}
