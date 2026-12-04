"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Server validation copy is English; never leak it into a localized UI. */
export function message(_error: unknown, fallback: string): string {
  return fallback;
}

export function FormError({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" aria-live="polite" className="text-sm text-destructive">
      {text}
    </p>
  );
}

/** The single empty surface for customer, professional and admin data views. */
export function EmptyState({
  children,
  title,
  description,
  icon,
  action,
  className,
}: {
  children?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const body = children ?? description;
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border/80 bg-card/50 px-5 py-10 sm:items-center sm:text-center",
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-brand-strong"
        >
          {icon}
        </span>
      ) : null}
      {title ? <p className="font-medium">{title}</p> : null}
      {body ? <p className="text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

/** The single error surface. The text is always the localized fallback. */
export function ErrorState({
  error,
  fallback,
  title,
  onRetry,
  className,
}: {
  error?: unknown;
  fallback: string;
  title?: ReactNode;
  onRetry?: () => void;
  className?: string;
}) {
  const text = message(error, fallback);
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-8 sm:items-center sm:text-center",
        className,
      )}
    >
      {title ? <p className="font-medium text-destructive">{title}</p> : null}
      <p className="text-sm text-destructive">{text}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-xl"
          onClick={onRetry}
        >
          <T k="common.tryAgain" />
        </Button>
      ) : null}
    </div>
  );
}

/** Simple loading state (no skeletons). */
export function LoadingRows({
  count = 1,
  className,
  rowClassName,
}: {
  count?: number;
  className?: string;
  rowClassName?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-border/70 bg-card/40 px-6 py-10 text-center",
        className,
        rowClassName,
      )}
      aria-busy="true"
      aria-live="polite"
    >
      <div className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden />
      </div>
      <p className="text-sm text-muted-foreground">
        <T k="common.loading" />
      </p>
      {count > 1 ? <span className="sr-only">{count}</span> : null}
    </div>
  );
}
