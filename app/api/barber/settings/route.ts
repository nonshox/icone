import "server-only";

import { type NextRequest } from "next/server";
import { z } from "zod";

import {
  requestFailure,
  firstIssue,
  readJson,
  requireWorkspace,
  writeDenied,
} from "@/app/api/barber/_auth";
import { setPrefs } from "@/lib/domain/account";
import { updateBarber } from "@/lib/domain/professional";
import type { NotificationPrefs } from "@/lib/domain/types";
import { deleteOwnImage } from "@/lib/domain/upload";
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
  placeId: z.string().trim().max(64).optional(),
  entrance: z.string().trim().max(160).optional(),
  started: z.string().trim().max(7).optional(),
  // Match the deployed attribute widths instead of failing at Appwrite.
  skills: z.string().trim().max(48).optional(),
  phone: phone.optional(),
  telegram: z.string().trim().max(64).optional(),
  showPhone: z.boolean().optional(),
  showTelegram: z.boolean().optional(),
  social: z.string().trim().max(256).optional(),
  facilities: text.optional(),
  policy: text.optional(),
  confirm: z.boolean().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const prefsSchema = z.object({
  booking: z.boolean().optional(),
  reminder: z.boolean().optional(),
  updates: z.boolean().optional(),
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
  if (typeof patch.updates === "boolean") next.updates = patch.updates;
  if (typeof patch.reviews === "boolean") next.updates = patch.reviews;
  return next;
}

function prefsView(prefs: NotificationPrefs) {
  return {
    ...prefs,
    newBookings: prefs.booking,
    cancellations: prefs.booking,
    reviews: prefs.updates,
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
    const barber = workspace.row;
    if (!barber) return apiError("No barber profile to edit.", 404, "no_barber");
    return apiOk({ barber, prefs: prefsView(actor.profile.prefs) });
  } catch (error) {
    return requestFailure(error, "Could not load your settings.", "settings_failed");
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
    let barber = workspace.row;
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
      await deleteOwnImage(previous.photo, actor.userId).catch(() => undefined);
    }

    return apiOk({ barber, prefs: prefsView(prefs) });
  } catch (error) {
    return requestFailure(error, "Could not save your settings.", "settings_failed");
  }
}
