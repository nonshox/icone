import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import { statusLabelKey, type Status } from "@/lib/domain/types";

/**
 * The one status -> variant mapping in the product.
 */
const statusVariant: Record<
  Status,
  "default" | "secondary" | "outline" | "destructive" | "success" | "warning"
> = {
  confirmed: "success",
  pending: "warning",
  cancelled: "outline",
  completed: "secondary",
  no_show: "destructive",
};

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <Badge variant={statusVariant[status]} className={className}>
      <T k={statusLabelKey(status)} />
    </Badge>
  );
}
