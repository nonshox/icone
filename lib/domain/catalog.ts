"server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { create, first, list, num, remove, str, update, type Row } from "./crud";
import { getBarber } from "./professional";
import type { OfferedService, Service } from "./types";

export function toService(row: Row): Service {
  return {
    id: row.$id,
    name: str(row.name),
    note: str(row.note),
    price: num(row.price),
    time: num(row.time),
    active: row.active !== false,
    image: str(row.image),
    category: str(row.category, "Hair"),
    featured: row.featured === true,
    barber: str(row.barber),
    business: "",
    sort: num(row.sort),
    buffer: num(row.buffer),
  };
}

export function toEmployeeService(_row: Row) {
  return { id: _row.$id, barber: str(_row.barber), service: str(_row.service), price: num(_row.price), time: num(_row.time), active: _row.active !== false, sort: num(_row.sort) };
}

export async function getService(id: string): Promise<Service | null> {
  const row = await first(TABLES.services, [Query.equal("$id", id)]);
  return row ? toService(row) : null;
}

export async function listBarberServices(barberId: string, _all = false): Promise<Service[]> {
  const rows = await list(TABLES.services, [Query.equal("barber", barberId), Query.orderAsc("sort"), Query.orderAsc("$createdAt"), Query.limit(200)]);
  return rows.map(toService);
}

export async function listBusinessServices(_businessId: string): Promise<Service[]> {
  return [];
}

export async function listEmployeeServices(_barberId: string) {
  return [];
}

export async function servicesForBase(barberId: string): Promise<OfferedService[]> {
  const own = await listBarberServices(barberId);
  return own.map((service) => ({ ...service, ownPrice: service.price, ownTime: service.time, assigned: true }));
}

export async function servicesFor(barberId: string): Promise<OfferedService[]> {
  const base = await servicesForBase(barberId);
  return base.filter((s) => s.active);
}

export async function unassignedServices(_barberId: string): Promise<Service[]> {
  return [];
}

export async function canPerform(barberId: string, serviceId: string): Promise<boolean> {
  const offered = await servicesFor(barberId);
  return offered.some((service) => service.id === serviceId && service.active);
}

export async function resolveOfferBase(barberId: string, serviceId: string): Promise<OfferedService | null> {
  const offered = await servicesForBase(barberId);
  return offered.find((service) => service.id === serviceId) ?? null;
}

export async function resolveOffer(barberId: string, serviceId: string): Promise<OfferedService | null> {
  const offered = await servicesFor(barberId);
  return offered.find((service) => service.id === serviceId) ?? null;
}

export async function performedIds(barberId: string): Promise<Set<string>> {
  const offered = await servicesFor(barberId);
  return new Set(offered.filter((s) => s.active).map((s) => s.id));
}

export async function createService(input: {
  barber: string; name: string; note?: string; price: number; time: number;
  image?: string; category?: string; featured?: boolean; discount?: number; sort?: number; buffer?: number;
}): Promise<Service> {
  const row = await create(TABLES.services, {
    barber: input.barber,
    name: input.name.trim(),
    note: (input.note ?? "").trim(),
    price: input.price,
    time: input.time,
    active: true,
    image: (input.image ?? "").trim(),
    category: (input.category ?? "Hair").trim(),
    featured: input.featured ?? false,
    discount: input.discount ?? 0,
    sort: input.sort ?? 0,
    buffer: input.buffer ?? 0,
  });
  return toService(row);
}

export async function updateService(id: string, patch: Partial<{ name: string; note: string; price: number; time: number; active: boolean; image: string; category: string; featured: boolean; discount: number; sort: number; buffer: number }>): Promise<Service> {
  const data: Record<string, unknown> = {};
  if (typeof patch.name === "string") data.name = patch.name.trim();
  if (typeof patch.note === "string") data.note = patch.note.trim();
  if (typeof patch.price === "number") data.price = patch.price;
  if (typeof patch.time === "number") data.time = patch.time;
  if (typeof patch.active === "boolean") data.active = patch.active;
  if (typeof patch.image === "string") data.image = patch.image.trim();
  if (typeof patch.category === "string") data.category = patch.category.trim();
  if (typeof patch.featured === "boolean") data.featured = patch.featured;
  if (typeof patch.discount === "number") data.discount = patch.discount;
  if (typeof patch.sort === "number") data.sort = patch.sort;
  if (typeof patch.buffer === "number") data.buffer = patch.buffer;
  const row = await update(TABLES.services, id, data);
  return toService(row);
}

export async function retireService(id: string): Promise<void> {
  await update(TABLES.services, id, { active: false });
}

export async function assignService(_barber: string, _service: string, _data?: { price?: number; time?: number; active?: boolean }) {
  return null;
}
export async function setEmployeeService(_id: string, _data: any) { return null; }
export async function unassignService(_barber: string, _service: string) { return; }
export async function assignAllServices(_barber: string, _services: string[]) { return; }

export async function categories(): Promise<string[]> {
  const rows = await list(TABLES.categories, [Query.equal("active", true), Query.limit(100)]);
  const names = rows.map((r) => str(r.name)).filter(Boolean);
  return names.length > 0 ? names : ["Hair", "Beard", "Kids"];
}
