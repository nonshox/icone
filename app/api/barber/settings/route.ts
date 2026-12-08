import "server-only";

import { type NextRequest } from "next/server";
import { z } from "zod";

import {
  businessFailure,
  firstIssue,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { setPrefs } from "@/lib/domain/account";
import { audit } from "@/lib/domain/audit";
import { getBarber, updateBarber } from "@/lib/domain/professional";
import type { NotificationPrefs } from "@/lib/domain/types";
import { deleteImage } from "@/lib/domain/upload";
import { apiError, apiOk } from "@/lib/http";

const phone = z
  .string()
  .trim()
  .max(32)
  .regex(/^[+\d\s()-]*$/, "Use digits and + ( ) - only.");
const link = z.string().trim().max(512);
const text = z.string().trim().max(512);

const profileSchema = z.object({
  name: z.string().trim().min(1).max(64).optional(),
  title: z.string().trim().max(64).optional(),
  bio: text.optional(),
  photo: link.optional(),
  active: z.boolean().optional(),
  address: z.string().trim().max(128).optional(),
  entrance: z.string().trim().max(160).optional(),
  city: z.string().trim().max(64).optional(),
  district: z.string().trim().max(64).optional(),
  cityId: z.string().trim().max(64).optional(),
  districtId: z.string().trim().max(64).optional(),
  regionId: z.string().trim().max(64).optional(),
  years: z.number().int().min(0).max(80).optional(),
  started: z.string().trim().max(7).optional(),
  skills: text.optional(),
  phone: phone.optional(),
  telegram: z.string().trim().max(64).optional(),
  showPhone: z.boolean().optional(),
  showTelegram: z.boolean().optional(),
  social: text.optional(),
  facilities: text.optional(),
  policy: text.optional(),
  cover: link.optional(),
  confirm: z.boolean().optional(),
  featured: z.boolean().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const prefsSchema = z.object({
  booking: z.boolean().optional(),
  reminder: z.boolean().optional(),
  business: z.boolean().optional(),
  newBookings: z.boolean().optional(),
  cancellations: z.boolean().optional(),
  reviews: z.boolean().optional(),
  reminders: z.boolean().optional(),
});

const patchSchema = z.object({
  profile: profileSchema.optional(),
  prefs: prefsSchema.optional(),
});

type PrefsPatch = z.infer<typeof prefsSchema>;

function mergedPrefs(current: NotificationPrefs, patch: PrefsPatch): NotificationPrefs {
  const next: NotificationPrefs = { ...current };
  if (typeof patch.booking === "boolean") next.booking = patch.booking;
  if (typeof patch.newBookings === "boolean") next.booking = patch.newBookings;
  if (typeof patch.cancellations === "boolean") next.booking = patch.cancellations;
  if (typeof patch.reminder === "boolean") next.reminder = patch.reminder;
  if (typeof patch.reminders === "boolean") next.reminder = patch.reminders;
  if (typeof patch.business === "boolean") next.business = patch.business;
  if (typeof patch.reviews === "boolean") next.business = patch.reviews;
  return next;
}

function prefsView(prefs: NotificationPrefs) {
  return {
    ...prefs,
    newBookings: prefs.booking,
    cancellations: prefs.booking,
    reviews: prefs.business,
    reminders: prefs.reminder,
  };
}

/** GET /api/barber/settings — the barber's own professional profile. */
export async function GET() {
  const guarded = await requireWorkspace("settings.profile");
  if (!guarded.ok) return guarded.response;

  const { actor, workspace } = guarded;
  if (!workspace.barber) {
    return apiError("No barber profile to edit.", 403, "no_workspace");
  }

  try {
    const barber = await getBarber(workspace.barber);
    if (!barber) return apiError("No barber profile to edit.", 404, "no_barber");
    return apiOk({ barber, prefs: prefsView(actor.profile.prefs) });
  } catch (error) {
    return businessFailure(error, "Could not load your settings.", "settings_failed");
  }
}

/** PATCH /api/barber/settings — save the barber's profile or notification prefs. */
export async function PATCH(request: NextRequest) {
  const guarded = await requireWorkspace("settings.profile");
  if (!guarded.ok) return guarded.response;

  const denied = await writeDenied(request, `barber:settings:${guarded.actor.userId}`, 60);
  if (denied) return denied;

  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = patchSchema.safeParse(json.value);
  if (!parsed.success) {
    return apiError(firstIssue(parsed.error, "Check your settings."), 400, "invalid_settings");
  }
  if (!parsed.data.profile && !parsed.data.prefs) {
    return apiError("Nothing to update.", 400, "invalid_settings");
  }

  const { actor, workspace } = guarded;
  if (!workspace.barber) {
    return apiError("No barber profile to edit.", 403, "no_workspace");
  }

  try {
    let barber = await getBarber(workspace.barber);
    if (!barber) return apiError("No barber profile to edit.", 404, "no_barber");
    const previous = barber;
    if (parsed.data.profile) {
      barber = await updateBarber(workspace.barber, parsed.data.profile);
    }

    let prefs = actor.profile.prefs;
    if (parsed.data.prefs) {
      const profile = await setPrefs(
        actor.userId,
        mergedPrefs(actor.profile.prefs, parsed.data.prefs),
      );
      prefs = profile.prefs;
    }

    if (parsed.data.profile?.photo && parsed.data.profile.photo !== previous.photo) {
      await deleteImage(previous.photo).catch(() => undefined);
    }
    if (parsed.data.profile?.cover && parsed.data.profile.cover !== previous.cover) {
      if (previous.cover) await deleteImage(previous.cover).catch(() => undefined);
    }

    await audit({
      actor: actor.userId,
      action: "settings.change",
      kind: "barber",
      target: workspace.barber,
    });

    return apiOk({ barber, prefs: prefsView(prefs) });
  } catch (error) {
    return businessFailure(error, "Could not save your settings.", "settings_failed");
  }
}
