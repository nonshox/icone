"use client";

import { CalendarClock } from "lucide-react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useT } from "@/lib/i18n/use-t";

import { TIME_WINDOWS, type DayChoice, type DiscoveryFilters, type WindowId } from "./config";

type Props = Pick<DiscoveryFilters, "day" | "windowId" | "verified" | "openNow"> & {
  summary: string;
  onChange: (patch: Partial<DiscoveryFilters>) => void;
};

/** Time is a first-class control: a day segment plus three real minute windows. */
export function TimeControl({ day, windowId, verified, openNow, summary, onChange }: Props) {
  const t = useT();

  function setDay(value: DayChoice) {
    onChange({ day: value });
  }

  function setWindow(value: WindowId) {
    onChange({ windowId: value });
  }

  return (
    <Card size="sm" className="gap-0">
      <CardContent className="p-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="size-4 text-brand-strong" aria-hidden />
          <h2 className="text-sm font-medium"><T k="discovery.timeLabel" /></h2>
        </div>

        <div
          role="group"
          aria-label={t("discovery.timeLabel")}
          className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1"
        >
          {(["today", "tomorrow"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={day === value ? "secondary" : "ghost"}
              aria-pressed={day === value}
              onClick={() => setDay(value)}
              className="h-8 rounded-lg"
            >
              <T k={value === "today" ? "common.today" : "discovery.tomorrow"} />
            </Button>
          ))}
        </div>

        <div className="mt-3 grid gap-2">
          {TIME_WINDOWS.map((window) => (
            <Button
              key={window.id}
              type="button"
              size="sm"
              variant={windowId === window.id ? "secondary" : "outline"}
              aria-pressed={windowId === window.id}
              onClick={() => setWindow(window.id)}
              className="h-9 w-full justify-start rounded-xl font-normal"
            >
              {t(window.labelKey)}
            </Button>
          ))}
        </div>

        <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {summary}
        </p>

        <Separator className="my-4" />

        <div className="grid gap-2.5">
          <div className="flex items-center gap-2">
            <Checkbox
              id="discovery-verified"
              checked={verified}
              onCheckedChange={(value) => onChange({ verified: value === true })}
            />
            <Label htmlFor="discovery-verified" className="cursor-pointer font-normal text-xs">
              <T k="discovery.verifiedOnly" />
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="discovery-open"
              checked={openNow}
              onCheckedChange={(value) => onChange({ openNow: value === true })}
            />
            <Label htmlFor="discovery-open" className="cursor-pointer font-normal text-xs">
              <T k="map.availableNow" />
            </Label>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
