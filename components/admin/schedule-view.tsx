"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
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
  useAdminBarbers,
  useAdminBreaks,
  useAdminDays,
  useAdminHours,
  useCreateAdminBreak,
  useCreateHour,
  useDeleteAdminBreak,
  useDeleteDay,
  useDeleteHour,
  useSaveDay,
} from "@/lib/api/admin-queries";
import { formatDate, label, parseTime } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";

import { Empty, FormError, LoadingRows, Section } from "./admin-ui";

const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function timeRange(start: string, end: string): { start: number; end: number } | null {
  const from = parseTime(start);
  const to = parseTime(end);
  if (from === null || to === null || to <= from) return null;
  return { start: from, end: to };
}

export function ScheduleView() {
  const t = useT();
  const barbers = useAdminBarbers();
  const [barber, setBarber] = useState("");

  const hoursQuery = useAdminHours();
  const daysQuery = useAdminDays();
  const breaksQuery = useAdminBreaks();

  const createHour = useCreateHour();
  const deleteHour = useDeleteHour();
  const saveDay = useSaveDay();
  const deleteDay = useDeleteDay();
  const createBreak = useCreateAdminBreak();
  const deleteBreak = useDeleteAdminBreak();

  const selected = barber || barbers.data?.[0]?.id || "";
  const hours = (hoursQuery.data ?? []).filter((row) => row.barber === selected);
  const days = (daysQuery.data ?? []).filter((row) => row.barber === selected);
  const breaks = (breaksQuery.data ?? []).filter((row) => row.barber === selected);

  const [hourDay, setHourDay] = useState("1");
  const [hourStart, setHourStart] = useState("10:00");
  const [hourEnd, setHourEnd] = useState("20:00");
  const [hourError, setHourError] = useState<string | null>(null);

  const [breakDay, setBreakDay] = useState("1");
  const [breakStart, setBreakStart] = useState("13:00");
  const [breakEnd, setBreakEnd] = useState("14:00");
  const [breakNote, setBreakNote] = useState("");
  const [breakError, setBreakError] = useState<string | null>(null);

  const [dayDate, setDayDate] = useState("");
  const [dayOpen, setDayOpen] = useState("closed");
  const [dayStart, setDayStart] = useState("10:00");
  const [dayEnd, setDayEnd] = useState("20:00");
  const [dayNote, setDayNote] = useState("");
  const [dayError, setDayError] = useState<string | null>(null);

  function submitHour(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHourError(null);
    const range = timeRange(hourStart, hourEnd);
    if (!range) {
      setHourError(t("work.staff.timeInvalid"));
      return;
    }
    createHour.mutate(
      { barber: selected, day: Number(hourDay), ...range },
      {
        onSuccess: () => toast.success(t("work.toast.saved")),
        onError: (error) => {
          const text = t("work.toast.failed");
          setHourError(text);
          toast.error(text, { description: message(error, t("common.tryAgain")) });
        },
      },
    );
  }

  function submitBreak(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBreakError(null);
    const range = timeRange(breakStart, breakEnd);
    if (!range) {
      setBreakError(t("work.staff.timeInvalid"));
      return;
    }
    createBreak.mutate(
      { barber: selected, day: Number(breakDay), ...range, note: breakNote.trim() },
      {
        onSuccess: () => {
          toast.success(t("work.toast.saved"));
          setBreakNote("");
        },
        onError: (error) => {
          const text = message(error, t("work.toast.failed"));
          setBreakError(text);
          toast.error(t("work.toast.failed"), { description: text });
        },
      },
    );
  }

  function submitDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDayError(null);
    if (!dayDate) {
      setDayError(t("work.staff.dateRequired"));
      return;
    }
    const open = dayOpen === "open";
    const range = open ? timeRange(dayStart, dayEnd) : { start: 0, end: 0 };
    if (!range) {
      setDayError(t("work.staff.timeInvalid"));
      return;
    }
    saveDay.mutate(
      {
        barber: selected,
        date: dayDate,
        open,
        start: range.start,
        end: range.end,
        note: dayNote.trim(),
      },
      {
        onSuccess: () => toast.success(t("work.toast.saved")),
        onError: (error) => {
          const text = t("work.toast.failed");
          setDayError(text);
          toast.error(text, { description: message(error, t("common.tryAgain")) });
        },
      },
    );
  }

  if (barbers.isPending) return <LoadingRows />;
  if (barbers.isError) return <FormError text={t("admin.loadError")} />;
  if ((barbers.data ?? []).length === 0) return <Empty>{t("admin.noBarbers")}</Empty>;

  return (
    <div className="space-y-6">
      <Section title={<T k="admin.schedule.selectBarber" />}>
        <Select value={selected} onValueChange={(value) => value && setBarber(value)}>
          <SelectTrigger
            className="h-9 w-full sm:w-72"
            aria-label={t("admin.schedule.selectBarber")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(barbers.data ?? []).map((row) => (
              <SelectItem key={row.id} value={row.id}>
                {row.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="mt-2 text-xs text-muted-foreground">
          <T k="admin.schedule.closedWarning" />
        </p>
      </Section>

      <Section title={<T k="work.staff.weekly" />} description={<T k="work.staff.weeklyHint" />}>
        {hoursQuery.isPending ? (
          <LoadingRows />
        ) : hours.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <T k="work.staff.hoursEmpty" />
          </p>
        ) : (
          <ul className="space-y-1.5">
            {hours.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm"
              >
                <span className="w-24 shrink-0 font-medium">
                  <T k={`day.${row.day}`} />
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {label(row.start)}–{label(row.end)}
                </span>
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  className="ml-auto rounded p-1 text-muted-foreground hover:text-foreground"
                  disabled={deleteHour.isPending}
                  onClick={() =>
                    deleteHour.mutate(row.id, {
                      onSuccess: () => toast.success(t("work.toast.removed")),
                      onError: (error) =>
                        toast.error(t("work.toast.failed"), { description: message(error, t("common.tryAgain")) }),
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={submitHour}
          className="mt-4 flex flex-wrap items-end gap-2 border-t border-border/60 pt-4"
        >
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.day" />
            </Label>
            <Select value={hourDay} onValueChange={(value) => value && setHourDay(value)}>
              <SelectTrigger className="h-9 w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((day) => (
                  <SelectItem key={day} value={String(day)}>
                    {t(`day.${day}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.opens" />
            </Label>
            <Input
              type="time"
              value={hourStart}
              onChange={(event) => setHourStart(event.target.value)}
              className="h-9 w-32"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.closes" />
            </Label>
            <Input
              type="time"
              value={hourEnd}
              onChange={(event) => setHourEnd(event.target.value)}
              className="h-9 w-32"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            className="h-9"
            disabled={createHour.isPending || !selected}
          >
            <Plus className="size-4" aria-hidden />
            <T k="work.staff.addHour" />
          </Button>
          <FormError text={hourError} />
        </form>
      </Section>

      <Section title={<T k="work.staff.breaks" />} description={<T k="work.staff.breaksHint" />}>
        {breaksQuery.isPending ? (
          <LoadingRows />
        ) : breaks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <T k="work.staff.breaksEmpty" />
          </p>
        ) : (
          <ul className="space-y-1.5">
            {breaks.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm"
              >
                <span className="w-24 shrink-0 font-medium">
                  <T k={`day.${row.day}`} />
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {label(row.start)}–{label(row.end)}
                </span>
                {row.note ? (
                  <span className="min-w-0 truncate text-muted-foreground">· {row.note}</span>
                ) : null}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  className="ml-auto rounded p-1 text-muted-foreground hover:text-foreground"
                  disabled={deleteBreak.isPending}
                  onClick={() =>
                    deleteBreak.mutate(row.id, {
                      onSuccess: () => toast.success(t("work.toast.removed")),
                      onError: (error) =>
                        toast.error(t("work.toast.failed"), { description: message(error, t("common.tryAgain")) }),
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={submitBreak}
          className="mt-4 grid gap-2 border-t border-border/60 pt-4 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.day" />
            </Label>
            <Select value={breakDay} onValueChange={(value) => value && setBreakDay(value)}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DAYS.map((day) => (
                  <SelectItem key={day} value={String(day)}>
                    {t(`day.${day}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="common.note" />
            </Label>
            <Input
              value={breakNote}
              maxLength={64}
              onChange={(event) => setBreakNote(event.target.value)}
              className="h-9"
              placeholder={t("work.staff.noteHint")}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.opens" />
            </Label>
            <Input
              type="time"
              value={breakStart}
              onChange={(event) => setBreakStart(event.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.closes" />
            </Label>
            <Input
              type="time"
              value={breakEnd}
              onChange={(event) => setBreakEnd(event.target.value)}
              className="h-9"
            />
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              className="h-9"
              disabled={createBreak.isPending || !selected}
            >
              <Plus className="size-4" aria-hidden />
              <T k="work.staff.addBreak" />
            </Button>
            <FormError text={breakError} />
          </div>
        </form>
      </Section>

      <Section
        title={<T k="work.staff.overrides" />}
        description={<T k="work.staff.overridesHint" />}
      >
        {daysQuery.isPending ? (
          <LoadingRows />
        ) : days.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <T k="work.staff.daysEmpty" />
          </p>
        ) : (
          <ul className="space-y-1.5">
            {days.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm"
              >
                <span className="font-medium">{formatDate(row.date)}</span>
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium">
                  <T k={row.open ? "common.open" : "work.staff.closed"} />
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {row.open ? `${label(row.start)}–${label(row.end)}` : "—"}
                </span>
                {row.note ? (
                  <span className="min-w-0 truncate text-muted-foreground">· {row.note}</span>
                ) : null}
                <button
                  type="button"
                  aria-label={t("common.remove")}
                  className="ml-auto rounded p-1 text-muted-foreground hover:text-foreground"
                  disabled={deleteDay.isPending}
                  onClick={() =>
                    deleteDay.mutate(row.id, {
                      onSuccess: () => toast.success(t("work.toast.removed")),
                      onError: (error) =>
                        toast.error(t("work.toast.failed"), { description: message(error, t("common.tryAgain")) }),
                    })
                  }
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={submitDay}
          className="mt-4 grid gap-2 border-t border-border/60 pt-4 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label htmlFor="admin-day-date" className="text-xs">
              <T k="common.date" />
            </Label>
            <DatePicker
              id="admin-day-date"
              value={dayDate}
              onChange={setDayDate}
              className="h-9"
              placeholder={t("common.date")}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="common.status" />
            </Label>
            <Select value={dayOpen} onValueChange={(value) => value && setDayOpen(value)}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="closed">{t("work.staff.closed")}</SelectItem>
                <SelectItem value="open">{t("common.open")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.opens" />
            </Label>
            <Input
              type="time"
              value={dayStart}
              disabled={dayOpen !== "open"}
              onChange={(event) => setDayStart(event.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">
              <T k="work.staff.closes" />
            </Label>
            <Input
              type="time"
              value={dayEnd}
              disabled={dayOpen !== "open"}
              onChange={(event) => setDayEnd(event.target.value)}
              className="h-9"
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">
              <T k="common.note" />
            </Label>
            <Input
              value={dayNote}
              maxLength={128}
              onChange={(event) => setDayNote(event.target.value)}
              className="h-9"
              placeholder={t("work.staff.noteHint")}
            />
          </div>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Button
              type="submit"
              size="sm"
              className="h-9"
              disabled={saveDay.isPending || !selected}
            >
              <Plus className="size-4" aria-hidden />
              <T k="work.staff.saveDay" />
            </Button>
            <FormError text={dayError} />
          </div>
        </form>
      </Section>
    </div>
  );
}
