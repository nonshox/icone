import { NextResponse } from "next/server";

export type ApiErrorBody = {
  ok: false;
  error: { message: string; code: string };
};

export function apiError(
  message: string,
  status: number,
  code = "request_failed",
): NextResponse<ApiErrorBody> {
  return NextResponse.json({ ok: false as const, error: { message, code } }, { status });
}

export function apiOk<T extends Record<string, unknown>>(
  data: T = {} as T,
): NextResponse<T & { ok: true }> {
  return NextResponse.json({ ok: true as const, ...data });
}

/**
 * Reject cross-site browser POSTs. Requests without an Origin header (curl,
 * server-to-server) are allowed; the session cookie is SameSite=Lax anyway.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const host = request.headers.get("host");
  // An Origin without a Host is not a normal browser request: reject it
  // rather than skipping the check.
  if (!host) return false;

  try {
    const claimed = new URL(origin);
    if (claimed.host !== host) return false;
    // The scheme matters too (http origin against an https app). A
    // TLS-terminating proxy is reflected by x-forwarded-proto.
    const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const actual = forwarded
      ? `${forwarded}:`
      : new URL(request.url).protocol;
    return claimed.protocol === actual;
  } catch {
    return false;
  }
}

export function tooManyRequests(retryAfter: number): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      ok: false as const,
      error: {
        message: "Too many attempts. Please wait a moment and try again.",
        code: "rate_limited",
      },
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfter) },
    },
  );
}
