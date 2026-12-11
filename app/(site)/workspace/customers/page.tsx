import { BarberCustomers } from "@/components/barber/barber-customers";
import { WorkspacePage } from "@/components/workspace/workspace-page";

export default function WorkspaceCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ legacy?: string }>;
}) {
  return (
    <WorkspacePage
      path="/workspace/customers"
      searchParams={searchParams}
      titleKey="workspace.nav.customers"
    >
      {() => <BarberCustomers />}
    </WorkspacePage>
  );
}
