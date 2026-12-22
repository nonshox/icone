import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { create, get, list, num, str, update, clean, type Row } from "./crud";
import type { OfferedService, Service } from "./types";

export function toService(row: Row): Service {
  return {
    id: row.$id,
    name: str(row.name),
    note: str(row.description) || str(row.note),
    price: num(row.price),
    time: num(row.duration_min ?? row.time),
    active: row.active !== false,
    image: str(row.image) || str(row.image_id),
    category: str(row.category, "Hair"),
    featured: row.featured === true,
    barber: str(row.barber_id) || str(row.barber),
    sort: num(row.sort_order ?? row.sort),
    buffer: num(row.buffer_min ?? row.buffer),
  };
}

export async function getService(id: string): Promise<Service | null> {
  const row = await get(TABLES.services, id);
  if (!row) return null;
  return toService(row);
}

export async function listBarberServices(barberId: string): Promise<Service[]> {
  // Rows written before the v2 rename only carry `barber`; newer rows carry
  // `barber_id` (and usually both). Read the two names and merge by id so a
  // half-migrated menu never loses services.
  const [current, legacy] = await Promise.all([
    list(TABLES.services, [
      Query.equal("barber_id", barberId),
      Query.orderAsc("$createdAt"),
      Query.limit(200),
    ]),
    list(TABLES.services, [
      Query.equal("barber", barberId),
      Query.orderAsc("$createdAt"),
      Query.limit(200),
    ]),
  ]);
  const byId = new Map([...current, ...legacy].map((row) => [row.$id, row]));
  return [...byId.values()].map(toService).sort((a, b) => a.sort - b.sort);
}

export async function servicesForBase(barberId: string): Promise<OfferedService[]> {
  const own = await listBarberServices(barberId);
  return own.map((service) => ({
    ...service,
    ownPrice: service.price,
    ownTime: service.time,
    assigned: true,
  }));
}

export async function servicesFor(barberId: string): Promise<OfferedService[]> {
  const base = await servicesForBase(barberId);
  return base.filter((s) => s.active);
}

/** Active services for several barbers at once, grouped by workspace id. */
export async function servicesForMany(barberIds: string[]): Promise<Map<string, OfferedService[]>> {
  const unique = [...new Set(barberIds.filter(Boolean))];
  const out = new Map<string, OfferedService[]>();
  for (let offset = 0; offset < unique.length; offset += 50) {
    const chunk = unique.slice(offset, offset + 50);
    const [current, legacy] = await Promise.all([
      list(TABLES.services, [Query.equal("barber_id", chunk), Query.limit(500)]),
      list(TABLES.services, [Query.equal("barber", chunk), Query.limit(500)]),
    ]);
    const byId = new Map([...current, ...legacy].map((row) => [row.$id, row]));
    for (const row of byId.values()) {
      const service = toService(row);
      if (!service.active || !service.barber) continue;
      const bucket = out.get(service.barber) ?? [];
      bucket.push({ ...service, ownPrice: service.price, ownTime: service.time, assigned: true });
      out.set(service.barber, bucket);
    }
  }
  return out;
}

export async function resolveOffer(
  barberId: string,
  serviceId: string,
): Promise<OfferedService | null> {
  const offered = await servicesFor(barberId);
  return offered.find((service) => service.id === serviceId) ?? null;
}

/** Resolve many services for one barber in a single catalog read. */
export async function resolveOffers(
  barberId: string,
  serviceIds: string[],
): Promise<OfferedService[] | null> {
  const unique = [...new Set(serviceIds.filter(Boolean))];
  if (unique.length === 0) return [];
  const offered = await servicesFor(barberId);
  const byId = new Map(offered.map((service) => [service.id, service]));
  const resolved: OfferedService[] = [];
  for (const id of unique) {
    const offer = byId.get(id);
    if (!offer) return null;
    resolved.push(offer);
  }
  return resolved;
}

export async function createService(input: {
  barber: string;
  name: string;
  note?: string;
  price: number;
  time: number;
  image?: string;
  category?: string;
  featured?: boolean;
  sort?: number;
  buffer?: number;
}): Promise<Service> {
  const row = await create(TABLES.services, {
    barber: input.barber,
    barber_id: input.barber,
    name: clean(input.name, 64),
    note: clean(input.note ?? "", 256),
    description: clean(input.note ?? "", 10000),
    price: Math.max(0, Math.round(input.price)),
    time: Math.max(1, Math.round(input.time)),
    duration_min: Math.max(1, Math.round(input.time)),
    active: true,
    image: clean(input.image ?? "", 512),
    // The id column is 36 chars: only real storage ids belong there.
    image_id: /^[A-Za-z0-9._-]{1,36}$/.test(input.image ?? "") ? input.image : "",
    category: clean(input.category ?? "Hair", 32),
    featured: input.featured ?? false,
    sort: input.sort ?? 0,
    sort_order: input.sort ?? 0,
    buffer: Math.max(0, Math.round(input.buffer ?? 0)),
    buffer_min: Math.max(0, Math.round(input.buffer ?? 0)),
  });
  return toService(row);
}

export async function updateService(
  id: string,
  patch: Partial<{
    name: string;
    note: string;
    price: number;
    time: number;
    active: boolean;
    image: string;
    category: string;
    featured: boolean;
    sort: number;
    buffer: number;
  }>,
): Promise<Service> {
  const data: Record<string, unknown> = {};
  if (typeof patch.name === "string") data.name = clean(patch.name, 64);
  if (typeof patch.note === "string") {
    data.description = clean(patch.note, 10000);
    data.note = clean(patch.note, 256);
  }
  if (typeof patch.price === "number") data.price = Math.max(0, Math.round(patch.price));
  if (typeof patch.time === "number") {
    const v = Math.max(1, Math.round(patch.time));
    data.duration_min = v;
    data.time = v;
  }
  if (typeof patch.active === "boolean") data.active = patch.active;
  if (typeof patch.image === "string") {
    data.image_id = /^[A-Za-z0-9._-]{1,36}$/.test(patch.image) ? patch.image : "";
    data.image = clean(patch.image, 512);
  }
  if (typeof patch.category === "string") data.category = clean(patch.category, 32);
  if (typeof patch.featured === "boolean") data.featured = patch.featured;
  if (typeof patch.sort === "number") {
    data.sort_order = patch.sort;
    data.sort = patch.sort;
  }
  if (typeof patch.buffer === "number") {
    const v = Math.max(0, Math.round(patch.buffer));
    data.buffer_min = v;
    data.buffer = v;
  }
  const row = await update(TABLES.services, id, data);
  return toService(row);
}

export async function retireService(id: string): Promise<void> {
  await update(TABLES.services, id, { active: false });
}

export const CATEGORY_KEYS = ["hair", "beard", "combo", "kids", "style"] as const;

export async function categories(): Promise<string[]> {
  return [...CATEGORY_KEYS];
}
