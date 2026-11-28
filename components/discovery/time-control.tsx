"use client";

import { CalendarClock } from "lucide-react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";

import {
  TIME_WINDOWS,
  type DayChoice,
  type DiscoveryFilters,
  type WindowId,
} from "./config";

type Props = Pick<DiscoveryFilters, "day" | "windowId"> & {
  onChange: (patch: Partial<DiscoveryFilters>) => void;
};

/** Time is a first-class control: a Today/Tomorrow segment plus three real
 *  minute windows. It renders as a section inside the one home card. */
export function TimeControl({ day, windowId, onChange }: Props) {
  const t = useT();

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <CalendarClock className="size-4 shrink-0 text-brand-strong" aria-hidden />
        <h2 className="text-sm font-medium">
          <T k="discovery.timeLabel" />
        </h2>
      </div>

      <div
        role="group"
        aria-label={t("discovery.timeLabel")}
        className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1"
      >
        {(["today", "tomorrow"] as const).map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={day === value ? "secondary" : "ghost"}
            aria-pressed={day === value}
            onClick={() => onChange({ day: value as DayChoice })}
            className="h-8 rounded-lg"
          >
            <T k={value === "today" ? "common.today" : "discovery.tomorrow"} />
          </Button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {TIME_WINDOWS.map((window) => (
          <Button
            key={window.id}
            type="button"
            size="sm"
            variant={windowId === window.id ? "secondary" : "outline"}
            aria-pressed={windowId === window.id}
            onClick={() => onChange({ windowId: window.id as WindowId })}
            className="h-9 w-full justify-center rounded-xl px-2 font-normal"
          >
            {t(window.labelKey)}
          </Button>
        ))}
      </div>
    </div>
  );
}
