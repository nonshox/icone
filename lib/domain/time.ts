/**
 * The shop runs on Tashkent time (UTC+5). Dates are plain `YYYY-MM-DD` strings
 * and times are minutes from midnight, so nothing depends on the server's
 * locale or timezone.
 */
export const SHOP_TZ = "Asia/Tashkent";
export const CUSTOMER_CANCEL_MINUTES = 120;

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: SHOP_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Current shop date and minute-of-day. */
export function shopClock(now: Date = new Date()): {
  date: string;
  minutes: number;
} {
  const parts = clock.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "0";

  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function canCustomerCancelAt(
  date: string,
  start: number,
  clock: { date: string; minutes: number },
  cutoffMinutes = CUSTOMER_CANCEL_MINUTES,
): boolean {
  if (date < clock.date) return false;
  if (date > clock.date) return true;
  return start - clock.minutes >= Math.max(0, cutoffMinutes);
}

export function today(): string {
  return shopClock().date;
}

/**
 * Epoch milliseconds for a shop-local date and minute of day.
 *
 * Asia/Tashkent is UTC+5 with no daylight saving, so the fixed offset is exact
 * and does not depend on the server's timezone. Use this whenever a
 * date+minute must become a real instant (reminders, Telegram scheduling).
 */
export function shopInstant(date: string, minutes: number): number {
  if (!isDate(date)) return 0;
  const [year, month, day] = date.split("-").map(Number);
  // Midnight in Tashkent is 19:00 UTC on the previous day. Adding the minute
  // offset lets negative values (a reminder before an after-midnight visit)
  // roll into the previous day naturally.
  return (
    Date.UTC(year, (month || 1) - 1, day || 1, 0, 0, 0, 0) -
    5 * 60 * 60 * 1000 +
    Math.round(minutes) * 60 * 1000
  );
}

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Date.parse normalizes impossible dates such as 2026-02-30, so round-trip.
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function addDays(date: string, days: number): string {
  const base = Date.parse(`${date}T00:00:00Z`);
  return new Date(base + days * 86_400_000).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function label(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** True when the interval already ended in shop time. */
export function isPast(date: string, end: number): boolean {
  const now = shopClock();
  if (date < now.date) return true;
  if (date > now.date) return false;
  return end <= now.minutes;
}

/** True when the start moment is already in the shop's past. */
export function hasStarted(date: string, start: number): boolean {
  const now = shopClock();
  if (date < now.date) return true;
  if (date > now.date) return false;
  return start <= now.minutes;
}

/** The next `count` bookable dates, starting today. */
export function nextDates(count: number): string[] {
  const start = today();
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

function safeDate(value: string): Date | null {
  if (!value) return null;
  const raw = value.includes("T") ? value : `${value}T00:00:00Z`;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string, locale = "en-GB"): string {
  const date = safeDate(value);
  if (!date) return value || "";
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

export function formatMonth(value: string): string {
  const date = safeDate(value);
  if (!date) return value || "";
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatPrice(price: number): string {
  return `${price.toLocaleString("ru-RU")} UZS`;
}
