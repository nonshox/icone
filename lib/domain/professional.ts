import "server-only";

import { Query } from "node-appwrite";
import { cache } from "react";

import { TABLES } from "@/lib/appwrite/db";

import {
  bool,
  clean,
  create,
  get,
  getMany,
  json,
  list,
  num,
  str,
  update,
  type Row,
} from "./crud";
import type { Barber, Locale, ProState } from "./types";

export type BarberRow = Barber;

const SIZES = {
  name: 80,
  title: 80,
  slug: 80,
  bio: 1024,
  photo: 512,
  address: 160,
  entrance: 160,
  city: 64,
  district: 64,
  skills: 48,
  phone: 24,
  social: 255,
  policy: 2000,
};

function toPoint(row: Row): { lat: number; lng: number } {
  const loc = row.location;
  if (Array.isArray(loc) && loc.length === 2) {
    const lng = Number(loc[0]);
    const lat = Number(loc[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  return { lat: num(row.lat), lng: num(row.lng) };
}

function toSkills(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean).join(", ");
  return str(value);
}

export function toBarber(row: Row): BarberRow {
  const status = str(row.status, "pending");
  const state = (status === "active" || status === "suspended" ? status : "pending") as ProState;
  const { lat, lng } = toPoint(row);
  const photoId = str(row.photo_id) || str(row.photo);
  return {
    id: row.$id,
    user: row.$id,
    name: str(row.name),
    title: str(row.title),
    slug: str(row.slug),
    bio: str(row.bio),
    photo: photoId,
    photoId,
    rating: 0,
    state,
    verified: bool(row.verified),
    approved: state === "active",
    featured: bool(row.featured),
    address: str(row.address),
    entrance: str(row.entrance),
    city: str(row.city, "Tashkent"),
    district: str(row.district),
    lat,
    lng,
    started: "",
    skills: toSkills(row.skills),
    phone: str(row.phone),
    telegram: str(row.telegram),
    showPhone: row.show_phone !== false && row.showPhone !== false,
    showTelegram: row.show_telegram !== false && row.showTelegram !== false,
    social: str(row.social_url) || str(row.social),
    policy: str(row.policy),
    confirm: !bool(row.auto_confirm, false),
    buffer: num(row.buffer_min ?? row.buffer, 0),
    step: num(row.slot_step_min ?? row.step, 15) || 15,
    cutoff: num(row.booking_cutoff_min ?? row.cutoff, 120),
    views: 0,
  };
}

/** Publicly bookable: active (or verified) and not suspended. */
export function isBookable(barber: BarberRow): boolean {
  return barber.state === "active" || (barber.verified && barber.state !== "suspended");
}

/* ------------------------------------------------------------------- reads */

export const getBarber = cache(async (id: string): Promise<BarberRow | null> => {
  const row = await get(TABLES.barbers, id);
  return row ? toBarber(row) : null;
});

export async function getBarbers(ids: string[]): Promise<Map<string, BarberRow>> {
  const rows = await getMany(TABLES.barbers, ids);
  return new Map(rows.map((row) => [row.$id, toBarber(row)]));
}

export const barberForUser = cache(async (userId: string): Promise<BarberRow | null> => {
  const row = await get(TABLES.barbers, userId);
  return row ? toBarber(row) : null;
});

export async function barbersForUser(userId: string): Promise<BarberRow[]> {
  const row = await get(TABLES.barbers, userId);
  return row ? [toBarber(row)] : [];
}

export async function getCanonicalBarber(): Promise<BarberRow | null> {
  const rows = await listBarbers();
  return rows[0] ?? null;
}

export async function listBarbers(queries: string[] = [], limit = 100): Promise<BarberRow[]> {
  const rows = await list(TABLES.barbers, [
    ...queries,
    Query.limit(Math.max(limit, 100)),
  ]);
  return rows.map(toBarber).filter(isBookable).slice(0, limit);
}

/* ------------------------------------------------------------------ writes */

export type BarberSeed = Partial<Barber> & { user: string };

export async function ensureBarber(userId: string, seed: Partial<Barber> = {}): Promise<BarberRow> {
  const existing = await barberForUser(userId);
  if (existing) return existing;

  const name = clean(seed.name, SIZES.name) || "Barber";
  return createBarber({
    ...seed,
    user: userId,
    name,
    city: seed.city || "Tashkent",
    phone: seed.phone || "",
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9s-]/g, "")
    .replace(/s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 64) || "barber";
}

async function uniqueSlug(base: string, selfId?: string): Promise<string> {
  const root = slugify(base);
  for (let i = 0; i < 50; i += 1) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    const rows = await list(TABLES.barbers, [Query.equal("slug", candidate), Query.limit(1)]);
    const hit = rows[0];
    if (!hit || hit.$id === selfId) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

function skillsArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean).slice(0, 20);
  if (typeof value !== "string") return [];
  return value.split(",").map((v) => v.trim()).filter(Boolean).slice(0, 20);
}

export async function createBarber(data: BarberSeed): Promise<BarberRow> {
  const name = clean(data.name, SIZES.name) || "Barber";
  const slug = await uniqueSlug(clean(data.slug, SIZES.slug) || name);
  const lat = typeof data.lat === "number" ? data.lat : 0;
  const lng = typeof data.lng === "number" ? data.lng : 0;
  const row = await create(TABLES.barbers, {
    user: data.user,
    name,
    slug,
    title: clean(data.title, SIZES.title),
    bio: clean(data.bio, SIZES.bio),
    photo: clean(data.photo ?? data.photoId, SIZES.photo) || "",
    photo_id: clean(data.photo ?? data.photoId, SIZES.photo) || "",
    phone: clean(data.phone, SIZES.phone),
    telegram: clean(data.telegram, 64).replace(/^@/, ""),
    social: clean(data.social, SIZES.social),
    social_url: clean(data.social, SIZES.social),
    address: clean(data.address, SIZES.address),
    city: clean(data.city, SIZES.city) || "Tashkent",
    district: clean(data.district, SIZES.district),
    lat,
    lng,
    location: lat !== 0 || lng !== 0 ? [lng, lat] : null,
    skills: typeof data.skills === "string" ? data.skills : skillsArray(data.skills).join(", "),
    policy: clean(data.policy, SIZES.policy),
    entrance: clean(data.entrance, SIZES.entrance),
    timezone: "Asia/Tashkent",
    state: data.state === "active" ? "active" : "pending",
    status: data.state === "active" ? "active" : "pending",
    featured: !!data.featured,
    confirm: !!(data.confirm ?? false),
    auto_confirm: !(data.confirm ?? false),
    step: Math.min(60, Math.max(5, Math.round(data.step ?? 15))),
    slot_step_min: Math.min(60, Math.max(5, Math.round(data.step ?? 15))),
    buffer: Math.min(120, Math.max(0, Math.round(data.buffer ?? 0))),
    buffer_min: Math.min(120, Math.max(0, Math.round(data.buffer ?? 0))),
    cutoff: Math.min(1440, Math.max(0, Math.round(data.cutoff ?? 120))),
    booking_cutoff_min: Math.min(1440, Math.max(0, Math.round(data.cutoff ?? 120))),
    showPhone: data.showPhone !== false,
    showTelegram: data.showTelegram !== false,
    show_phone: data.showPhone !== false,
    show_telegram: data.showTelegram !== false,
    verified: !!data.verified,
    approved: data.state === "active",
  }, data.user);
  return toBarber(row);
}

export async function updateBarber(id: string, patch: Partial<Barber>): Promise<BarberRow> {
  const data: Record<string, unknown> = {};

  const setText = (key: keyof Barber, target: string, size: number) => {
    if (typeof patch[key] === "string") data[target] = clean(patch[key], size);
  };

  setText("name", "name", SIZES.name);
  setText("title", "title", SIZES.title);
  setText("bio", "bio", SIZES.bio);
  if (typeof patch.photo === "string") { const p = clean(patch.photo, SIZES.photo); data.photo_id = p; data.photo = p; }
  setText("address", "address", SIZES.address);
  setText("entrance", "entrance", SIZES.entrance);
  setText("city", "city", SIZES.city);
  setText("district", "district", SIZES.district);
  setText("phone", "phone", SIZES.phone);
  if (typeof patch.social === "string") { const v = clean(patch.social, SIZES.social); data.social_url = v; data.social = v; }
  setText("policy", "policy", SIZES.policy);

  if (typeof patch.slug === "string") {
    data.slug = await uniqueSlug(clean(patch.slug, SIZES.slug) || "barber", id);
  }
  if (typeof patch.telegram === "string") {
    const v = clean(patch.telegram, 64).replace(/^@/, "");
    data.telegram = v;
  }
  if (typeof patch.showPhone === "boolean") { data.show_phone = patch.showPhone; data.showPhone = patch.showPhone; }
  if (typeof patch.showTelegram === "boolean") { data.show_telegram = patch.showTelegram; data.showTelegram = patch.showTelegram; }
  if (typeof patch.skills === "string") { data.skills = patch.skills; }
  if (typeof patch.lat === "number" && typeof patch.lng === "number") { data.location = [patch.lng, patch.lat]; data.lat = patch.lat; data.lng = patch.lng; }
  else if (typeof patch.lat === "number" || typeof patch.lng === "number") {
    const current = await getBarber(id);
    const lat = typeof patch.lat === "number" ? patch.lat : (current?.lat ?? 0);
    const lng = typeof patch.lng === "number" ? patch.lng : (current?.lng ?? 0);
    data.location = lat !== 0 || lng !== 0 ? [lng, lat] : null;
    data.lat = lat; data.lng = lng;
  }
  if (typeof patch.confirm === "boolean") { data.auto_confirm = !patch.confirm; data.confirm = patch.confirm; }
  if (typeof patch.verified === "boolean") data.verified = patch.verified;
  if (typeof patch.featured === "boolean") data.featured = patch.featured;
  if (typeof patch.buffer === "number") {
    const v = Math.min(120, Math.max(0, Math.round(patch.buffer)));
    data.buffer_min = v; data.buffer = v;
  }
  if (typeof patch.step === "number") {
    const v = Math.min(60, Math.max(5, Math.round(patch.step)));
    data.slot_step_min = v; data.step = v;
  }
  if (typeof patch.cutoff === "number") {
    const v = Math.min(1440, Math.max(0, Math.round(patch.cutoff)));
    data.booking_cutoff_min = v; data.cutoff = v;
  }
  if (typeof patch.state === "string") { data.status = patch.state; data.state = patch.state; data.approved = patch.state === "active"; }

  const row = await update(TABLES.barbers, id, data);
  return toBarber(row);
}

export async function countView(id: string): Promise<void> {
  void id;
  // v2 schema does not store view counters.
}

export async function setRating(id: string, rating: number): Promise<void> {
  void id;
  void rating;
  // v2 schema derives rating from published reviews.
}

export function parsedSkills(barber: BarberRow): string[] {
  const fromJson = json<string[] | string>(barber.skills, []);
  if (Array.isArray(fromJson)) return fromJson.map((item) => String(item).trim()).filter(Boolean);
  return barber.skills
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parsedLangs(barber: BarberRow): Locale[] {
  void barber;
  return [];
}

export async function getBarberByUser(userId: string): Promise<Barber | null> {
  return barberForUser(userId);
}
