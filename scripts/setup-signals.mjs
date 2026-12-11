// Create the public "signals" collection used by Appwrite Realtime.
//
// The collection holds one opaque document per account (document id = an HMAC
// token). It has public read so a browser can subscribe without ever seeing the
// session secret; only the server (API key) can write.
//
// Usage: node scripts/setup-signals.mjs
// Requires APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_API_KEY and
// APPWRITE_DATABASE_ID in the environment (.env is loaded by the caller).

import { Client, Databases, Permission, Role } from "node-appwrite";

const COLLECTION = "signals";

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

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const databases = new Databases(client);
const databaseId = process.env.APPWRITE_DATABASE_ID;

async function main() {
  try {
    await databases.getCollection({ databaseId, collectionId: COLLECTION });
    console.log(`Collection "${COLLECTION}" already exists.`);
    return;
  } catch {
    // create below
  }

  await databases.createCollection({
    databaseId,
    collectionId: COLLECTION,
    name: "Realtime signals",
    permissions: [Permission.read(Role.any())],
    documentSecurity: false,
  });
  await databases.createStringAttribute({
    databaseId,
    collectionId: COLLECTION,
    key: "kind",
    size: 32,
    required: true,
  });
  await databases.createIntegerAttribute({
    databaseId,
    collectionId: COLLECTION,
    key: "at",
    required: true,
  });

  for (const key of ["kind", "at"]) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const attribute = await databases.getAttribute({
        databaseId,
        collectionId: COLLECTION,
        key,
      });
      if (attribute.status === "available") break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  console.log(`Created "${COLLECTION}" with public read and server-only writes.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
