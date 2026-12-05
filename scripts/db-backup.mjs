/**
 * Logical Appwrite database backup (JSON export).
 *
 *   node scripts/db-backup.mjs --out backups/prod-YYYYMMDD-HHmmss.json
 *
 * Read-only. Exports collection documents (including system fields) for
 * recovery/inspection. Backup may contain personal data — store securely, never
 * commit to git. Does NOT export storage files.
 */
import fs from "node:fs";
import path from "node:path";
import { Client, Databases, Query } from "node-appwrite";

const PAGE_SIZE = 100;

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

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function listAll(db, databaseId, collectionId) {
  const rows = [];
  let cursor = null;
  for (;;) {
    const queries = [Query.orderAsc("$id"), Query.limit(PAGE_SIZE)];
    if (cursor) queries.push(Query.cursorAfter(cursor));
    const page = await db.listDocuments({ databaseId, collectionId, queries });
    rows.push(...page.documents);
    if (page.documents.length < PAGE_SIZE) break;
    cursor = page.documents[page.documents.length - 1].$id;
  }
  return rows;
}

async function main() {
  const outPath = arg("--out");
  if (!outPath) {
    console.error("Usage: node scripts/db-backup.mjs --out backups/<env>-YYYYMMDD-HHmmss.json");
    process.exit(1);
  }

  const env = readEnv();
  for (const k of [
    "APPWRITE_ENDPOINT",
    "APPWRITE_PROJECT_ID",
    "APPWRITE_API_KEY",
    "APPWRITE_DATABASE_ID",
  ]) {
    if (!env[k]) throw new Error(`Missing env: ${k}`);
  }

  const client = new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setKey(env.APPWRITE_API_KEY);
  const db = new Databases(client);
  const databaseId = env.APPWRITE_DATABASE_ID;

  const collections = await db.listCollections({ databaseId, queries: [Query.limit(100)] });
  const backup = {
    format: "icone-appwrite-backup-v1",
    createdAt: new Date().toISOString(),
    projectId: env.APPWRITE_PROJECT_ID,
    databaseId,
    collections: {},
  };

  for (const col of collections.collections) {
    const docs = await listAll(db, databaseId, col.$id);
    backup.collections[col.$id] = { total: docs.length, documents: docs };
    console.log(`exported ${col.$id}: ${docs.length}`);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(backup, null, 2));
  console.log(`\nBackup written: ${outPath}`);
  console.log("Note: backup may contain personal data. Store securely. Do not commit.");
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
