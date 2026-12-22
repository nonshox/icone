import "server-only";

import { ID, Query } from "node-appwrite";
import { cache } from "react";

import { TABLES } from "@/lib/appwrite/db";

import { bool, clean, count, create, get, getMany, list, num, str, update, type Row } from "./crud";
import { getProfile } from "./account";
import { bookingOwnerQuery } from "./booking-record";
import { placeNames } from "./directory";
import { today } from "./time";
import { HOLDING_STATUS_VALUES, type Barber, type ProState } from "./types";

export type BarberRow = Barber;

const SIZES = {
  // Match the deployed string sizes: longer values make Appwrite reject the
  // whole write, so the domain clamp is the last line of defence.
  name: 64,
  title: 64,
  slug: 64,
  bio: 1024,
  photo: 512,
  entrance: 160,
  placeId: 64,
  skills: 48,
  phone: 32,
  social: 256,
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
  if (Array.isArray(value))
    return value
      .map((v) => String(v).trim())
      .filter(Boolean)
      .join(", ");
  return str(value);
}

/** Whole years of experience derived from a stored `YYYY-MM` start. */
export function yearsSince(started: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(started.trim());
  if (!match) return 0;
  const now = new Date();
  const months =
    (now.getUTCFullYear() - Number(match[1])) * 12 + (now.getUTCMonth() + 1 - Number(match[2]));
  return Math.max(0, Math.floor(months / 12));
}

export function toBarber(row: Row): BarberRow {
  // `state` is canonical; `status` is the retired duplicate kept only for rows
  // written before the cleanup.
  const status = str(row.state) || str(row.status) || "pending";
  const state = (status === "active" || status === "suspended" ? status : "pending") as ProState;
  const { lat, lng } = toPoint(row);
  const placeId = str(row.placeId);
  const place = placeNames(placeId);
  const started = str(row.started);
  return {
    id: row.$id,
    // The workspace id is the document id; the owner is `user`. Legacy rows
    // have no user attribute at all and are implicitly owned by their id. An
    // explicit empty string means "unlinked" (the admin detach operation).
    user: row.user === undefined || row.user === null ? row.$id : str(row.user),
    name: str(row.name),
    title: str(row.title),
    slug: str(row.slug),
    bio: str(row.bio),
    photo: str(row.photo),
    photoId: str(row.photo),
    // Stored snapshot when the schema has one; discovery/profile replace it
    // with the live average of published reviews.
    rating: Math.min(5, Math.max(0, num(row.rating))),
    state,
    verified: bool(row.verified),
    approved: state === "active",
    featured: bool(row.featured),
    placeId,
    // The bundled place directory is the display source, but legacy rows may
    // only have the stored name columns (or a place id from a dynamic row).
    region: place.region || str(row.region),
    city: place.city || str(row.city) || place.region,
    district: place.district || str(row.district),
    entrance: str(row.entrance),
    lat,
    lng,
    started,
    years: num(row.years) || yearsSince(started),
    skills: toSkills(row.skills),
    phone: str(row.phone),
    telegram: str(row.telegram),
    showPhone: row.showPhone !== false,
    showTelegram: row.showTelegram !== false,
    social: str(row.social),
    policy: str(row.policy),
    // A barber confirms new requests unless auto-confirm was explicitly
    // enabled: a missing attribute must never silently confirm bookings.
    confirm: bool(row.confirm, true),
    buffer: num(row.buffer, 0),
    // Clamp on read too: a legacy negative/fractional step would hang or
    // produce invalid starts in slotsOf().
    step: Math.min(60, Math.max(5, Math.round(num(row.step, 15) || 15))),
    cutoff: num(row.cutoff, 120),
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
  return (await barbersForUser(userId))[0] ?? null;
});

/**
 * Every workspace the account is attached to.
 *
 * `barbers.user` is the ownership link; a legacy row without that attribute is
 * owned by its document id. A row with an explicit empty `user` is unlinked and
 * belongs to nobody. A user may own more than one workspace, so callers must
 * not assume a single row.
 */
export async function barbersForUser(userId: string): Promise<BarberRow[]> {
  if (!userId) return [];

  // One query matches the explicit owner link and the legacy row whose id is
  // the user id; the legacy row is kept only when it has no `user` attribute.
  const rows = await list(TABLES.barbers, [
    Query.or([Query.equal("user", userId), Query.equal("$id", userId)]),
    Query.orderAsc("$createdAt"),
    Query.limit(20),
  ]);

  const unique = new Map<string, BarberRow>();
  for (const row of rows) {
    const legacy = row.$id === userId && (row.user === undefined || row.user === null);
    if (row.$id !== userId || legacy || row.user === userId) {
      unique.set(row.$id, toBarber(row));
    }
  }
  return [...unique.values()].sort((a, b) => {
    // The legacy primary workspace (id === userId) stays first for the current
    // single-workspace UI; the switcher can choose another later.
    const primary = Number(b.id === userId) - Number(a.id === userId);
    if (primary !== 0) return primary;
    return Number(a.state === "suspended") - Number(b.state === "suspended");
  });
}

export async function listBarbers(queries: string[] = [], limit = 100): Promise<BarberRow[]> {
  const rows = await list(TABLES.barbers, [...queries, Query.limit(Math.max(limit, 100))]);
  return rows.map(toBarber).filter(isBookable).slice(0, limit);
}

/* ------------------------------------------------------------------ writes */

export type BarberSeed = Partial<Barber> & { user: string };

/** Lowercase ASCII slug. Never derived from ids, phones or other private data. */
function slugify(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[ʻʼ’‘`´'"]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64)
      .replace(/-+$/g, "") || "barber"
  );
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

/**
 * Give a legacy row its permanent public slug.
 *
 * Slugs are never rewritten afterwards: changing one would break every shared
 * link. The candidate is verified after the write because two first reads can
 * race on the same free name; the loser retries with a suffix derived from its
 * own workspace id, so a canonical URL can never point at another barber.
 */
export async function ensureBarberSlug(
  barber: Pick<BarberRow, "id" | "name" | "slug">,
): Promise<string> {
  const current = (barber.slug ?? "").trim();
  if (current) return current;

  const root = slugify(barber.name || "barber");
  const suffix = barber.id.replace(/[^a-z0-9]/gi, "").slice(-6).toLowerCase() || "2";
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const slug = await uniqueSlug(attempt === 0 ? root : `${root}-${suffix}`, barber.id);
    await update(TABLES.barbers, barber.id, { slug });
    const rows = await list(TABLES.barbers, [
      Query.equal("slug", slug),
      Query.orderAsc("$createdAt"),
      Query.limit(1),
    ]);
    if (!rows[0] || rows[0].$id === barber.id) return slug;
  }
  const fallback = `${root}-${suffix}`;
  await update(TABLES.barbers, barber.id, { slug: fallback });
  return fallback;
}

function skillsArray(value: unknown): string[] {
  if (Array.isArray(value))
    return value
      .map((v) => String(v).trim())
      .filter(Boolean)
      .slice(0, 20);
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export async function createBarber(data: BarberSeed): Promise<BarberRow> {
  const name = clean(data.name, SIZES.name) || "Barber";
  const slug = await uniqueSlug(clean(data.slug, SIZES.slug) || name);
  const lat = typeof data.lat === "number" ? data.lat : 0;
  const lng = typeof data.lng === "number" ? data.lng : 0;
  // Keep the legacy `$id === user id` for the first workspace, but never block
  // a second workspace for the same account.
  const preferredId =
    data.user && !(await get(TABLES.barbers, data.user)) ? data.user : ID.unique();
  const row = await create(
    TABLES.barbers,
    {
      user: data.user,
      name,
      slug,
      title: clean(data.title, SIZES.title),
      bio: clean(data.bio, SIZES.bio),
      photo: clean(data.photo ?? data.photoId, SIZES.photo) || "",
      phone: clean(data.phone, SIZES.phone),
      telegram: clean(data.telegram, 64).replace(/^@/, ""),
      social: clean(data.social, SIZES.social),
      placeId: clean(data.placeId, SIZES.placeId),
      location: lat !== 0 || lng !== 0 ? [lng, lat] : null,
      skills: typeof data.skills === "string" ? data.skills : skillsArray(data.skills).join(", "),
      policy: clean(data.policy, SIZES.policy),
      entrance: clean(data.entrance, SIZES.entrance),
      timezone: "Asia/Tashkent",
      state: data.state === "active" ? "active" : "pending",
      featured: !!data.featured,
      // New workspaces start by confirming requests; auto-confirm is opt-in.
      confirm: data.confirm !== false,
      step: Math.min(60, Math.max(5, Math.round(data.step ?? 15))),
      buffer: Math.min(120, Math.max(0, Math.round(data.buffer ?? 0))),
      cutoff: Math.min(1440, Math.max(0, Math.round(data.cutoff ?? 120))),
      showPhone: data.showPhone !== false,
      showTelegram: data.showTelegram !== false,
      verified: !!data.verified,
    },
    preferredId,
  );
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
  if (typeof patch.photo === "string") {
    const p = clean(patch.photo, SIZES.photo);
    data.photo = p;
  }
  setText("entrance", "entrance", SIZES.entrance);
  setText("placeId", "placeId", SIZES.placeId);
  setText("phone", "phone", SIZES.phone);
  if (typeof patch.social === "string") {
    const v = clean(patch.social, SIZES.social);
    data.social = v;
  }
  setText("policy", "policy", SIZES.policy);
  if (typeof patch.started === "string") {
    data.started = clean(patch.started, 7);
  }

  if (typeof patch.slug === "string") {
    data.slug = await uniqueSlug(clean(patch.slug, SIZES.slug) || "barber", id);
  }
  if (typeof patch.telegram === "string") {
    const v = clean(patch.telegram, 64).replace(/^@/, "");
    data.telegram = v;
  }
  if (typeof patch.showPhone === "boolean") {
    data.showPhone = patch.showPhone;
  }
  if (typeof patch.showTelegram === "boolean") {
    data.showTelegram = patch.showTelegram;
  }
  if (typeof patch.skills === "string") {
    data.skills = patch.skills;
  }
  if (typeof patch.lat === "number" && typeof patch.lng === "number") {
    data.location = patch.lat !== 0 || patch.lng !== 0 ? [patch.lng, patch.lat] : null;
  } else if (typeof patch.lat === "number" || typeof patch.lng === "number") {
    const current = await getBarber(id);
    const lat = typeof patch.lat === "number" ? patch.lat : (current?.lat ?? 0);
    const lng = typeof patch.lng === "number" ? patch.lng : (current?.lng ?? 0);
    data.location = lat !== 0 || lng !== 0 ? [lng, lat] : null;
  }
  if (typeof patch.confirm === "boolean") {
    data.confirm = patch.confirm;
  }
  if (typeof patch.verified === "boolean") data.verified = patch.verified;
  if (typeof patch.featured === "boolean") data.featured = patch.featured;
  if (typeof patch.buffer === "number") {
    const v = Math.min(120, Math.max(0, Math.round(patch.buffer)));
    data.buffer = v;
  }
  if (typeof patch.step === "number") {
    const v = Math.min(60, Math.max(5, Math.round(patch.step)));
    data.step = v;
  }
  if (typeof patch.cutoff === "number") {
    const v = Math.min(1440, Math.max(0, Math.round(patch.cutoff)));
    data.cutoff = v;
  }
  if (typeof patch.state === "string") data.state = patch.state;

  if (Object.keys(data).length === 0) {
    const current = await getBarber(id);
    if (!current) throw new Error("no_barber");
    return current;
  }

  const row = await update(TABLES.barbers, id, data);
  return toBarber(row);
}

export type WorkspaceOwnerResult =
  | { ok: true; barber: BarberRow }
  | {
      ok: false;
      code: "no_user" | "no_barber" | "suspended" | "reassign_required";
      message: string;
    };

/**
 * Attach a workspace to an account. Admin-only at the route layer.
 *
 * Never changes the workspace document id: bookings, reviews and the portfolio
 * reference it. A workspace that already belongs to somebody else needs an
 * explicit `reassign`, so a slip in the admin UI cannot silently transfer a
 * chair and its history.
 */
export async function linkBarberOwner(input: {
  barber: string;
  user: string;
  reassign?: boolean;
}): Promise<WorkspaceOwnerResult> {
  const barber = await getBarber(input.barber);
  if (!barber) {
    return { ok: false, code: "no_barber", message: "That workspace does not exist." };
  }

  const account = await getProfile(input.user);
  if (!account) {
    return { ok: false, code: "no_user", message: "That account does not exist." };
  }
  if (account.state === "suspended" || barber.state === "suspended") {
    return {
      ok: false,
      code: "suspended",
      message: "Reactivate the account and the workspace before linking them.",
    };
  }

  if (barber.user === input.user) {
    const row = await get(TABLES.barbers, barber.id);
    // Backfill an explicit link on a legacy row owned implicitly by its id.
    if (row && (row.user === undefined || row.user === null)) {
      await update(TABLES.barbers, barber.id, { user: input.user });
    }
    return { ok: true, barber };
  }

  if (barber.user && !input.reassign) {
    return {
      ok: false,
      code: "reassign_required",
      message: "This workspace already belongs to another account. Confirm the transfer first.",
    };
  }

  const row = await update(TABLES.barbers, barber.id, { user: input.user });
  return { ok: true, barber: toBarber(row) };
}

export type WorkspaceUnlinkResult =
  | { ok: true; barber: BarberRow }
  | {
      ok: false;
      code: "no_barber" | "future_bookings";
      message: string;
      futureBookings?: number;
    };

/**
 * Detach a workspace from its account without deleting anything.
 *
 * Refused while the chair still holds upcoming appointments: they would become
 * unreachable for the professional. Transfer the chair or cancel the visits
 * first. Historical bookings, reviews and the portfolio stay attached to the
 * workspace id.
 */
export async function unlinkBarberOwner(barberId: string): Promise<WorkspaceUnlinkResult> {
  const barber = await getBarber(barberId);
  if (!barber) {
    return { ok: false, code: "no_barber", message: "That workspace does not exist." };
  }

  if (barber.user === "") return { ok: true, barber }; // already unlinked

  const upcoming = await count(TABLES.bookings, [
    bookingOwnerQuery(barberId),
    Query.greaterThanEqual("date", today()),
    Query.equal("status", [...HOLDING_STATUS_VALUES]),
  ]);
  if (upcoming > 0) {
    return {
      ok: false,
      code: "future_bookings",
      message: `This workspace still has ${upcoming} upcoming booking(s). Transfer it or cancel them first.`,
      futureBookings: upcoming,
    };
  }

  const row = await update(TABLES.barbers, barberId, { user: "" });
  return { ok: true, barber: toBarber(row) };
}
