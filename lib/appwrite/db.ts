import "server-only";

import { Databases, Storage } from "node-appwrite";

import { createAdminClient } from "./server";
import { serverEnv } from "@/lib/env";

/**
 * Table ids. One word each, matching the Appwrite collections created by
 * `scripts/setup-appwrite.mjs`.
 */
export const TABLES = {
  users: "users",
  barbers: "barbers",
  services: "services",
  hours: "hours",
  breaks: "breaks",
  days: "days",
  bookings: "bookings",
  apptlog: "apptlog",
  customers: "customers",
  ratelimit: "ratelimit",
  migrations: "migrations",
  reviews: "reviews",
  categories: "categories",
  places: "places",
  portfolio: "portfolio",
  reminders: "reminders",
  notifications: "notifications",
  applications: "applications",
  reports: "reports",
  tickets: "tickets",
  audit: "audit",
  settings: "settings",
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
