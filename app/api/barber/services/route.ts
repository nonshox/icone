import "server-only";

import { type NextRequest } from "next/server";
import { z } from "zod";

import {
  businessFailure,
  firstIssue,
  idSchema,
  readJson,
  requireWorkspace,
  writeDenied,
  type Workspace,
} from "@/app/api/barber/_auth";
import { can, type Actor } from "@/lib/domain/access";
import {
  createService,
  getService,
  listBarberServices,
  retireService,
  servicesFor,
  updateService,
} from "@/lib/domain/catalog";
import { deactivateOffer, upsertOfferBestEffort } from "@/lib/domain/offers";
import type { Service } from "@/lib/domain/types";
import { apiError, apiOk } from "@/lib/http";

const createSchema = z.object({
  name: z.string().trim().min(1, "Give the service a name.").max(64),
  note: z.string().trim().max(256).default(""),
  price: z.number().int("Price must be whole UZS.").min(0),
  time: z
    .number()
    .int("Duration must be whole minutes.")
    .min(5, "Allow at least 5 minutes.")
    .max(240, "Duration cannot exceed 4 hours."),
  buffer: z.number().int().min(0).max(120).default(0),
  image: z.string().trim().max(512).default(""),
  category: z.string().trim().min(1).max(32).default("Hair"),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
});
const patchSchema = createSchema.partial().extend({ id: idSchema });

function owns(service: Service, workspace: Workspace, actor: Actor): boolean {
  return Boolean(
    workspace.barber &&
      !service.business &&
      service.barber === workspace.barber &&
      can(actor, "service.write", { barber: workspace.barber }),
  );
}

/** Solo barbers manage services attached to their own profile. */
function managed(workspace: Workspace): Workspace {
  return { barber: workspace.barber, business: "" };
}

/**
 * GET /api/barber/services — the menu this account manages. A barber edits
 * their own service rows.
 */
export async function GET(request: NextRequest) {
  const guarded = await requireWorkspace("service.read");
  if (!guarded.ok) return guarded.response;

  // Walk-in screens need the services a *specific* employee can perform, not
  // the ones the signed-in account happens to manage.
  const requested = request.nextUrl.searchParams.get("barber");
  if (requested) {
    const { getBarber } = await import("@/lib/domain/professional");
    const { onBarber } = await import("@/lib/domain/access");
    const barber = await getBarber(requested);
    if (!barber || barber.business) {
      return apiError("Professional not found.", 404, "no_barber");
    }
    if (guarded.actor.profile.role !== "admin" && !onBarber(guarded.actor, requested)) {
      return apiError("You cannot see this calendar.", 403, "forbidden");
    }
    return apiOk({ services: await servicesFor(requested) });
  }

  const target = managed(guarded.workspace);
  try {
    const own = await listBarberServices(target.barber, true);
    return apiOk({
      services: own.length > 0 ? own : await servicesFor(target.barber),
    });
  } catch (error) {
    return businessFailure(error, "Could not load your services.", "services_failed");
  }
}

/** POST /api/barber/services — add a service to the managed menu. */
export async function POST(request: NextRequest) {
  const guarded = await requireWorkspace("service.write");
  if (!guarded.ok) return guarded.response;

  const denied = await writeDenied(request, `barber:services:${guarded.actor.userId}`, 90);
  if (denied) return denied;

  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = createSchema.safeParse(json.value);
  if (!parsed.success) {
    return apiError(
      firstIssue(parsed.error, "Check the service details."),
      400,
      "invalid_service",
    );
  }

  const target = managed(guarded.workspace);
  if (!target.barber) {
    return apiError("Set up your workspace first.", 403, "no_workspace");
  }

  try {
    const input = {
      name: parsed.data.name,
      note: parsed.data.note,
      price: parsed.data.price,
      time: parsed.data.time,
      buffer: parsed.data.buffer,
      category: parsed.data.category,
      barber: target.barber,
    };
    let service = await createService(input);
    if (parsed.data.image || parsed.data.featured || !parsed.data.active) {
      service = await updateService(service.id, {
        ...(parsed.data.image ? { image: parsed.data.image } : {}),
        ...(parsed.data.featured ? { featured: true } : {}),
        ...(!parsed.data.active ? { active: false } : {}),
      });
    }
    // Materialise the solo barber's offer so price and duration stay explicit.
    if (service.barber) {
      await upsertOfferBestEffort({
        barber: service.barber,
        service: service.id,
        business: "",
        price: service.price,
        time: service.time,
        active: service.active,
        sort: service.sort,
      });
    }
    return apiOk({ service });
  } catch (error) {
    return businessFailure(error, "Could not add the service.", "service_failed");
  }
}

/** PATCH /api/barber/services — edit any field of your own service. */
export async function PATCH(request: NextRequest) {
  const guarded = await requireWorkspace("service.write");
  if (!guarded.ok) return guarded.response;

  const denied = await writeDenied(request, `barber:services:${guarded.actor.userId}`, 90);
  if (denied) return denied;

  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = patchSchema.safeParse(json.value);
  if (!parsed.success) {
    return apiError(
      firstIssue(parsed.error, "Check the service details."),
      400,
      "invalid_service",
    );
  }
  const { id, ...patch } = parsed.data;
  if (Object.keys(patch).length === 0) {
    return apiError("Nothing to update.", 400, "invalid_service");
  }

  try {
    const existing = await getService(id);
    if (!existing || !owns(existing, guarded.workspace, guarded.actor)) {
      return apiError("That service is not yours.", 404, "not_found");
    }
    const updated = await updateService(id, patch);
    if (
      updated.barber &&
      (typeof patch.price === "number" ||
        typeof patch.time === "number" ||
        typeof patch.active === "boolean")
    ) {
      // Keep the authoritative offer in step with an own-menu price change.
      await upsertOfferBestEffort({
        barber: updated.barber,
        service: updated.id,
        business: "",
        price: updated.price,
        time: updated.time,
        active: updated.active,
        sort: updated.sort,
      });
    }
    return apiOk({ service: updated });
  } catch (error) {
    return businessFailure(error, "Could not update the service.", "service_failed");
  }
}

/**
 * DELETE /api/barber/services?id=… — retire a service. History depends on the
 * row, so it is deactivated instead of removed.
 */
export async function DELETE(request: NextRequest) {
  const guarded = await requireWorkspace("service.write");
  if (!guarded.ok) return guarded.response;

  const denied = await writeDenied(request, `barber:services:${guarded.actor.userId}`, 90);
  if (denied) return denied;

  const parsed = idSchema.safeParse(request.nextUrl.searchParams.get("id"));
  if (!parsed.success) {
    return apiError("Pick a service to remove.", 400, "invalid_service");
  }

  try {
    const existing = await getService(parsed.data);
    if (!existing || !owns(existing, guarded.workspace, guarded.actor)) {
      return apiError("That service is not yours.", 404, "not_found");
    }
    await retireService(parsed.data);
    if (existing.barber) {
      await deactivateOffer(existing.barber, parsed.data);
    }
    return apiOk();
  } catch (error) {
    return businessFailure(error, "Could not remove the service.", "service_failed");
  }
}

