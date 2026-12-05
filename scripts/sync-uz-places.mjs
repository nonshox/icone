import fs from "fs";
import { Client, Databases, Query } from "node-appwrite";

function readEnv() {
  const file = fs.readFileSync(".env", "utf8");
  return Object.fromEntries(
    file
      .split(/\r?\n/)
      .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
      }),
  );
}

const env = readEnv();
const client = new Client()
  .setEndpoint(env.APPWRITE_ENDPOINT)
  .setProject(env.APPWRITE_PROJECT_ID)
  .setKey(env.APPWRITE_API_KEY);
const db = new Databases(client);
const databaseId = env.APPWRITE_DATABASE_ID;
const tableId = "places";

const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
const regions = readJson("scripts/data/regions.json");
const districts = readJson("scripts/data/districts.json");
const villages = readJson("scripts/data/villages.json");

const norm = (value) => String(value ?? "").trim();

const rows = [];
const seen = new Set();
function pushRow(row) {
  const key = `${row.kind}|${row.parent}|${row.name.toLowerCase().trim()}`;
  if (seen.has(key)) return;
  seen.add(key);
  rows.push(row);
}

for (const row of regions) {
  pushRow({
    id: `reg_${row.id}`,
    name: norm(row.name_uz),
    ru: norm(row.name_ru),
    en: norm(row.name_uz),
    kind: "region",
    parent: "",
    lat: 0,
    lng: 0,
    sort: Math.min(999, Number(row.id) || 0),
    active: true,
  });
}
for (const row of districts) {
  pushRow({
    id: `dist_${row.id}`,
    name: norm(row.name_uz),
    ru: norm(row.name_ru),
    en: norm(row.name_uz),
    kind: "district",
    parent: `reg_${row.region_id}`,
    lat: 0,
    lng: 0,
    sort: Math.min(999, Number(row.id) || 0),
    active: true,
  });
}
for (const row of villages) {
  pushRow({
    id: `vil_${row.id}`,
    name: norm(row.name_uz),
    ru: norm(row.name_ru),
    en: norm(row.name_uz),
    kind: "village",
    parent: `dist_${row.district_id}`,
    lat: 0,
    lng: 0,
    sort: Math.min(999, Number(row.id) || 0),
    active: true,
  });
}

async function listAll() {
  const out = [];
  let cursor = null;
  for (;;) {
    const queries = [Query.limit(100)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const res = await db.listDocuments({ databaseId, collectionId: tableId, queries });
    out.push(...res.documents);
    if (res.documents.length < 100) break;
    cursor = res.documents[res.documents.length - 1].$id;
  }
  return out;
}

const existing = await listAll();
const byId = new Map(existing.map((doc) => [doc.$id, doc]));
const coordByName = new Map();
for (const doc of existing) {
  const key = `${norm(doc.kind)}|${norm(doc.name).toLowerCase()}`;
  if (Number(doc.lat) || Number(doc.lng)) coordByName.set(key, doc);
}

let created = 0;
let updated = 0;
let skipped = 0;

for (const row of rows) {
  const old = byId.get(row.id);
  const coord = coordByName.get(`${row.kind}|${row.name.toLowerCase()}`);
  const data = {
    name: row.name,
    ru: row.ru,
    en: row.en,
    kind: row.kind,
    parent: row.parent,
    lat: row.lat || Number(coord?.lat || 0),
    lng: row.lng || Number(coord?.lng || 0),
    sort: row.sort,
    active: row.active,
  };

  if (!old) {
    await db.createDocument({ databaseId, collectionId: tableId, documentId: row.id, data });
    created += 1;
  } else {
    const same = ["name", "ru", "en", "kind", "parent", "lat", "lng", "sort", "active"].every(
      (key) => (old[key] ?? (typeof data[key] === "number" ? 0 : "")) === data[key],
    );
    if (same) {
      skipped += 1;
    } else {
      await db.updateDocument({ databaseId, collectionId: tableId, documentId: row.id, data });
      updated += 1;
    }
  }

  if ((created + updated + skipped) % 250 === 0) {
    console.log({ progress: created + updated + skipped, created, updated, skipped });
  }
}

// Deactivate legacy rows that don't belong to the canonical reg_/dist_/vil_ scheme.
let deactivated = 0;
for (const doc of existing) {
  const id = String(doc.$id);
  if (id.startsWith("reg_") || id.startsWith("dist_") || id.startsWith("vil_")) continue;
  if (!doc.active) continue;
  await db.updateDocument({
    databaseId,
    collectionId: tableId,
    documentId: id,
    data: { active: false },
  });
  deactivated += 1;
}

// Deactivate duplicate active rows (same kind+parent+name), keep first seen.
const after = await listAll();
const seenActive = new Set();
let deduped = 0;
for (const doc of after) {
  if (!doc.active) continue;
  const key = `${norm(doc.kind)}|${norm(doc.parent)}|${norm(doc.name).toLowerCase()}`;
  if (seenActive.has(key)) {
    await db.updateDocument({
      databaseId,
      collectionId: tableId,
      documentId: doc.$id,
      data: { active: false },
    });
    deduped += 1;
    continue;
  }
  seenActive.add(key);
}

console.log({
  total: rows.length,
  existing: existing.length,
  created,
  updated,
  skipped,
  deactivatedLegacy: deactivated,
  deduped,
});
