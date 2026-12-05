import "server-only";

import { cache } from "react";

import { TABLES } from "@/lib/appwrite/db";

import { clean, createOrGet, get, getMany, str, update, type Row } from "./crud";
import { DEFAULT_PREFS, type Locale, type NotificationPrefs, type Profile } from "./types";

const SIZES = { name: 64, phone: 32 };

export function toProfile(row: Row): Profile {
  const locale = str(row.locale, "uz");
  let prefs: Record<string, unknown> = {};
  try { prefs = JSON.parse(typeof row.preferences === "string" ? row.preferences : "{}") as Record<string, unknown>; } catch {}
  const phone = str(row.phone);
  return {
    id: row.$id,
    name: str(row.name, "Member"),
    phone,
    username: str(row.username),
    telegramUsername: str(row.username),
    avatarUrl: "",
    role: str(row.role, "client") as Profile["role"],
    locale: (locale === "ru" || locale === "en" ? locale : "uz") as Locale,
    state: str(row.state, "active") === "suspended" ? "suspended" : "active",
    prefs: {
      booking: row.booking !== false,
      reminder: row.reminder !== false,
      business: row.business !== false,
      phoneVerified: prefs.phoneVerified === true || Boolean(phone),
    },
  };
}

export const getProfile = cache(async (id: string): Promise<Profile | null> => {
  const row = await get(TABLES.users, id);
  return row ? toProfile(row) : null;
});

export async function getProfiles(ids: string[]): Promise<Map<string, Profile>> {
  const rows = await getMany(TABLES.users, ids);
  return new Map(rows.map((row) => [row.$id, toProfile(row)]));
}

export async function ensureProfile(user: {
  $id: string;
  name: string;
  username?: string;
  phone?: string | null;
}): Promise<Profile> {
  const name = clean(user.name, SIZES.name) || "Member";
  const username = clean(user.username ?? "", 64);
  const phone = clean(user.phone ?? "", 32);

  try {
    const row = await createOrGet(TABLES.users, user.$id, {
      name,
      phone,
      username,
      role: "client",
      locale: "uz",
      booking: true,
      reminder: true,
      business: true,
      state: "active",
    });
    const profile = toProfile(row);
    const patch: Record<string, unknown> = {};
    if (username && !profile.username) patch.username = username;
    if (phone && !profile.phone) patch.phone = phone;
    if (Object.keys(patch).length > 0) {
      const updated = await update(TABLES.users, user.$id, patch);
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
  patch: { name?: string; phone?: string; username?: string; telegramUsername?: string; avatarUrl?: string },
): Promise<Profile> {
  const data: Record<string, unknown> = {};
  if (typeof patch.name === "string") data.name = clean(patch.name, SIZES.name);
  if (typeof patch.phone === "string") data.phone = clean(patch.phone, SIZES.phone);
  if (typeof patch.username === "string") data.username = clean(patch.username, 64);
  if (typeof patch.telegramUsername === "string" && !data.username) data.username = clean(patch.telegramUsername, 64);
  const row = await update(TABLES.users, userId, data);
  return toProfile(row);
}

export async function setRole(userId: string, role: "client" | "barber" | "admin"): Promise<void> {
  await update(TABLES.users, userId, { role });
}

export async function setLocale(userId: string, locale: Locale): Promise<Profile> {
  const row = await update(TABLES.users, userId, { locale });
  return toProfile(row);
}

export async function setPrefs(userId: string, prefs: NotificationPrefs): Promise<Profile> {
  const current = await getProfile(userId);
  const merged = { booking: !!prefs.booking, reminder: !!prefs.reminder, business: !!prefs.business, phoneVerified: current?.prefs.phoneVerified === true };
  const row = await update(TABLES.users, userId, {
    booking: merged.booking,
    reminder: merged.reminder,
    business: merged.business,
    preferences: JSON.stringify(merged),
  });
  return toProfile(row);
}

export async function suspendProfile(userId: string, suspended: boolean): Promise<void> {
  await update(TABLES.users, userId, { state: suspended ? "suspended" : "active" });
}

export async function markPhoneVerified(userId: string, phoneNumber: string): Promise<void> {
  const current = await getProfile(userId);
  const prefs = { ...(current ? { booking: current.prefs.booking, reminder: current.prefs.reminder, business: current.prefs.business } : DEFAULT_PREFS), phoneVerified: true };
  await update(TABLES.users, userId, { phone: clean(phoneNumber, SIZES.phone), preferences: JSON.stringify(prefs) });
}
