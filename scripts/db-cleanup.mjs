// Bounded data cleanup. Dry-run by default; pass --yes to delete.
//
// Usage:
//   node --env-file=.env scripts/db-cleanup.mjs            # report only
//   node --env-file=.env scripts/db-cleanup.mjs --yes      # delete safe rows
//   node --env-file=.env scripts/db-cleanup.mjs --yes --auth
//   node --env-file=.env scripts/db-cleanup.mjs --yes --events
//
// Safe set: expired rate-limit/lease rows, old Realtime signals and read
// notifications. --auth additionally removes abandoned otp_/chat_ auth users.
// --events additionally removes event-log rows older than a year.

import { Client, Databases, Query, Users } from "node-appwrite";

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

const flags = new Set(process.argv.slice(2));
const apply = flags.has("--yes");
const withAuth = flags.has("--auth");
const withEvents = flags.has("--events");

const client = new Client()
  .setEndpoint(process.env.APPWRITE_ENDPOINT)
  .setProject(process.env.APPWRITE_PROJECT_ID)
  .setKey(process.env.APPWRITE_API_KEY);
const db = new Databases(client);
const databaseId = process.env.APPWRITE_DATABASE_ID;
const now = Date.now();
const DAY = 86_400_000;

/** Collect matching document ids, then delete them (offset paging skips rows). */
async function collect(collectionId, queries) {
  const ids = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    try {
      const page = await db.listDocuments({
        databaseId,
        collectionId,
        queries: [...queries, Query.limit(100), Query.offset(offset)],
      });
      ids.push(...page.documents.map((row) => row.$id));
      if (page.documents.length < 100) break;
    } catch (error) {
      if (error?.code === 404) return [];
      throw error;
    }
  }
  return ids;
}

async function removeAll(collectionId, ids) {
  if (!apply) return;
  for (let index = 0; index < ids.length; index += 10) {
    await Promise.all(
      ids
        .slice(index, index + 10)
        .map((id) => db.deleteDocument({ databaseId, collectionId, documentId: id })),
    );
  }
}

const jobs = [
  {
    name: "expired rate-limit / coordination leases",
    collection: "ratelimit",
    queries: [Query.lessThan("expires", now - 7 * DAY)],
  },
  {
    name: "old realtime signals",
    collection: "signals",
    queries: [Query.lessThan("at", now - 30 * DAY)],
  },
  {
    name: "read notifications older than 90 days",
    collection: "notifications",
    queries: [
      Query.or([Query.greaterThan("read_at", 0), Query.equal("state", "read")]),
      Query.lessThan("$createdAt", new Date(now - 90 * DAY).toISOString()),
    ],
  },
  ...(withEvents
    ? [
        {
          name: "event log older than one year",
          collection: "events",
          queries: [Query.lessThan("$createdAt", new Date(now - 365 * DAY).toISOString())],
        },
      ]
    : []),
];

for (const job of jobs) {
  const ids = await collect(job.collection, job.queries);
  console.log(`${apply ? "delete" : "would delete"} ${ids.length} - ${job.name}`);
  await removeAll(job.collection, ids);
}

if (withAuth) {
  const users = new Users(client);
  const abandoned = [];
  for (let offset = 0; offset < 5000; offset += 100) {
    const page = await users.list({ queries: [Query.limit(100), Query.offset(offset)] });
    for (const user of page.users) {
      const helper = user.$id.startsWith("otp_") || user.$id.startsWith("chat_");
      if (helper && Date.parse(user.$createdAt) < now - DAY) abandoned.push(user.$id);
    }
    if (page.users.length < 100) break;
  }
  console.log(`${apply ? "delete" : "would delete"} ${abandoned.length} - abandoned auth users`);
  if (apply) {
    for (const userId of abandoned) {
      await users.delete({ userId }).catch((error) => {
        if (error?.code !== 404) throw error;
      });
    }
  }
}

if (!apply) console.log("dry run: pass --yes to delete");
