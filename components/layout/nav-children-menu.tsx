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
import { cn } from "@/lib/utils";

import { NAV_ICONS } from "./nav-icons";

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
          <span className="min-w-0 max-w-full truncate text-[11px] leading-none font-medium">
            {label}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        className={cn("w-60", contentClassName)}
      >
        {item.children?.map((child) => {
          const Icon = NAV_ICONS[child.key];
          return (
            <DropdownMenuItem
              key={child.key}
              render={child.href ? <Link href={child.href} /> : undefined}
              className="gap-2.5 px-2.5 py-2 text-sm"
            >
              {Icon ? <Icon className="size-4 text-muted-foreground shrink-0" aria-hidden /> : null}
              <span className="min-w-0 truncate">{t(child.labelKey)}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
