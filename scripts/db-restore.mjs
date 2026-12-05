/**
 * Guarded logical restore from a db-backup JSON export.
 *
 * DRY RUN (default, no writes):
 *   node scripts/db-restore.mjs --in backups/file.json --confirm RESTORE:<APPWRITE_DATABASE_ID>
 *
 * APPLY (writes, no deletes):
 *   node scripts/db-restore.mjs --in backups/file.json --confirm RESTORE:<APPWRITE_DATABASE_ID> --apply
 *
 * Safeguards:
 * - Requires explicit --confirm RESTORE:<databaseId> matching target DB.
 * - Dry-run by default; --apply required for writes.
 * - Never deletes documents/collections/attributes.
 * - Upserts by document id (create missing, update existing).
 * - Refuses unknown collections by default unless --allow-unknown-collections is passed.
 */
import fs from "node:fs";
import { Client, Databases } from "node-appwrite";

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
function has(name) {
  return process.argv.includes(name);
}

function stripSystem(doc) {
  const out = {};
  for (const [k, v] of Object.entries(doc)) {
    if (k.startsWith("$")) continue;
    out[k] = v;
  }
  return out;
}

async function main() {
  const input = arg("--in");
  const confirm = arg("--confirm");
  const apply = has("--apply");
  const allowUnknown = has("--allow-unknown-collections");

  if (!input || !confirm) {
    console.error(
      "Usage: node scripts/db-restore.mjs --in <backup.json> --confirm RESTORE:<APPWRITE_DATABASE_ID> [--apply]",
    );
    process.exit(1);
  }

  const backup = JSON.parse(fs.readFileSync(input, "utf8"));
  if (backup.format !== "icone-appwrite-backup-v1") {
    throw new Error(`Unsupported backup format: ${backup.format}`);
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
  const databaseId = env.APPWRITE_DATABASE_ID;
  const expected = `RESTORE:${databaseId}`;
  if (confirm !== expected) {
    throw new Error(`Confirmation mismatch. Pass --confirm ${expected} to target this database.`);
  }

  const client = new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setKey(env.APPWRITE_API_KEY);
  const db = new Databases(client);

  const existing = await db.listCollections({ databaseId, queries: [] });
  const existingIds = new Set(existing.collections.map((c) => c.$id));

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const [collectionId, payload] of Object.entries(backup.collections || {})) {
    if (!existingIds.has(collectionId)) {
      const msg = `collection missing in target: ${collectionId}`;
      if (!allowUnknown) {
        console.error(msg);
        errors++;
        continue;
      }
      console.warn(msg + " (skipped)");
      skipped += payload.documents?.length || 0;
      continue;
    }

    for (const doc of payload.documents || []) {
      const documentId = doc.$id;
      const data = stripSystem(doc);
      if (!documentId) {
        skipped++;
        continue;
      }
      if (!apply) {
        console.log(`[dry-run] upsert ${collectionId}/${documentId}`);
        continue;
      }
      try {
        await db.createDocument({ databaseId, collectionId, documentId, data });
        created++;
      } catch (error) {
        if (error?.code === 409) {
          try {
            await db.updateDocument({ databaseId, collectionId, documentId, data });
            updated++;
          } catch (e) {
            console.error(`update failed ${collectionId}/${documentId}: ${e?.message || e}`);
            errors++;
          }
        } else {
          console.error(`create failed ${collectionId}/${documentId}: ${error?.message || error}`);
          errors++;
        }
      }
    }
  }

  console.log(
    JSON.stringify(
      { apply, databaseId, projectId: env.APPWRITE_PROJECT_ID, created, updated, skipped, errors },
      null,
      2,
    ),
  );
  if (!apply) console.log("Dry run only. Re-run with --apply to write.");
  if (errors > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
