import "server-only";

import type { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { getProfile } from "@/lib/domain/account";
import { createSupportMessage } from "@/lib/domain/support";
import { supportReceipt } from "@/lib/domain/dto";
import { notifyAdmins } from "@/lib/domain/notify";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const bodySchema = z.object({
  message: z.string().trim().min(1, "Tell us what you need.").max(1000),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request))
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  const limit = await rateLimit(`support:${guard.actor.userId}`, 5, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return apiError(
      parsed.error.issues[0]?.message ?? "Check the message.",
      400,
      "invalid_support",
    );

  try {
    const profile = guard.actor.profile ?? (await getProfile(guard.actor.userId));
    const row = await createSupportMessage({
      user: guard.actor.userId,
      name: profile?.name ?? "",
      phone: profile?.phone ?? "",
      message: parsed.data.message,
    });

    // Operational alert: admins get the inbox row and, when possible, Telegram.
    await notifyAdmins({
      key: "support.new",
      params: { name: profile?.name ?? guard.actor.profile.name },
      link: "/admin/support",
      force: true,
    }).catch((error) => console.error("[support] admin notice failed", error));

    return apiOk({ support: supportReceipt(row) });
  } catch (error) {
    console.error("[api] support create failed", error);
    return apiError("Could not send the message.", 502, "support_failed");
  }
}
