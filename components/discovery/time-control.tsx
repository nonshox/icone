"use client";

import { CalendarClock } from "lucide-react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/use-t";

import type { DayChoice, DiscoveryFilters, WindowId } from "./config";
import { WINDOW_RANGE_KEYS } from "./config";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

type Props = Pick<DiscoveryFilters, "day" | "windowId"> & {
  onChange: (patch: Partial<DiscoveryFilters>) => void;
};

const WINDOWS: WindowId[] = ["morning", "day", "evening"];

/** The time segment: Today/Tomorrow plus three real minute windows. */
export function TimeControl({ day, windowId, onChange }: Props) {
  const t = useT();
  const dayLabel = t(day === "today" ? "common.today" : "discovery.tomorrow");
  const display = `${dayLabel}, ${t(WINDOW_RANGE_KEYS[windowId])}`;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            aria-label={`${t("discovery.timeLabel")}: ${display}`}
            className="h-12 w-full justify-start gap-2 rounded-2xl px-4 text-sm font-normal sm:text-base"
          >
            <CalendarClock className="size-4 shrink-0 text-brand-strong" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-left">{display}</span>
          </Button>
        }
      />

      <PopoverContent className="w-[min(20rem,90vw)]">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <CalendarClock className="size-4 shrink-0 text-brand-strong" aria-hidden />
          <T k="discovery.timeLabel" />
        </h2>

        <div
          role="group"
          aria-label={t("discovery.timeLabel")}
          className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1"
        >
          {(["today", "tomorrow"] as DayChoice[]).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={day === value ? "secondary" : "ghost"}
              aria-pressed={day === value}
              onClick={() => onChange({ day: value })}
              className="h-8 rounded-lg"
            >
              <T k={value === "today" ? "common.today" : "discovery.tomorrow"} />
            </Button>
          ))}
        </div>

        <div role="group" aria-label={t("discovery.timeLabel")} className="mt-3 grid grid-cols-3 gap-2">
          {WINDOWS.map((id) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={windowId === id ? "secondary" : "outline"}
              aria-pressed={windowId === id}
              onClick={() => onChange({ windowId: id })}
              className="h-9 w-full justify-center rounded-xl px-1 text-xs font-normal"
            >
              {t(WINDOW_RANGE_KEYS[id])}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
