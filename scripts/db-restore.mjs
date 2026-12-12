// Restore documents from a db-backup output directory.
//
// Usage: node --env-file=.env scripts/db-restore.mjs --from=backups/<stamp> --yes
//
// Restores database documents only (not auth users, files or the bucket).
// Existing documents with the same id are updated; missing ones are created.
// Requires an explicit --yes because it overwrites live rows.

import fs from "node:fs";
import path from "node:path";
import { Client, Databases } from "node-appwrite";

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

const fromArg = process.argv.find((value) => value.startsWith("--from="));
if (!fromArg) {
  console.error("Pass --from=backups/<stamp>");
  process.exit(1);
}
if (!process.argv.includes("--yes")) {
  console.error("Restore overwrites live rows. Re-run with --yes when you are sure.");
  process.exit(1);
}

const dir = fromArg.slice("--from=".length);
const manifestPath = path.join(dir, "manifest.json");
if (!fs.existsSync(manifestPath)) {
  console.error(`No manifest at ${manifestPath}`);
  process.exit(1);
}

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const db = new Databases(client);
const databaseId = process.env.APPWRITE_DATABASE_ID;

for (const file of fs.readdirSync(dir)) {
  if (!file.endsWith(".json") || file === "manifest.json") continue;
  const collectionId = file.slice(0, -".json".length);
  const documents = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  console.log(`${collectionId}: restoring ${documents.length}`);

  for (const document of documents) {
    const {
      $id,
      $sequence,
      $collectionId,
      $databaseId,
      $createdAt,
      $updatedAt,
      $permissions,
      ...data
    } = document;
    void $sequence;
    void $collectionId;
    void $databaseId;
    void $createdAt;
    void $updatedAt;
    void $permissions;

    try {
      await db.updateDocument({ databaseId, collectionId, documentId: $id, data });
    } catch (error) {
      if (error?.code !== 404) throw error;
      await db.createDocument({ databaseId, collectionId, documentId: $id, data });
    }
  }
}

console.log("restore complete");
