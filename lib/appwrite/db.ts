import "server-only";

import { Databases } from "node-appwrite";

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
  clients: "clients",
  customers: "customers",
  conversations: "conversations",
  ratelimit: "ratelimit",
  migrations: "migrations",
  reviews: "reviews",
  favorites: "favorites",
  categories: "categories",
  places: "places",
  portfolio: "portfolio",
  reminders: "reminders",
  waits: "waits",
  notifications: "notifications",
  messages: "messages",
  applications: "applications",
  reports: "reports",
  tickets: "tickets",
  audit: "audit",
  settings: "settings",
} as const;

export type Table = (typeof TABLES)[keyof typeof TABLES];

/** Admin database client. Bypasses collection permissions — server only. */
export function adminDb(): Databases {
  return new Databases(createAdminClient());
}

export function databaseId(): string {
  return serverEnv().APPWRITE_DATABASE_ID;
}

/** Storage bucket for avatars, logos, covers and portfolio images. */
export function bucketId(): string {
  return serverEnv().APPWRITE_BUCKET_ID;
}
