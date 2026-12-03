"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

/**
 * Shared app surfaces live in `components/ui`. Re-exported here so every
 * professional screen uses the same implementation: one empty state, one
 * error state and one status badge.
 */
export {
  EmptyState,
  EmptyState as Empty,
  ErrorState,
  FormError,
  LoadingRows,
  message,
} from "@/components/ui/app-state";
export { StatusBadge } from "@/components/ui/status-badge";

/**
 * The one professional-workspace surface: plain white, hairline border, no
 * blur and no decorative shadow. Dark mode inherits the same tokens.
 */
export const panelClass =
  "rounded-2xl border border-border/80 bg-card shadow-none ring-0";

export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
  id,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  id: string;
}) {
  return (
    <div className="flex items-start gap-3 py-2 text-sm">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        className="mt-0.5"
      />
      <div className="space-y-0.5">
        <Label htmlFor={id} className="cursor-pointer font-medium">
          {label}
        </Label>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

