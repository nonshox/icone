/**
 * Creates the Appwrite schema for icone and seeds reference data only.
 *
 *   node scripts/setup-appwrite.mjs
 *
 * Idempotent for creates/updates: existing collections/attributes/indexes are
 * ensured. Obsolete collections/attributes/indexes from the old model are
 * removed when this script runs (per product decision).
 *
 * Naming rules: one word per table, one word per key.
 */
import fs from "node:fs";
import { Client, Databases, Query, Storage } from "node-appwrite";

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
const storage = new Storage(client);
const databaseId = env.APPWRITE_DATABASE_ID;
const bucketId = env.APPWRITE_BUCKET_ID;

const schema = {
  users: {
    attributes: [
      { key: "name", type: "string", size: 64, required: true },
      { key: "phone", type: "string", size: 32, default: "" },
      { key: "username", type: "string", size: 64, default: "" },
      { key: "role", type: "string", size: 16, default: "client" },
      { key: "locale", type: "string", size: 8, default: "uz" },
      { key: "booking", type: "boolean", default: true },
      { key: "reminder", type: "boolean", default: true },
      { key: "business", type: "boolean", default: true },
      { key: "state", type: "string", size: 16, default: "active" },
    ],
    indexes: [
      { key: "role", attributes: ["role"] },
      { key: "state", attributes: ["state"] },
      { key: "phone", attributes: ["phone"] },
      { key: "username", attributes: ["username"] },
    ],
  },

  barbers: {
    attributes: [
      { key: "user", type: "string", size: 36, required: true },
      { key: "name", type: "string", size: 64, required: true },
      { key: "slug", type: "string", size: 64, default: "" },
      { key: "title", type: "string", size: 64, default: "" },
      { key: "bio", type: "string", size: 1024, default: "" },
      { key: "photo", type: "string", size: 512, default: "" },
      { key: "rating", type: "float", default: 0 },
      { key: "address", type: "string", size: 160, default: "" },
      { key: "entrance", type: "string", size: 160, default: "" },
      { key: "city", type: "string", size: 64, default: "Tashkent" },
      { key: "district", type: "string", size: 64, default: "" },
      { key: "lat", type: "float", default: 0 },
      { key: "lng", type: "float", default: 0 },
      { key: "started", type: "string", size: 7, default: "" },
      { key: "skills", type: "string", size: 256, default: "" },
      { key: "phone", type: "string", size: 32, default: "" },
      { key: "telegram", type: "string", size: 64, default: "" },
      { key: "showPhone", type: "boolean", default: true },
      { key: "showTelegram", type: "boolean", default: true },
      { key: "social", type: "string", size: 256, default: "" },
      { key: "policy", type: "string", size: 512, default: "" },
      { key: "confirm", type: "boolean", default: false },
      { key: "buffer", type: "integer", min: 0, max: 120, default: 0 },
      { key: "step", type: "integer", min: 5, max: 60, default: 15 },
      { key: "cutoff", type: "integer", min: 0, max: 1440, default: 120 },
      { key: "views", type: "integer", min: 0, default: 0 },
      { key: "featured", type: "boolean", default: false },
      { key: "verified", type: "boolean", default: false },
      { key: "approved", type: "boolean", default: false },
      { key: "state", type: "string", size: 16, default: "active" },
    ],
    indexes: [
      { key: "user", attributes: ["user"], type: "unique" },
      { key: "slug", attributes: ["slug"], type: "unique" },
      { key: "state", attributes: ["state"] },
      { key: "approved", attributes: ["approved"] },
      { key: "city", attributes: ["city"] },
      { key: "district", attributes: ["district"] },
      { key: "featured", attributes: ["featured"] },
    ],
  },

  services: {
    attributes: [
      { key: "barber", type: "string", size: 36, required: true },
      { key: "name", type: "string", size: 64, required: true },
      { key: "note", type: "string", size: 256, default: "" },
      { key: "price", type: "integer", min: 0, required: true },
      { key: "time", type: "integer", min: 5, max: 480, required: true },
      { key: "buffer", type: "integer", min: 0, max: 120, default: 0 },
      { key: "category", type: "string", size: 16, default: "hair" },
      { key: "image", type: "string", size: 512, default: "" },
      { key: "sort", type: "integer", min: 0, max: 999, default: 0 },
      { key: "featured", type: "boolean", default: false },
      { key: "active", type: "boolean", default: true },
    ],
    indexes: [
      { key: "barber", attributes: ["barber"] },
      { key: "active", attributes: ["barber", "active"] },
      { key: "category", attributes: ["category"] },
      { key: "sort", attributes: ["barber", "sort"] },
    ],
  },

  hours: {
    attributes: [
      { key: "owner", type: "string", size: 36, required: true },
      { key: "day", type: "integer", min: 0, max: 6, required: true },
      { key: "start", type: "integer", min: 0, max: 1440, required: true },
      { key: "end", type: "integer", min: 0, max: 1440, required: true },
    ],
    indexes: [{ key: "week", attributes: ["owner", "day"] }],
  },

  breaks: {
    attributes: [
      { key: "owner", type: "string", size: 36, required: true },
      { key: "day", type: "integer", min: 0, max: 6, required: true },
      { key: "start", type: "integer", min: 0, max: 1440, required: true },
      { key: "end", type: "integer", min: 0, max: 1440, required: true },
      { key: "note", type: "string", size: 64, default: "" },
    ],
    indexes: [{ key: "week", attributes: ["owner", "day"] }],
  },

  days: {
    attributes: [
      { key: "owner", type: "string", size: 36, required: true },
      { key: "date", type: "string", size: 10, required: true },
      { key: "open", type: "boolean", default: false },
      { key: "start", type: "integer", min: 0, max: 1440, default: 0 },
      { key: "end", type: "integer", min: 0, max: 1440, default: 0 },
      { key: "note", type: "string", size: 64, default: "" },
    ],
    indexes: [{ key: "day", attributes: ["owner", "date"], type: "unique" }],
  },

  bookings: {
    attributes: [
      { key: "user", type: "string", size: 36, default: "" },
      { key: "contact", type: "string", size: 36, default: "" },
      { key: "barber", type: "string", size: 36, required: true },
      { key: "service", type: "string", size: 36, default: "" },
      { key: "items", type: "string", size: 4096, default: "[]" },
      { key: "date", type: "string", size: 10, required: true },
      { key: "start", type: "integer", min: 0, max: 1440, required: true },
      { key: "end", type: "integer", min: 0, max: 1440, required: true },
      { key: "price", type: "integer", min: 0, required: true },
      { key: "status", type: "string", size: 12, default: "pending" },
      { key: "source", type: "string", size: 16, default: "online" },
      { key: "note", type: "string", size: 256, default: "" },
      { key: "private", type: "string", size: 512, default: "" },
      { key: "createdby", type: "string", size: 36, default: "" },
    ],
    indexes: [
      { key: "slot", attributes: ["barber", "date", "status"] },
      { key: "day", attributes: ["barber", "date"] },
      { key: "mine", attributes: ["user", "date"] },
      { key: "status", attributes: ["status"] },
      { key: "contact", attributes: ["contact"] },
    ],
  },

  events: {
    attributes: [
      { key: "booking", type: "string", size: 36, required: true },
      { key: "from", type: "string", size: 12, default: "" },
      { key: "to", type: "string", size: 12, required: true },
      { key: "kind", type: "string", size: 16, default: "status" },
      { key: "actor", type: "string", size: 36, default: "" },
      { key: "note", type: "string", size: 256, default: "" },
      { key: "at", type: "integer", min: 0, required: true },
    ],
    indexes: [
      { key: "booking", attributes: ["booking", "at"] },
      { key: "kind", attributes: ["kind", "at"] },
    ],
  },

  reviews: {
    attributes: [
      { key: "user", type: "string", size: 36, required: true },
      { key: "barber", type: "string", size: 36, required: true },
      { key: "booking", type: "string", size: 36, required: true },
      { key: "rate", type: "integer", min: 1, max: 5, required: true },
      { key: "note", type: "string", size: 512, default: "" },
      { key: "reply", type: "string", size: 512, default: "" },
      { key: "state", type: "string", size: 16, default: "open" },
    ],
    indexes: [
      { key: "barber", attributes: ["barber"] },
      { key: "once", attributes: ["booking"], type: "unique" },
      { key: "user", attributes: ["user"] },
      { key: "state", attributes: ["state"] },
    ],
  },

  portfolio: {
    attributes: [
      { key: "barber", type: "string", size: 36, required: true },
      { key: "url", type: "string", size: 512, required: true },
      { key: "note", type: "string", size: 128, default: "" },
      { key: "group", type: "string", size: 64, default: "" },
      { key: "sort", type: "integer", min: 0, max: 999, default: 0 },
      { key: "featured", type: "boolean", default: false },
      { key: "public", type: "boolean", default: true },
    ],
    indexes: [
      { key: "owner", attributes: ["barber", "sort"] },
      { key: "gallery", attributes: ["barber", "public", "sort"] },
    ],
  },

  reminders: {
    attributes: [
      { key: "user", type: "string", size: 36, required: true },
      { key: "booking", type: "string", size: 36, required: true },
      { key: "kind", type: "string", size: 16, default: "before" },
      { key: "date", type: "string", size: 10, required: true },
      { key: "at", type: "integer", min: 0, max: 1439, required: true },
      { key: "state", type: "string", size: 12, default: "pending" },
      { key: "tries", type: "integer", min: 0, max: 100, default: 0 },
      { key: "sentat", type: "integer", min: 0, default: 0 },
    ],
    indexes: [
      { key: "once", attributes: ["booking", "kind"], type: "unique" },
      { key: "due", attributes: ["date", "state", "at"] },
      { key: "booking", attributes: ["booking"] },
    ],
  },

  notifications: {
    attributes: [
      { key: "user", type: "string", size: 36, required: true },
      { key: "title", type: "string", size: 96, required: true },
      { key: "body", type: "string", size: 512, default: "" },
      { key: "kind", type: "string", size: 24, default: "info" },
      { key: "state", type: "string", size: 12, default: "new" },
      { key: "link", type: "string", size: 256, default: "" },
      { key: "source", type: "string", size: 24, default: "" },
      { key: "target", type: "string", size: 36, default: "" },
      { key: "readat", type: "integer", min: 0, default: 0 },
    ],
    indexes: [
      { key: "inbox", attributes: ["user", "state"] },
      { key: "user", attributes: ["user"] },
    ],
  },

  contacts: {
    attributes: [
      { key: "owner", type: "string", size: 36, required: true },
      { key: "user", type: "string", size: 36, default: "" },
      { key: "name", type: "string", size: 64, required: true },
      { key: "phone", type: "string", size: 32, default: "" },
      { key: "note", type: "string", size: 512, default: "" },
      { key: "state", type: "string", size: 16, default: "active" },
    ],
    indexes: [
      { key: "owner", attributes: ["owner"] },
      { key: "ownerphone", attributes: ["owner", "phone"] },
      { key: "owneruser", attributes: ["owner", "user"] },
      { key: "ownername", attributes: ["owner", "name"] },
    ],
  },

  support: {
    attributes: [
      { key: "user", type: "string", size: 36, required: true },
      { key: "kind", type: "string", size: 16, default: "support" },
      { key: "target", type: "string", size: 36, default: "" },
      { key: "topic", type: "string", size: 64, default: "" },
      { key: "body", type: "string", size: 1024, required: true },
      { key: "reply", type: "string", size: 1024, default: "" },
      { key: "state", type: "string", size: 16, default: "open" },
      { key: "actor", type: "string", size: 36, default: "" },
    ],
    indexes: [
      { key: "state", attributes: ["state"] },
      { key: "user", attributes: ["user"] },
      { key: "kind", attributes: ["kind", "state"] },
      { key: "target", attributes: ["target", "kind"] },
    ],
  },

  settings: {
    attributes: [
      { key: "data", type: "string", size: 4096, default: "{}" },
      { key: "updatedby", type: "string", size: 36, default: "" },
    ],
    indexes: [],
  },

  ratelimit: {
    attributes: [
      { key: "count", type: "integer", min: 0, default: 0 },
      { key: "expires", type: "integer", min: 0, default: 0 },
      { key: "window", type: "integer", min: 0, default: 0 },
    ],
    indexes: [],
  },

  migrations: {
    attributes: [
      { key: "version", type: "integer", min: 0, default: 0 },
      { key: "at", type: "integer", min: 0, default: 0 },
      { key: "note", type: "string", size: 128, default: "" },
    ],
    indexes: [],
  },
};

/** Keep in sync with the last step in scripts/migrate.mjs. */
const SCHEMA_VERSION = 9;

const LEGACY_COLLECTIONS = [
  "applications",
  "places",
  "categories",
  "offers",
  "conversations",
  "reports",
  "tickets",
  "audit",
  "customers",
  "apptlog",
  "payments",
  "promotions",
];

const LEGACY_ATTRIBUTES = {
  users: ["prefs", "plan"],
  barbers: ["cover", "place", "facilities", "langs", "years", "active"],
  services: [],
  hours: ["barber", "kind"],
  breaks: ["barber", "kind"],
  days: ["barber", "kind"],
  bookings: ["client", "customer", "innote"],
  reviews: [],
  portfolio: [],
  reminders: [],
  notifications: [],
  support: [],
  settings: [],
  ratelimit: [],
  migrations: [],
  events: [],
  contacts: [],
};

const LEGACY_INDEXES = {
  hours: ["lookup", "week_old"],
  breaks: ["week_old"],
  days: ["lookup", "scope"],
  bookings: ["slot", "day", "mine", "status", "contact", "staffday", "agenda", "state"],
  reminders: ["once", "due"],
  portfolio: ["owner", "gallery"],
  barbers: ["active", "user", "slug", "state", "approved", "city", "district", "featured"],
  users: ["role", "state", "phone", "username"],
  notifications: ["inbox", "user"],
  support: ["queue", "mine", "state", "user", "kind", "target"],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (message) => console.log(message);

async function ensureBucket() {
  if (!bucketId) {
    log("bucket: APPWRITE_BUCKET_ID is not set — uploads are unavailable");
    return;
  }
  const permissions = ['read("any")'];
  try {
    const existing = await storage.getBucket({ bucketId });
    if (
      !existing.enabled ||
      JSON.stringify(existing.$permissions ?? []) !== JSON.stringify(permissions)
    ) {
      await storage.updateBucket({
        bucketId,
        name: existing.name || "icone",
        enabled: true,
        fileSecurity: false,
        permissions,
      });
      log(`bucket ${bucketId}: public read enabled`);
    } else {
      log(`bucket ${bucketId}: already public`);
    }
  } catch (error) {
    if (error.code !== 404) throw error;
    await storage.createBucket({
      bucketId,
      name: "icone",
      enabled: true,
      fileSecurity: false,
      permissions,
      maximumFileSize: 5 * 1024 * 1024,
      allowedFileExtensions: ["jpg", "jpeg", "png", "webp", "avif"],
    });
    log(`bucket ${bucketId}: created with public read`);
  }
}

async function ensureCollection(id) {
  try {
    await db.getCollection({ databaseId, collectionId: id });
    log(`  = ${id}`);
  } catch (error) {
    if (error.code !== 404) throw error;
    await db.createCollection({
      databaseId,
      collectionId: id,
      name: id,
      permissions: [],
      documentSecurity: false,
    });
    log(`  + ${id}`);
  }
}

async function ensureAttribute(collectionId, spec) {
  const existing = await db.getCollection({ databaseId, collectionId });
  if (existing.attributes.some((attribute) => attribute.key === spec.key)) return;

  if (spec.type === "string") {
    await db.createStringAttribute({
      databaseId,
      collectionId,
      key: spec.key,
      size: spec.size,
      required: spec.required ?? false,
      xdefault: spec.default ?? null,
    });
  } else if (spec.type === "integer") {
    await db.createIntegerAttribute({
      databaseId,
      collectionId,
      key: spec.key,
      required: spec.required ?? false,
      min: spec.min ?? null,
      max: spec.max ?? null,
      xdefault: spec.default ?? null,
    });
  } else if (spec.type === "float") {
    await db.createFloatAttribute({
      databaseId,
      collectionId,
      key: spec.key,
      required: spec.required ?? false,
      min: spec.min ?? null,
      max: spec.max ?? null,
      xdefault: spec.default ?? null,
    });
  } else if (spec.type === "boolean") {
    await db.createBooleanAttribute({
      databaseId,
      collectionId,
      key: spec.key,
      required: spec.required ?? false,
      xdefault: spec.default ?? null,
    });
  } else {
    throw new Error(`unknown attribute type ${spec.type}`);
  }
  log(`    + ${collectionId}.${spec.key} (${spec.type})`);
}

async function waitForAttributes(collectionId, keys) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const collection = await db.getCollection({ databaseId, collectionId });
    const pending = collection.attributes.filter(
      (attribute) => keys.includes(attribute.key) && attribute.status !== "available",
    );
    if (pending.length === 0) return;
    await sleep(500);
  }
  throw new Error(`attributes still processing on ${collectionId}`);
}

async function ensureIndex(collectionId, spec) {
  const collection = await db.getCollection({ databaseId, collectionId });
  const existing = collection.indexes.find((index) => index.key === spec.key);
  const same =
    existing &&
    (existing.type ?? "key") === (spec.type ?? "key") &&
    JSON.stringify(existing.attributes ?? []) === JSON.stringify(spec.attributes);
  if (same) return;
  if (existing) {
    await db.deleteIndex({ databaseId, collectionId, key: spec.key });
    log(`    - ${collectionId}.${spec.key} (index recreated)`);
    // wait a bit for deletion to settle
    await sleep(300);
  }
  await db.createIndex({
    databaseId,
    collectionId,
    key: spec.key,
    type: spec.type ?? "key",
    attributes: spec.attributes,
  });
  log(`    + ${collectionId}.${spec.key} (${spec.attributes.join(", ")})`);
}

async function deleteLegacyIndex(collectionId, key) {
  try {
    const collection = await db.getCollection({ databaseId, collectionId });
    if (!collection.indexes.some((index) => index.key === key)) return;
    await db.deleteIndex({ databaseId, collectionId, key });
    log(`    - ${collectionId}.${key} (index)`);
  } catch (error) {
    if (error.code !== 404) throw error;
  }
}

async function deleteLegacyAttribute(collectionId, key) {
  try {
    const collection = await db.getCollection({ databaseId, collectionId });
    if (!collection.attributes.some((attribute) => attribute.key === key)) return;
    await db.deleteAttribute({ databaseId, collectionId, key });
    log(`    - ${collectionId}.${key} (attribute)`);
  } catch (error) {
    if (error.code !== 404) throw error;
  }
}

async function deleteLegacyCollection(collectionId) {
  try {
    await db.getCollection({ databaseId, collectionId });
    try {
      await db.deleteCollection({ databaseId, collectionId });
    } catch (error) {
      // TablesDB databases require the tables endpoint.
      if (error?.type === "database_type_unsupported" || error?.code === 400) {
        const endpoint = String(env.APPWRITE_ENDPOINT).replace(/\/$/, "");
        const res = await fetch(`${endpoint}/tablesdb/${databaseId}/tables/${collectionId}`, {
          method: "DELETE",
          headers: {
            "content-type": "application/json",
            "X-Appwrite-Project": env.APPWRITE_PROJECT_ID,
            "X-Appwrite-Key": env.APPWRITE_API_KEY,
          },
        });
        if (!res.ok && res.status !== 404) {
          const text = await res.text();
          throw new Error(`delete table ${collectionId} failed: ${res.status} ${text}`);
        }
      } else {
        throw error;
      }
    }
    log(`  - ${collectionId} (collection)`);
  } catch (error) {
    if (error.code !== 404) throw error;
  }
}

async function recordSchemaVersion() {
  const documentId = "schema";
  const data = { version: SCHEMA_VERSION, at: Date.now(), note: "db:setup" };
  try {
    const current = await db.getDocument({ databaseId, collectionId: "migrations", documentId });
    if (Number(current.version ?? 0) >= SCHEMA_VERSION) {
      log(`schema version: ${current.version} (current)`);
      return;
    }
    await db.updateDocument({ databaseId, collectionId: "migrations", documentId, data });
  } catch (error) {
    if (error.code !== 404) throw error;
    await db.createDocument({ databaseId, collectionId: "migrations", documentId, data });
  }
  log(`schema version: ${SCHEMA_VERSION}`);
}

async function main() {
  log(`\nDatabase: ${databaseId}\n`);

  try {
    await db.listCollections({ databaseId, queries: [Query.limit(1)] });
  } catch (error) {
    if (error.code === 401) {
      log(
        "The API key is missing database scopes. In Appwrite console →\n" +
          "Project → API Keys → your server key, enable: databases.read/write,\n" +
          "collections.read/write, attributes.read/write, indexes.read/write,\n" +
          "documents.read/write. Then re-run this script.\n",
      );
      process.exit(1);
    }
    throw error;
  }

  try {
    await db.get({ databaseId });
  } catch (error) {
    if (error.code === 404) {
      await db.create({ databaseId, name: databaseId });
      log(`  + database ${databaseId}`);
    } else {
      throw error;
    }
  }

  for (const [collectionId, definition] of Object.entries(schema)) {
    log(`collection ${collectionId}`);
    await ensureCollection(collectionId);

    for (const attribute of definition.attributes) {
      await ensureAttribute(collectionId, attribute);
    }

    await waitForAttributes(
      collectionId,
      definition.attributes.map((attribute) => attribute.key),
    );

    for (const index of definition.indexes) {
      await ensureIndex(collectionId, index);
    }
  }

  // Remove legacy indexes/attributes/collections after target schema is ensured.
  for (const [collectionId, keys] of Object.entries(LEGACY_INDEXES)) {
    for (const key of keys) {
      // don't delete indexes that are still desired
      const desired = new Set((schema[collectionId]?.indexes ?? []).map((i) => i.key));
      if (desired.has(key)) continue;
      await deleteLegacyIndex(collectionId, key);
    }
  }
  for (const [collectionId, keys] of Object.entries(LEGACY_ATTRIBUTES)) {
    for (const key of keys) {
      const desired = new Set((schema[collectionId]?.attributes ?? []).map((a) => a.key));
      if (desired.has(key)) continue;
      await deleteLegacyAttribute(collectionId, key);
    }
  }
  for (const collectionId of LEGACY_COLLECTIONS) {
    await deleteLegacyCollection(collectionId);
  }

  await recordSchemaVersion();

  log(`bucket ${bucketId}`);
  await ensureBucket();

  const summary = await Promise.all(
    Object.keys(schema).map(async (collectionId) => {
      const { total } = await db.listDocuments({
        databaseId,
        collectionId,
        queries: [Query.limit(1)],
      });
      return `${collectionId}: ${total}`;
    }),
  );

  log(`\ndone — ${summary.join(", ")}\n`);
}

await main();
