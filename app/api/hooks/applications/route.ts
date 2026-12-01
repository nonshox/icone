import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

import { processConsoleApplicationDecision } from "@/lib/domain/application";
import { serverEnv } from "@/lib/env";
import { apiError, apiOk } from "@/lib/http";

const bodySchema = z.object({
  applicationId: z.string().trim().min(1).max(36),
}).strict();

function isAuthorized(request: Request, secret: string): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return false;

  const supplied = Buffer.from(authorization.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export async function POST(request: Request) {
  const secret = serverEnv().APPWRITE_APPLICATION_HOOK_SECRET;
  if (!secret) {
    return apiError("Application decision hook is not configured.", 503, "hook_unavailable");
  }
  if (!isAuthorized(request, secret)) {
    return apiError("Unauthorized.", 401, "unauthorized");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Check the application id.", 400, "invalid_application");
  }

  try {
    const result = await processConsoleApplicationDecision(parsed.data.applicationId);
    return apiOk(result);
  } catch (error) {
    console.error("[applications] Appwrite decision hook failed", error);
    return apiError(
      "Could not process the application decision.",
      502,
      "decision_hook_failed",
    );
  }
}
