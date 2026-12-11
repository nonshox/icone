"use client";

import { Settings2 } from "lucide-react";
import Link from "next/link";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useT } from "@/lib/i18n/use-t";
import type { NavItem } from "@/lib/navigation-context";

/**
 * One icon that opens a group of related destinations.
 *
 * Used for the barber's Schedule / Services / Appointments so the navbar stays
 * compact. The menu is the shadcn/Base UI dropdown; the trigger styling comes
 * from the surface that renders it (desktop navbar or mobile tab bar).
 */
export function NavChildrenMenu({
  item,
  active,
  align = "start",
  side,
  triggerClassName,
  contentClassName,
  showLabel = false,
}: {
  item: NavItem;
  active: boolean;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  triggerClassName?: string;
  contentClassName?: string;
  /** Mobile tab bar shows the label of the active tab. */
  showLabel?: boolean;
}) {
  const t = useT();
  const label = t(item.labelKey);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={label}
            title={label}
            data-active={active ? "true" : undefined}
            className={triggerClassName}
          />
        }
      >
        <Settings2 className="size-4 shrink-0" aria-hidden />
        {showLabel ? (
          <span className="min-w-0 truncate text-[13px] font-medium">{label}</span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} side={side} className={contentClassName}>
        {item.children?.map((child) => (
          <DropdownMenuItem key={child.key} render={child.href ? <Link href={child.href} /> : undefined}>
            {t(child.labelKey)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
