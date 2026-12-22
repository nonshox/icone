// Read-only schema check: required collections and the attributes the code
// depends on. Exits non-zero when something is missing.
//
// Usage: node --env-file=.env scripts/db-verify.mjs

import { Client, Databases, Query } from "node-appwrite";

const REQUIRED = {
  users: ["name", "role", "state", "locale", "booking", "reminder"],
  barbers: ["name", "user", "state", "slug", "placeId", "location", "confirm", "step", "buffer", "cutoff"],
  services: ["name", "price", "active", "barber", "barber_id", "duration_min"],
  bookings: [
    "user",
    "barber",
    "date",
    "status",
    "start",
    "start_minute",
    "end_minute",
    "customer_id",
    "barber_id",
    "customer_name",
    "total_price",
  ],
  reviews: ["barber", "barber_id", "booking", "booking_id", "customer_id", "rating", "status"],
  notifications: ["user", "user_id", "title", "body", "read_at", "readat"],
  reminders: ["booking", "booking_id", "user", "user_id", "due_at", "status"],
  portfolio: ["barber", "barber_id", "file_id", "visible", "sort_order"],
  hours: ["owner", "day", "start", "end"],
  breaks: ["owner", "day", "start", "end"],
  days: ["owner", "date", "open", "start", "end"],
  settings: ["data"],
  support: ["message", "body", "status"],
};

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
const db = new Databases(client);
const databaseId = process.env.APPWRITE_DATABASE_ID;

let failures = 0;

for (const [collectionId, attributes] of Object.entries(REQUIRED)) {
  try {
    const collection = await db.getCollection({ databaseId, collectionId });
    const present = new Set(
      (
        await db.listAttributes({
          databaseId,
          collectionId,
          queries: [Query.limit(200)],
        })
      ).attributes.map((row) => row.key),
    );
    const absent = attributes.filter((key) => !present.has(key));
    if (absent.length > 0) {
      failures += 1;
      console.error(`${collectionId}: missing ${absent.join(", ")}`);
    } else {
      console.log(`${collectionId}: ok (${collection.$id})`);
    }
  } catch (error) {
    failures += 1;
    console.error(
      `${collectionId}: ${error?.code === 404 ? "collection not found" : error.message}`,
    );
  }
}

if (failures > 0) {
  console.error(`${failures} collection(s) failed verification`);
  process.exit(1);
}
console.log("schema verification passed");
