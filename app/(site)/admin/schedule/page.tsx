import { AdminFrame } from "@/components/admin/admin-frame";
import { ScheduleView } from "@/components/admin/schedule-view";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/admin/schedule",
  titleKey: "admin.schedule.title",
  descriptionKey: "admin.schedule.description",
  private: true,
});

export default function AdminSchedulePage() {
  return (
    <AdminFrame titleKey="admin.schedule.title" descriptionKey="admin.schedule.description">
      <ScheduleView />
    </AdminFrame>
  );
}
