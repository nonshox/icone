import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { clean, create, get, list, str, update, type Row } from "./crud";

export type SupportMessage = {
  id: string;
  user: string;
  name: string;
  phone: string;
  message: string;
  status: "open" | "in_progress" | "closed";
  note: string;
  reply: string;
  created: string;
};

function toSupport(row: Row): SupportMessage {
  const status = str(row.status, "open");
  return {
    id: row.$id,
    user: str(row.sender_id) || str(row.user),
    name: str(row.sender_name) || str(row.name),
    phone: str(row.sender_phone) || str(row.phone),
    message: str(row.message),
    status: status === "closed" ? "closed" : status === "in_progress" ? "in_progress" : "open",
    note: str(row.internal_note) || str(row.note),
    reply: str(row.reply),
    created: row.$createdAt,
  };
}

export async function createSupportMessage(input: {
  user: string;
  name: string;
  phone: string;
  message: string;
}): Promise<SupportMessage> {
  const row = await create(TABLES.support, {
    user: clean(input.user, 36),
    name: clean(input.name, 80),
    phone: clean(input.phone, 24),
    message: clean(input.message, 1000),
    body: clean(input.message, 1000),
    status: "open",
    state: "open",
    note: "",
    kind: "support",
    target: "",
    topic: "general",
    reply: "",
    actor: "",
    sender_id: clean(input.user, 36) || "",
    sender_name: clean(input.name, 80),
    sender_phone: clean(input.phone, 24),
    target_id: "",
    assigned_to: "",
    internal_note: "",
    replied_at: 0,
  });
  return toSupport(row);
}

export async function listSupportMessages(limit = 100): Promise<SupportMessage[]> {
  const rows = await list(TABLES.support, [Query.orderDesc("$createdAt"), Query.limit(limit)]);
  return rows.map(toSupport);
}

/** One message by id, for admin actions that must not trust a client-sent user. */
export async function getSupportMessage(id: string): Promise<SupportMessage | null> {
  const row = await get(TABLES.support, id);
  return row ? toSupport(row) : null;
}

export async function setSupportStatus(
  id: string,
  status: "open" | "in_progress" | "closed",
  note = "",
): Promise<void> {
  await update(TABLES.support, id, {
    status,
    state: status,
    internal_note: clean(note, 1000),
    note: clean(note, 1000),
  });
}
