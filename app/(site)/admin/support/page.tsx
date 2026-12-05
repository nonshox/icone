import { AdminFrame } from "@/components/admin/admin-frame";
import { SupportView } from "@/components/admin/support-view";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/admin/support",
  titleKey: "nav.support",
  descriptionKey: "meta.private.description",
  private: true,
});

export default function AdminSupportPage() {
  return (
    <AdminFrame titleKey="nav.support" descriptionKey="support.desc">
      <SupportView />
    </AdminFrame>
  );
}
