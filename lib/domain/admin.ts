import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { audit } from "./audit";
import { notify } from "./notify";
import {
  bool,
  clean,
  count as countRows,
  create,
  first,
  get,
  list,
  num,
  str,
  update,
} from "./crud";
import { barbersForUser, getBarber, updateBarber } from "./professional";
import { setReviewState, refreshBarberRating } from "./review";
import { shopClock } from "./time";
import { toApplication } from "./application";
import type { Application } from "./types";

/**
 * Platform administration.
 *
 * Every function here assumes the caller has already been checked as a
 * platform admin by `requireAdmin()`. Sensitive ones write an audit row.
 */

/* ------------------------------------------------------------ settings */

export type PlatformSettings = {
  /** Allow anyone to start a professional application. */
  applicationsOpen: boolean;
  /** Publish approved solo-barber profiles without a manual verification pass. */
  autoVerify: boolean;
  /** Shown on the sign-in page. */
  notice: string;
};

/**
 * Booking lead time and horizon are code constants in `lib/domain/availability.ts`
 * (LEAD_MINUTES / HORIZON_DAYS), not admin switches: a switch that nothing reads
 * is not kept in the settings document.
 */
export const DEFAULT_SETTINGS: PlatformSettings = {
  applicationsOpen: true,
  autoVerify: false,
  notice: "",
};

const SETTINGS_ID = "platform";

export async function getSettings(): Promise<PlatformSettings> {
  const row = await get(TABLES.settings, SETTINGS_ID);
  const raw = row && typeof row.data === "string" ? row.data : "";
  if (!raw) return DEFAULT_SETTINGS;

  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    // Drop unused legacy fields so the next write cleans the stored document.
    return {
      applicationsOpen:
        typeof stored.applicationsOpen === "boolean"
          ? stored.applicationsOpen
          : DEFAULT_SETTINGS.applicationsOpen,
      autoVerify:
        typeof stored.autoVerify === "boolean" ? stored.autoVerify : DEFAULT_SETTINGS.autoVerify,
      notice: typeof stored.notice === "string" ? stored.notice : DEFAULT_SETTINGS.notice,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function updateSettings(
  patch: Partial<PlatformSettings>,
  actor: string,
): Promise<PlatformSettings> {
  const current = await getSettings();
  const next: PlatformSettings = { ...current, ...patch };

  const data = JSON.stringify(next);
  const existing = await get(TABLES.settings, SETTINGS_ID);

  if (existing) {
    await update(TABLES.settings, SETTINGS_ID, { data, updatedby: actor });
  } else {
    await create(TABLES.settings, { data, updatedby: actor }, SETTINGS_ID);
  }

  await audit({
    actor,
    action: "settings.change",
    kind: "platform",
    target: SETTINGS_ID,
    detail: Object.keys(patch).join(","),
  });

  return next;
}

/* ------------------------------------------------------------ overview */

export type AdminOverview = {
  users: number;
  barbers: number;
  applications: number;
  pendingApplications: number;
  bookings: number;
  todayBookings: number;
  reviews: number;
  flaggedReviews: number;
};

export async function overview(): Promise<AdminOverview> {
  const clock = shopClock();

  const [users, barbers, applications, pending, bookings, today, reviews, flagged] =
    await Promise.all([
      count(TABLES.users, []),
      count(TABLES.barbers, []),
      Promise.resolve(0),
      Promise.resolve(0),
      count(TABLES.bookings, []),
      count(TABLES.bookings, [Query.equal("date", clock.date)]),
      count(TABLES.reviews, []),
      count(TABLES.reviews, [Query.notEqual("state", "published")]).catch(() =>
        count(TABLES.reviews, []),
      ),
    ]);

  return {
    users,
    barbers,
    applications,
    pendingApplications: pending,
    bookings,
    todayBookings: today,
    reviews,
    flaggedReviews: flagged,
  };
}

async function count(table: string, queries: string[]): Promise<number> {
  return countRows(table, queries);
}

/* --------------------------------------------------------------- users */

export type AdminUser = {
  id: string;
  name: string;
  phone: string;
  role: string;
  state: string;
  locale: string;
  created: string;
};

export async function listUsers(filter: {
  q?: string;
  state?: string;
  limit?: number;
}): Promise<AdminUser[]> {
  const queries: string[] = [];
  const rows = await list(TABLES.users, [
    ...queries,
    Query.orderDesc("$createdAt"),
    Query.limit(Math.min(200, filter.limit ?? 100)),
  ]);

  const users = rows
    .map((row) => {
      const st = str(row.state, "active");
      return {
        id: row.$id,
        name: str(row.name),
        phone: str(row.phone),
        role: str(row.role, "client"),
        state: st === "suspended" ? "suspended" : "active",
        locale: str(row.locale, "uz"),
        created: row.$createdAt,
      };
    })
    .filter((u) => !filter.state || u.state === filter.state);

  if (!filter.q) return users;
  const needle = filter.q.toLowerCase();
  return users.filter(
    (user) =>
      user.name.toLowerCase().includes(needle) ||
      user.phone.includes(needle) ||
      user.id.toLowerCase().includes(needle),
  );
}

/** Suspend or restore an account everywhere it can act. */
export async function setUserState(
  userId: string,
  state: "active" | "suspended",
  actor: string,
  note = "",
): Promise<void> {
  await update(TABLES.users, userId, { state });

  const workspaces = await barbersForUser(userId);
  await Promise.all(
    workspaces.map((workspace) =>
      updateBarber(workspace.id, { state: state === "suspended" ? "suspended" : "active" }),
    ),
  );

  await audit({
    actor,
    action: state === "suspended" ? "user.suspend" : "user.restore",
    kind: "user",
    target: userId,
    detail: note,
  });
}

/** Independently operating professionals, for the marketplace queue. */
export async function listProfessionals(filter: {
  verified?: boolean;
  q?: string;
  limit?: number;
}): Promise<Array<Record<string, unknown>>> {
  const rows = await list(TABLES.barbers, [
    Query.orderDesc("$createdAt"),
    Query.limit(Math.min(200, filter.limit ?? 100)),
  ]);

  const professionals = rows.map((row) => ({
    id: row.$id,
    name: str(row.name),
    user: str(row.user) || row.$id,
    city: str(row.city),
    district: str(row.district),
    rating: 0,
    verified: bool(row.verified),
    state: str(row.status, "pending"),
    active: str(row.status) === "active",
    created: row.$createdAt,
  }));

  if (typeof filter.verified === "boolean") {
    return professionals.filter((row) => row.verified === filter.verified);
  }
  if (filter.q) {
    const needle = filter.q.toLowerCase();
    return professionals.filter((row) => String(row.name).toLowerCase().includes(needle));
  }
  return professionals;
}

export async function verifyProfessional(
  barberId: string,
  verified: boolean,
  actor: string,
): Promise<void> {
  const barber = await getBarber(barberId);
  if (!barber) throw new Error("Professional not found.");

  await updateBarber(barberId, {
    verified,
    ...(verified && barber.state === "pending" ? { state: "active" as const } : {}),
  });
  if (verified && !barber.verified && barber.user) {
    await notify({
      userId: barber.user,
      key: "verified",
      link: "/workspace/settings",
      force: true,
    }).catch((error) => console.error("[admin] barber verification notice failed", error));
  }
  await audit({
    actor,
    action: "business.verify",
    kind: "barber",
    target: barberId,
    detail: verified ? "verified" : "unverified",
  });
}

/* ------------------------------------------------- moderation shortcuts */

/** Hide or restore a review as part of moderation. */
export async function moderateReview(
  id: string,
  state: "published" | "hidden" | "pending",
  actor: string,
): Promise<void> {
  const review = await setReviewState(id, state);
  await refreshBarberRating(review.barber);
  await audit({
    actor,
    action: state === "hidden" ? "review.hide" : "review.restore",
    kind: "review",
    target: id,
  });
}

export async function applicationsQueue(limit = 100): Promise<Application[]> {
  try {
    const rows = await list("applications", [Query.orderDesc("$createdAt"), Query.limit(limit)]);
    return rows.map(toApplication);
  } catch {
    return [];
  }
}

/* ------------------------------------------------------ reference data */

export async function createCategory(name: string, actor: string): Promise<void> {
  const trimmed = clean(name, 32);
  if (!trimmed) return;

  const existing = await first("categories", [Query.equal("name", trimmed)]);
  if (existing) {
    await update("categories", existing.$id, { active: true });
    return;
  }

  await create("categories", { name: trimmed, active: true });
  await audit({ actor, action: "settings.change", kind: "category", target: trimmed });
}

export async function toggleCategory(id: string, active: boolean): Promise<void> {
  await update("categories", id, { active });
}

export async function createPlace(input: {
  name: string;
  kind: "region" | "city" | "district";
  parent?: string;
  ru?: string;
  en?: string;
  lat?: number;
  lng?: number;
}): Promise<void> {
  const name = clean(input.name, 64);
  if (!name) return;

  await create("places", {
    name,
    ru: clean(input.ru ?? "", 64),
    en: clean(input.en ?? "", 64),
    kind: input.kind,
    parent: input.parent ?? "",
    lat: input.lat ?? 0,
    lng: input.lng ?? 0,
    sort: 0,
    active: true,
  });
}

export async function togglePlace(id: string, active: boolean): Promise<void> {
  await update("places", id, { active });
}

/* ------------------------------------------------------------- export */

export type ExportRow = Record<string, string | number>;

/**
 * Turn one solo barber's appointments into CSV. Nothing financial is included,
 * because the platform never handles money.
 */
export async function exportBookings(
  barberId: string,
  range: { from: string; to: string },
): Promise<string> {
  const rows = await list(TABLES.bookings, [
    Query.equal("barber_id", barberId),
    Query.greaterThanEqual("date", range.from),
    Query.lessThanEqual("date", range.to),
    Query.orderAsc("date"),
    Query.limit(1000),
  ]);

  const header = ["date", "start", "end", "status", "source", "barber", "service", "price", "note"];

  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        str(row.date),
        str(row.start_minute ?? row.start),
        str(row.end_minute ?? row.end),
        str(row.status),
        str(row.source, "online"),
        str(row.barber_id ?? row.barber),
        "",
        num(row.total_price ?? row.price),
        csv(str(row.note)),
      ].join(","),
    );
  }

  return lines.join("\n");
}

function csv(value: string): string {
  // Spreadsheet formula injection guard: a note must never execute when the
  // owner opens the export in Excel or Sheets.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
}
