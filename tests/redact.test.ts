import { describe, expect, it } from "vitest";
import { redactObject } from "@/lib/observability/redact";

describe("redactObject", () => {
  it("redacts sensitive keys", () => {
    const out = redactObject({
      token: "secret",
      password: "p",
      authorization: "Bearer x",
      cookie: "a=b",
      apiKey: "k",
      phone: "+998901234567",
      safe: "ok",
    });
    expect(out.token).toBe("[redacted]");
    expect(out.password).toBe("[redacted]");
    expect(out.authorization).toBe("[redacted]");
    expect(out.cookie).toBe("[redacted]");
    expect(out.apiKey).toBe("[redacted]");
    expect(out.phone).toBe("[redacted]");
    expect(out.safe).toBe("ok");
  });
});
