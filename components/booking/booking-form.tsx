"use client";

import {
  CalendarDays,
  Check,
  Clock3,
  Loader2,
  Scissors,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import {
  EmptyState,
  ErrorState,
  LoadingRows,
  message,
} from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SheetFooter } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api/client";
import {
  availabilityQuery,
  useAvailabilityQuote,
  useBarbers,
  useCreateBooking,
  useMe,
  useServices,
  type AvailabilityQuote,
} from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import { priceOf, visitPrice } from "@/lib/domain/pricing";
import { addDays, formatDate, formatPrice, label, weekday } from "@/lib/domain/time";
import type { Barber, Service } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { useBookingDraft } from "@/lib/store/booking-draft";
import { cn } from "@/lib/utils";

/** Services a given barber can actually perform. */
function compatible(service: Service, barber: Barber | undefined): boolean {
  if (!barber) return true;
  if (barber.business) return service.business === barber.business;
  return service.barber === barber.id;
}

/** How far the no-slot recovery looks. Same horizon as the domain helper. */
const RECOVERY_DAYS = 14;
const ALL_PROFESSIONALS_DAYS = 7;
/** Draft params own the sign-in round trip; discovery filters ride along. */
const DRAFT_PARAMS = new Set([
  "business",
  "branch",
  "any",
  "barber",
  "services",
  "service",
  "date",
  "start",
  "note",
]);

function Section({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * The real booking flow, now as a compact panel inside the /book sheet.
 * The four stages keep the next action clear while the sticky summary preserves
 * context. Availability, prices and the final /api/bookings write stay
 * authoritative; the draft is only UI state.
 */
export function BookingForm({ venueName }: { venueName?: string }) {
  const router = useRouter();
  const urlParams = useSearchParams();
  const t = useT();

  const servicesInDraft = useBookingDraft((state) => state.services);
  const barberId = useBookingDraft((state) => state.barber);
  const business = useBookingDraft((state) => state.business);
  const branch = useBookingDraft((state) => state.branch);
  const storedDate = useBookingDraft((state) => state.date);
  const start = useBookingDraft((state) => state.start);
  const note = useBookingDraft((state) => state.note);
  const setServices = useBookingDraft((state) => state.setServices);
  const toggleService = useBookingDraft((state) => state.toggleService);
  const setBarber = useBookingDraft((state) => state.setBarber);
  const setDate = useBookingDraft((state) => state.setDate);
  const setStart = useBookingDraft((state) => state.setStart);
  const setNote = useBookingDraft((state) => state.setNote);
  const hydrate = useBookingDraft((state) => state.hydrate);

  const me = useMe();
  const unauthenticated =
    me.isError && me.error instanceof ApiError && me.error.status === 401;
  const authUnavailable = me.isError && !unauthenticated;
  const guest = unauthenticated || (me.isSuccess && !me.data?.user);
  const [activeStep, setActiveStep] = useState(0);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recovery, setRecovery] = useState("");
  const [waitFeedback, setWaitFeedback] = useState("");

  const shopDate = useShopDate();
  const maxDate = useMemo(
    () => (shopDate ? addDays(shopDate, 60) : ""),
    [shopDate],
  );
  const date = storedDate || shopDate || "";

  // A short week strip plus a real date input. `addDays` is pure, and nothing
  // is computed until the client has supplied Tashkent's date.
  const days = useMemo(() => {
    if (!shopDate) return [];
    const strip = Array.from({ length: 7 }, (_, index) => addDays(shopDate, index));
    return storedDate && !strip.includes(storedDate)
      ? [...strip, storedDate].sort()
      : strip;
  }, [shopDate, storedDate]);

  const services = useServices();
  const barbers = useBarbers();
  const barber = barbers.data?.find((item) => item.id === barberId);
  const explicitBarber = barberId && barberId !== "any" ? barberId : "";
  // "any" needs a real shop scope on the server; without one the visitor picks
  // a person from the full catalogue instead.
  const useAny = barberId === "any" && Boolean(business);
  const staff = useMemo(
    () =>
      business
        ? (barbers.data ?? []).filter((item) => item.business === business)
        : (barbers.data ?? []),
    [barbers.data, business],
  );

  /** Never expose an Appwrite document id in place of a person's name. */
  function barberLabel(item: Barber): string {
    const name = item.name?.trim();
    if (!name) return t("booking.barber");
    return item.title ? `${name} · ${item.title}` : name;
  }

  const visibleServices = useMemo(
    () =>
      (services.data ?? []).filter((item) =>
        useAny
          ? !business || item.business === business
          : compatible(item, barber),
      ),
    [services.data, barber, useAny, business],
  );

  // A deep link or a rebook can seed a service that is no longer offered by
  // the chosen barber. Drop it once both catalogues are available.
  useEffect(() => {
    if (!explicitBarber || !barber || !services.data) return;
    const allowed = new Set(
      (services.data ?? [])
        .filter((item) => compatible(item, barber))
        .map((item) => item.id),
    );
    const kept = servicesInDraft.filter((id) => allowed.has(id));
    if (kept.length !== servicesInDraft.length) setServices(kept);
  }, [explicitBarber, barber, services.data, servicesInDraft, setServices]);

  function chooseBarber(value: string | null) {
    const id = String(value ?? "");
    setBarber(id);
    if (!id || id === "any" || !services.data) return;
    const next = barbers.data?.find((item) => item.id === id);
    const allowed = new Set(
      services.data.filter((item) => compatible(item, next)).map((item) => item.id),
    );
    setServices(servicesInDraft.filter((item) => allowed.has(item)));
  }

  // One availability call covers the whole visit: the server resolves every
  // service for this barber and returns slots for the combined duration.
  const quote = useAvailabilityQuote({
    barber: useAny ? "any" : explicitBarber,
    date,
    services: servicesInDraft,
    any: useAny,
    business,
    branch,
  });
  const create = useCreateBooking();

  const resolved = quote.data?.services ?? [];
  const selectedNames = servicesInDraft.map(
    (id) =>
      resolved.find((item) => item.id === id)?.name ??
      services.data?.find((item) => item.id === id)?.name ??
      id,
  );
  const totalPrice =
    quote.data?.price ??
    visitPrice(
      servicesInDraft
        .map((id) => services.data?.find((item) => item.id === id))
        .filter((item): item is Service => !!item),
    );
  const matchedBarber = useAny ? quote.data?.barber ?? "" : explicitBarber;
  // A stale URL/start must never reach the booking endpoint as "ready".
  const slotValid = quote.data?.slots?.some((slot) => slot.start === start) ?? false;
  const ready =
    servicesInDraft.length > 0 &&
    Boolean(matchedBarber && date && start !== null) &&
    slotValid;
  const steps = [
    "booking.services",
    "booking.barber",
    "booking.dateTime",
    "booking.review",
  ] as const;
  const availableSteps = [
    true,
    servicesInDraft.length > 0,
    servicesInDraft.length > 0 && Boolean(matchedBarber),
    ready,
  ];
  const canContinue =
    activeStep === 0
      ? servicesInDraft.length > 0
      : activeStep === 1
        ? servicesInDraft.length > 0 && Boolean(matchedBarber)
        : ready;
  const selectedBarber = barbers.data?.find(
    (item) => item.id === matchedBarber,
  );
  const summaryBarber = useAny
    ? quote.data?.barberName ?? t("booking.anyBarber")
    : selectedBarber
      ? barberLabel(selectedBarber)
      : t("booking.barber");

  const joinWait = useMutation({
    mutationFn: () =>
      api<{ ok: true }>("/api/waits", {
        method: "POST",
        body: JSON.stringify({
          barber: matchedBarber,
          service: servicesInDraft[0],
          note: note.trim(),
        }),
      }),
    onSuccess: () => {
      setWaitFeedback(t("booking.waitlistJoined"));
      toast.success(t("booking.waitlistJoined"));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        router.push(signInHref());
        return;
      }
      setWaitFeedback(t("booking.waitlistFailed"));
      toast.error(t("booking.waitlistFailed"));
    },
  });

  // The draft survives sign-in as canonical URL params (note included) even
  // when the round trip reloads the page; discovery filters ride along so the
  // visitor returns to the same results. The store keeps it during SPA hops.
  function bookingHref(): string {
    const params = new URLSearchParams();
    urlParams.forEach((value, key) => {
      if (!DRAFT_PARAMS.has(key)) params.append(key, value);
    });
    if (business) params.set("business", business);
    if (branch) params.set("branch", branch);
    if (useAny) params.set("any", "1");
    else if (explicitBarber) params.set("barber", explicitBarber);
    servicesInDraft.forEach((id) => params.append("services", id));
    if (date) params.set("date", date);
    if (start !== null) params.set("start", String(start));
    if (note.trim()) params.set("note", note.trim());
    const query = params.toString();
    return query ? `/book?${query}` : "/book";
  }

  function signInHref(): string {
    return `/sign-in?next=${encodeURIComponent(bookingHref())}`;
  }

  /** One day of real availability, using the same query as the live quote. */
  async function slotsOn(input: {
    barber: string;
    any: boolean;
    business: string;
    branch: string;
    date: string;
  }): Promise<AvailabilityQuote | null> {
    const query = availabilityQuery({
      ...input,
      services: servicesInDraft,
    });
    try {
      return await api<AvailabilityQuote>(`/api/availability?${query}`);
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.code === "wrong_chair" || error.code === "no_barber")
      ) {
        return null;
      }
      throw error;
    }
  }

  function recoveryFrom(): string {
    if (shopDate && date && date >= shopDate) return addDays(date, 1);
    return shopDate ?? (date || "");
  }

  /** `firstAvailable` semantics over the existing endpoint, scoped as today. */
  async function findNextDate() {
    const from = recoveryFrom();
    const scope = useAny ? "any" : explicitBarber;
    if (!from || servicesInDraft.length === 0 || !scope) return;
    setRecoveryBusy(true);
    setRecovery("");
    try {
      for (let offset = 0; offset < RECOVERY_DAYS; offset += 1) {
        const day = addDays(from, offset);
        if (maxDate && day > maxDate) break;
        const found = await slotsOn({
          barber: scope,
          any: useAny,
          business,
          branch,
          date: day,
        });
        if (found && found.slots.length > 0) {
          setDate(day);
          setStart(found.slots[0].start);
          return;
        }
      }
      setRecovery(t("booking.noOpeningFound"));
    } catch (error) {
      console.error("[booking] next availability search failed", error);
      setRecovery(t("booking.recoveryError"));
    } finally {
      setRecoveryBusy(false);
    }
  }

  /** Drop the shop scope and find a real professional with a free slot. */
  async function checkAllProfessionals() {
    const from = recoveryFrom();
    const candidates = barbers.data ?? [];
    if (!from || servicesInDraft.length === 0 || candidates.length === 0) return;
    setRecoveryBusy(true);
    setRecovery("");
    try {
      for (let offset = 0; offset < ALL_PROFESSIONALS_DAYS; offset += 1) {
        const day = addDays(from, offset);
        if (maxDate && day > maxDate) break;
        const matches = await Promise.all(
          candidates.map(async (candidate) => {
            const found = await slotsOn({
              barber: candidate.id,
              any: false,
              business: "",
              branch: "",
              date: day,
            });
            return found && found.slots.length > 0
              ? { barber: candidate.id, start: found.slots[0].start }
              : null;
          }),
        );
        const hit = matches.find(
          (row): row is { barber: string; start: number } => row !== null,
        );
        if (hit) {
          hydrate({
            business: "",
            branch: "",
            barber: hit.barber,
            date: day,
            start: hit.start,
          });
          return;
        }
      }
      // Nothing free nearby: still drop the shop scope so every professional
      // can be browsed, and say why no times appeared.
      hydrate({ business: "", branch: "", barber: "" });
      setRecovery(t("booking.noOpeningFound"));
    } catch (error) {
      console.error("[booking] professional availability search failed", error);
      setRecovery(t("booking.recoveryError"));
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function submit() {
    if (!matchedBarber || !date || start === null || servicesInDraft.length === 0) return;
    if (authUnavailable) {
      toast.error(t("booking.authUnavailable"));
      void me.refetch();
      return;
    }
    if (guest) {
      router.push(signInHref());
      return;
    }

    try {
      const booking = await create.mutateAsync({
        barber: matchedBarber,
        services: servicesInDraft,
        date,
        start,
        note: note.trim(),
      });

      toast.success(
        booking.status === "pending"
          ? t("booking.pendingSuccess")
          : t("booking.booked"),
        {
          description: `${selectedNames.join(" + ")} · ${booking.barberName} · ${formatDate(booking.date)} ${label(booking.start)}`,
        },
      );

      useBookingDraft.getState().reset();
      router.push("/bookings");
    } catch (error) {
      // A session can expire between render and submit; fall back to the same
      // sign-in round trip instead of showing a misleading booking error.
      if (error instanceof ApiError && error.status === 401) {
        router.push(signInHref());
        return;
      }
      toast.error(t("booking.failed"), {
        description: message(error, t("common.tryAgain")),
      });
    }
  }

  return (
    <>
      <div className="space-y-3 px-4 pt-4">
        {venueName ? (
          <p className="text-xs text-muted-foreground">{venueName}</p>
        ) : null}

        <ol
          aria-label={t("booking.progress")}
          className="grid grid-cols-4 gap-1"
        >
          {steps.map((key, index) => {
            const available = availableSteps[index];
            const active = activeStep === index;

            return (
              <li key={key} className="min-w-0">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  disabled={!available}
                  onClick={() => setActiveStep(index)}
                  className={cn(
                    "flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
                    active
                      ? "bg-primary/10 text-primary"
                      : available
                        ? "text-muted-foreground hover:bg-muted"
                        : "text-muted-foreground/60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-5 place-items-center rounded-full border text-[10px] font-medium",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-current",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="w-full truncate text-[10px] leading-tight sm:text-xs">
                    <T k={key} />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="space-y-6 px-4 py-4">
        {activeStep === 0 ? (
          <Section
            title={<T k="booking.services" />}
            action={
              servicesInDraft.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setServices([])}
                  className="h-6 px-1.5 font-normal text-brand-strong"
                >
                  <T k="booking.clearServices" />
                </Button>
              ) : undefined
            }
          >
            {services.isPending ? (
              <LoadingRows count={3} rowClassName="h-9 w-full" />
            ) : services.isError ? (
              <ErrorState
                fallback={t("booking.loadError")}
                onRetry={() => void services.refetch()}
              />
            ) : visibleServices.length === 0 ? (
              <EmptyState description={<T k="booking.noServicesAvailable" />} />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {visibleServices.map((item) => {
                  const selected = servicesInDraft.includes(item.id);
                  const offer = resolved.find((entry) => entry.id === item.id);
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      variant={selected ? "default" : "outline"}
                      size="sm"
                      aria-pressed={selected}
                      onClick={() => toggleService(item.id)}
                      className="h-auto min-h-10 w-full justify-start gap-2 py-2 font-normal"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-4 shrink-0 place-items-center rounded border",
                          selected ? "border-primary bg-primary/20" : "border-muted-foreground/40",
                        )}
                      >
                        {selected ? <Check className="size-3" aria-hidden /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-left">{item.name}</span>
                      <span className="shrink-0 text-xs tabular-nums">
                        {formatPrice(priceOf(offer ?? item))}
                      </span>
                    </Button>
                  );
                })}
              </div>
            )}
          </Section>
        ) : null}

        {activeStep === 1 ? (
          <Section title={<T k="booking.barber" />}>
            <Select
              value={useAny ? "any" : explicitBarber || null}
              onValueChange={(value) => {
                if (value) chooseBarber(value);
              }}
            >
              <SelectTrigger className="h-9 w-full" aria-label={t("booking.barber")}>
                <SelectValue placeholder={t("booking.barber")}>
                  {(value) => {
                    if (value === "any") return t("booking.anyBarber");
                    const item = barbers.data?.find((row) => row.id === value);
                    return item ? barberLabel(item) : t("booking.barber");
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {business ? (
                  <SelectItem value="any">{t("booking.anyBarber")}</SelectItem>
                ) : null}
                {staff.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {barberLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {useAny && quote.data?.barberName ? (
              <p role="status" className="text-xs text-muted-foreground">
                {t("booking.matchedBarber")}: {quote.data.barberName}
              </p>
            ) : null}
            {useAny && quote.data && !quote.data.barber ? (
              <p className="text-xs text-muted-foreground">
                {t("booking.noBarberAvailable")}
              </p>
            ) : null}
            {barbers.isError ? (
              <ErrorState
                fallback={t("booking.barberLoadError")}
                onRetry={() => void barbers.refetch()}
              />
            ) : null}
            {barbers.isSuccess && staff.length === 0 ? (
              <EmptyState description={<T k="booking.noBarbers" />} />
            ) : null}
          </Section>
        ) : null}

        {activeStep === 2 ? (
          <div className="space-y-6">
            <Section
              title={<T k="booking.date" />}
              action={
                <span className="text-xs text-muted-foreground">
                  {t("booking.timezone")}
                </span>
              }
            >
              <div className="flex flex-wrap gap-2">
                {days.map((day) => (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={date === day ? "default" : "outline"}
                    aria-pressed={date === day}
                    aria-label={`${t(`day.${weekday(day)}`)} · ${formatDate(day)}`}
                    onClick={() => setDate(day)}
                    className="h-8 flex-col gap-0 rounded-lg px-2 py-1"
                  >
                    <span className="text-[10px] opacity-80">
                      {t(`day.${weekday(day)}`).slice(0, 3)}
                    </span>
                    <span className="text-xs font-medium tabular-nums">
                      {Number(day.slice(8))}
                    </span>
                  </Button>
                ))}
              </div>
              <Input
                type="date"
                value={date}
                min={shopDate}
                max={maxDate}
                onChange={(event) => setDate(event.target.value)}
                className="h-9 w-44"
                aria-label={t("booking.orPickDate")}
              />
            </Section>

            <Section title={<T k="booking.time" />}>
              {servicesInDraft.length === 0 || !matchedBarber ? (
                <EmptyState description={<T k="booking.pickServiceBarber" />} />
              ) : quote.isPending ? (
                <LoadingRows count={2} rowClassName="h-8 w-24" />
              ) : quote.isError ? (
                <ErrorState
                  fallback={t("booking.timeLoadError")}
                  onRetry={() => void quote.refetch()}
                />
              ) : quote.data && quote.data.slots.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {quote.data.slots.map((slot) => (
                    <Button
                      key={slot.start}
                      type="button"
                      size="sm"
                      variant={start === slot.start ? "default" : "outline"}
                      aria-pressed={start === slot.start}
                      className="w-16 tabular-nums"
                      onClick={() => setStart(slot.start)}
                    >
                      {slot.label}
                    </Button>
                  ))}
                </div>
              ) : start !== null && quote.data ? (
                <p role="status" className="text-sm text-destructive">
                  <T k="booking.slotTaken" />
                </p>
              ) : (
                <div className="space-y-3 rounded-lg border border-border p-3">
                  <p className="text-sm text-muted-foreground">
                    <T k="booking.noTimes" />
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={recoveryBusy}
                      onClick={() => void findNextDate()}
                    >
                      {recoveryBusy
                        ? t("common.loading")
                        : t("booking.nextAvailable")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={recoveryBusy}
                      onClick={() => void checkAllProfessionals()}
                    >
                      {t("booking.checkAllProfessionals")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!matchedBarber || joinWait.isPending}
                      onClick={() => {
                        if (guest) router.push(signInHref());
                        else joinWait.mutate();
                      }}
                    >
                      {joinWait.isPending
                        ? t("common.loading")
                        : t("booking.joinWaitlist")}
                    </Button>
                    <Link
                      href="/waits"
                      className="text-xs text-brand-strong hover:underline"
                    >
                      <T k="nav.waitlist" />
                    </Link>
                  </div>
                  {recovery ? (
                    <p role="status" className="text-xs text-muted-foreground">
                      {recovery}
                    </p>
                  ) : null}
                  {waitFeedback ? (
                    <p role="status" className="text-xs text-brand-strong">
                      {waitFeedback}
                    </p>
                  ) : null}
                </div>
              )}
            </Section>
          </div>
        ) : null}

        {activeStep === 3 ? (
          <div className="space-y-4">
            <Section title={<T k="booking.details" />}>
              <div className="space-y-2">
                <Label htmlFor="booking-note">
                  <T k="booking.noteOptional" />
                </Label>
                <Textarea
                  id="booking-note"
                  value={note}
                  maxLength={200}
                  placeholder={t("booking.notePlaceholder")}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
            </Section>
            <dl className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">
                  <T k="booking.services" />
                </dt>
                <dd className="break-words font-medium">
                  {selectedNames.join(" + ")}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  <T k="booking.barber" />
                </dt>
                <dd className="font-medium">{summaryBarber}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  <T k="booking.dateTime" />
                </dt>
                <dd className="font-medium tabular-nums">
                  {formatDate(date)} · {start !== null ? label(start) : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <dt className="text-xs text-muted-foreground">
                  <T k="common.price" />
                </dt>
                <dd className="font-semibold tabular-nums">
                  {formatPrice(totalPrice)}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>

      <SheetFooter className="sticky bottom-0 z-10">
        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              <Scissors className="size-4 shrink-0" aria-hidden />
              <span className="truncate">
                {selectedNames.length > 0 ? selectedNames.join(" + ") : t("booking.noService")}
              </span>
            </span>
            <span className="font-medium tabular-nums">{formatPrice(totalPrice)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <Clock3 className="size-3.5" aria-hidden />
              {t("booking.visitTime")}:{" "}
              {quote.data ? `${quote.data.time} ${t("common.minutes")}` : "—"}
            </span>
            <span className="flex items-center gap-2">
              <CalendarDays className="size-3.5" aria-hidden />
              {date ? formatDate(date) : "—"}
              {start !== null ? ` · ${label(start)}` : ""}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{t("booking.totalHint")}</p>
          <p className="text-xs text-muted-foreground">{t("booking.cancelPolicy")}</p>
          {authUnavailable ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-destructive">
              <span>{t("booking.authUnavailable")}</span>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => void me.refetch()}
              >
                <T k="common.tryAgain" />
              </Button>
            </div>
          ) : null}
        </div>
        {activeStep < steps.length - 1 ? (
          <Button
            className="w-full"
            size="lg"
            disabled={!canContinue}
            onClick={() => setActiveStep((step) => step + 1)}
          >
            <T k="common.continue" />
          </Button>
        ) : (
          <Button
            className="w-full"
            size="lg"
            disabled={!ready || create.isPending || me.isPending || authUnavailable}
            onClick={submit}
          >
            {create.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : null}
            {create.isPending ? (
              <T k="common.loading" />
            ) : guest ? (
              <T k="booking.signInToConfirm" />
            ) : (
              <T k="booking.confirm" />
            )}
          </Button>
        )}
      </SheetFooter>
    </>
  );
}
