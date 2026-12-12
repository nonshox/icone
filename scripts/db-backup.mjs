// Read-only backup of the product collections to JSON files.
//
// Usage: node --env-file=.env scripts/db-backup.mjs [--out=path]
//
// Requires APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY and
// APPWRITE_DATABASE_ID. Never writes to Appwrite.

import fs from "node:fs";
import path from "node:path";
import { Client, Databases, Query } from "node-appwrite";

const COLLECTIONS = [
  "users",
  "barbers",
  "services",
  "hours",
  "breaks",
  "days",
  "bookings",
  "events",
  "reviews",
  "portfolio",
  "reminders",
  "notifications",
  "settings",
  "support",
  "signals",
  // Legacy collections are exported too (skipped when absent) so they can be
  // archived before any migration deletes them.
  "contacts",
  "applications",
  "working_hours",
  "day_overrides",
  "booking_items",
];

const required = [
  "APPWRITE_ENDPOINT",
  "APPWRITE_PROJECT_ID",
  "APPWRITE_API_KEY",
  "APPWRITE_DATABASE_ID",
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(`Missing environment: ${missing.join(", ")}`);
  process.exit(1);
}

const arg = process.argv.find((value) => value.startsWith("--out="));
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outDir = arg ? arg.slice("--out=".length) : path.join("backups", stamp);

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const db = new Databases(client);
const databaseId = process.env.APPWRITE_DATABASE_ID;

fs.mkdirSync(outDir, { recursive: true });

const manifest = { exportedAt: new Date().toISOString(), databaseId, collections: {} };

for (const collectionId of COLLECTIONS) {
  const documents = [];
  try {
    for (let offset = 0; offset < 100_000; offset += 100) {
      const page = await db.listDocuments({
        databaseId,
        collectionId,
        queries: [Query.limit(100), Query.offset(offset)],
      });
      documents.push(...page.documents);
      if (page.documents.length < 100) break;
    }
  } catch (error) {
    if (error?.code === 404) {
      console.log(`skip ${collectionId}: collection not found`);
      continue;
    }
    throw error;
  }

  fs.writeFileSync(path.join(outDir, `${collectionId}.json`), JSON.stringify(documents, null, 2));
  manifest.collections[collectionId] = documents.length;
  console.log(`${collectionId}: ${documents.length} documents`);
}

fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`backup written to ${outDir}`);
