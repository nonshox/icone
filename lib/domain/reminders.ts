import "server-only";

import { AppwriteException, ID, Query, type Models } from "node-appwrite";

import { adminDb, databaseId, TABLES } from "@/lib/appwrite/db";

type Row = Models.Document & Record<string, unknown>;

export type Reminder = {
  id: string;
  user: string;
  booking: string;
  date: string;
  at: number;
  state: string;
  tries: number;
  dueAt: number;
  kind: string;
};

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}
function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function toReminder(row: Row): Reminder {
  const dueAt = num(row.due_at);
  const d = dueAt > 0 ? new Date(dueAt) : null;
  // Derive Tashkent-ish date/minute for legacy callers (UTC+5 approximation not perfect, but caller should prefer dueAt).
  const uz = d ? new Date(d.getTime() + 5 * 60 * 60 * 1000) : null;
  const date = str(row.date) || (uz ? uz.toISOString().slice(0, 10) : "");
  const at = num(row.at) || (uz ? uz.getUTCHours() * 60 + uz.getUTCMinutes() : 0);
  const status = str(row.status, "pending");
  return {
    id: row.$id,
    user: str(row.user_id) || str(row.user),
    booking: str(row.booking_id) || str(row.booking),
    date,
    at,
    state: status,
    tries: num(row.attempts ?? row.tries),
    dueAt,
    kind: str(row.kind, "reminder"),
  };
}

function dueAtFrom(date: string, atMinute: number): number {
  // Interpret date+minute as Asia/Tashkent (UTC+5), store as UTC epoch ms.
  const [y, m, d] = date.split("-").map((v) => Number(v));
  const hour = Math.floor(atMinute / 60);
  const minute = atMinute % 60;
  const utcMs = Date.UTC(y, (m || 1) - 1, d || 1, hour - 5, minute, 0, 0);
  return utcMs;
}

export async function ensureReminder(data: {
  user: string;
  booking: string;
  date: string;
  at: number;
  kind?: string;
}): Promise<boolean> {
  const kind = data.kind ?? "reminder";
  const due_at = dueAtFrom(data.date, data.at);
  try {
    await adminDb().createDocument({
      databaseId: databaseId(),
      collectionId: TABLES.reminders,
      documentId: ID.unique(),
      data: { user_id: data.user, booking_id: data.booking, kind, due_at, status: "pending", attempts: 0, sent_at: 0 },
    });
    return true;
  } catch (error) {
    if (!(error instanceof AppwriteException && error.code === 409)) throw error;
    const existing = await adminDb().listDocuments({
      databaseId: databaseId(),
      collectionId: TABLES.reminders,
      queries: [Query.equal("booking_id", data.booking), Query.equal("kind", kind), Query.limit(1)],
    });
    const row = existing.documents[0] as Row | undefined;
    if (row && str(row.status) !== "sent") {
      await adminDb().updateDocument({
        databaseId: databaseId(),
        collectionId: TABLES.reminders,
        documentId: row.$id,
        data: { due_at, user_id: data.user, status: "pending", attempts: 0, sent_at: 0 },
      });
    }
    return false;
  }
}

export async function listPending(date: string): Promise<Reminder[]> {
  // Legacy signature: list pending up to end of date in Tashkent.
  const end = dueAtFrom(date, 23 * 60 + 59);
  const result = await adminDb().listDocuments({
    databaseId: databaseId(),
    collectionId: TABLES.reminders,
    queries: [
      Query.equal("status", "pending"),
      Query.lessThanEqual("due_at", end),
      Query.orderAsc("due_at"),
      Query.limit(100),
    ],
  });
  return (result.documents as Row[]).map(toReminder);
}

export async function listDue(
  nowDate: string,
  fromMinute: number,
  toMinute: number,
): Promise<Reminder[]> {
  const from = dueAtFrom(nowDate, fromMinute);
  const to = dueAtFrom(nowDate, toMinute);
  const result = await adminDb().listDocuments({
    databaseId: databaseId(),
    collectionId: TABLES.reminders,
    queries: [
      Query.equal("status", "pending"),
      Query.greaterThanEqual("due_at", from),
      Query.lessThanEqual("due_at", to),
      Query.orderAsc("due_at"),
      Query.limit(100),
    ],
  });
  return (result.documents as Row[]).map(toReminder);
}

export async function markSent(id: string): Promise<void> {
  await adminDb().updateDocument({
    databaseId: databaseId(),
    collectionId: TABLES.reminders,
    documentId: id,
    data: { status: "sent", sent_at: Date.now() },
  });
}

export async function markFailed(id: string, tries: number, maxTries: number): Promise<boolean> {
  const next = tries + 1;
  await adminDb().updateDocument({
    databaseId: databaseId(),
    collectionId: TABLES.reminders,
    documentId: id,
    data: next >= maxTries ? { attempts: next, status: "failed" } : { attempts: next },
  });
  return next >= maxTries;
}
