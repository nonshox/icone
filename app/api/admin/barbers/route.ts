import "server-only";

import { Query } from "node-appwrite";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { audit } from "@/lib/domain/audit";
import { get, list } from "@/lib/domain/crud";
import { createBarber, toBarber, updateBarber } from "@/lib/domain/professional";
import { verifyProfessional } from "@/lib/domain/admin";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const barberId = z.string().trim().min(1, "Pick a barber.").max(36);

const createSchema = z.object({
  name: z.string().trim().min(1, "Give the barber a name.").max(64),
  title: z.string().trim().max(64).default(""),
  bio: z.string().trim().max(1024).default(""),
  user: z.string().trim().max(36).optional(),
});

const patchSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== "object") return value;
    const v = value as Record<string, unknown>;
    const op =
      "active" in v
        ? "active"
        : "featured" in v
          ? "featured"
          : "verified" in v
            ? "verified"
            : "edit";
    return { ...v, op };
  },
  z.discriminatedUnion("op", [
    z.object({ op: z.literal("active"), id: barberId, active: z.boolean() }).strict(),
    z.object({ op: z.literal("featured"), id: barberId, featured: z.boolean() }).strict(),
    z.object({ op: z.literal("verified"), id: barberId, verified: z.boolean() }).strict(),
    z
      .object({
        op: z.literal("edit"),
        id: barberId,
        name: z.string().trim().min(1).max(64).optional(),
        title: z.string().trim().max(64).optional(),
        bio: z.string().trim().max(1024).optional(),
        photo: z.string().trim().max(512).optional(),
        address: z.string().trim().max(160).optional(),
        city: z.string().trim().max(64).optional(),
        district: z.string().trim().max(64).optional(),
        skills: z.string().trim().max(256).optional(),
        phone: z.string().trim().max(32).optional(),
        telegram: z.string().trim().max(64).optional(),
        social: z.string().trim().max(256).optional(),
        policy: z.string().trim().max(512).optional(),
        confirm: z.boolean().optional(),
        featured: z.boolean().optional(),
        verified: z.boolean().optional(),
        status: z.enum(["pending", "active", "suspended"]).optional(),
      })
      .strict(),
  ]),
);

function firstIssue(error: z.ZodError, fallback: string): string {
  return error.issues[0]?.message ?? fallback;
}

async function barberView(id: string) {
  const row = await get(TABLES.barbers, id);
  return row ? toBarber(row) : null;
}

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    const rows = await list(TABLES.barbers, [Query.orderDesc("$createdAt"), Query.limit(200)]);
    return apiOk({ barbers: rows.map(toBarber) });
  } catch (error) {
    console.error("[admin] barbers list failed", error);
    return apiError("Could not load barbers.", 502, "barbers_failed");
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request))
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:barbers:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success)
    return apiError(firstIssue(parsed.error, "Check the barber details."), 400, "invalid_barber");
  try {
    const barber = await createBarber({
      user: parsed.data.user || guard.actor.userId,
      name: parsed.data.name,
      title: parsed.data.title,
      bio: parsed.data.bio,
      state: "active",
    });
    await audit({
      actor: guard.actor.userId,
      action: "settings.change",
      kind: "barber",
      target: barber.id,
      detail: "created",
    });
    return NextResponse.json({ ok: true as const, barber }, { status: 201 });
  } catch (error) {
    console.error("[admin] barber create failed", error);
    return apiError("Could not add the barber.", 502, "barber_failed");
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request))
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:barbers:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success)
    return apiError(firstIssue(parsed.error, "Check the barber details."), 400, "invalid_barber");
  try {
    const data = parsed.data;
    const existing = await barberView(data.id);
    if (!existing) return apiError("Barber not found.", 404, "barber_missing");

    if (data.op === "active") {
      await updateBarber(data.id, { state: data.active ? "active" : "suspended" });
    } else if (data.op === "featured") {
      await updateBarber(data.id, { featured: data.featured });
    } else if (data.op === "verified") {
      await verifyProfessional(data.id, data.verified, guard.actor.userId);
    } else {
      const { op, id, ...fields } = data;
      void op;
      const cleanFields = Object.fromEntries(
        Object.entries(fields).filter(([, v]) => v !== undefined),
      );
      if (Object.keys(cleanFields).length === 0)
        return apiError("Nothing to update.", 400, "invalid_barber");
      await updateBarber(id, cleanFields as Partial<import("@/lib/domain/professional").BarberRow>);
    }

    const barber = await barberView(data.id);
    if (!barber) return apiError("Barber not found.", 404, "barber_missing");
    if (data.op !== "verified") {
      await audit({
        actor: guard.actor.userId,
        action: "settings.change",
        kind: "barber",
        target: data.id,
        detail: data.op,
      });
    }
    return apiOk({ barber });
  } catch (error) {
    console.error("[admin] barber update failed", error);
    return apiError("Could not update the barber.", 502, "barber_failed");
  }
}
