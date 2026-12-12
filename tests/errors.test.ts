import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/client";
import { errorText } from "@/lib/api/errors";
import { uz } from "@/lib/i18n/locales/uz";

describe("errorText", () => {
  it("maps a known API code to localized copy", () => {
    expect(errorText(new ApiError("English detail", "slot_taken", 409), "fallback")).toBe(
      uz["error.slot_taken"],
    );
  });

  it("keeps the caller's fallback for unknown codes", () => {
    expect(errorText(new ApiError("English detail", "mystery_code", 500), "fallback")).toBe(
      "fallback",
    );
  });

  it("keeps the fallback for non-API errors", () => {
    expect(errorText(new Error("network"), "fallback")).toBe("fallback");
    expect(errorText(null, "fallback")).toBe("fallback");
  });
});
