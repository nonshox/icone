import "server-only";

import type { NextRequest } from "next/server";
import { z } from "zod";

import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { logWarn } from "@/lib/observability/log";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const schema = z.object({
  kind: z.enum(["error", "unhandledrejection", "webvital", "api"]),
  name: z.string().trim().max(80).default("unknown"),
  message: z.string().trim().max(500).optional(),
  stack: z.string().trim().max(1200).optional(),
  digest: z.string().trim().max(120).optional(),
  path: z.string().trim().max(200).optional(),
  durationMs: z.number().finite().max(600000).optional(),
  meta: z
    .record(z.string(), z.union([z.string().max(120), z.number(), z.boolean(), z.null()]))
    .optional(),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("Bad origin.", 403, "bad_origin");
  const limited = await rateLimit(`client-errors:${clientIp(request)}`, 30, 60_000);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid body.", 400, "invalid_body");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return apiError("Invalid payload.", 400, "invalid_payload");

  logWarn("client.event", { ...parsed.data, ip: undefined });
  return apiOk({ accepted: true });
}
