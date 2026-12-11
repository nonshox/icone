import "server-only";

import { Query } from "node-appwrite";
import { type NextRequest } from "next/server";

import { requestFailure, requireWorkspace, type Workspace } from "@/app/api/barber/_auth";
import { TABLES } from "@/lib/appwrite/db";
import { getProfiles } from "@/lib/domain/account";
import { bookingOwnerQuery, toBooking } from "@/lib/domain/booking-record";
import { list, str } from "@/lib/domain/crud";
import { label } from "@/lib/domain/time";
import { isCompleted, isVisit, type Booking, type Profile } from "@/lib/domain/types";
import { apiError, apiOk } from "@/lib/http";

type CustomerData = {
  workspace: Workspace;
  bookings: Booking[];
  profiles: Map<string, Profile>;
  serviceNames: Map<string, string>;
};

/** Every service id in one visit, primary first. */
function itemsOf(row: Booking): string[] {
  return row.items.length > 0 ? row.items : [row.service].filter(Boolean);
}

/**
 * Stable identity for one person without a CRM collection: the account id when
 * the visit belongs to a member, otherwise the phone number, otherwise the
 * single booking (a truly anonymous walk-in).
 */
function customerKey(row: Booking): string {
  if (row.user) return row.user;
  const phone = (row.customerPhone ?? "").replace(/[^\d+]/g, "");
  return phone ? `phone:${phone}` : `guest:${row.id}`;
}

async function loadData(workspace: Workspace): Promise<CustomerData> {
  const rows = await list(TABLES.bookings, [
    bookingOwnerQuery(workspace.barber),
    Query.orderDesc("date"),
    Query.limit(500),
  ]);
  const bookings = rows.map(toBooking);
  const userIds = [...new Set(bookings.map((row) => row.user).filter(Boolean))];
  const serviceIds = [...new Set(bookings.flatMap(itemsOf))];

  const [profiles, serviceRows] = await Promise.all([
    getProfiles(userIds),
    serviceIds.length > 0
      ? list(TABLES.services, [Query.equal("$id", serviceIds), Query.limit(100)])
      : Promise.resolve([]),
  ]);

  return {
    workspace,
    bookings,
    profiles,
    serviceNames: new Map(serviceRows.map((row) => [row.$id, str(row.name, "Service")])),
  };
}

function mine(id: string, data: CustomerData): Booking[] {
  return data.bookings.filter((row) => customerKey(row) === id);
}

function latestOf(rows: Booking[]): Booking | undefined {
  return [...rows].sort((a, b) =>
    a.date === b.date ? b.start - a.start : b.date.localeCompare(a.date),
  )[0];
}

function toCustomer(id: string, data: CustomerData) {
  const rows = mine(id, data);
  const latest = latestOf(rows);
  const profile = data.profiles.get(id);
  const phone =
    profile?.phone ||
    latest?.customerPhone ||
    (id.startsWith("phone:") ? id.slice("phone:".length) : "");
  const telegram = profile?.username ? `https://t.me/${profile.username.replace(/^@/, "")}` : "";

  return {
    id,
    /** Account id when this person has one, otherwise "". */
    user: profile ? id : "",
    barber: data.workspace.barber,
    name: profile?.name || latest?.customerName || "Walk-in",
    phone,
    telegram,
    avatar: "",
    visits: rows.filter((row) => isVisit(row.status)).length,
    completed: rows.filter((row) => isCompleted(row.status)).length,
    spend: rows
      .filter((row) => isCompleted(row.status))
      .reduce((total, row) => total + row.price, 0),
    last: rows.reduce((last, row) => (row.date > last ? row.date : last), ""),
    services: [
      ...new Set(
        rows.flatMap((row) =>
          itemsOf(row).map((service) => data.serviceNames.get(service) ?? "Service"),
        ),
      ),
    ],
  };
}

function bookingsOf(id: string, data: CustomerData) {
  return mine(id, data).map((row) => ({
    id: row.id,
    date: row.date,
    time: label(row.start),
    service: itemsOf(row)
      .map((service) => data.serviceNames.get(service) ?? "Service")
      .join(" + "),
    status: row.status,
    price: row.price,
    note: row.note,
  }));
}

/** GET /api/barber/customers[?id=…] — people derived from this chair's visits. */
export async function GET(request: NextRequest) {
  const guarded = await requireWorkspace("customer.read");
  if (!guarded.ok) return guarded.response;

  if (!guarded.workspace.barber) {
    return apiError("No solo barber profile is linked to this account.", 403, "no_workspace");
  }
  const id = request.nextUrl.searchParams.get("id");
  try {
    const data = await loadData(guarded.workspace);
    if (id) {
      if (!data.bookings.some((row) => customerKey(row) === id)) {
        return apiError("That member is not a customer here.", 404, "not_found");
      }
      const customer = toCustomer(id, data);
      return apiOk({
        customer: { ...customer, customer, bookings: bookingsOf(id, data) },
      });
    }

    const ids = [...new Set(data.bookings.map(customerKey))];
    const customers = ids
      .map((customerId) => toCustomer(customerId, data))
      .sort((a, b) => (a.last === b.last ? b.visits - a.visits : a.last < b.last ? 1 : -1));
    return apiOk({ customers });
  } catch (error) {
    return requestFailure(error, "Could not load your customers.", "customers_failed");
  }
}
