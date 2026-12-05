import "server-only";

import { cache } from "react";

import { TABLES } from "@/lib/appwrite/db";

import {
  clean,
  createOrGet,
  get,
  getMany,
  json,
  str,
  update,
  type Row,
} from "./crud";
import { DEFAULT_PREFS, type Locale, type NotificationPrefs, type Profile } from "./types";

const SIZES = { name: 64, phone: 32 };

export function toProfile(row: Row): Profile {
  const locale = str(row.locale, "uz");
  return {
    id: row.$id,
    name: str(row.name, "Member"),
    phone: str(row.phone),
    username: str(row.username),
    role: str(row.role, "client") as Profile["role"],
    locale: (locale === "ru" || locale === "en" ? locale : "uz") as Locale,
    plan: str(row.plan, "free"),
    state: str(row.state, "active") === "suspended" ? "suspended" : "active",
    prefs: { ...DEFAULT_PREFS, ...json<Partial<NotificationPrefs>>(row.prefs, {}) },
  };
}

export const getProfile = cache(async (id: string): Promise<Profile | null> => {
  const row = await get(TABLES.users, id);
  return row ? toProfile(row) : null;
});

/** Resolve many profiles in one request, keyed by id. */
export async function getProfiles(ids: string[]): Promise<Map<string, Profile>> {
  const rows = await getMany(TABLES.users, ids);
  return new Map(rows.map((row) => [row.$id, toProfile(row)]));
}

/**
 * Create the profile row on first sign-in. Safe to call repeatedly: two
 * parallel requests race on the primary key and the loser reads the winner.
 */
export async function ensureProfile(user: {
  $id: string;
  name: string;
  username?: string;
}): Promise<Profile> {
  const name = clean(user.name, SIZES.name) || "Member";
  const username = clean(user.username ?? "", 64);

  try {
    const row = await createOrGet(
      TABLES.users,
      user.$id,
      {
        name,
        phone: "",
        username,
        role: "client",
        locale: "uz",
        prefs: "",
        plan: "free",
        state: "active",
      },
    );
    const profile = toProfile(row);
    if (username && !profile.username) {
      const updated = await update(TABLES.users, user.$id, { username });
      return toProfile(updated);
    }
    return profile;
  } catch (error) {
    const existing = await getProfile(user.$id);
    if (existing) return existing;
    throw error;
  }
}

export async function updateProfile(
  userId: string,
  patch: {
    name?: string;
    phone?: string;
    username?: string;
  },
): Promise<Profile> {
  const data: Record<string, unknown> = {};
  if (typeof patch.name === "string") data.name = clean(patch.name, SIZES.name);
  if (typeof patch.phone === "string") data.phone = clean(patch.phone, SIZES.phone);
  if (typeof patch.username === "string") data.username = clean(patch.username, 64);

  const row = await update(TABLES.users, userId, data);
  return toProfile(row);
}

/** Promote an account when it becomes a professional. Customer pages stay open. */
export async function setRole(
  userId: string,
  role: "client" | "barber" | "admin",
): Promise<void> {
  await update(TABLES.users, userId, { role });
}

export async function setLocale(
  userId: string,
  locale: Locale,
): Promise<Profile> {
  const row = await update(TABLES.users, userId, { locale });
  return toProfile(row);
}

export async function setPrefs(
  userId: string,
  prefs: NotificationPrefs,
): Promise<Profile> {
  const normalized: NotificationPrefs = {
    booking: !!prefs.booking,
    reminder: !!prefs.reminder,
    waitlist: !!prefs.waitlist,
    business: !!prefs.business,
  };
  const row = await update(TABLES.users, userId, {
    prefs: JSON.stringify(normalized),
  });
  return toProfile(row);
}

export async function suspendProfile(userId: string, suspended: boolean): Promise<void> {
  await update(TABLES.users, userId, { state: suspended ? "suspended" : "active" });
}


