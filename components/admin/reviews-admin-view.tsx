"use client";

import { Star } from "lucide-react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAdminReviews, useSetReviewState, type AdminReview } from "@/lib/api/admin-queries";
import { formatDate } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";

import { Empty, ErrorState, LoadingRows } from "./admin-ui";

function stateVariant(state: AdminReview["state"]) {
  return state === "published" ? "success" : state === "hidden" ? "secondary" : "warning";
}

function stateLabelKey(state: AdminReview["state"]): string {
  return state === "published"
    ? "admin.reviews.statePublished"
    : state === "hidden"
      ? "admin.reviews.stateHidden"
      : "admin.reviews.statePending";
}

/** Review moderation: publish or hide one review, refreshing its rating. */
export function ReviewsAdminView() {
  const t = useT();
  const reviews = useAdminReviews();
  const setState = useSetReviewState();

  if (reviews.isPending) return <LoadingRows count={4} rowClassName="h-20 w-full" />;
  if (reviews.isError) {
    return (
      <ErrorState
        error={reviews.error}
        fallback={t("admin.loadError")}
        onRetry={() => void reviews.refetch()}
      />
    );
  }

  const rows = reviews.data ?? [];
  if (rows.length === 0) {
    return (
      <Empty>
        <T k="admin.reviews.empty" />
      </Empty>
    );
  }

  return (
    <ul className="space-y-3">
      {rows.map((review) => (
        <li key={review.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star className="size-3.5 fill-foreground text-foreground" aria-hidden />
                  {review.rate}/5
                </span>
                <span className="truncate text-muted-foreground">
                  {review.userName || review.user}
                </span>
              </p>
              {review.note ? (
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  {review.note}
                </p>
              ) : null}
              <p className="text-xs text-muted-foreground tabular-nums">
                {formatDate(review.created.slice(0, 10))} · {review.barber}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Badge variant={stateVariant(review.state)}>{t(stateLabelKey(review.state))}</Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={setState.isPending}
                onClick={() =>
                  setState.mutate(
                    {
                      id: review.id,
                      state: review.state === "hidden" ? "published" : "hidden",
                    },
                    {
                      onSuccess: () => toast.success(t("admin.saved")),
                      onError: () => toast.error(t("admin.saveError")),
                    },
                  )
                }
              >
                <T k={review.state === "hidden" ? "admin.reviews.publish" : "admin.reviews.hide"} />
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
