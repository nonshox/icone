/**
 * Reconcile orphaned Appwrite Storage uploads.
 *
 * Dry run (default):
 *   node scripts/cleanup-uploads.mjs
 *
 * Apply deletions (only unreferenced files older than --min-age-hours, default 24):
 *   node scripts/cleanup-uploads.mjs --apply --min-age-hours 24
 *
 * Safe by default: no deletions without --apply. Never touches referenced files.
 */
import fs from "node:fs";
import { Client, Databases, Query, Storage } from "node-appwrite";

const PAGE = 100;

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
function has(name) {
  return process.argv.includes(name);
}
function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function allDocs(db, databaseId, collectionId, select = []) {
  const out = [];
  let cursor = null;
  for (;;) {
    const queries = [
      Query.orderAsc("$id"),
      Query.limit(PAGE),
      ...(select.length ? [Query.select(select)] : []),
    ];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await db.listDocuments({ databaseId, collectionId, queries });
    out.push(...page.documents);
    if (page.documents.length < PAGE) break;
    cursor = page.documents[page.documents.length - 1].$id;
  }
  return out;
}

async function allFiles(storage, bucketId) {
  const out = [];
  let cursor = null;
  for (;;) {
    const queries = [Query.orderAsc("$id"), Query.limit(PAGE)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await storage.listFiles({ bucketId, queries });
    out.push(...page.files);
    if (page.files.length < PAGE) break;
    cursor = page.files[page.files.length - 1].$id;
  }
  return out;
}

function collectRef(value, refs) {
  if (typeof value !== "string") return;
  const v = value.trim();
  if (!v) return;
  // Stored IDs are plain Appwrite file IDs; also accept full /files/<id>/ URLs.
  const m = v.match(/\/files\/([^/]+)\//);
  refs.add(m ? m[1] : v);
}

async function main() {
  const apply = has("--apply");
  const minAgeHours = Number(arg("--min-age-hours", "24"));
  if (!Number.isFinite(minAgeHours) || minAgeHours < 0) throw new Error("Invalid --min-age-hours");

  const env = readEnv();
  for (const k of [
    "APPWRITE_ENDPOINT",
    "APPWRITE_PROJECT_ID",
    "APPWRITE_API_KEY",
    "APPWRITE_DATABASE_ID",
    "APPWRITE_BUCKET_ID",
  ]) {
    if (!env[k]) throw new Error(`Missing env: ${k}`);
  }

  const client = new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setKey(env.APPWRITE_API_KEY);
  const db = new Databases(client);
  const storage = new Storage(client);
  const databaseId = env.APPWRITE_DATABASE_ID;
  const bucketId = env.APPWRITE_BUCKET_ID;

  const refs = new Set();
  for (const row of await allDocs(db, databaseId, "barbers", ["photo", "cover"])) {
    collectRef(row.photo, refs);
    collectRef(row.cover, refs);
  }
  for (const row of await allDocs(db, databaseId, "portfolio", ["url"])) collectRef(row.url, refs);
  for (const row of await allDocs(db, databaseId, "services", ["image"]))
    collectRef(row.image, refs);

  const files = await allFiles(storage, bucketId);
  const cutoff = Date.now() - minAgeHours * 60 * 60 * 1000;
  const orphaned = files.filter((f) => !refs.has(f.$id) && Date.parse(f.$createdAt) <= cutoff);

  console.log(
    JSON.stringify(
      {
        bucketId,
        totalFiles: files.length,
        referenced: refs.size,
        orphaned: orphaned.length,
        minAgeHours,
        apply,
      },
      null,
      2,
    ),
  );
  for (const f of orphaned.slice(0, 50))
    console.log(`${apply ? "delete" : "dry-run"} ${f.$id} ${f.$createdAt} ${f.name || ""}`);

  if (!apply) {
    console.log("Dry run only. Re-run with --apply to delete orphaned files.");
    return;
  }

  let deleted = 0;
  for (const f of orphaned) {
    await storage.deleteFile({ bucketId, fileId: f.$id });
    deleted++;
  }
  console.log(JSON.stringify({ deleted }, null, 2));
}

main().catch((e) => {
  console.error(e?.message || e);
  process.exit(1);
});
