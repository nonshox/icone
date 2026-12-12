import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, first, list, num, remove, str, update, type Row } from "./crud";
import type { PortfolioItem } from "./types";

const SIZES = { url: 512, fileId: 36, note: 128, group: 64 };

export function toPortfolioItem(row: Row): PortfolioItem {
  const fileId = str(row.file_id) || str(row.url);
  return {
    id: row.$id,
    barber: str(row.barber_id) || str(row.barber),
    url: fileId,
    fileId,
    note: str(row.caption) || str(row.note),
    group: str(row.category) || str(row.group),
    sort: num(row.sort_order ?? row.sort),
    featured: row.featured === true,
    public: row.visible !== false && row.public !== false,
  };
}

export async function publicPortfolio(barberId: string): Promise<PortfolioItem[]> {
  const rows = await list(TABLES.portfolio, [
    Query.equal("barber_id", barberId),
    Query.equal("visible", true),
    Query.orderAsc("sort_order"),
    Query.limit(200),
  ]);
  return rows.map(toPortfolioItem);
}

export async function allPortfolio(barberId: string): Promise<PortfolioItem[]> {
  const rows = await list(TABLES.portfolio, [
    Query.equal("barber_id", barberId),
    Query.orderAsc("sort_order"),
    Query.limit(200),
  ]);
  return rows.map(toPortfolioItem);
}

export async function featuredPortfolio(barberId: string, limit = 6): Promise<PortfolioItem[]> {
  const rows = await list(TABLES.portfolio, [
    Query.equal("barber_id", barberId),
    Query.equal("visible", true),
    Query.equal("featured", true),
    Query.orderAsc("sort_order"),
    Query.limit(limit),
  ]);
  return rows.map(toPortfolioItem);
}

export async function portfolioGroups(barberId: string): Promise<string[]> {
  const rows = await allPortfolio(barberId);
  return [...new Set(rows.map((row) => row.group).filter(Boolean))];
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
    file_id: clean(input.url, SIZES.fileId),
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
    data.file_id = clean(source, SIZES.fileId);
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

export async function setFeatured(barberId: string, id: string): Promise<void> {
  const current = await allPortfolio(barberId);
  await Promise.all(
    current.map((row) => update(TABLES.portfolio, row.id, { featured: row.id === id })),
  );
}

export async function coverImage(barberId: string): Promise<string> {
  const featured = await featuredPortfolio(barberId, 1);
  if (featured.length > 0) return featured[0].url;
  const rows = await list(TABLES.portfolio, [
    Query.equal("barber_id", barberId),
    Query.equal("visible", true),
    Query.orderAsc("sort_order"),
    Query.limit(1),
  ]);
  return rows.length > 0 ? str(rows[0].file_id) || str(rows[0].url) : "";
}

export async function hasPortfolio(barberId: string): Promise<boolean> {
  const row = await first(TABLES.portfolio, [Query.equal("barber_id", barberId)]);
  return row !== null;
}
