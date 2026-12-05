import { describe, expect, it } from "vitest";
import fs from "node:fs";

describe("schema config", () => {
  it("db TABLES includes core collections", () => {
    const src = fs.readFileSync("lib/appwrite/db.ts", "utf8");
    for (const key of [
      "users",
      "barbers",
      "services",
      "bookings",
      "hours",
      "breaks",
      "days",
      "reviews",
      "notifications",
      "applications",
      "settings",
    ]) {
      expect(src).toContain(key);
    }
  });
});
