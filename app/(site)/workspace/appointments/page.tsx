import { ProfessionalBookings } from "@/components/barber/professional-bookings";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspaceAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage
      path="/workspace/appointments"
      searchParams={searchParams}
      titleKey="workspace.nav.appointments"
    >
      {() => <ProfessionalBookings />}
    </WorkspacePage>
  );
}
