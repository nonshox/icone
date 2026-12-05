import fs from "fs";
import { Client, Users, Databases, Query } from "node-appwrite";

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
const users = new Users(client);
const db = new Databases(client);
const databaseId = env.APPWRITE_DATABASE_ID;
const tableId = "users";

let total = 0;
let updated = 0;
let skipped = 0;
let offset = 0;
const limit = 100;

for (;;) {
  const res = await users.list([Query.limit(limit), Query.offset(offset)]);
  if (!res.users.length) break;
  for (const user of res.users) {
    total += 1;
    const username = String(user.prefs?.telegramUsername ?? "").trim();
    if (!username) {
      skipped += 1;
      continue;
    }
    try {
      const doc = await db.getDocument({ databaseId, collectionId: tableId, documentId: user.$id });
      if (String(doc.username ?? "") === username) {
        skipped += 1;
        continue;
      }
      await db.updateDocument({
        databaseId,
        collectionId: tableId,
        documentId: user.$id,
        data: { username },
      });
      updated += 1;
      console.log("updated", user.$id, username);
    } catch (e) {
      console.log("skip", user.$id, e?.message || e);
      skipped += 1;
    }
  }
  offset += res.users.length;
  if (res.users.length < limit) break;
}

console.log({ total, updated, skipped });
