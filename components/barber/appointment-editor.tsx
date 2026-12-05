"use client";

import { Check, Loader2, Plus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { FormError, LoadingRows, message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBarberCustomers } from "@/lib/api/barber-queries";
import { useAvailability, useBarbers } from "@/lib/api/queries";
import {
  useCreateWalkin,
  useWalkinServices,
  type WalkinInput,
  type WalkinSource,
} from "@/lib/api/walkin-queries";
import { useShopDate } from "@/lib/client/date";
import { formatPrice, label } from "@/lib/domain/time";
import type { BookingRow } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export type AppointmentDraft = {
  barber?: string;
  date?: string;
  start?: number;
  service?: string;
  source?: WalkinSource;
};

type Mode = "walkin" | "phone" | "existing" | "new";

const MAX_SERVICES = 8;

function modeOf(source: WalkinSource | undefined): Mode {
  if (source === "phone") return "phone";
  if (source === "manual") return "new";
  return "walkin";
}

function sourceOf(mode: Mode): WalkinSource {
  if (mode === "phone") return "phone";
  if (mode === "new") return "manual";
  return "walkin";
}

function Section({
  step,
  title,
  children,
  className,
}: {
  step?: number;
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <h3 className="flex items-center gap-2 text-sm font-medium">
        {step ? (
          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
            {step}
          </span>
        ) : null}
        {title}
      </h3>
      {children}
    </section>
  );
}

export function AppointmentEditor({
  draft,
  onSaved,
}: {
  draft?: AppointmentDraft | null;
  onClose?: () => void;
  onSaved?: (booking: BookingRow) => void;
} = {}) {
  const t = useT();
  const params = useSearchParams();
  const today = useShopDate();

  const linkStart = params.get("start");
  const linkSource = params.get("source");
  const initialSource: WalkinSource =
    draft?.source ??
    (linkSource === "phone" || linkSource === "manual" || linkSource === "walkin"
      ? linkSource
      : "walkin");

  const [barberChoice, setBarberChoice] = useState(draft?.barber ?? params.get("barber") ?? "");
  const [pickedDate, setPickedDate] = useState(draft?.date ?? params.get("date") ?? "");
  const [start, setStart] = useState(() => {
    const value = draft?.start;
    if (typeof value === "number" && Number.isInteger(value)) return String(value);
    if (linkStart && /^\d+$/.test(linkStart)) return linkStart;
    return "";
  });
  const [services, setServices] = useState<string[]>(() => {
    const first = draft?.service ?? params.get("service") ?? "";
    return first ? [first] : [];
  });
  const [mode, setMode] = useState<Mode>(modeOf(initialSource));
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState("");

  const date = pickedDate || today;
  const barbers = useBarbers();
  const customers = useBarberCustomers();
  const barber = barberChoice || (barbers.data?.length === 1 ? barbers.data[0].id : "");
  const offered = useWalkinServices(barber);
  const slots = useAvailability({ barber, date, services });
  const create = useCreateWalkin();

  const menu = useMemo(
    () => (offered.data ?? []).filter((row) => row.active && row.assigned),
    [offered.data],
  );
  const picked = menu.filter((row) => services.includes(row.id));
  const totalPrice = picked.reduce((sum, row) => sum + row.ownPrice, 0);
  const totalTime = picked.reduce((sum, row) => sum + row.ownTime, 0);
  const startValue = start === "" ? Number.NaN : Number(start);
  const startValid =
    Number.isInteger(startValue) && (slots.data ?? []).some((slot) => slot.start === startValue);

  const filteredCustomers = (customers.data ?? []).filter((row) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return (
      row.name.toLowerCase().includes(needle) || (row.phone ?? "").toLowerCase().includes(needle)
    );
  });

  const modeLabels: Record<Mode, string> = {
    walkin: t("walkin.title"),
    phone: t("common.phone"),
    existing: t("work.customers.title"),
    new: t("common.add"),
  };

  const clientReady =
    mode === "existing"
      ? Boolean(selected)
      : mode === "new"
        ? name.trim().length > 0
        : mode === "phone"
          ? phone.trim().length > 0
          : true;

  const ready = Boolean(
    barber &&
    date &&
    menu.length > 0 &&
    services.length > 0 &&
    startValid &&
    clientReady &&
    !create.isPending,
  );

  function toggleService(id: string) {
    setSuccess("");
    setError(null);
    setServices((current) => {
      if (current.includes(id)) return current.filter((row) => row !== id);
      if (current.length >= MAX_SERVICES) return current;
      return [...current, id];
    });
    setStart("");
  }

  function submit() {
    if (!ready) return;
    setError(null);
    setSuccess("");

    const payload: WalkinInput = {
      barber,
      services,
      date,
      start: startValue,
      note: note.trim(),
      source: sourceOf(mode),
    };
    if (mode === "existing" && selected) {
      const customer = customers.data?.find((row) => row.id === selected);
      if (customer?.user && customer.user !== customer.id) payload.user = customer.user;
      else payload.client = selected;
    }
    if (mode === "new" || mode === "phone") {
      if (name.trim()) payload.name = name.trim();
      if (phone.trim()) payload.phone = phone.trim();
    }
    if (mode === "walkin" && phone.trim()) payload.phone = phone.trim();

    create.mutate(payload, {
      onSuccess: (booking) => {
        setSuccess(t("walkin.registered"));
        setServices([]);
        setStart("");
        setNote("");
        if (mode === "walkin") setPhone("");
        toast.success(t("walkin.registered"));
        onSaved?.(booking);
      },
      onError: (cause) => {
        const text = message(cause, t("work.toast.failed"));
        setError(text);
        toast.error(text);
      },
    });
  }

  const showBarber = (barbers.data?.length ?? 0) > 1;

  return (
    <div className="space-y-6 px-4 py-4">
      <Section step={1} title={<T k="booking.services" />}>
        {showBarber ? (
          <div className="space-y-1.5">
            <Label htmlFor="editor-barber">
              <T k="walkin.professional" />
            </Label>
            <select
              id="editor-barber"
              value={barber}
              onChange={(e) => {
                setBarberChoice(e.target.value);
                setServices([]);
                setStart("");
                setSuccess("");
              }}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              <option value="">{t("walkin.choose")}</option>
              {(barbers.data ?? []).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {!barber ? (
          <p className="text-sm text-muted-foreground">
            <T k="booking.pickServiceBarber" />
          </p>
        ) : offered.isPending ? (
          <LoadingRows count={4} />
        ) : offered.isError ? (
          <FormError text={t("walkin.loadError")} />
        ) : menu.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            <T k="walkin.noServices" />
          </p>
        ) : (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("booking.services")}>
            {menu.map((row) => {
              const checked = services.includes(row.id);
              const blocked = !checked && services.length >= MAX_SERVICES;
              return (
                <button
                  key={row.id}
                  type="button"
                  aria-pressed={checked}
                  disabled={blocked}
                  onClick={() => toggleService(row.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm transition-colors",
                    checked
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-foreground hover:bg-muted",
                    blocked && "opacity-40",
                  )}
                >
                  {checked ? <Check className="size-3.5" aria-hidden /> : null}
                  <span className="max-w-[14rem] truncate">{row.name}</span>
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      checked ? "text-background/70" : "text-muted-foreground",
                    )}
                  >
                    {row.ownTime}m
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {picked.length > 0 ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {picked.length} · {totalTime} {t("common.minutes")} · {formatPrice(totalPrice)}
          </p>
        ) : null}
      </Section>

      <Section step={2} title={<T k="booking.dateAndTime" />}>
        <div className="space-y-1.5">
          <Label htmlFor="editor-date">
            <T k="common.date" />
          </Label>
          <Input
            id="editor-date"
            type="date"
            value={date}
            onChange={(event) => {
              setPickedDate(event.target.value);
              setStart("");
              setSuccess("");
            }}
            className="h-10"
          />
        </div>

        <div className="space-y-2">
          <Label>
            <T k="booking.time" />
          </Label>
          {services.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              <T k="booking.pickServiceBarber" />
            </p>
          ) : slots.isFetching ? (
            <p className="text-sm text-muted-foreground">
              <T k="common.loading" />
            </p>
          ) : slots.isError ? (
            <FormError text={t("slots.error")} />
          ) : (slots.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              <T k="slots.empty" />
            </p>
          ) : (
            <div
              className="grid grid-cols-4 gap-2 sm:grid-cols-5"
              role="radiogroup"
              aria-label={t("booking.time")}
            >
              {(slots.data ?? []).map((slot) => {
                const value = String(slot.start);
                const active = start === value;
                return (
                  <button
                    key={slot.start}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setStart(value);
                      setSuccess("");
                    }}
                    className={cn(
                      "rounded-lg border px-2 py-2 text-sm tabular-nums transition-colors",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background hover:bg-muted",
                    )}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}
          {start && !startValid && !slots.isFetching ? (
            <p className="text-xs text-muted-foreground">
              <T k="booking.noTimes" />
            </p>
          ) : null}
        </div>
      </Section>

      <Section step={3} title={<T k="walkin.customer" />}>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("walkin.customer")}>
          {(["walkin", "phone", "existing", "new"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => {
                setMode(item);
                setError(null);
                setSuccess("");
              }}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                mode === item
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {modeLabels[item]}
            </button>
          ))}
        </div>

        {mode === "existing" ? (
          <div className="space-y-2">
            <Input
              id="editor-client-search"
              value={query}
              placeholder={t("common.search")}
              onChange={(event) => setQuery(event.target.value)}
              className="h-10"
              aria-label={t("common.search")}
            />
            {customers.isPending ? (
              <LoadingRows />
            ) : customers.isError ? (
              <FormError text={t("walkin.loadError")} />
            ) : filteredCustomers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                <T k="work.customers.empty" />
              </p>
            ) : (
              <ul className="max-h-44 space-y-1 overflow-y-auto">
                {filteredCustomers.slice(0, 12).map((row) => {
                  const active = selected === row.id;
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSelected(active ? "" : row.id);
                          setSuccess("");
                        }}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                          active
                            ? "border-foreground bg-muted"
                            : "border-transparent hover:bg-muted/60",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {row.phone || ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {mode === "new" || mode === "phone" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="editor-name">
                <T k="apply.name" />
              </Label>
              <Input
                id="editor-name"
                value={name}
                maxLength={64}
                onChange={(e) => setName(e.target.value)}
                className="h-10"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="editor-phone">
                <T k="apply.phone" />
              </Label>
              <Input
                id="editor-phone"
                value={phone}
                maxLength={32}
                inputMode="tel"
                placeholder="+998 90 123 45 67"
                onChange={(e) => setPhone(e.target.value)}
                className="h-10"
              />
            </div>
          </div>
        ) : null}

        {mode === "walkin" ? (
          <div className="space-y-1.5">
            <Label htmlFor="editor-walkin-phone">
              <T k="common.phone" />{" "}
              <span className="text-muted-foreground">({t("common.optional")})</span>
            </Label>
            <Input
              id="editor-walkin-phone"
              value={phone}
              maxLength={32}
              inputMode="tel"
              placeholder="+998 90 123 45 67"
              onChange={(e) => setPhone(e.target.value)}
              className="h-10"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="editor-note">
            <T k="walkin.note" />{" "}
            <span className="text-muted-foreground">({t("common.optional")})</span>
          </Label>
          <Input
            id="editor-note"
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            className="h-10"
          />
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-4 border-t border-border bg-background px-4 py-4">
        <div className="mb-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">
            {startValid ? `${date} · ${label(startValue)}` : t("booking.chooseTime")}
          </span>
          <span className="font-medium tabular-nums">
            {picked.length > 0 ? `${formatPrice(totalPrice)} · ${totalTime}m` : "—"}
          </span>
        </div>
        {error ? (
          <div className="mb-3">
            <FormError text={error} />
          </div>
        ) : null}
        {success ? (
          <p role="status" className="mb-3 rounded-lg bg-muted px-3 py-2 text-sm">
            {success}
          </p>
        ) : null}
        <Button type="button" className="h-11 w-full" disabled={!ready} onClick={submit}>
          {create.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Plus className="size-4" aria-hidden />
          )}
          {create.isPending ? t("common.loading") : t("walkin.register")}
        </Button>
      </div>
    </div>
  );
}
