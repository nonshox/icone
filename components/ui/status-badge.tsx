import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import type { Status } from "@/lib/domain/types";

/**
 * The one status -> variant mapping in the product.
 */
const statusVariant: Record<Status, "default" | "secondary" | "outline" | "destructive"> = {
  confirmed: "default",
  pending: "outline",
  cancelled: "secondary",
  completed: "secondary",
  no_show: "destructive",
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const key =
    status === "completed" ? "status.done" : status === "no_show" ? "status.noshow" : `status.${status}`;
  return (
    <Badge variant={statusVariant[status]} className={className}>
      <T k={key} />
    </Badge>
  );
}
