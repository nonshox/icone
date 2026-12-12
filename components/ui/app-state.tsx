"use client";

import type { ReactNode } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { errorText } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

/** Server validation copy is English; never leak it into a localized UI. */
export function message(error: unknown, fallback: string): string {
  return errorText(error, fallback);
}

export function FormError({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" aria-live="polite" className="text-[11px] leading-relaxed text-destructive">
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
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-start gap-3 px-1 py-12 sm:items-center sm:text-center",
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"
        >
          {icon}
        </span>
      ) : null}
      {title ? <p className="text-sm font-medium text-foreground">{title}</p> : null}
      {body ? (
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>
      ) : null}
      {action ? <div className="mt-4 flex flex-wrap gap-2">{action}</div> : null}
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
        "flex flex-col items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-8 sm:items-center sm:text-center",
        className,
      )}
    >
      {title ? <p className="text-sm font-medium text-destructive">{title}</p> : null}
      <p className="text-sm text-destructive">{text}</p>
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <T k="common.tryAgain" />
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Loading placeholder. One skeleton row per requested item; `rowClassName`
 * sizes the rows (it used to be applied to the wrapper, which made every
 * multi-row loading state look like one block).
 */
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
    <div aria-busy="true" aria-live="polite" className={cn("space-y-2", className)}>
      {Array.from({ length: Math.max(1, count) }).map((_, index) => (
        <div
          key={index}
          aria-hidden
          className={cn("h-10 w-full animate-pulse rounded-lg bg-secondary", rowClassName)}
        />
      ))}
      <span className="sr-only">
        <T k="common.loading" />
      </span>
    </div>
  );
}
