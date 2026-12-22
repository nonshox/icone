"use client";

import * as React from "react";
import { isValid, parseISO } from "date-fns";
import { enUS, ru, uz } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLocaleStore } from "@/lib/store/locale";
import { cn } from "@/lib/utils";

const locales = { uz, ru, en: enUS } as const;

type Props = {
  value?: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  min?: string;
  max?: string;
  id?: string;
  className?: string;
};

function toDate(value?: string): Date | undefined {
  if (!value) return undefined;
  // A date-only string must be read as a local calendar date. parseISO gives
  // UTC midnight, which renders as the previous day west of UTC and breaks
  // min/max comparisons against the local `toIsoDate`.
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const d = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : parseISO(value);
  return isValid(d) ? d : undefined;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  disabled,
  min,
  max,
  id,
  className,
}: Props) {
  const [open, setOpen] = React.useState(false);
  const locale = useLocaleStore((s) => s.locale);
  const dfLocale = locales[locale] ?? uz;
  const selected = toDate(value);
  const minDate = toDate(min);
  const maxDate = toDate(max);
  const label = selected
    ? new Intl.DateTimeFormat(locale === "uz" ? "uz-UZ" : locale === "ru" ? "ru-RU" : "en-US", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(selected)
    : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="outline"
            data-empty={!selected}
            className={cn(
              "w-full justify-start text-left font-normal data-[empty=true]:text-muted-foreground",
              className,
            )}
          />
        }
      >
        <CalendarIcon className="size-4" />
        {label ?? <span>{placeholder}</span>}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (!date) return;
            onChange(toIsoDate(date));
            setOpen(false);
          }}
          disabled={(date) => {
            if (
              minDate &&
              date < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())
            )
              return true;
            if (
              maxDate &&
              date > new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate())
            )
              return true;
            return false;
          }}
          locale={dfLocale}
        />
      </PopoverContent>
    </Popover>
  );
}
