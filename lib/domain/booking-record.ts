import "server-only";

import { Query } from "node-appwrite";

import { num, str, type Row } from "./crud";
import type { Booking, BookingItemSnapshot, Source, Status } from "./types";

/**
 * Booking row <-> domain record.
 *
 * The deployed collection still carries both naming generations. The rule is:
 * - v2 columns are authoritative when present: `start_minute`, `end_minute`,
 *   `total_price`, `customer_id`, `contact_id`, `barber_id`, `private_note`;
 * - v1 columns are read as a fallback and written as mirrors so older readers
 *   keep working: `start`, `end`, `price`, `user`, `contact`, `barber`,
 *   `private`.
 * - every time write goes through `bookingTimeData()` so the pair can never
 *   disagree again.
 */

/** How a booking was created, normalized to the v2 vocabulary. */
export function normalizeSource(value: string): Source {
  switch (value) {
    case "admin":
      return "admin";
    case "staff":
    case "walkin":
    case "phone":
    case "manual":
      return "staff";
    default:
      return "online";
  }
}

/**
 * Read a booking's `items` column as item snapshots.
 *
 * Old rows hold a JSON array of service ids (or a single comma-separated id
 * string); new rows hold `{ service, name, price, time }`. Both become
 * `BookingItemSnapshot[]`; unknown details degrade to the id as the name and
 * zero price/time.
 */
export function parseItems(value: unknown): BookingItemSnapshot[] {
  let raw: unknown = value;
  if (typeof raw === "string") {
    const text = raw;
    try {
      raw = JSON.parse(text);
    } catch {
      raw = text.split(",");
    }
  }

  const entries = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const out: BookingItemSnapshot[] = [];
  for (const entry of entries) {
    if (typeof entry === "string") {
      const id = entry.trim();
      if (!id) continue;
      out.push({ service: id, name: id, price: 0, time: 0 });
      continue;
    }
    if (entry && typeof entry === "object") {
      const row = entry as Record<string, unknown>;
      const service = (
        typeof row.service === "string" ? row.service : typeof row.id === "string" ? row.id : ""
      ).trim();
      if (!service) continue;
      out.push({
        service,
        name: typeof row.name === "string" && row.name.trim() ? row.name : service,
        price: typeof row.price === "number" && Number.isFinite(row.price) ? row.price : 0,
        time: typeof row.time === "number" && Number.isFinite(row.time) ? row.time : 0,
      });
    }
  }
  return out;
}

/**
 * Rows written before the team model used shorter status names. Read both so
 * nothing in the old history disappears or renders blank.
 */
export function normalizeStatus(value: string): Status {
  switch (value) {
    case "confirmed":
    case "booked":
    case "accepted":
      return "confirmed";
    case "completed":
    case "done":
      return "completed";
    case "cancelled":
    case "cancel":
    case "rejected":
      return "cancelled";
    case "no_show":
    case "noshow":
      return "no_show";
    case "pending":
      return "pending";
    default:
      console.error("[booking] unknown status", value);
      return "cancelled";
  }
}

/** The one time representation, with v2 taking precedence over the mirror. */
export function bookingTime(row: Record<string, unknown>): {
  start: number;
  end: number;
} {
  return {
    start: num(row.start_minute ?? row.start),
    end: num(row.end_minute ?? row.end),
  };
}

/** The only place that shapes time columns for a write. */
export function bookingTimeData(start: number, end: number) {
  return { start, end, start_minute: start, end_minute: end };
}

/**
 * Owner/customer match across both schema generations in one query.
 * `Query.or` avoids running the whole availability scan twice.
 */
export function bookingOwnerQuery(barberId: string): string {
  return Query.or([Query.equal("barber_id", barberId), Query.equal("barber", barberId)]);
}

export function bookingCustomerQuery(userId: string): string {
  return Query.or([Query.equal("customer_id", userId), Query.equal("user", userId)]);
}

export function bookingContactQuery(contactId: string): string {
  return Query.or([Query.equal("contact_id", contactId), Query.equal("contact", contactId)]);
}

export function toBooking(row: Row): Booking {
  const status = normalizeStatus(str(row.status));
  const itemDetails = parseItems(row.items);
  const time = bookingTime(row);
  return {
    id: row.$id,
    user: str(row.customer_id) || str(row.user),
    contact: str(row.contact_id) || str(row.contact) || str(row.client) || str(row.customer),
    barber: str(row.barber_id) || str(row.barber),
    service: str(row.service),
    items: itemDetails.map((item) => item.service),
    itemDetails,
    date: str(row.date),
    start: time.start,
    end: time.end,
    price: num(row.total_price ?? row.price),
    status,
    source: normalizeSource(str(row.source, "online")),
    note: str(row.note),
    private: str(row.private_note) || str(row.private) || str(row.innote),
    createdby: str(row.created_by) || str(row.createdby),
    created: row.$createdAt,
    customerName: str(row.customer_name),
    customerPhone: str(row.customer_phone),
  };
}
