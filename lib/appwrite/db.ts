import "server-only";

import { Databases, Storage } from "node-appwrite";

import { createAdminClient } from "./server";
import { serverEnv } from "@/lib/env";

/**
 * Table ids (original Appwrite collections).
 */
export const TABLES = {
  users: "users",
  barbers: "barbers",
  services: "services",
  hours: "hours",
  breaks: "breaks",
  days: "days",
  bookings: "bookings",
  bookingItems: "bookings", // v1 stored items in booking row
  events: "events",
  contacts: "contacts",
  /** Solo-barber onboarding queue (legacy; become-barber no longer writes here). */
  applications: "applications",
  /** Compat alias. */
  customers: "contacts",
  ratelimit: "ratelimit",
  reviews: "reviews",
  portfolio: "portfolio",
  reminders: "reminders",
  notifications: "notifications",
  settings: "settings",
  support: "support",
} as const;

export type Table = (typeof TABLES)[keyof typeof TABLES];

let adminDbClient: Databases | null = null;
let adminStorageClient: Storage | null = null;

/** Admin database client. Bypasses collection permissions — server only. */
export function adminDb(): Databases {
  if (!adminDbClient) adminDbClient = new Databases(createAdminClient());
  return adminDbClient;
}

/** Admin storage client. Reused across server calls in the same process. */
export function adminStorage(): Storage {
  if (!adminStorageClient) adminStorageClient = new Storage(createAdminClient());
  return adminStorageClient;
}

export function databaseId(): string {
  return serverEnv().APPWRITE_DATABASE_ID;
}

/** Storage bucket for avatars, logos, covers and portfolio images. */
export function bucketId(): string {
  return serverEnv().APPWRITE_BUCKET_ID;
}
