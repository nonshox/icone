import "server-only";

import { Query } from "node-appwrite";
import { cookies } from "next/headers";
import { cache } from "react";
import { TABLES } from "@/lib/appwrite/db";
import { getCurrentUser } from "@/lib/auth/session";
import { WORKSPACE_COOKIE, pickActiveWorkspace } from "@/lib/workspace";

import { get, list } from "./crud";
import { ensureProfile, getProfile } from "./account";
import { barbersForUser, type BarberRow } from "./professional";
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
  /** The workspace current screens act on (deterministic primary). */
  barber: BarberRow | null;
  /** Every workspace this account is authorized for. */
  workspaces: BarberRow[];
  summary: ActorSummary;
};

/** Resolve the signed-in account and its barber workspaces once per render. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  let profile = await getProfile(user.id);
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

  const workspaces = await barbersForUser(user.id);
  // The route mirrors its workspace key into a cookie; validate it instead of
  // trusting it. An unknown or suspended key falls back to the primary.
  const requested = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  const barber = pickActiveWorkspace(workspaces, requested);

  return {
    userId: user.id,
    profile,
    barber,
    workspaces,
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
    scope.barber && onBarber(actor, scope.barber) && BARBER_CAPABILITIES.includes(capability),
  );
}

export function onBarber(actor: Actor | null, barberId: string): boolean {
  if (!actor) return false;
  if (actor.profile.role === "admin") return true;
  return actor.workspaces.some(
    (workspace) => workspace.id === barberId && workspace.state !== "suspended",
  );
}

/** Professionals this actor may open in the calendar. */
export async function readableBarbers(actor: Actor): Promise<string[]> {
  if (actor.profile.role === "admin") {
    const rows = await list(TABLES.barbers, [Query.equal("status", "active"), Query.limit(100)]);
    return rows.map((row) => row.$id);
  }
  return actor.workspaces
    .filter((workspace) => workspace.state !== "suspended")
    .map((workspace) => workspace.id);
}

export function isAdmin(actor: Actor | null): boolean {
  return actor?.profile.role === "admin";
}

/** Who is this booking for, from the actor's point of view? */
export type BookingAudience = "none" | "owner" | "staff" | "admin";

/**
 * The one rule for reading or changing a booking.
 *
 * A professional is also a customer: being a barber must never remove their
 * rights over a booking they made at another chair, and being the customer of a
 * booking must never grant staff powers. Staff powers therefore require the
 * booking to be on the actor's own chair; otherwise ownership is what counts.
 */
export function bookingAudience(
  actor: Actor | null,
  booking: { user?: string; barber?: string },
): BookingAudience {
  if (!actor) return "none";
  if (actor.profile.role === "admin") return "admin";

  const barberId = booking.barber ?? "";
  if (actor.summary.staff && barberId && onBarber(actor, barberId)) return "staff";

  if (booking.user && booking.user === actor.userId) return "owner";
  return "none";
}
