import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Opt-in Appwrite integration tests.
 *
 * They are skipped unless ICONE_INTEGRATION=1. They are destructive only in a
 * dedicated test project/database and refuse to run when the test project or
 * database matches the production values in the environment.
 *
 * Required environment:
 *   ICONE_INTEGRATION=1
 *   APPWRITE_TEST_ENDPOINT, APPWRITE_TEST_PROJECT_ID, APPWRITE_TEST_API_KEY,
 *   APPWRITE_TEST_DATABASE_ID
 *   ICONE_TEST_BARBER_ID, ICONE_TEST_SERVICE_ID, ICONE_TEST_CUSTOMER_ID
 *
 * The test project must be seeded with one active barber, one active service
 * for that barber, and a customer id. The harness creates and removes only the
 * bookings, events and reminders it owns.
 */

const config = {
  endpoint: process.env.APPWRITE_TEST_ENDPOINT ?? "",
  project: process.env.APPWRITE_TEST_PROJECT_ID ?? "",
  key: process.env.APPWRITE_TEST_API_KEY ?? "",
  database: process.env.APPWRITE_TEST_DATABASE_ID ?? "",
  barber: process.env.ICONE_TEST_BARBER_ID ?? "",
  service: process.env.ICONE_TEST_SERVICE_ID ?? "",
  customer: process.env.ICONE_TEST_CUSTOMER_ID ?? "",
};

const requested = process.env.ICONE_INTEGRATION === "1";
const complete = Object.values(config).every(Boolean);

if (requested) {
  if (!complete) {
    throw new Error(
      "ICONE_INTEGRATION=1 requires APPWRITE_TEST_* and ICONE_TEST_* variables (see tests/integration/appwrite.integration.test.ts).",
    );
  }
  if (
    config.database === process.env.APPWRITE_DATABASE_ID ||
    config.project === process.env.APPWRITE_PROJECT_ID
  ) {
    throw new Error(
      "Refusing to run integration tests against the production Appwrite project/database.",
    );
  }
}

const describeIntegration = requested && complete ? describe : describe.skip;

describeIntegration("Appwrite integration", () => {
  type Databases = import("node-appwrite").Databases;
  type BookingModule = typeof import("@/lib/domain/booking");
  type LockModule = typeof import("@/lib/domain/booking-lock");

  let db: Databases;
  let booking: BookingModule;
  let lock: LockModule;
  const created: string[] = [];

  beforeAll(async () => {
    process.env.APPWRITE_ENDPOINT = config.endpoint;
    process.env.APPWRITE_PROJECT_ID = config.project;
    process.env.APPWRITE_API_KEY = config.key;
    process.env.APPWRITE_DATABASE_ID = config.database;
    process.env.APPWRITE_BUCKET_ID = process.env.APPWRITE_TEST_BUCKET_ID ?? "bucket";
    process.env.TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "integration-placeholder";
    process.env.TELEGRAM_WEBHOOK_SECRET =
      process.env.TELEGRAM_WEBHOOK_SECRET ?? "integration-placeholder-secret";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

    const { Client, Databases } = await import("node-appwrite");
    db = new Databases(
      new Client().setEndpoint(config.endpoint).setProject(config.project).setKey(config.key),
    );
    booking = await import("@/lib/domain/booking");
    lock = await import("@/lib/domain/booking-lock");
  });

  afterAll(async () => {
    const { Query } = await import("node-appwrite");

    const removeWhere = async (collectionId: string, field: string, value: string) => {
      const rows = await db
        .listDocuments({
          databaseId: config.database,
          collectionId,
          queries: [Query.equal(field, value), Query.limit(100)],
        })
        .catch(() => null);
      for (const row of rows?.documents ?? []) {
        await db
          .deleteDocument({
            databaseId: config.database,
            collectionId,
            documentId: row.$id,
          })
          .catch(() => undefined);
      }
    };

    for (const id of created.splice(0)) {
      await removeWhere("reminders", "booking_id", id);
      await removeWhere("reminders", "booking", id);
      await removeWhere("events", "booking", id);
      await removeWhere("events", "booking_id", id);
      await db
        .deleteDocument({ databaseId: config.database, collectionId: "bookings", documentId: id })
        .catch(() => undefined);
    }
  });

  it("grants a lease to exactly one concurrent taker", async () => {
    const key = `integration:${Date.now()}:${Math.random()}`;
    const [a, b] = await Promise.all([
      lock.acquireBookingLease(key),
      lock.acquireBookingLease(key),
    ]);

    expect([a, b].filter(Boolean)).toHaveLength(1);
    const held = a ?? b;
    if (held) await lock.releaseBookingLease(held);

    const again = await lock.acquireBookingLease(key);
    expect(again).not.toBeNull();
    if (again) await lock.releaseBookingLease(again);
  });

  it("creates one visit, rejects the overlap, reschedules and cancels", async () => {
    const { addDays, today } = await import("@/lib/domain/time");
    const { getSlots } = await import("@/lib/domain/availability");

    // Find a day with at least two usable starts instead of assuming the
    // seeded barber's weekly hours cover an arbitrary date.
    let date = addDays(today(), 30);
    let slots = await getSlots({ barber: config.barber, date, time: 60 });
    for (let offset = 1; offset < 14 && slots.length < 2; offset += 1) {
      date = addDays(today(), 30 + offset);
      slots = await getSlots({ barber: config.barber, date, time: 60 });
    }
    expect(slots.length).toBeGreaterThan(1);

    const first = slots[0];
    const second = slots[1];

    const made = await booking.book({
      user: config.customer,
      customerName: "Integration Customer",
      customerPhone: "+998900000000",
      barber: config.barber,
      services: [config.service],
      date,
      start: first.start,
    });
    expect(made.ok).toBe(true);
    if (!made.ok) throw new Error("booking failed");
    created.push(made.booking.id);

    const overlap = await booking.book({
      user: config.customer,
      barber: config.barber,
      services: [config.service],
      date,
      start: first.start,
    });
    expect(overlap).toMatchObject({ ok: false, status: 409 });

    const moved = await booking.reschedule({
      booking: made.booking,
      date,
      start: second.start,
      by: config.customer,
    });
    expect(moved.ok).toBe(true);

    const raw = (await db.getDocument({
      databaseId: config.database,
      collectionId: "bookings",
      documentId: made.booking.id,
    })) as unknown as Record<string, unknown>;
    expect(raw.start_minute).toBe(second.start);
    expect(raw.start).toBe(second.start);

    const { transition } = await import("@/lib/domain/appointment");
    const stored = await booking.getBooking(made.booking.id);
    const cancelled = await transition({
      booking: stored ?? made.booking,
      to: "cancelled",
      by: config.customer,
    });
    expect(cancelled.ok).toBe(true);
  });
});
