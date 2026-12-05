import "server-only";

import { Query } from "node-appwrite";
import { cache } from "react";
import { TABLES } from "@/lib/appwrite/db";
import { getCurrentUser } from "@/lib/auth/session";

import { get, list } from "./crud";
import { ensureProfile, getProfile } from "./account";
import { toBarber, type BarberRow } from "./professional";
import type { Profile } from "./types";

export const CAPABILITIES = [
  "calendar.read",
  "calendar.write",
  "appointment.create",
  "appointment.manage",
  "service.read",
  "service.write",
  "customer.read",
  "customer.write",
  "analytics.read",
  "settings.profile",
  "portfolio.write",
  "schedule.write",
  "export",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

const BARBER_CAPABILITIES: readonly Capability[] = CAPABILITIES;

export type ActorSummary = {
  /** True when the account has an approved barber workspace. */
  professional: boolean;
  /** Kept for compatibility; same as professional in solo-barber mode. */
  staff: boolean;
};

export type Actor = {
  userId: string;
  profile: Profile;
  barber: BarberRow | null;
  summary: ActorSummary;
};

/** Resolve the signed-in account and its solo barber profile once per render. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  let profile = await getProfile(user.id);
  const row = await get(TABLES.barbers, user.id);
  if (!profile) {
    profile = await ensureProfile({ $id: user.id, name: String(user.name ?? "Member"), phone: String(user.phone ?? "") });
  } else if (profile.role !== "admin") {
    // Repair: if v2 profile was auto-created as client before migration, preserve legacy admin role.
    try {
      const legacy = await get("users", user.id);
      const legacyRole = typeof legacy?.role === "string" ? legacy.role : "";
      if (legacyRole === "admin") {
        const { update } = await import("./crud");
        await update(TABLES.users, user.id, { role: "admin" });
        profile = { ...profile, role: "admin" };
      }
    } catch {}
  }
  if (profile.state === "suspended") return null;

  const barber = row ? toBarber(row) : null;

  return {
    userId: user.id,
    profile,
    barber,
    summary: {
      professional: barber !== null,
      staff: barber !== null,
    },
  };
});

export type Scope = {
  barber?: string;
};

export function can(actor: Actor | null, capability: Capability, scope: Scope = {}): boolean {
  if (!actor) return false;
  if (actor.profile.role === "admin") return true;
  return Boolean(
    scope.barber && actor.barber?.id === scope.barber && BARBER_CAPABILITIES.includes(capability),
  );
}

export function onBarber(actor: Actor | null, barberId: string): boolean {
  if (!actor) return false;
  if (actor.profile.role === "admin") return true;
  return actor.barber?.id === barberId;
}

/** Professionals this actor may open in the calendar. */
export async function readableBarbers(actor: Actor): Promise<string[]> {
  if (actor.profile.role === "admin") {
    const rows = await list(TABLES.barbers, [Query.equal("status", "active"), Query.limit(100)]);
    return rows.map(toBarber).map((barber) => barber.id);
  }
  return actor.barber ? [actor.barber.id] : [];
}

export function isAdmin(actor: Actor | null): boolean {
  return actor?.profile.role === "admin";
}
