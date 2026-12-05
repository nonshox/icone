/**
 * Read-only Appwrite schema/config verification.
 *
 *   node scripts/db-verify.mjs
 *   node scripts/db-verify.mjs --json
 *
 * Checks required env vars (presence only), connects, verifies migrations/schema
 * version matches code, and confirms required collections exist. Never prints
 * secrets and never writes data.
 */
import fs from "node:fs";
import { Client, Databases } from "node-appwrite";

const SCHEMA_VERSION = 8;
// Must match lib/appwrite/db.ts TABLES plus schema-managed collections.
const REQUIRED_COLLECTIONS = [
  "users",
  "barbers",
  "services",
  "hours",
  "breaks",
  "days",
  "bookings",
  "apptlog",
  "customers",
  "ratelimit",
  "migrations",
  "reviews",
  "categories",
  "places",
  "portfolio",
  "reminders",
  "notifications",
  "applications",
  "reports",
  "tickets",
  "audit",
  "settings",
  "offers",
  "conversations",
];
const REQUIRED_ENV = [
  "APPWRITE_ENDPOINT",
  "APPWRITE_PROJECT_ID",
  "APPWRITE_API_KEY",
  "APPWRITE_DATABASE_ID",
  "APPWRITE_BUCKET_ID",
];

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

const args = new Set(process.argv.slice(2));
const json = args.has("--json");

function out(result) {
  if (json) console.log(JSON.stringify(result, null, 2));
  else {
    for (const line of result.lines) console.log(line);
  }
}

async function main() {
  const env = readEnv();
  const missingEnv = REQUIRED_ENV.filter((k) => !env[k]);
  const lines = [];
  const result = {
    ok: false,
    missingEnv,
    projectId: env.APPWRITE_PROJECT_ID || null,
    databaseId: env.APPWRITE_DATABASE_ID || null,
    endpoint: env.APPWRITE_ENDPOINT ? "[set]" : null,
    schemaVersion: null,
    expectedSchemaVersion: SCHEMA_VERSION,
    missingCollections: [],
    lines,
  };

  lines.push("Appwrite DB verify (read-only)");
  lines.push(`endpoint: ${env.APPWRITE_ENDPOINT ? "[set]" : "[missing]"}`);
  lines.push(`project: ${env.APPWRITE_PROJECT_ID || "[missing]"}`);
  lines.push(`database: ${env.APPWRITE_DATABASE_ID || "[missing]"}`);
  lines.push(`api key: ${env.APPWRITE_API_KEY ? "[set]" : "[missing]"}`);

  if (missingEnv.length) {
    lines.push(`missing env: ${missingEnv.join(", ")}`);
    out(result);
    process.exit(1);
  }

  const client = new Client()
    .setEndpoint(env.APPWRITE_ENDPOINT)
    .setProject(env.APPWRITE_PROJECT_ID)
    .setKey(env.APPWRITE_API_KEY);
  const db = new Databases(client);
  const databaseId = env.APPWRITE_DATABASE_ID;

  try {
    const doc = await db.getDocument({
      databaseId,
      collectionId: "migrations",
      documentId: "schema",
    });
    result.schemaVersion = Number(doc.version ?? 0);
    lines.push(`schema version: ${result.schemaVersion} (expected ${SCHEMA_VERSION})`);
  } catch (error) {
    lines.push(`schema version: unavailable (${error?.code || "error"})`);
  }

  for (const collectionId of REQUIRED_COLLECTIONS) {
    try {
      await db.getCollection({ databaseId, collectionId });
    } catch (error) {
      if (error?.code === 404) result.missingCollections.push(collectionId);
      else result.missingCollections.push(`${collectionId} (error ${error?.code || "unknown"})`);
    }
  }
  if (result.missingCollections.length) {
    lines.push(`missing collections: ${result.missingCollections.join(", ")}`);
  } else {
    lines.push(
      `collections: ${REQUIRED_COLLECTIONS.length}/${REQUIRED_COLLECTIONS.length} present`,
    );
  }

  try {
    const { Storage } = await import("node-appwrite");
    const storage = new Storage(client);
    const bucket = await storage.getBucket({ bucketId: env.APPWRITE_BUCKET_ID });
    result.bucket = { id: bucket.$id, enabled: bucket.enabled, fileSecurity: bucket.fileSecurity };
    lines.push(
      `bucket: ${bucket.$id} (enabled=${bucket.enabled}, fileSecurity=${bucket.fileSecurity})`,
    );
  } catch (error) {
    result.bucketError = error?.code || "error";
    lines.push(`bucket: unavailable (${error?.code || "error"})`);
  }

  result.ok =
    missingEnv.length === 0 &&
    result.schemaVersion === SCHEMA_VERSION &&
    result.missingCollections.length === 0;
  lines.push(result.ok ? "VERIFY: OK" : "VERIFY: FAILED");
  out(result);
  if (!result.ok) process.exit(1);
}

main().catch((error) => {
  const message = error?.message || String(error);
  console.error(
    JSON.stringify({ ok: false, error: { message, code: error?.code || "verify_failed" } }),
  );
  process.exit(1);
});
