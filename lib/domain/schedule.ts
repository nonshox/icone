import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, list, num, remove, str, update, type Row } from "./crud";
import { addDays, isDate, shopClock } from "./time";
import type { BreakRow, DayRow, HourRow } from "./types";

const MAX_ROWS = 40;

function ownerQueries(owner: string): string[] {
  return [Query.equal("owner", owner)];
}

function toHour(row: Row): HourRow {
  return { day: num(row.day), start: num(row.start), end: num(row.end) };
}
function toBreak(row: Row): BreakRow {
  return { id: row.$id, day: num(row.day), start: num(row.start), end: num(row.end), note: str(row.note) };
}
function toDay(row: Row): DayRow {
  return { date: str(row.date), open: row.open === true, start: num(row.start), end: num(row.end), note: str(row.note) };
}

export async function getHours(owner: string, _scope?: string): Promise<HourRow[]> {
  void _scope;
  const rows = await list(TABLES.hours, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  return rows.map(toHour).sort((a, b) => a.day - b.day || a.start - b.start);
}

export async function getBreaks(owner: string, _scope?: string): Promise<BreakRow[]> {
  void _scope;
  const rows = await list(TABLES.breaks, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  return rows.map(toBreak).sort((a, b) => a.day - b.day || a.start - b.start);
}

export async function getDay(owner: string, date: string, _scope?: string): Promise<DayRow | null> {
  void _scope;
  if (!isDate(date)) return null;
  const rows = await list(TABLES.days, [...ownerQueries(owner), Query.equal("date", date), Query.limit(1)]);
  return rows[0] ? toDay(rows[0]) : null;
}

export async function listDays(owner: string, scopeOrFrom?: string, fromMaybe?: string): Promise<DayRow[]> {
  const from = isDate(scopeOrFrom ?? "") ? (scopeOrFrom as string) : (fromMaybe ?? shopClock().date);
  const rows = await list(TABLES.days, [
    ...ownerQueries(owner),
    Query.greaterThanEqual("date", from),
    Query.orderAsc("date"),
    Query.limit(MAX_ROWS),
  ]);
  return rows.map(toDay);
}

export async function setHours(
  owner: string,
  scopeOrWindows: string | Array<{ day: number; start: number; end: number }>,
  windowsMaybe?: Array<{ day: number; start: number; end: number }>,
): Promise<void> {
  const windows = Array.isArray(scopeOrWindows) ? scopeOrWindows : (windowsMaybe ?? []);
  const rows = await list(TABLES.hours, [...ownerQueries(owner), Query.limit(MAX_ROWS)]);
  const grouped = new Map<number, Array<{ start: number; end: number }>>();
  for (const w of windows) {
    if (w.day < 0 || w.day > 6 || w.end <= w.start) continue;
    const list = grouped.get(w.day) ?? [];
    list.push({ start: Math.max(0, Math.min(1439, Math.round(w.start))), end: Math.max(1, Math.min(1440, Math.round(w.end))) });
    grouped.set(w.day, list);
  }
  // delete existing then recreate (simple & matches original model)
  await Promise.all(rows.map((r) => remove(TABLES.hours, r.$id)));
  for (const [day, list] of grouped.entries()) {
    for (const w of list) {
      await create(TABLES.hours, { owner, day, start: w.start, end: w.end });
    }
  }
}

export async function addBreak(input: { owner: string; scope?: string; day: number; start: number; end: number; note?: string }): Promise<void> {
  if (input.end <= input.start) return;
  const day = Math.max(0, Math.min(6, Math.round(input.day)));
  const start = Math.round(input.start);
  const end = Math.round(input.end);
  const existing = await list(TABLES.breaks, [...ownerQueries(input.owner), Query.equal("day", day), Query.limit(50)]);
  const clash = existing.some((r) => start < num(r.end) && num(r.start) < end);
  if (clash) return;
  await create(TABLES.breaks, { owner: input.owner, day, start, end, note: clean(input.note ?? "", 64) });
}

export async function removeBreak(id: string): Promise<void> {
  if (!id) return;
  await remove(TABLES.breaks, id);
}

export async function removeBreakForDay(owner: string, day: number, start: number, end: number): Promise<void> {
  const rows = await list(TABLES.breaks, [...ownerQueries(owner), Query.equal("day", Math.max(0, Math.min(6, day))), Query.limit(50)]);
  const hit = rows.find((r) => num(r.start) === start && num(r.end) === end);
  if (hit) await remove(TABLES.breaks, hit.$id);
}

export async function setDay(input: { owner: string; scope?: string; date: string; open: boolean; start?: number; end?: number; note?: string }): Promise<void> {
  if (!isDate(input.date)) throw new Error("bad_date");
  const existing = await list(TABLES.days, [...ownerQueries(input.owner), Query.equal("date", input.date), Query.limit(1)]);
  const data = {
    owner: input.owner,
    date: input.date,
    open: !!input.open,
    start: Math.max(0, Math.min(1439, Math.round(input.start ?? 0))),
    end: Math.max(0, Math.min(1440, Math.round(input.end ?? 0))),
    note: clean(input.note ?? "", 128),
  };
  if (existing.length > 0) {
    if (input.open && !input.start && !input.end && !input.note) {
      await remove(TABLES.days, existing[0].$id);
      return;
    }
    await update(TABLES.days, existing[0].$id, data);
    return;
  }
  if (input.open && !input.start && !input.end && !input.note) return;
  await create(TABLES.days, data);
}

export async function clearDay(owner: string, scopeOrDate: string, dateMaybe?: string): Promise<void> {
  const date = isDate(scopeOrDate) ? scopeOrDate : (dateMaybe ?? "");
  if (!isDate(date)) return;
  const rows = await list(TABLES.days, [...ownerQueries(owner), Query.equal("date", date), Query.limit(10)]);
  await Promise.all(rows.map((row) => remove(TABLES.days, row.$id)));
}

export async function closeRange(input: { owner: string; scope?: string; from: string; to: string; note?: string }): Promise<void> {
  if (!isDate(input.from) || !isDate(input.to)) return;
  let cur = input.from;
  let guard = 0;
  while (cur <= input.to && guard < 60) {
    await setDay({ owner: input.owner, date: cur, open: false, note: input.note ?? "" });
    cur = addDays(cur, 1);
    guard += 1;
  }
}


export async function getBarberHours(owner: string) { return getHours(owner); }
export async function getBarberBreaks(owner: string) { return getBreaks(owner); }
export async function getBarberDays(owner: string, from?: string) { return listDays(owner, from); }
