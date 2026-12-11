import "server-only";

import { AppwriteException, Query } from "node-appwrite";
import { cache } from "react";

import { TABLES } from "@/lib/appwrite/db";

import { get, list, type Row } from "./crud";
import { ensureBarberSlug, toBarber, type BarberRow } from "./professional";

/**
 * Public profile resolution.
 *
 * `/b/<slug>` is the canonical profile route. A legacy document id (or an id
 * used as a slug) is accepted only so old links keep working; the page then
 * permanently redirects to the slug URL. Internal ids never become canonical.
 */
export type ResolvedProfile = {
  barber: BarberRow;
  /** Always `/b/<slug>`. */
  canonical: string;
};

const MAX_KEY = 64;
/** Appwrite custom document id alphabet. */
const DOCUMENT_ID = /^[A-Za-z0-9._-]{1,36}$/;

export function profilePath(slug: string): string {
  return `/b/${encodeURIComponent(slug)}`;
}

/** Absolute canonical profile URL (metadata, JSON-LD, share). */
export function profileUrl(site: string, slug: string): string {
  return `${site.replace(/\/+$/, "")}${profilePath(slug)}`;
}

/** True when the URL key already is the canonical slug (so no redirect). */
export function isCanonicalKey(key: string, slug: string): boolean {
  return key.trim() === slug;
}

async function byId(id: string): Promise<Row | null> {
  try {
    return await get(TABLES.barbers, id);
  } catch (error) {
    // An id-shaped value can still be rejected by Appwrite (400). Treat it as
    // "not found"; real infrastructure errors stay visible.
    if (error instanceof AppwriteException && (error.code === 400 || error.code === 404)) {
      return null;
    }
    throw error;
  }
}

/** Resolve one `/b/<key>` segment. Slug wins; a legacy id is second choice. */
export const resolvePublicProfile = cache(
  async (rawKey: string): Promise<ResolvedProfile | null> => {
    const key = rawKey.trim().slice(0, MAX_KEY);
    if (!key) return null;

    const rows = await list(TABLES.barbers, [
      Query.equal("slug", key),
      Query.orderAsc("$createdAt"),
      Query.limit(5),
    ]);
    if (rows.length > 1) {
      // Duplicate slugs are a data defect. Pick deterministically (oldest active)
      // and leave a trail for an admin instead of serving a random profile.
      console.error("[public-profile] duplicate slug", {
        slug: key,
        ids: rows.map((row) => row.$id),
      });
    }

    // `state` is the one lifecycle column; `status` only exists on old rows.
    const isSuspended = (candidate: Record<string, unknown>) =>
      String(candidate.state ?? candidate.status ?? "") === "suspended";

    const row =
      rows.find((candidate) => !isSuspended(candidate)) ??
      rows[0] ??
      (DOCUMENT_ID.test(key) ? await byId(key) : null);

    if (!row || isSuspended(row)) return null;

    const barber = toBarber(row);
    const slug = await ensureBarberSlug(barber);
    return { barber: { ...barber, slug }, canonical: profilePath(slug) };
  },
);

/** Resolve a legacy `/barbers/<document id>` URL without a slug query first. */
export const resolvePublicProfileById = cache(
  async (rawId: string): Promise<ResolvedProfile | null> => {
    const id = rawId.trim();
    if (!DOCUMENT_ID.test(id)) return null;

    const row = await byId(id);
    if (!row || String(row.state ?? row.status ?? "") === "suspended") return null;

    const barber = toBarber(row);
    const slug = await ensureBarberSlug(barber);
    return { barber: { ...barber, slug }, canonical: profilePath(slug) };
  },
);
