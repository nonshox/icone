import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { create, get, list, num, str, update, type Row } from "./crud";
import type { OfferedService, Service } from "./types";

export function toService(row: Row): Service {
  return {
    id: row.$id,
    name: str(row.name),
    note: str(row.description) || str(row.note),
    price: num(row.price),
    time: num(row.duration_min ?? row.time),
    active: row.active !== false,
    image: str(row.image_id) || str(row.image),
    category: str(row.category, "Hair"),
    featured: row.featured === true,
    barber: str(row.barber_id) || str(row.barber),
    sort: num(row.sort_order ?? row.sort),
    buffer: num(row.buffer_min ?? row.buffer),
  };
}

export function toEmployeeService(_row: Row) {
  return {
    id: _row.$id,
    barber: str(_row.barber),
    service: str(_row.service),
    price: num(_row.price),
    time: num(_row.time),
    active: _row.active !== false,
    sort: num(_row.sort),
  };
}

export async function getService(id: string): Promise<Service | null> {
  const row = await get(TABLES.services, id);
  if (!row) return null;
  return toService(row);
}

export async function listBarberServices(barberId: string): Promise<Service[]> {
  let rows = await list(TABLES.services, [
    Query.equal("barber_id", barberId),
    Query.orderAsc("$createdAt"),
    Query.limit(200),
  ]);
  if (rows.length === 0) {
    rows = await list(TABLES.services, [
      Query.equal("barber", barberId),
      Query.orderAsc("$createdAt"),
      Query.limit(200),
    ]);
  }
  return rows.map(toService).sort((a,b)=>a.sort-b.sort);
}

export async function listBusinessServices(..._args: unknown[]): Promise<Service[]> {
  void _args;
  return [];
}

export async function listEmployeeServices(..._args: unknown[]) {
  void _args;
  return [];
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

export async function unassignedServices(..._args: unknown[]): Promise<Service[]> {
  void _args;
  return [];
}

export async function canPerform(barberId: string, serviceId: string): Promise<boolean> {
  const offered = await servicesFor(barberId);
  return offered.some((service) => service.id === serviceId && service.active);
}

export async function resolveOfferBase(
  barberId: string,
  serviceId: string,
): Promise<OfferedService | null> {
  const offered = await servicesForBase(barberId);
  return offered.find((service) => service.id === serviceId) ?? null;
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

export async function performedIds(barberId: string): Promise<Set<string>> {
  const offered = await servicesFor(barberId);
  return new Set(offered.filter((s) => s.active).map((s) => s.id));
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
    name: input.name.trim(),
    note: (input.note ?? "").trim(),
    description: (input.note ?? "").trim(),
    price: Math.max(0, Math.round(input.price)),
    time: Math.max(1, Math.round(input.time)),
    duration_min: Math.max(1, Math.round(input.time)),
    active: true,
    image: (input.image ?? "").trim(),
    image_id: (input.image ?? "").trim() || "",
    category: (input.category ?? "Hair").trim(),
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
  if (typeof patch.name === "string") data.name = patch.name.trim();
  if (typeof patch.note === "string") { data.description = patch.note.trim(); data.note = patch.note.trim(); }
  if (typeof patch.price === "number") data.price = Math.max(0, Math.round(patch.price));
  if (typeof patch.time === "number") { const v=Math.max(1, Math.round(patch.time)); data.duration_min = v; data.time = v; }
  if (typeof patch.active === "boolean") data.active = patch.active;
  if (typeof patch.image === "string") { data.image_id = patch.image.trim(); data.image = patch.image.trim(); }
  if (typeof patch.category === "string") data.category = patch.category.trim();
  if (typeof patch.featured === "boolean") data.featured = patch.featured;
  if (typeof patch.sort === "number") { data.sort_order = patch.sort; data.sort = patch.sort; }
  if (typeof patch.buffer === "number") { const v=Math.max(0, Math.round(patch.buffer)); data.buffer_min = v; data.buffer = v; }
  const row = await update(TABLES.services, id, data);
  return toService(row);
}

export async function retireService(id: string): Promise<void> {
  await update(TABLES.services, id, { active: false });
}

export async function assignService(..._args: unknown[]) {
  void _args;
  return null;
}
export async function setEmployeeService(..._args: unknown[]) {
  void _args;
  return null;
}
export async function unassignService(..._args: unknown[]) {
  void _args;
  return;
}
export async function assignAllServices(..._args: unknown[]) {
  void _args;
  return;
}

export const CATEGORY_KEYS = ["hair", "beard", "combo", "kids", "style"] as const;

export async function categories(): Promise<string[]> {
  return [...CATEGORY_KEYS];
}
