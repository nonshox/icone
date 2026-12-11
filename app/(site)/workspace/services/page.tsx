import { BarberServices } from "@/components/barber/barber-services";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspaceServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage
      path="/workspace/services"
      searchParams={searchParams}
      titleKey="workspace.nav.services"
      descriptionKey="work.services.hint"
    >
      {() => <BarberServices />}
    </WorkspacePage>
  );
}
