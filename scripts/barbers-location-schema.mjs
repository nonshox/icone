#!/usr/bin/env node
/**
 * One-off barbers location cleanup.
 *
 * The barbers collection keeps one address key (`placeId`) that points at the
 * most specific row of the places dataset, plus the existing `location` point.
 * Region/city/district names are derived from it at read time.
 *
 *   node --env-file=.env scripts/barbers-location-schema.mjs           # dry run
 *   node --env-file=.env scripts/barbers-location-schema.mjs --apply   # add placeId + backfill
 *   node --env-file=.env scripts/barbers-location-schema.mjs --drop    # also delete retired columns
 *
 * --drop is irreversible: run it only after the dry run reports every
 * document resolvable. Indexes that reference retired columns are deleted
 * with them and each one is logged.
 */
import fs from "node:fs";
import path from "node:path";
import { Client, Databases, Query } from "node-appwrite";

const COLLECTION = "barbers";
const PLACE_ATTRIBUTE = "placeId";
const RETIRED = ["address", "city", "district", "cityId", "districtId", "regionId", "status"];

const apply = process.argv.includes("--apply") || process.argv.includes("--drop");
const drop = process.argv.includes("--drop");

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.APPWRITE_DATABASE_ID;

if (!endpoint || !projectId || !apiKey || !databaseId) {
  console.error(
    "Missing Appwrite env. Run with: node --env-file=.env scripts/barbers-location-schema.mjs",
  );
  process.exit(1);
}

const db = new Databases(new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey));

const dataset = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "lib/domain/uz-places.json"), "utf8"),
);
const PLACES = dataset.places ?? [];
const PLACE_BY_ID = new Map(PLACES.map((place) => [place.id, place]));

const TAIL = /\s+(shahri|shahar|tumani|tuman|viloyati|viloyat|respublikasi)$/i;
const key = (value) =>
  String(value ?? "")
    .toLowerCase()
    .replace(TAIL, "")
    .trim();

function match(kind, name, parentId) {
  const needle = key(name);
  if (!needle) return null;
  const named = (place) =>
    key(place.name) === needle || key(place.ru) === needle || key(place.en) === needle;
  const pool = PLACES.filter(
    (place) => place.kind === kind && (!parentId || place.parent === parentId),
  );
  return pool.find(named) ?? PLACES.find((place) => place.kind === kind && named(place)) ?? null;
}

/** Most specific place id for the legacy text columns. */
function resolvePlaceId(city, district) {
  let region = null;
  let cityPlace = match("city", city);
  let districtPlace = match("district", district, cityPlace?.id);
  if (!districtPlace) districtPlace = match("district", district);

  if (!cityPlace && districtPlace?.parent) {
    const parent = PLACE_BY_ID.get(districtPlace.parent);
    if (parent?.kind === "city") cityPlace = parent;
  }
  region = cityPlace?.parent
    ? (PLACE_BY_ID.get(cityPlace.parent) ?? null)
    : districtPlace?.parent
      ? (PLACE_BY_ID.get(districtPlace.parent) ?? null)
      : null;
  if (region && region.kind !== "region") region = PLACE_BY_ID.get(region.parent) ?? null;

  return districtPlace?.id ?? cityPlace?.id ?? region?.id ?? "";
}

async function listAll() {
  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const page = await db.listDocuments({
      databaseId,
      collectionId: COLLECTION,
      queries: [Query.limit(100), Query.offset(offset)],
    });
    rows.push(...page.documents);
    if (page.documents.length < 100) break;
  }
  return rows;
}

async function attributes() {
  const result = await db.listAttributes({
    databaseId,
    collectionId: COLLECTION,
    queries: [Query.limit(500)],
  });
  return new Set(result.attributes.map((attribute) => attribute.key));
}

async function indexes() {
  const result = await db.listIndexes({
    databaseId,
    collectionId: COLLECTION,
    queries: [Query.limit(500)],
  });
  return result.indexes;
}

async function waitForAttribute() {
  for (;;) {
    const result = await db.listAttributes({
      databaseId,
      collectionId: COLLECTION,
      queries: [Query.limit(500)],
    });
    const found = result.attributes.find((attribute) => attribute.key === PLACE_ATTRIBUTE);
    if (!found || found.status === "available") return;
    if (found.status === "failed") throw new Error("placeId attribute creation failed");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

const rows = await listAll();
const present = await attributes();
const existing = rows.filter((row) => String(row[PLACE_ATTRIBUTE] ?? "").trim()).length;
const missing = rows.filter((row) => !String(row[PLACE_ATTRIBUTE] ?? "").trim());
const resolved = missing.map((row) => ({
  row,
  placeId: String(row[PLACE_ATTRIBUTE] ?? "").trim() || resolvePlaceId(row.city, row.district),
}));
const unresolved = resolved.filter((entry) => !entry.placeId);

console.log(`barbers: ${rows.length} documents`);
console.log(
  `  ${PLACE_ATTRIBUTE} attribute: ${present.has(PLACE_ATTRIBUTE) ? "present" : "MISSING"}`,
);
console.log(`  already structured: ${existing}`);
console.log(`  backfill from city/district: ${resolved.length - unresolved.length}`);
console.log(`  unresolvable: ${unresolved.length}`);
for (const entry of unresolved.slice(0, 10)) {
  console.log(
    `    ${entry.row.$id}: city=${entry.row.city ?? ""} district=${entry.row.district ?? ""}`,
  );
}
console.log(
  `  retired attributes present: ${RETIRED.filter((name) => present.has(name)).join(", ") || "-"}`,
);

if (!apply) {
  console.log("\nDry run. Add --apply to create/backfill, --drop to delete retired columns.");
  process.exit(0);
}

if (!present.has(PLACE_ATTRIBUTE)) {
  await db.createStringAttribute({
    databaseId,
    collectionId: COLLECTION,
    key: PLACE_ATTRIBUTE,
    size: 64,
    required: false,
  });
  await waitForAttribute();
  console.log(`created ${PLACE_ATTRIBUTE}`);
}

let written = 0;
for (const entry of resolved) {
  if (!entry.placeId || String(entry.row[PLACE_ATTRIBUTE] ?? "").trim()) continue;
  const data = { [PLACE_ATTRIBUTE]: entry.placeId };
  // Keep one lifecycle key: `state`, copied from the retired `status` if empty.
  if (present.has("status") && entry.row.status && !entry.row.state) {
    data.state = entry.row.status;
  }
  await db.updateDocument({
    databaseId,
    collectionId: COLLECTION,
    documentId: entry.row.$id,
    data,
  });
  written += 1;
}
console.log(`backfilled ${written} documents`);

if (!drop) {
  console.log("Done. Run again with --drop to delete the retired columns.");
  process.exit(0);
}

if (unresolved.length > 0) {
  console.error("Refusing to drop columns while documents are unresolvable.");
  process.exit(1);
}

// Keep one lifecycle key: `state` is canonical, `status` is the duplicate.
if (present.has("status")) {
  for (const row of rows) {
    if (row.status && !row.state) {
      await db.updateDocument({
        databaseId,
        collectionId: COLLECTION,
        documentId: row.$id,
        data: { state: row.status },
      });
      console.log(`copied status -> state for ${row.$id}`);
    }
  }
}

const indexList = await indexes();
const retiredIndexes = indexList.filter((index) =>
  (index.attributes ?? []).some((attribute) => RETIRED.includes(attribute)),
);
for (const index of retiredIndexes) {
  await db.deleteIndex({ databaseId, collectionId: COLLECTION, key: index.key });
  console.log(`deleted index ${index.key}(${(index.attributes ?? []).join(", ")})`);
}

for (const name of RETIRED) {
  if (!present.has(name)) continue;
  await db.deleteAttribute({ databaseId, collectionId: COLLECTION, key: name });
  console.log(`deleted ${name}`);
}

console.log("Schema cleanup complete.");
