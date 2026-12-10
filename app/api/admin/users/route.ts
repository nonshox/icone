import "server-only";

import { Query } from "node-appwrite";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { listUsers, setUserState } from "@/lib/domain/admin";
import { audit } from "@/lib/domain/audit";
import { list, update } from "@/lib/domain/crud";
import { linkBarberOwner, unlinkBarberOwner } from "@/lib/domain/professional";
import { withBookingLeases } from "@/lib/domain/booking-lock";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const userId = z.string().trim().min(1, "Pick a member.").max(36);

/** One operation per request: role, chair link, or account status. */
const patchSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== "object") return value;
    return {
      ...(value as Record<string, unknown>),
      op: "role" in value ? "role" : "barber" in value ? "barber" : "status",
    };
  },
  z.discriminatedUnion("op", [
    z
      .object({
        op: z.literal("role"),
        userId,
        role: z.enum(["client", "barber", "admin"]),
      })
      .strict(),
    z.object({ op: z.literal("barber"), userId, barber: z.string().trim().max(36), reassign: z.boolean().optional() }).strict(),
    z.object({ op: z.literal("status"), userId, active: z.boolean() }).strict(),
  ]),
);

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

/** GET /api/admin/users — accounts with their role and state. */
export async function GET(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const params = request.nextUrl.searchParams;
  const parsed = z
    .object({
      q: z.string().trim().max(64).optional(),
      state: z.string().trim().max(24).optional(),
      limit: z.coerce.number().int().min(1).max(200).optional(),
    })
    .safeParse({
      q: params.get("q") ?? undefined,
      state: params.get("state") ?? undefined,
      limit: params.get("limit") ?? undefined,
    });
  if (!parsed.success) {
    return apiError("Check the member filters.", 400, "invalid_filter");
  }

  try {
    const users = await listUsers(parsed.data);
    return apiOk({
      users: users.map((user) => ({
        ...user,
        // Kept for the older table that reads `status` as a boolean.
        status: user.state === "active",
      })),
    });
  } catch (error) {
    console.error("[admin] users list failed", error);
    return apiError("Could not load members.", 502, "users_failed");
  }
}

/** PATCH /api/admin/users — change a role, chair link or account state. */
export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const limit = await rateLimit(`admin:users:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(firstIssue(parsed.error, "Check the member details."), 400, "invalid_user");
  }

  try {
    const data = parsed.data;

    if (data.op === "role") {
      if (data.userId === guard.actor.userId) {
        return apiError("You cannot change your own role.", 400, "self_role");
      }
      if (data.role !== "admin") {
        const admins = await list(TABLES.users, [Query.equal("role", "admin"), Query.limit(2)]);
        if (admins.length <= 1) {
          return apiError("At least one admin must remain.", 400, "last_admin");
        }
      }
      await update(TABLES.users, data.userId, { role: data.role });
      await audit({
        actor: guard.actor.userId,
        action: "role.change",
        kind: "user",
        target: data.userId,
        detail: data.role,
      });
    } else if (data.op === "barber") {
      if (!data.barber) return apiError("Pick a workspace.", 400, "invalid_barber");

      const locked = await withBookingLeases(
        [`chair-link:${data.barber}`, `chair-link:user:${data.userId}`],
        async (lease) => {
          await lease.assert();
          return linkBarberOwner({
            barber: data.barber,
            user: data.userId,
            reassign: data.reassign,
          });
        },
      );
      if (!locked.ok) {
        return apiError("Another workspace change is in progress.", 409, "busy");
      }
      const linked = locked.value;
      if (!linked.ok) {
        const status = linked.code === "no_barber" || linked.code === "no_user" ? 404 : 409;
        return apiError(linked.message, status, linked.code);
      }

      await audit({
        actor: guard.actor.userId,
        action: "role.change",
        kind: "user",
        target: data.userId,
        detail: `chair:${data.barber}`,
      });
    } else {
      if (data.userId === guard.actor.userId) {
        return apiError("You cannot change your own account status.", 400, "self_status");
      }
      if (!data.active) {
        const [target] = await list(TABLES.users, [
          Query.equal("$id", data.userId),
          Query.limit(1),
        ]);
        if (target?.role === "admin") {
          const admins = await list(TABLES.users, [Query.equal("role", "admin"), Query.limit(2)]);
          if (admins.length <= 1) {
            return apiError("At least one admin must remain.", 400, "last_admin");
          }
        }
      }
      // setUserState also suspends or restores every chair the account holds.
      await setUserState(data.userId, data.active ? "active" : "suspended", guard.actor.userId);
    }

    return apiOk();
  } catch (error) {
    console.error("[admin] user update failed", error);
    return apiError("Could not update the member.", 502, "user_failed");
  }
}

/**
 * DELETE /api/admin/users?barber=… — detach a workspace from its account.
 *
 * Refused while the chair has upcoming bookings (409 future_bookings). The
 * workspace and every historical record stay in place; only the owner link is
 * cleared, so it can be transferred later.
 */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const limit = await rateLimit(`admin:users:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  const barberId = request.nextUrl.searchParams.get("barber") ?? "";
  if (!barberId) return apiError("Pick a workspace.", 400, "invalid_barber");

  try {
    const locked = await withBookingLeases([`chair-link:${barberId}`], async (lease) => {
      await lease.assert();
      return unlinkBarberOwner(barberId);
    });
    if (!locked.ok) {
      return apiError("Another workspace change is in progress.", 409, "busy");
    }
    const unlinked = locked.value;
    if (!unlinked.ok) {
      return apiError(unlinked.message, unlinked.code === "no_barber" ? 404 : 409, unlinked.code);
    }

    await audit({
      actor: guard.actor.userId,
      action: "role.change",
      kind: "user",
      target: barberId,
      detail: "chair:unlink",
    });
    return apiOk();
  } catch (error) {
    console.error("[admin] workspace unlink failed", error);
    return apiError("Could not unlink the workspace.", 502, "user_failed");
  }
}
