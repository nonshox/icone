import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { count as countRows, create, get, list, str, update } from "./crud";
import { notify } from "./notify";
import { barbersForUser, getBarber, toBarber, updateBarber } from "./professional";
import { setReviewState, refreshBarberRating } from "./review";
import { shopClock } from "./time";

/**
 * Platform administration.
 *
 * Every function here assumes the caller has already been checked as a
 * platform admin by `requireAdmin()`.
 */

/* ------------------------------------------------------------ settings */

export type PlatformSettings = {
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

  return next;
}

/* ------------------------------------------------------------ overview */

export type AdminOverview = {
  users: number;
  barbers: number;
  bookings: number;
  todayBookings: number;
  reviews: number;
  flaggedReviews: number;
};

export async function overview(): Promise<AdminOverview> {
  const clock = shopClock();

  const [users, barbers, bookings, today, reviews, flagged] = await Promise.all([
    count(TABLES.users, []),
    count(TABLES.barbers, []),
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
  const limit = Math.min(200, filter.limit ?? 100);
  const needle = (filter.q ?? "").trim().toLowerCase();
  const page = 100;
  const out: AdminUser[] = [];

  // Without a query one page is enough. With a query, page until enough
  // matches are found instead of silently searching only the first 100.
  for (let offset = 0; offset < 2000 && out.length < limit; offset += page) {
    const rows = await list(TABLES.users, [
      ...(filter.state ? [Query.equal("state", filter.state)] : []),
      Query.select(["$id", "name", "phone", "role", "state", "locale"]),
      Query.orderDesc("$createdAt"),
      Query.limit(page),
      Query.offset(offset),
    ]);

    for (const row of rows) {
      const state = str(row.state, "active");
      const user: AdminUser = {
        id: row.$id,
        name: str(row.name),
        phone: str(row.phone),
        role: str(row.role, "client"),
        state: state === "suspended" ? "suspended" : "active",
        locale: str(row.locale, "uz"),
        created: row.$createdAt,
      };
      if (
        needle &&
        !user.name.toLowerCase().includes(needle) &&
        !user.phone.includes(needle) &&
        !user.id.toLowerCase().includes(needle)
      ) {
        continue;
      }
      out.push(user);
      if (out.length >= limit) break;
    }

    if (rows.length < page || (!needle && !filter.state)) break;
  }

  return out;
}

/** Suspend or restore an account everywhere it can act. */
export async function setUserState(userId: string, state: "active" | "suspended"): Promise<void> {
  await update(TABLES.users, userId, { state });

  const workspaces = await barbersForUser(userId);
  await Promise.all(
    workspaces.map((workspace) => {
      if (state === "suspended") return updateBarber(workspace.id, { state: "suspended" });
      // Restore only what suspension took: a pending or draft workspace must
      // not become active (and publicly bookable) because its owner returns.
      if (workspace.state === "suspended") return updateBarber(workspace.id, { state: "active" });
      return Promise.resolve();
    }),
  );

  await notify({
    userId,
    key: state === "suspended" ? "account.suspended" : "account.restored",
    link: state === "suspended" ? "/support" : "/account",
    force: true,
  }).catch((error) => console.error("[admin] account state notice failed", error));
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

  const professionals = rows.map((row) => {
    const barber = toBarber(row);
    return {
      id: barber.id,
      name: barber.name,
      user: barber.user,
      city: barber.city,
      district: barber.district,
      rating: barber.rating,
      verified: barber.verified,
      state: barber.state,
      active: barber.state === "active",
      created: row.$createdAt,
    };
  });

  // Both filters combine; checking one used to ignore the other.
  const needle = (filter.q ?? "").toLowerCase();
  return professionals.filter(
    (row) =>
      (typeof filter.verified !== "boolean" || row.verified === filter.verified) &&
      (!needle || String(row.name).toLowerCase().includes(needle)),
  );
}

export async function verifyProfessional(barberId: string, verified: boolean): Promise<void> {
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
}

/* ------------------------------------------------- moderation shortcuts */

/** Hide or restore a review as part of moderation. */
export async function moderateReview(
  id: string,
  state: "published" | "hidden" | "pending",
): Promise<void> {
  const review = await setReviewState(id, state);
  await refreshBarberRating(review.barber);
}
