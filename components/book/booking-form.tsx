"use client";

import { CalendarDays, Check, Clock3, Loader2, Scissors } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { EmptyState, ErrorState, LoadingRows, message } from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SheetFooter } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { trackEvent } from "@/lib/analytics";
import { api, ApiError } from "@/lib/api/client";
import { haptic } from "@/lib/client/haptic";
import {
  useAvailabilityQuote,
  useBarberByKey,
  useBarberServices,
  useBarbers,
  useCreateBooking,
  useMe,
  useServices,
} from "@/lib/api/queries";
import { useShopDate } from "@/lib/client/date";
import { imageUrl } from "@/lib/client/files";
import { priceOf, visitPrice } from "@/lib/domain/pricing";
import { addDays, formatDate, formatPrice, label, weekday } from "@/lib/domain/time";
import type { Barber, Service } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/use-t";
import { useBookingDraft } from "@/lib/store/booking-draft";
import { cn } from "@/lib/utils";

/** Services a given barber can actually perform. */
function compatible(service: Service, barber: Barber | undefined): boolean {
  if (!barber) return true;
  return service.barber === barber.id;
}

/** How far the no-slot recovery looks. Same horizon as the domain helper. */
const RECOVERY_DAYS = 14;
const OTHER_BARBER_DAYS = 7;
type Opening = { barber: string; date: string; start: number; end: number } | null;
/** Draft params own the sign-in round trip; discovery filters ride along. */
const DRAFT_PARAMS = new Set(["barber", "services", "service", "date", "start", "note"]);

/**
 * Display grouping only: slot starts are shop-local minutes from midnight.
 * No availability decision is made here.
 */
const SLOT_GROUPS = [
  { key: "booking.morning", from: 0, to: 12 * 60 },
  { key: "booking.afternoon", from: 12 * 60, to: 17 * 60 },
  { key: "booking.evening", from: 17 * 60, to: 24 * 60 },
] as const;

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
 * Solo-barber booking flow: service, date and time, then confirmation.
 * Availability, prices and the final write stay server-owned. No online payment.
 */
export function BookingForm() {
  const router = useRouter();
  const urlParams = useSearchParams();
  const t = useT();

  const servicesInDraft = useBookingDraft((state) => state.services);
  const barberId = useBookingDraft((state) => state.barber);
  const storedDate = useBookingDraft((state) => state.date);
  const start = useBookingDraft((state) => state.start);
  const note = useBookingDraft((state) => state.note);
  const setServices = useBookingDraft((state) => state.setServices);
  const toggleService = useBookingDraft((state) => state.toggleService);
  const setDate = useBookingDraft((state) => state.setDate);
  const setStart = useBookingDraft((state) => state.setStart);
  const setNote = useBookingDraft((state) => state.setNote);
  const hydrate = useBookingDraft((state) => state.hydrate);

  const me = useMe();
  const unauthenticated = me.isError && me.error instanceof ApiError && me.error.status === 401;
  const authUnavailable = me.isError && !unauthenticated;
  const guest = unauthenticated || (me.isSuccess && !me.data?.user);
  const [activeStep, setActiveStep] = useState(0);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recovery, setRecovery] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const submittingRef = useRef(false);

  const shopDate = useShopDate();
  const maxDate = useMemo(() => (shopDate ? addDays(shopDate, 60) : ""), [shopDate]);
  const date = storedDate || shopDate || "";

  // A short week strip plus a real date input. `addDays` is pure, and nothing
  // is computed until the client has supplied Tashkent's date.
  const days = useMemo(() => {
    if (!shopDate) return [];
    const strip = Array.from({ length: 7 }, (_, index) => addDays(shopDate, index));
    return storedDate && !strip.includes(storedDate) ? [...strip, storedDate].sort() : strip;
  }, [shopDate, storedDate]);

  const barbers = useBarbers();
  const listedBarber = barbers.data?.find((item) => item.id === barberId || item.slug === barberId);
  // The directory list is capped; a deep link resolves its barber directly.
  const resolvedBarber = useBarberByKey(listedBarber ? "" : barberId);
  const barber = listedBarber ?? resolvedBarber.data ?? undefined;
  // The URL may carry the public slug; the API always speaks document ids.
  const matchedBarber = barber?.id ?? "";

  const allServices = useServices();
  const barberServices = useBarberServices(matchedBarber);
  const services = matchedBarber ? barberServices : allServices;

  /** Never expose an Appwrite document id in place of a person's name. */
  function barberLabel(item: Barber): string {
    const name = item.name?.trim();
    if (!name) return t("booking.barber");
    return item.title ? `${name} · ${item.title}` : name;
  }

  const visibleServices = (services.data ?? []).filter((item) => compatible(item, barber));

  // A deep link or a rebook can seed a service that is no longer offered by
  // the chosen barber. Drop it once both catalogues are available.
  useEffect(() => {
    if (!barber || !services.data) return;
    const allowed = new Set(
      (services.data ?? []).filter((item) => compatible(item, barber)).map((item) => item.id),
    );
    const kept = servicesInDraft.filter((id) => allowed.has(id));
    if (kept.length !== servicesInDraft.length) setServices(kept);
  }, [barber, services.data, servicesInDraft, setServices]);

  // One availability call covers the whole visit: the server resolves every
  // service for this barber and returns slots for the combined duration.
  const quote = useAvailabilityQuote({
    barber: matchedBarber,
    date,
    services: servicesInDraft,
  });
  const create = useCreateBooking();

  const resolved = quote.data?.services ?? [];
  const selectedNames = servicesInDraft.map(
    (id) =>
      resolved.find((item) => item.id === id)?.name ??
      services.data?.find((item) => item.id === id)?.name ??
      // Never show a raw document id to the customer.
      t("common.service"),
  );
  const totalPrice =
    quote.data?.price ??
    visitPrice(
      servicesInDraft
        .map((id) => services.data?.find((item) => item.id === id))
        .filter((item): item is Service => !!item),
    );
  const totalTime =
    quote.data?.time ??
    servicesInDraft.reduce((sum, id) => {
      const item = services.data?.find((service) => service.id === id);
      return sum + (item?.time ?? 0);
    }, 0);
  const reviewServices = resolved.length
    ? resolved
    : servicesInDraft.map((id) => {
        const item = services.data?.find((service) => service.id === id);
        return {
          id,
          name: item?.name ?? id,
          price: item ? priceOf(item) : 0,
          time: item?.time ?? 0,
        };
      });
  const slotValid = quote.data?.slots?.some((slot) => slot.start === start) ?? false;
  // A guest confirms with a name and phone instead of an account.
  const guestReady =
    !guest || (guestName.trim().length >= 2 && guestPhone.replace(/\D/g, "").length >= 9);
  // Guest details are collected on the review step, so the review step must be
  // reachable before they exist; `guestReady` only gates the final submit.
  const stepReady =
    servicesInDraft.length > 0 &&
    Boolean(matchedBarber && date && start !== null) &&
    slotValid;
  const ready = stepReady && guestReady;
  const dateStep = 1;
  const reviewStep = 2;
  const steps = ["booking.services", "booking.dateTime", "booking.review"] as const;
  const availableSteps = [true, servicesInDraft.length > 0 && Boolean(matchedBarber), stepReady];
  const canContinue =
    activeStep === 0 ? servicesInDraft.length > 0 : activeStep === dateStep ? stepReady : ready;
  const selectedBarber = barber;
  const summaryBarber = selectedBarber ? barberLabel(selectedBarber) : t("booking.barber");

  // The draft survives sign-in as canonical URL params (note included) even
  // when the round trip reloads the page; discovery filters ride along so the
  // visitor returns to the same results. The store keeps it during SPA hops.
  function bookingHref(): string {
    const params = new URLSearchParams();
    urlParams.forEach((value, key) => {
      if (!DRAFT_PARAMS.has(key)) params.append(key, value);
    });
    if (barberId) params.set("barber", barberId);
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

  function recoveryFrom(): string {
    if (shopDate && date && date >= shopDate) return addDays(date, 1);
    return shopDate ?? (date || "");
  }

  /** One server-side scan for the next real opening (all barbers or one). */
  async function findOpening(input: { barber?: string; days: number }): Promise<Opening> {
    const from = recoveryFrom();
    if (!from || servicesInDraft.length === 0) return null;
    const params = new URLSearchParams({
      services: servicesInDraft.join(","),
      from,
      days: String(input.days),
    });
    if (input.barber) params.set("barber", input.barber);
    const response = await api<{ opening: Opening }>(`/api/availability/next?${params.toString()}`);
    return response.opening;
  }

  /** Find the next real opening for the selected barber. */
  async function findNextDate() {
    if (!matchedBarber) return;
    setRecoveryBusy(true);
    setRecovery("");
    try {
      const opening = await findOpening({ barber: matchedBarber, days: RECOVERY_DAYS });
      if (!opening) {
        setRecovery(t("booking.noOpeningFound"));
        return;
      }
      setDate(opening.date);
      setStart(opening.start);
    } catch (error) {
      console.error("[booking] next availability search failed", error);
      setRecovery(t("booking.recoveryError"));
    } finally {
      setRecoveryBusy(false);
    }
  }

  /** Find another solo barber with a real opening. */
  async function checkOtherBarbers() {
    if ((barbers.data ?? []).length === 0) return;
    setRecoveryBusy(true);
    setRecovery("");
    try {
      const opening = await findOpening({ days: OTHER_BARBER_DAYS });
      if (!opening) {
        setRecovery(t("booking.noOpeningFound"));
        return;
      }
      hydrate({
        barber: opening.barber,
        date: opening.date,
        start: opening.start,
      });
    } catch (error) {
      console.error("[booking] professional availability search failed", error);
      setRecovery(t("booking.recoveryError"));
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function submit() {
    if (submittingRef.current || create.isPending) return;
    if (!matchedBarber || !date || start === null || servicesInDraft.length === 0) return;
    submittingRef.current = true;
    if (authUnavailable) {
      // Release the guard: the session may recover after the refetch, and a
      // stuck ref would silently ignore every later submit.
      submittingRef.current = false;
      toast.error(t("booking.authUnavailable"));
      void me.refetch();
      return;
    }

    try {
      trackEvent("booking_started", { services: servicesInDraft.length });
      const result = await create.mutateAsync({
        barber: matchedBarber,
        services: servicesInDraft,
        date,
        start,
        note: note.trim(),
        ...(guest ? { name: guestName.trim(), phone: guestPhone.trim() } : {}),
      });
      const booking = result.booking;
      trackEvent("booking_completed", { status: booking.status });
      haptic("success");

      toast.success(
        booking.status === "pending" ? t("booking.pendingSuccess") : t("booking.booked"),
        {
          description: `${selectedNames.join(" + ")} · ${booking.barberName} · ${formatDate(booking.date)} ${label(booking.start)}`,
        },
      );

      useBookingDraft.getState().reset();
      router.push(result.managePath ?? `/bookings/${booking.id}`);
    } catch (error) {
      // A session can expire between render and submit; fall back to the same
      // sign-in round trip instead of showing a misleading booking error.
      if (error instanceof ApiError && error.status === 401) {
        submittingRef.current = false;
        router.push(signInHref());
        return;
      }
      haptic("error");
      toast.error(t("booking.failed"), {
        description: message(error, t("common.tryAgain")),
      });
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="px-4 pt-3">
        <div aria-hidden className="mb-2 h-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${((activeStep + 1) / steps.length) * 100}%` }}
          />
        </div>
        <ol aria-label={t("booking.progress")} className="grid grid-cols-3 gap-1">
          {steps.map((key, index) => {
            const available = availableSteps[index];
            const active = activeStep === index;
            const done = index < activeStep;
            return (
              <li key={key} className="min-w-0">
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  disabled={!available}
                  onClick={() => {
                    haptic("light");
                    setActiveStep(index);
                  }}
                  className={cn(
                    "flex h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl px-1.5 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
                    active
                      ? "bg-primary/10 text-primary"
                      : available
                        ? "text-muted-foreground hover:bg-muted"
                        : "text-muted-foreground/50",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold tabular-nums",
                      active
                        ? "bg-primary text-primary-foreground"
                        : done
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="size-3" aria-hidden /> : index + 1}
                  </span>
                  <span className="truncate text-[11px] font-medium sm:text-xs">
                    <T k={key} />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="flex-1 px-4 py-3">
        <div
          key={activeStep}
          className="animate-in space-y-5 fade-in-0 slide-in-from-right-1 duration-200"
        >
          {activeStep === 0 ? (
            <Section
              title={
                <span className="flex items-center gap-2">
                  <T k="booking.services" />
                  {servicesInDraft.length > 0 ? (
                    <Badge
                      variant="secondary"
                      className="h-5 rounded-full px-1.5 text-[10px] tabular-nums"
                    >
                      {servicesInDraft.length}
                    </Badge>
                  ) : null}
                </span>
              }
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
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {visibleServices.map((item) => {
                    const selected = servicesInDraft.includes(item.id);
                    const offer = resolved.find((entry) => entry.id === item.id);
                    const minutes = offer?.time ?? item.time;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          haptic("light");
                          toggleService(item.id);
                        }}
                        className={cn(
                          "flex min-h-12 w-full items-start gap-2.5 rounded-2xl border px-3 py-2 text-left transition-[border-color,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                          selected
                            ? "border-primary/50 bg-primary/[0.06]"
                            : "border-border/80 bg-card hover:border-foreground/15 hover:bg-muted/30",
                        )}
                      >
                        <span
                          aria-hidden
                          className="relative mt-0.5 size-9 shrink-0 overflow-hidden rounded-lg bg-muted"
                        >
                          {item.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imageUrl(item.image)}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="size-full object-cover"
                              onError={(event) => {
                                event.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <span className="grid size-full place-items-center text-muted-foreground">
                              <Scissors className="size-4" aria-hidden />
                            </span>
                          )}
                          {selected ? (
                            <span className="absolute inset-0 grid place-items-center bg-primary/55 text-primary-foreground">
                              <Check className="size-4" aria-hidden />
                            </span>
                          ) : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{item.name}</span>
                          <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Clock3 className="size-3" aria-hidden />
                            {minutes} {t("common.minutes")}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">
                          {formatPrice(priceOf(offer ?? item))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {servicesInDraft.length > 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    {t("booking.selectedCount").replace("{n}", String(servicesInDraft.length))}
                  </span>
                  <span className="flex items-center gap-3 font-medium tabular-nums">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock3 className="size-3" aria-hidden />
                      {totalTime} {t("common.minutes")}
                    </span>
                    <span>{formatPrice(totalPrice)}</span>
                  </span>
                </div>
              ) : null}
            </Section>
          ) : null}

          {activeStep === dateStep ? (
            <div className="space-y-6">
              <Section
                title={<T k="booking.date" />}
                action={
                  <span className="text-[11px] text-muted-foreground">{t("booking.timezone")}</span>
                }
              >
                <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {days.map((day) => {
                    const selected = date === day;
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`${t(`day.${weekday(day)}`)} · ${formatDate(day)}`}
                        onClick={() => {
                          haptic("light");
                          setDate(day);
                        }}
                        className={cn(
                          "flex h-16 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:bg-muted",
                        )}
                      >
                        <span
                          className={cn(
                            "text-[10px] font-medium uppercase",
                            selected ? "opacity-90" : "text-muted-foreground",
                          )}
                        >
                          {day === shopDate
                            ? t("common.today")
                            : t(`day.${weekday(day)}`).slice(0, 3)}
                        </span>
                        <span className="text-sm font-semibold tabular-nums">
                          {Number(day.slice(8))}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <DatePicker
                  value={date}
                  min={shopDate}
                  max={maxDate}
                  onChange={setDate}
                  className="h-11 w-full sm:h-9 sm:w-52"
                  placeholder={t("booking.orPickDate")}
                />
              </Section>

              <Section
                title={<T k="booking.time" />}
                action={
                  quote.data ? (
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {quote.data.time} {t("common.minutes")}
                    </span>
                  ) : undefined
                }
              >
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
                  <div className="space-y-3">
                    {SLOT_GROUPS.map((group) => {
                      const slots =
                        quote.data?.slots.filter(
                          (slot) => slot.start >= group.from && slot.start < group.to,
                        ) ?? [];
                      if (slots.length === 0) return null;
                      return (
                        <div key={group.key} className="space-y-1.5">
                          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            {t(group.key)}
                          </p>
                          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                            {slots.map((slot) => (
                              <Button
                                key={slot.start}
                                type="button"
                                size="sm"
                                variant={start === slot.start ? "default" : "outline"}
                                aria-pressed={start === slot.start}
                                className="h-11 rounded-lg px-0 tabular-nums sm:h-9"
                                onClick={() => {
                                  haptic("light");
                                  setStart(slot.start);
                                }}
                              >
                                {slot.label}
                              </Button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : start !== null && quote.data ? (
                  <p role="status" className="text-sm text-destructive">
                    <T k="booking.slotTaken" />
                  </p>
                ) : (
                  <div className="space-y-3 rounded-xl border border-dashed border-border bg-muted/20 p-3">
                    <div className="flex items-start gap-2">
                      <CalendarDays
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <p className="text-sm text-muted-foreground">
                        <T k="booking.noTimes" />
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={recoveryBusy}
                        onClick={() => void findNextDate()}
                      >
                        {recoveryBusy ? t("common.loading") : t("booking.nextAvailable")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={recoveryBusy}
                        onClick={() => void checkOtherBarbers()}
                      >
                        {t("booking.checkAllProfessionals")}
                      </Button>
                    </div>
                    {recovery ? (
                      <p role="status" className="text-xs text-muted-foreground">
                        {recovery}
                      </p>
                    ) : null}
                  </div>
                )}
              </Section>
            </div>
          ) : null}

          {activeStep === reviewStep ? (
            <div className="space-y-4">
              {guest ? (
                <Section title={<T k="booking.yourDetails" />}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="guest-name">
                        <T k="common.name" />
                      </Label>
                      <Input
                        id="guest-name"
                        value={guestName}
                        maxLength={64}
                        autoComplete="name"
                        enterKeyHint="next"
                        onChange={(event) => setGuestName(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="guest-phone">
                        <T k="common.phone" />
                      </Label>
                      <Input
                        id="guest-phone"
                        type="tel"
                        inputMode="tel"
                        value={guestPhone}
                        maxLength={32}
                        autoComplete="tel"
                        enterKeyHint="done"
                        placeholder="+998 90 123 45 67"
                        onChange={(event) => setGuestPhone(event.target.value)}
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    <T k="booking.guestHint" />
                  </p>
                </Section>
              ) : null}

              <Section title={<T k="booking.details" />}>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="booking-note">
                      <T k="booking.noteOptional" />
                    </Label>
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {note.length}/200
                    </span>
                  </div>
                  <Textarea
                    id="booking-note"
                    value={note}
                    maxLength={200}
                    rows={3}
                    placeholder={t("booking.notePlaceholder")}
                    onChange={(event) => setNote(event.target.value)}
                  />
                </div>
              </Section>

              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex items-center gap-3 border-b border-border px-3 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Scissors className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{summaryBarber}</p>
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                      <CalendarDays className="size-3" aria-hidden />
                      {formatDate(date)} · {start !== null ? label(start) : "—"}
                    </p>
                  </div>
                </div>
                <ul className="divide-y divide-border">
                  {reviewServices.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                        {item.time} {t("common.minutes")}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums">
                        {formatPrice(item.price)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/30 px-3 py-2.5">
                  <span className="text-xs text-muted-foreground">
                    <T k="common.price" />
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatPrice(totalPrice)}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-muted-foreground">{t("booking.cancelPolicy")}</p>
            </div>
          ) : null}
        </div>
      </div>

      <SheetFooter className="sticky bottom-0 z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {selectedNames.length > 0 ? selectedNames.join(" + ") : t("booking.noService")}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
              <span className="flex items-center gap-1">
                <Clock3 className="size-3" aria-hidden />
                {quote.data ? `${quote.data.time} ${t("common.minutes")}` : "—"}
              </span>
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3" aria-hidden />
                {date ? formatDate(date) : "—"}
                {start !== null ? ` · ${label(start)}` : ""}
              </span>
            </p>
          </div>
          <span className="shrink-0 text-base font-semibold tabular-nums">
            {formatPrice(totalPrice)}
          </span>
        </div>

        {authUnavailable ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-destructive">
            <span>{t("booking.authUnavailable")}</span>
            <Button type="button" size="xs" variant="outline" onClick={() => void me.refetch()}>
              <T k="common.tryAgain" />
            </Button>
          </div>
        ) : null}

        {activeStep === steps.length - 1 ? (
          <p className="text-[11px] text-muted-foreground">
            {t("booking.cutoffHint").replace(
              "{minutes}",
              String((selectedBarber as { cutoff?: number } | undefined)?.cutoff ?? 120),
            )}
          </p>
        ) : null}

        <div className="flex gap-2">
          {activeStep > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-12 flex-1"
              onClick={() => {
                haptic("light");
                setActiveStep((step) => step - 1);
              }}
            >
              <T k="common.back" />
            </Button>
          ) : null}
          {activeStep < steps.length - 1 ? (
            <Button
              className="h-12 flex-1"
              size="lg"
              disabled={!canContinue}
              onClick={() => {
                haptic("light");
                setActiveStep((step) => step + 1);
              }}
            >
              <T k="common.continue" />
            </Button>
          ) : (
            <Button
              className="h-12 flex-1"
              size="lg"
              disabled={!ready || create.isPending || me.isPending || authUnavailable}
              onClick={submit}
            >
              {create.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {create.isPending ? <T k="common.loading" /> : <T k="booking.confirm" />}
            </Button>
          )}
        </div>
      </SheetFooter>
    </div>
  );
}
