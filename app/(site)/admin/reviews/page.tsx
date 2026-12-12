import { AdminFrame } from "@/components/admin/admin-frame";
import { ReviewsAdminView } from "@/components/admin/reviews-admin-view";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/admin/reviews",
  titleKey: "admin.reviews.title",
  descriptionKey: "admin.reviews.description",
  private: true,
});

export default function AdminReviewsPage() {
  return (
    <AdminFrame titleKey="admin.reviews.title" descriptionKey="admin.reviews.description">
      <ReviewsAdminView />
    </AdminFrame>
  );
}
