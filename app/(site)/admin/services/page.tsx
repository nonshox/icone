import { AdminFrame } from "@/components/admin/admin-frame";
import { ServicesAdminView } from "@/components/admin/services-admin-view";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/admin/services",
  titleKey: "admin.services.title",
  descriptionKey: "admin.services.description",
  private: true,
});

export default function AdminServicesPage() {
  return (
    <AdminFrame titleKey="admin.services.title" descriptionKey="admin.services.description">
      <ServicesAdminView />
    </AdminFrame>
  );
}
