"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { useT } from "@/lib/i18n/use-t";
import { FormError, LoadingRows, message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateMyBreak,
  useCreateMyHour,
  useDeleteMyBreak,
  useDeleteMyDay,
  useDeleteMyHour,
  useMyChair,
  useSaveMyDay,
  type DayRow,
  type HourRow,
  type StaffBreak,
} from "@/lib/api/staff-queries";
import { formatDate, label, parseTime } from "@/lib/domain/time";
import { cn } from "@/lib/utils";

const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function Section({
  title,
  hint,
  children,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function StaffView() {
  const t = useT();
  const chair = useMyChair();
  const createHour = useCreateMyHour();
  const removeHour = useDeleteMyHour();
  const createBreak = useCreateMyBreak();
  const removeBreak = useDeleteMyBreak();
  const saveDay = useSaveMyDay();
  const removeDay = useDeleteMyDay();

  const [hourDay, setHourDay] = useState("1");
  const [hourStart, setHourStart] = useState("10:00");
  const [hourEnd, setHourEnd] = useState("21:00");
  const [hourError, setHourError] = useState<string | null>(null);

  const [breakDay, setBreakDay] = useState("1");
  const [breakStart, setBreakStart] = useState("13:00");
  const [breakEnd, setBreakEnd] = useState("14:00");
  const [breakNote, setBreakNote] = useState("");
  const [breakError, setBreakError] = useState<string | null>(null);

  const [dayDate, setDayDate] = useState("");
  const [dayOpen, setDayOpen] = useState("closed");
  const [dayStart, setDayStart] = useState("10:00");
  const [dayEnd, setDayEnd] = useState("21:00");
  const [dayNote, setDayNote] = useState("");
  const [dayError, setDayError] = useState<string | null>(null);

  if (chair.isPending) return <LoadingRows />;
  if (chair.isError) return <FormError text={message(chair.error, t("work.loadError"))} />;
  if (!chair.data?.barber)
    return (
      <p className="text-sm text-muted-foreground">
        <T k="work.staff.noChair" />
      </p>
    );

  const hours = chair.data.hours ?? [];
  const breaks = chair.data.breaks ?? [];
  const days = chair.data.days ?? [];

  function submitHour(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setHourError(null);
    const from = parseTime(hourStart);
    const to = parseTime(hourEnd);
    if (from === null || to === null || to <= from) {
      setHourError(t("work.staff.timeInvalid"));
      return;
    }
    createHour.mutate(
      { day: Number(hourDay), start: from, end: to },
      {
        onSuccess: () => {
          toast.success(t("work.toast.saved"));
          setHourError(null);
        },
        onError: (err) => {
          const m = message(err, t("work.toast.failed"));
          setHourError(m);
          toast.error(m);
        },
      },
    );
  }

  function submitBreak(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBreakError(null);
    const from = parseTime(breakStart);
    const to = parseTime(breakEnd);
    if (from === null || to === null || to <= from) {
      setBreakError(t("work.staff.timeInvalid"));
      return;
    }
    createBreak.mutate(
      { day: Number(breakDay), start: from, end: to, note: breakNote.trim() },
      {
        onSuccess: () => {
          toast.success(t("work.toast.saved"));
          setBreakNote("");
          setBreakError(null);
        },
        onError: (err) => {
          const m = message(err, t("work.toast.failed"));
          setBreakError(m);
          toast.error(m);
        },
      },
    );
  }

  function submitDay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDayError(null);
    if (!dayDate) {
      setDayError(t("work.staff.dateRequired"));
      return;
    }
    const open = dayOpen === "open";
    let from = 0;
    let to = 0;
    if (open) {
      const a = parseTime(dayStart);
      const b = parseTime(dayEnd);
      if (a === null || b === null || b <= a) {
        setDayError(t("work.staff.timeInvalid"));
        return;
      }
      from = a;
      to = b;
    }
    saveDay.mutate(
      { date: dayDate, open, start: from, end: to, note: dayNote.trim() },
      {
        onSuccess: () => {
          toast.success(t("work.toast.saved"));
          setDayError(null);
        },
        onError: (err) => {
          const m = message(err, t("work.toast.failed"));
          setDayError(m);
          toast.error(m);
        },
      },
    );
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <Section title={<T k="work.staff.weekly" />} hint={<T k="work.staff.weeklyHint" />}>
        <div className="space-y-2">
          {DAYS.map((day) => {
            const rows = hours.filter((h) => h.day === day).sort((a, b) => a.start - b.start);
            return (
              <div
                key={day}
                className="flex flex-col gap-2 rounded-xl border border-border/70 px-3 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="w-28 shrink-0 text-sm font-medium">
                  <T k={`day.${day}`} />
                </div>
                <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                  {rows.length === 0 ? (
                    <span className="text-xs text-muted-foreground">?</span>
                  ) : (
                    rows.map((hour: HourRow) => (
                      <span
                        key={`${hour.scope}-${hour.day}-${hour.start}-${hour.end}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-xs tabular-nums"
                      >
                        {label(hour.start)}?{label(hour.end)}
                        <button
                          type="button"
                          aria-label={t("common.remove")}
                          className="ml-0.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
                          disabled={removeHour.isPending}
                          onClick={() =>
                            removeHour.mutate(
                              { day: hour.day, start: hour.start },
                              {
                                onSuccess: () => toast.success(t("work.toast.removed")),
                                onError: (err) => toast.error(message(err, t("work.toast.failed"))),
                              },
                            )
                          }
                        >
                          <Trash2 className="size-3" aria-hidden />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={submitHour}
          className="mt-4 flex flex-wrap items-end gap-2 border-t border-border/60 pt-4"
        >
          <div className="space-y-1">
            <Label htmlFor="h-day" className="text-xs">
              <T k="work.staff.day" />
            </Label>
            <Select value={hourDay} onValueChange={(v) => v && setHourDay(v)}>
              <SelectTrigger id="h-day" className="h-9 w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {t(`day.${d}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="h-start" className="text-xs">
              <T k="work.staff.opens" />
            </Label>
            <Input
              id="h-start"
              type="time"
              value={hourStart}
              onChange={(e) => setHourStart(e.target.value)}
              className="h-9 w-[120px]"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="h-end" className="text-xs">
              <T k="work.staff.closes" />
            </Label>
            <Input
              id="h-end"
              type="time"
              value={hourEnd}
              onChange={(e) => setHourEnd(e.target.value)}
              className="h-9 w-[120px]"
            />
          </div>
          <Button type="submit" size="sm" className="h-9" disabled={createHour.isPending}>
            {createHour.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            <T k="work.staff.addHour" />
          </Button>
        </form>
        {hourError ? (
          <div className="mt-2">
            <FormError text={hourError} />
          </div>
        ) : null}
      </Section>

      <Section title={<T k="work.staff.breaks" />} hint={<T k="work.staff.breaksHint" />}>
        <div className="space-y-2">
          {breaks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              <T k="work.staff.breaksEmpty" />
            </p>
          ) : (
            breaks.map((item: StaffBreak) => (
              <div
                key={`${item.scope}-${item.day}-${item.start}-${item.end}-${item.id ?? ""}`}
                className="flex items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm"
              >
                <span className="w-28 shrink-0 font-medium">
                  <T k={`day.${item.day}`} />
                </span>
                <span className="tabular-nums">
                  {label(item.start)}?{label(item.end)}
                </span>
                {item.note ? (
                  <span className="min-w-0 truncate text-muted-foreground">? {item.note}</span>
                ) : null}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  className="ml-auto rounded p-1 text-muted-foreground hover:text-foreground"
                  disabled={removeBreak.isPending || !item.id}
                  onClick={() =>
                    item.id &&
                    removeBreak.mutate(item.id, {
                      onSuccess: () => toast.success(t("work.toast.removed")),
                      onError: (err) => toast.error(message(err, t("work.toast.failed"))),
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={submitBreak}
          className="mt-4 grid gap-2 border-t border-border/60 pt-4 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label htmlFor="b-day" className="text-xs">
              <T k="work.staff.day" />
            </Label>
            <Select value={breakDay} onValueChange={(v) => v && setBreakDay(v)}>
              <SelectTrigger id="b-day" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {t(`day.${d}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="b-note" className="text-xs">
              <T k="common.note" />
            </Label>
            <Input
              id="b-note"
              value={breakNote}
              maxLength={64}
              onChange={(e) => setBreakNote(e.target.value)}
              className="h-9"
              placeholder={t("work.staff.noteHint")}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="b-start" className="text-xs">
              <T k="work.staff.opens" />
            </Label>
            <Input
              id="b-start"
              type="time"
              value={breakStart}
              onChange={(e) => setBreakStart(e.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="b-end" className="text-xs">
              <T k="work.staff.closes" />
            </Label>
            <Input
              id="b-end"
              type="time"
              value={breakEnd}
              onChange={(e) => setBreakEnd(e.target.value)}
              className="h-9"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <Button type="submit" size="sm" className="h-9" disabled={createBreak.isPending}>
              {createBreak.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Plus className="size-4" aria-hidden />
              )}
              <T k="work.staff.addBreak" />
            </Button>
            <FormError text={breakError} />
          </div>
        </form>
      </Section>

      <Section title={<T k="work.staff.overrides" />} hint={<T k="work.staff.overridesHint" />}>
        <div className="space-y-2">
          {days.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              <T k="work.staff.daysEmpty" />
            </p>
          ) : (
            days.map((day: DayRow) => (
              <div
                key={`${day.scope}-${day.date}`}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm"
              >
                <span className="font-medium">{formatDate(day.date)}</span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                    day.open
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <T k={day.open ? "common.open" : "work.staff.closed"} />
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {day.open ? `${label(day.start)}?${label(day.end)}` : "?"}
                </span>
                {day.note ? (
                  <span className="min-w-0 truncate text-muted-foreground">? {day.note}</span>
                ) : null}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  className="ml-auto rounded p-1 text-muted-foreground hover:text-foreground"
                  disabled={removeDay.isPending}
                  onClick={() =>
                    removeDay.mutate(day.date, {
                      onSuccess: () => toast.success(t("work.toast.removed")),
                      onError: (err) => toast.error(message(err, t("work.toast.failed"))),
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={submitDay}
          className="mt-4 grid gap-2 border-t border-border/60 pt-4 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label htmlFor="d-date" className="text-xs">
              <T k="common.date" />
            </Label>
            <DatePicker
              value={dayDate}
              onChange={setDayDate}
              className="h-9"
              placeholder={t("common.date")}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="d-open" className="text-xs">
              <T k="common.status" />
            </Label>
            <Select value={dayOpen} onValueChange={(v) => v && setDayOpen(v)}>
              <SelectTrigger id="d-open" className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="closed">{t("work.staff.closed")}</SelectItem>
                <SelectItem value="open">{t("common.open")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="d-start" className="text-xs">
              <T k="work.staff.opens" />
            </Label>
            <Input
              id="d-start"
              type="time"
              value={dayStart}
              disabled={dayOpen !== "open"}
              onChange={(e) => setDayStart(e.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="d-end" className="text-xs">
              <T k="work.staff.closes" />
            </Label>
            <Input
              id="d-end"
              type="time"
              value={dayEnd}
              disabled={dayOpen !== "open"}
              onChange={(e) => setDayEnd(e.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="d-note" className="text-xs">
              <T k="common.note" />
            </Label>
            <Input
              id="d-note"
              value={dayNote}
              maxLength={64}
              onChange={(e) => setDayNote(e.target.value)}
              className="h-9"
              placeholder={t("work.staff.noteHint")}
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <Button type="submit" size="sm" className="h-9" disabled={saveDay.isPending}>
              {saveDay.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Plus className="size-4" aria-hidden />
              )}
              <T k="work.staff.saveDay" />
            </Button>
            <FormError text={dayError} />
          </div>
        </form>
      </Section>
    </div>
  );
}
