import "server-only";

import { AppwriteException, Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";

import { clean, create, first, get, list, phone as normalizePhone, str, update, type Row } from "./crud";

export type CustomerRecord = {
  id: string;
  business: string;
  user: string;
  phone: string;
  name: string;
  note: string;
  active: boolean;
  aliases: string[];
};

export type CustomerInput = {
  business: string;
  user?: string;
  phone?: string;
  name?: string;
  note?: string;
  active?: boolean;
  aliases?: string[];
  id?: string;
};

export type MergeReport = {
  business: string;
  phone: string;
  customers: CustomerRecord[];
  clients: unknown[];
  keep: string;
  duplicates: number;
  changes: 0;
};

export function toCustomer(row: Row): CustomerRecord {
  const status = str(row.status, str(row.state, "active"));
  return {
    id: row.$id,
    business: str(row.barber_id) || str(row.owner) || str(row.business),
    user: str(row.user_id) || str(row.user),
    phone: str(row.phone),
    name: str(row.name),
    note: str(row.note),
    active: status !== "archived" && status !== "inactive" && row.active !== false,
    aliases: [row.$id],
  };
}

function collectionMissing(error: unknown): boolean {
  return error instanceof AppwriteException && error.code === 404;
}

async function safeFirst(table: string, queries: string[]): Promise<Row | null> {
  try { return await first(table, queries); } catch (error) { if (collectionMissing(error)) return null; throw error; }
}
async function safeGet(table: string, id: string): Promise<Row | null> {
  try { return await get(table, id); } catch (error) { if (collectionMissing(error)) return null; throw error; }
}
async function safeList(table: string, queries: string[]): Promise<Row[]> {
  try { return await list(table, queries); } catch (error) { if (collectionMissing(error)) return []; throw error; }
}

async function findCustomerRow(input: { business: string; user?: string; phone?: string }): Promise<CustomerRecord | null> {
  if (!input.business) return null;
  if (input.user) {
    const row = await safeFirst(TABLES.contacts, [
      Query.equal("barber_id", input.business),
      Query.or([Query.equal("user_id", input.user), Query.equal("user", input.user)]),
    ]);
    if (row) return toCustomer(row);
  }
  const rawPhone = (input.phone ?? "").trim().slice(0, 32);
  const key = normalizePhone(input.phone ?? "");
  const phones = [...new Set([key, rawPhone].filter(Boolean))];
  if (phones.length > 0) {
    const row = await safeFirst(TABLES.contacts, [
      Query.equal("barber_id", input.business),
      Query.equal("phone", phones),
    ]);
    if (row) return toCustomer(row);
  }
  return null;
}

export async function customerFor(input: { business: string; user?: string; phone?: string; name?: string }): Promise<CustomerRecord | null> {
  return findCustomerRow(input);
}

export async function mergeByPhone(input: { business: string; phone: string }): Promise<MergeReport> {
  const key = normalizePhone(input.phone);
  const rows = key ? await safeList(TABLES.contacts, [Query.equal("barber_id", input.business), Query.equal("phone", key), Query.limit(100)]) : [];
  const customers = rows.map(toCustomer);
  return { business: input.business, phone: key, customers, clients: [], keep: customers[0]?.id ?? "", duplicates: Math.max(0, customers.length - 1), changes: 0 };
}

export async function upsertCustomer(input: CustomerInput): Promise<CustomerRecord | null> {
  if (!input.business) return null;
  const keyPhone = normalizePhone(input.phone ?? "");
  let currentRow: Row | null = null;
  if (input.id) currentRow = await safeGet(TABLES.contacts, input.id);
  else if (input.user) currentRow = await safeFirst(TABLES.contacts, [
    Query.equal("barber_id", input.business),
    Query.or([Query.equal("user_id", input.user), Query.equal("user", input.user)]),
  ]);
  else if (keyPhone) currentRow = await safeFirst(TABLES.contacts, [
    Query.equal("barber_id", input.business),
    Query.equal("phone", keyPhone),
  ]);

  // The deployed unique index is (barber_id, phone). A new phoneless row would
  // collide with every other phoneless row of that workspace, and there is no
  // safe key to create one. Existing rows (by id or account) can still be
  // updated.
  if (!currentRow && !keyPhone) return null;

  const current = currentRow ? toCustomer(currentRow) : null;
  const data = {
    owner: input.business,
    barber_id: input.business,
    user: input.user ?? current?.user ?? "",
    user_id: input.user ?? current?.user ?? "",
    phone: keyPhone || current?.phone || "",
    name: clean(input.name ?? current?.name ?? "", 80) || "Customer",
    note: clean(input.note ?? current?.note ?? "", 512),
    state: (input.active ?? current?.active ?? true) ? "active" : "archived",
    status: (input.active ?? current?.active ?? true) ? "active" : "archived",
  };

  if (currentRow) return toCustomer(await update(TABLES.contacts, currentRow.$id, data));

  try {
    return toCustomer(await create(TABLES.contacts, data));
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? (error as { code?: unknown }).code
        : null;
    if (code === 409) {
      // Two writers raced on the same phone (or the same phoneless bucket).
      const raced =
        (await safeFirst(TABLES.contacts, [
          Query.equal("barber_id", input.business),
          Query.equal("phone", keyPhone),
        ])) ??
        (input.user
          ? await safeFirst(TABLES.contacts, [
              Query.equal("barber_id", input.business),
              Query.or([
                Query.equal("user_id", input.user),
                Query.equal("user", input.user),
              ]),
            ])
          : null);
      if (raced) return toCustomer(raced);
    }
    throw error;
  }
}

export async function attachCustomer(
  bookingId: string,
  customerId: string,
  options: { onlyIfEmpty?: boolean } = {},
): Promise<boolean> {
  if (!bookingId || !customerId) return false;
  try {
    const row = await get(TABLES.bookings, bookingId);
    if (!row) return false;
    if ((options.onlyIfEmpty ?? true) && str(row.contact_id)) return false;
    await update(TABLES.bookings, bookingId, { contact_id: customerId });
    return true;
  } catch (error) {
    console.error("[customers] could not attach customer to booking", error);
    return false;
  }
}

export { findCustomerRow };
