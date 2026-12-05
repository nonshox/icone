import { describe, expect, it } from "vitest";

import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";

describe("http helpers", () => {
  it("builds ok and error responses", async () => {
    const ok = apiOk({ hello: "world" });
    expect(ok.status).toBe(200);
    await expect(ok.json()).resolves.toEqual({ ok: true, hello: "world" });

    const err = apiError("Nope", 400, "bad");
    expect(err.status).toBe(400);
    await expect(err.json()).resolves.toEqual({
      ok: false,
      error: { message: "Nope", code: "bad" },
    });
  });

  it("returns 429 with retry header", async () => {
    const res = tooManyRequests(30);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
  });

  it("checks same-origin safely", () => {
    expect(
      isSameOrigin(
        new Request("https://example.com/api", {
          headers: { origin: "https://example.com", host: "example.com" },
        }),
      ),
    ).toBe(true);
    expect(
      isSameOrigin(
        new Request("https://example.com/api", {
          headers: { origin: "https://evil.com", host: "example.com" },
        }),
      ),
    ).toBe(false);
    expect(isSameOrigin(new Request("https://example.com/api"))).toBe(true);
    expect(
      isSameOrigin(
        new Request("https://example.com/api", {
          headers: { origin: "not-a-url", host: "example.com" },
        }),
      ),
    ).toBe(false);
  });
});
