import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, list, num, remove, str, update, type Row } from "./crud";
import type { PortfolioItem } from "./types";

const SIZES = { url: 512, fileId: 36, note: 128, group: 64 };

/** A value that actually fits the storage-id column (never a long URL). */
function fileIdOf(value: string): string {
  return /^[A-Za-z0-9._-]{1,36}$/.test(value) ? value : "";
}

export function toPortfolioItem(row: Row): PortfolioItem {
  // `url` is the display/delete source (it may be a full URL), `fileId` the
  // storage name. Never let a truncated id column shadow a longer URL.
  const url = str(row.url) || str(row.file_id);
  const fileId = str(row.file_id) || url;
  return {
    id: row.$id,
    barber: str(row.barber_id) || str(row.barber),
    url,
    fileId,
    note: str(row.caption) || str(row.note),
    group: str(row.category) || str(row.group),
    sort: num(row.sort_order ?? row.sort),
    featured: row.featured === true,
    public: row.visible !== false && row.public !== false,
  };
}

/**
 * Rows for a set of workspaces, reading both owner-column generations and
 * merging by id. The converter already understands both names, but a query on
 * only one of them silently hides the other generation.
 */
async function rowsForOwners(barberIds: string[], limit: number): Promise<Row[]> {
  const unique = [...new Set(barberIds.filter(Boolean))];
  const byId = new Map<string, Row>();
  for (let offset = 0; offset < unique.length; offset += 50) {
    const chunk = unique.slice(offset, offset + 50);
    const [current, legacy] = await Promise.all([
      list(TABLES.portfolio, [Query.equal("barber_id", chunk), Query.limit(limit)]),
      list(TABLES.portfolio, [Query.equal("barber", chunk), Query.limit(limit)]),
    ]);
    for (const row of [...current, ...legacy]) byId.set(row.$id, row);
  }
  return [...byId.values()];
}

export async function publicPortfolio(barberId: string): Promise<PortfolioItem[]> {
  const rows = await rowsForOwners([barberId], 200);
  return rows
    .map(toPortfolioItem)
    .filter((item) => item.public)
    .sort((a, b) => a.sort - b.sort);
}

export async function allPortfolio(barberId: string): Promise<PortfolioItem[]> {
  const rows = await rowsForOwners([barberId], 200);
  return rows.map(toPortfolioItem).sort((a, b) => a.sort - b.sort);
}

/** Visible portfolio items for several barbers at once, grouped. */
export async function publicPortfolioForMany(
  barberIds: string[],
): Promise<Map<string, PortfolioItem[]>> {
  const out = new Map<string, PortfolioItem[]>();
  for (const row of (await rowsForOwners(barberIds, 500)).map(toPortfolioItem)) {
    if (!row.public || !row.barber) continue;
    const bucket = out.get(row.barber) ?? [];
    bucket.push(row);
    out.set(row.barber, bucket);
  }
  for (const bucket of out.values()) bucket.sort((a, b) => a.sort - b.sort);
  return out;
}

export async function addPortfolioItem(input: {
  barber: string;
  url: string;
  note?: string;
  group?: string;
  featured?: boolean;
}): Promise<PortfolioItem> {
  const existing = await allPortfolio(input.barber);
  const row = await create(TABLES.portfolio, {
    barber: input.barber,
    barber_id: input.barber,
    url: clean(input.url, SIZES.url),
    file_id: fileIdOf(input.url),
    note: clean(input.note ?? "", SIZES.note),
    caption: clean(input.note ?? "", SIZES.note),
    group: clean(input.group ?? "", SIZES.group),
    category: clean(input.group ?? "", SIZES.group),
    sort: existing.length,
    sort_order: existing.length,
    featured: input.featured ?? false,
    public: true,
    visible: true,
  });
  return toPortfolioItem(row);
}

export async function updatePortfolioItem(
  id: string,
  patch: Partial<PortfolioItem>,
): Promise<PortfolioItem> {
  const data: Record<string, unknown> = {};
  if (typeof patch.url === "string" || typeof patch.fileId === "string") {
    const source = patch.fileId ?? patch.url ?? "";
    data.file_id = fileIdOf(source);
    data.url = clean(source, SIZES.url);
  }
  if (typeof patch.note === "string") {
    data.caption = clean(patch.note, SIZES.note);
    data.note = clean(patch.note, SIZES.note);
  }
  if (typeof patch.group === "string") {
    data.category = clean(patch.group, SIZES.group);
    data.group = clean(patch.group, SIZES.group);
  }
  if (typeof patch.sort === "number") {
    const v = Math.min(999, Math.max(0, patch.sort));
    data.sort_order = v;
    data.sort = v;
  }
  if (typeof patch.featured === "boolean") data.featured = patch.featured;
  if (typeof patch.public === "boolean") {
    data.visible = patch.public;
    data.public = patch.public;
  }
  const row = await update(TABLES.portfolio, id, data);
  return toPortfolioItem(row);
}

export async function deletePortfolioItem(id: string): Promise<void> {
  await remove(TABLES.portfolio, id);
}

export async function reorderPortfolio(barberId: string, orderedIds: string[]): Promise<void> {
  const current = await allPortfolio(barberId);
  const known = new Set(current.map((row) => row.id));
  await Promise.all(
    orderedIds
      .filter((id) => known.has(id))
      .map((id, index) => update(TABLES.portfolio, id, { sort_order: index })),
  );
}
