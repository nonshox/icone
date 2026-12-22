import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, get, list, num, remove, str, update, type Row } from "./crud";
import { isDate, shopClock } from "./time";
import type { BreakRow, DayRow, HourRow } from "./types";

/**
 * Schedule model.
 *
 * Days are `0 = Sunday … 6 = Saturday`, matching `Date.getUTCDay()` and the
 * `day.N` dictionary keys. Times are minutes from midnight in Asia/Tashkent.
 * A window is half-open `[start, end)` and must have `end > start`; an
 * overnight window is not representable and is rejected rather than silently
 * shifted to another day.
 *
 * Stored rows have two naming generations. v2 fields are preferred and the
 * legacy ones are read as a fallback:
 *   hours:  owner | barber_id, day | weekday, start | start_minute, end | end_minute
 *   breaks: owner | barber_id, day, start, end
 *   days:   owner | barber_id, date, open | is_open, start | start_minute, end | end_minute
 */

const MAX_ROWS = 40;
/** New barbers who never configured hours are open Mon–Sat 10:00–20:00. */
const DEFAULT_WEEKDAY_WINDOW = { start: 10 * 60, end: 20 * 60 };

function ownerQueries(owner: string): string[] {
  // The deployed hours/breaks/days collections have `owner` only. The legacy
  // schedule lives in separate collections (working_hours/day_overrides),
  // which are migration inputs, not runtime fallbacks.
  return [Query.equal("owner", owner)];
}

function firstNum(row: Row, keys: string[]): number {
  for (const key of keys) {
    if (typeof row[key] === "number") return row[key] as number;
  }
  return 0;
}

function toHour(row: Row): HourRow {
  const legacyWeekday = num(row.weekday, 0);
  const clampDay = (value: number) => Math.max(0, Math.min(6, Math.trunc(value)));
  return {
    // Appwrite returns unset optional attributes as null: `day: null` must fall
    // back to the legacy 1-based weekday (or Monday), not become Sunday.
    day:
      typeof row.day === "number"
        ? clampDay(row.day)
        : clampDay((legacyWeekday || 1) - 1),
    start: firstNum(row, ["start", "start_minute"]),
    end: firstNum(row, ["end", "end_minute"]),
  };
}

function toBreak(row: Row): BreakRow {
  return {
    id: row.$id,
    day: num(row.day),
    start: firstNum(row, ["start", "start_minute"]),
    end: firstNum(row, ["end", "end_minute"]),
    note: str(row.note),
  };
}

function toDay(row: Row): DayRow {
  return {
    date: str(row.date),
    open: typeof row.open === "boolean" ? row.open : row.is_open === true,
    start: firstNum(row, ["start", "start_minute"]),
    end: firstNum(row, ["end", "end_minute"]),
    note: str(row.note),
  };
}

/* ------------------------------------------------------------- weekly hours */

/**
 * Normalize a weekly menu: clamp to real minutes, drop impossible windows and
 * merge overlapping or adjacent windows on the same day.
 */
export function normalizeWeeklyHours(
  windows: Array<{ day: number; start: number; end: number }>,
): HourRow[] {
  const byDay = new Map<number, Array<{ start: number; end: number }>>();

  for (const window of windows) {
    if (
      !Number.isFinite(window.day) ||
      !Number.isFinite(window.start) ||
      !Number.isFinite(window.end)
    ) {
      continue;
    }
    const day = Math.round(window.day);
    if (day < 0 || day > 6) continue;

    const start = Math.max(0, Math.min(1439, Math.round(window.start)));
    const end = Math.max(1, Math.min(1440, Math.round(window.end)));
    if (end <= start) continue; // overnight is not representable

    const ranges = byDay.get(day) ?? [];
    ranges.push({ start, end });
    byDay.set(day, ranges);
  }

  const out: HourRow[] = [];
  for (const [day, ranges] of [...byDay.entries()].sort((a, b) => a[0] - b[0])) {
    const merged: Array<{ start: number; end: number }> = [];
    for (const range of ranges.sort((a, b) => a.start - b.start || a.end - b.end)) {
      const last = merged[merged.length - 1];
      if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
      else merged.push({ ...range });
    }
    for (const range of merged) out.push({ day, ...range });
  }
  return out;
}

export async function getHours(owner: string): Promise<HourRow[]> {
  const rows = await list(TABLES.hours, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  return rows.map(toHour).sort((a, b) => a.day - b.day || a.start - b.start);
}

export async function getBreaks(owner: string): Promise<BreakRow[]> {
  const rows = await list(TABLES.breaks, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  return rows.map(toBreak).sort((a, b) => a.day - b.day || a.start - b.start);
}

export async function getDay(owner: string, date: string): Promise<DayRow | null> {
  if (!isDate(date)) return null;
  const rows = await list(TABLES.days, [
    ...ownerQueries(owner),
    Query.equal("date", date),
    Query.limit(1),
  ]);
  return rows[0] ? toDay(rows[0]) : null;
}

export function hourKey(window: { day: number; start: number; end: number }): string {
  return `${window.day}:${window.start}:${window.end}`;
}

/**
 * Replace a barber's weekly hours with `windows`.
 *
 * Diff-based: unchanged rows are kept, obsolete rows removed and new ones
 * created. A failure halfway therefore cannot wipe the whole week the way a
 * delete-all-then-recreate did. An empty list removes everything, which
 * restores the default schedule for barbers with no hours at all (documented
 * product behavior, not a bug).
 */
export async function setHours(
  owner: string,
  windows: Array<{ day: number; start: number; end: number }>,
): Promise<void> {
  const desired = normalizeWeeklyHours(windows);
  const desiredKeys = new Set(desired.map(hourKey));

  const existingRows = await list(TABLES.hours, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  const kept = new Set<string>();

  for (const row of existingRows) {
    const key = hourKey(toHour(row));
    if (!desiredKeys.has(key) || kept.has(key)) {
      await remove(TABLES.hours, row.$id);
      continue;
    }
    kept.add(key);
  }

  for (const window of desired) {
    if (kept.has(hourKey(window))) continue;
    await create(TABLES.hours, { owner, day: window.day, start: window.start, end: window.end });
  }
}

export async function listDays(owner: string, from = shopClock().date): Promise<DayRow[]> {
  const rows = await list(TABLES.days, [
    ...ownerQueries(owner),
    Query.greaterThanEqual("date", from),
    Query.orderAsc("date"),
    Query.limit(MAX_ROWS),
  ]);
  return rows.map(toDay);
}

/* -------------------------------------------------------------------- breaks */

export type BreakWrite =
  { ok: true; id: string } | { ok: false; code: "invalid" | "overlap" | "outside_hours" };

/** Weekly windows for one weekday, applying the default when none exist. */
async function windowsForDay(
  owner: string,
  day: number,
): Promise<Array<{ start: number; end: number }>> {
  const hours = await getHours(owner);
  if (hours.length === 0) {
    return day >= 1 && day <= 6 ? [DEFAULT_WEEKDAY_WINDOW] : [];
  }
  return hours.filter((row) => row.day === day && row.end > row.start);
}

/**
 * Add a recurring break on the owner's chair.
 *
 * Rejected explicitly when the range is impossible, overlaps another break, or
 * does not fit inside one working window for that weekday. A break left over
 * from an older schedule is kept (it simply has no effect) rather than deleted
 * behind the barber's back.
 */
export async function addBreak(input: {
  owner: string;
  day: number;
  start: number;
  end: number;
  note?: string;
}): Promise<BreakWrite> {
  if (!input.owner) return { ok: false, code: "invalid" };
  if (!Number.isInteger(input.day) || input.day < 0 || input.day > 6) {
    return { ok: false, code: "invalid" };
  }
  const start = Math.round(input.start);
  const end = Math.round(input.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > 1440 || end <= start) {
    return { ok: false, code: "invalid" };
  }

  const existing = await list(TABLES.breaks, [
    ...ownerQueries(input.owner),
    Query.equal("day", input.day),
    Query.limit(50),
  ]);
  // Compare through the converter: a migrated row may only carry
  // `start_minute`/`end_minute`, and raw reads would see 0..0.
  if (existing.some((row) => start < toBreak(row).end && toBreak(row).start < end)) {
    return { ok: false, code: "overlap" };
  }

  const windows = await windowsForDay(input.owner, input.day);
  if (!windows.some((window) => start >= window.start && end <= window.end)) {
    return { ok: false, code: "outside_hours" };
  }

  const row = await create(TABLES.breaks, {
    owner: input.owner,
    day: input.day,
    start,
    end,
    note: clean(input.note ?? "", 64),
  });
  return { ok: true, id: row.$id };
}

export async function removeBreak(id: string): Promise<void> {
  if (!id) return;
  await remove(TABLES.breaks, id);
}

export async function removeBreakForDay(
  owner: string,
  day: number,
  start: number,
  end: number,
): Promise<void> {
  const rows = await list(TABLES.breaks, [
    ...ownerQueries(owner),
    Query.equal("day", Math.max(0, Math.min(6, day))),
    Query.limit(50),
  ]);
  const hit = rows.find((row) => {
    const item = toBreak(row);
    return item.start === start && item.end === end;
  });
  if (hit) await remove(TABLES.breaks, hit.$id);
}

/**
 * The legacy synthetic break id `break:<day>:<start>:<end>`.
 *
 * Older clients (and the previous API) used this instead of the Appwrite
 * document id. It is still accepted so a deployed client keeps working, but
 * new responses return the real id. Returns null for anything malformed.
 */
export function parseBreakKey(value: string): { day: number; start: number; end: number } | null {
  const match = /^break:(\d{1,2}):(\d{1,4}):(\d{1,4})$/.exec(value.trim());
  if (!match) return null;

  const day = Number(match[1]);
  const start = Number(match[2]);
  const end = Number(match[3]);
  if (!Number.isInteger(day) || day < 0 || day > 6) return null;
  if (!Number.isInteger(start) || start < 0 || start > 1439) return null;
  if (!Number.isInteger(end) || end <= start || end > 1440) return null;
  return { day, start, end };
}

/**
 * Delete one break by its Appwrite document id, but only when it belongs to
 * `owner`. Returns false for a missing row or another professional's row so the
 * caller can answer 404 without revealing which case it was.
 */
export async function removeBreakForOwner(owner: string, id: string): Promise<boolean> {
  if (!owner || !/^[A-Za-z0-9._-]{1,36}$/.test(id)) return false;
  const row = await get(TABLES.breaks, id);
  if (!row) return false;
  const rowOwner = str(row.owner) || str(row.barber_id);
  if (rowOwner !== owner) return false;
  await remove(TABLES.breaks, id);
  return true;
}

/* ------------------------------------------------------------- date overrides */

export async function setDay(input: {
  owner: string;
  date: string;
  open: boolean;
  start?: number;
  end?: number;
  note?: string;
}): Promise<void> {
  if (!isDate(input.date)) throw new Error("bad_date");

  const existing = await list(TABLES.days, [
    ...ownerQueries(input.owner),
    Query.equal("date", input.date),
    Query.limit(1),
  ]);
  const start = Math.max(0, Math.min(1439, Math.round(input.start ?? 0)));
  const end = Math.max(0, Math.min(1440, Math.round(input.end ?? 0)));
  // "Open with no custom hours and no note" means: follow the normal week.
  // It must be decided before the invalid-hours check, which would otherwise
  // reject the 0..0 default.
  const hasRange = input.start !== undefined || input.end !== undefined;
  const clearsOverride = input.open && !hasRange && !input.note;
  if (input.open && hasRange && end <= start) throw new Error("invalid_hours");
  const data = {
    owner: input.owner,
    date: input.date,
    open: !!input.open,
    start,
    end,
    note: clean(input.note ?? "", 128),
  };

  if (existing.length > 0) {
    if (clearsOverride) {
      await remove(TABLES.days, existing[0].$id);
      return;
    }
    await update(TABLES.days, existing[0].$id, data);
    return;
  }
  if (clearsOverride) return;
  await create(TABLES.days, data);
}

export async function clearDay(owner: string, date: string): Promise<void> {
  if (!isDate(date)) return;
  const rows = await list(TABLES.days, [
    ...ownerQueries(owner),
    Query.equal("date", date),
    Query.limit(10),
  ]);
  await Promise.all(rows.map((row) => remove(TABLES.days, row.$id)));
}

/* --------------------------------------------------------------- admin reads */

export type OwnedHour = HourRow & { id: string; owner: string };
export type OwnedBreak = BreakRow & { owner: string };
export type OwnedDay = DayRow & { id: string; owner: string };

export function ownedHour(row: Row): OwnedHour {
  return { id: row.$id, owner: str(row.owner) || str(row.barber_id), ...toHour(row) };
}

export function ownedBreak(row: Row): OwnedBreak {
  return { owner: str(row.owner) || str(row.barber_id), ...toBreak(row) };
}

export function ownedDay(row: Row): OwnedDay {
  return { id: row.$id, owner: str(row.owner) || str(row.barber_id), ...toDay(row) };
}

export async function allHours(limit = 500): Promise<OwnedHour[]> {
  const rows = await list(TABLES.hours, [Query.limit(limit)]);
  return rows.map(ownedHour).filter((row) => Boolean(row.owner));
}

export async function allBreaks(limit = 500): Promise<OwnedBreak[]> {
  const rows = await list(TABLES.breaks, [Query.limit(limit)]);
  return rows.map(ownedBreak).filter((row) => Boolean(row.owner));
}

export async function allDays(limit = 500): Promise<OwnedDay[]> {
  const rows = await list(TABLES.days, [Query.orderAsc("date"), Query.limit(limit)]);
  return rows.map(ownedDay).filter((row) => Boolean(row.owner));
}

/** One barber's rows with their real document ids (both schema generations). */
export async function hoursWithIds(owner: string): Promise<OwnedHour[]> {
  const rows = await list(TABLES.hours, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  return rows.map(ownedHour);
}

export async function daysWithIds(owner: string): Promise<OwnedDay[]> {
  const rows = await list(TABLES.days, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  return rows.map(ownedDay);
}

export async function getBarberHours(owner: string) {
  return getHours(owner);
}
