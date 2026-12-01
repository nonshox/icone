import { LEGACY_TASHKENT_DISTRICT_IDS, PLACE_ROWS } from "./uzbekistan-places.mjs";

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

  for (const place of PLACE_ROWS) {
    let existing;
    try {
      existing = await db.getDocument({
        databaseId,
        collectionId: "places",
        documentId: place.id,
      });
    } catch (error) {
      if (error?.code !== 404) throw error;
      await db.createDocument({
        databaseId,
        collectionId: "places",
        documentId: place.id,
        data: place,
      });
      counts.created += 1;
      continue;
    }

    const changed = PLACE_KEYS.some((key) => existing[key] !== place[key]);
    if (!changed) continue;

    await db.updateDocument({
      databaseId,
      collectionId: "places",
      documentId: place.id,
      data: place,
    });
    counts.updated += 1;
  }

  for (const id of LEGACY_TASHKENT_DISTRICT_IDS) {
    try {
      const existing = await db.getDocument({
        databaseId,
        collectionId: "places",
        documentId: id,
      });
      if (existing.active === false) continue;
      await db.updateDocument({
        databaseId,
        collectionId: "places",
        documentId: id,
        data: { active: false },
      });
      counts.disabled += 1;
    } catch (error) {
      if (error?.code !== 404) throw error;
    }
  }

  log(
    `  places: ${counts.created} created, ${counts.updated} updated, ` +
      `${counts.disabled} legacy districts hidden`,
  );
  return counts;
}
