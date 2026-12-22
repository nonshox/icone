import "server-only";

import { Query, Users } from "node-appwrite";
import { NextResponse } from "next/server";

import { TABLES } from "@/lib/appwrite/db";
import { createAdminClient } from "@/lib/appwrite/server";
import { list } from "@/lib/domain/crud";
import { serverEnv } from "@/lib/env";

/**
 * GET /api/health — production readiness probe.
 * Checks configuration and that both Appwrite services respond.
 * Never includes secrets or document contents.
 */
export async function GET() {
  const started = Date.now();

  let config = true;
  try {
    serverEnv();
  } catch {
    config = false;
  }

  // Each probe runs inside its own promise: building the array eagerly would
  // call serverEnv() outside allSettled and turn a missing config into a 500
  // instead of a reported 503 check.
  const [users, database] = await Promise.allSettled([
    // One row is enough to prove the service responds; never page the account list.
    Promise.resolve().then(() =>
      new Users(createAdminClient()).list({ queries: [Query.limit(1)], total: true }),
    ),
    Promise.resolve().then(() => list(TABLES.users, [Query.limit(1)])),
  ]);

  const checks = {
    config,
    auth: users.status === "fulfilled",
    database: database.status === "fulfilled",
  };
  const healthy = Object.values(checks).every(Boolean);

  return NextResponse.json(
    {
      ok: healthy,
      service: "icone",
      version: process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0",
      checks,
      elapsedMs: Date.now() - started,
    },
    { status: healthy ? 200 : 503 },
  );
}
