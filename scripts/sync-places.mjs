import { Query } from "node-appwrite";

import { LEGACY_TASHKENT_DISTRICT_IDS, PLACE_ROWS } from "./uzbekistan-places.mjs";

const PAGE_SIZE = 100;
const WRITE_BATCH_SIZE = 8;
const PLACE_KEYS = [
  "name",
  "ru",
  "en",
  "kind",
  "parent",
  "lat",
  "lng",
  "sort",
  "active",
];

export async function syncPlaces({ db, databaseId, log }) {
  const counts = { created: 0, updated: 0, disabled: 0 };
  const existingPlaces = new Map();
  let cursor = null;

  for (;;) {
    const queries = [Query.orderAsc("$id"), Query.limit(PAGE_SIZE)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await db.listDocuments({
      databaseId,
      collectionId: "places",
      queries,
    });
    for (const row of page.documents) existingPlaces.set(row.$id, row);
    if (page.documents.length < PAGE_SIZE) break;
    cursor = page.documents[page.documents.length - 1].$id;
  }

  const writes = [];
  for (const place of PLACE_ROWS) {
    const { id, ...data } = place;
    const existing = existingPlaces.get(id);
    if (!existing) {
      writes.push(async () => {
        await db.createDocument({
          databaseId,
          collectionId: "places",
          documentId: id,
          data,
        });
        counts.created += 1;
      });
      continue;
    }

    if (PLACE_KEYS.some((key) => existing[key] !== place[key])) {
      writes.push(async () => {
        await db.updateDocument({
          databaseId,
          collectionId: "places",
          documentId: id,
          data,
        });
        counts.updated += 1;
      });
    }
  }

  for (const id of LEGACY_TASHKENT_DISTRICT_IDS) {
    const existing = existingPlaces.get(id);
    if (existing && existing.active !== false) {
      writes.push(async () => {
        await db.updateDocument({
          databaseId,
          collectionId: "places",
          documentId: id,
          data: { active: false },
        });
        counts.disabled += 1;
      });
    }
  }

  for (let offset = 0; offset < writes.length; offset += WRITE_BATCH_SIZE) {
    await Promise.all(writes.slice(offset, offset + WRITE_BATCH_SIZE).map((write) => write()));
  }

  log(
    `  places: ${counts.created} created, ${counts.updated} updated, ` +
      `${counts.disabled} legacy districts hidden`,
  );
  return counts;
}
