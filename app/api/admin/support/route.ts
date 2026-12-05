import "server-only";

import type { NextRequest } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/api/guard";
import { listSupportMessages, setSupportStatus } from "@/lib/domain/support";
import { serverEnv } from "@/lib/env";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { sendTelegramMessage } from "@/lib/telegram/notify";

const patchSchema = z.object({
  id: z.string().trim().min(1).max(36),
  status: z.enum(["open", "closed"]).optional(),
  note: z.string().trim().max(1000).optional(),
  reply: z.string().trim().max(1000).optional(),
  userId: z.string().trim().max(64).optional(),
});

export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  try {
    return apiOk({ messages: await listSupportMessages(200) });
  } catch (error) {
    console.error("[admin] support list failed", error);
    return apiError("Could not load support messages.", 502, "support_failed");
  }
}

export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request)) return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  const limit = await rateLimit(`admin:support:${guard.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try { body = await request.json(); } catch { return apiError("Invalid request body.", 400, "invalid_body"); }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return apiError("Check the request.", 400, "invalid_support");

  try {
    const { id, status, note, reply, userId } = parsed.data;

    if (reply) {
      const targetId = userId ?? "";
      const chatId = targetId.startsWith("tg_") ? Number(targetId.slice(3)) : NaN;
      if (!Number.isFinite(chatId) || chatId <= 0) {
        return apiError("This user cannot be messaged by Telegram.", 400, "no_telegram_chat");
      }
      const token = serverEnv().TELEGRAM_BOT_TOKEN;
      if (!token) return apiError("Telegram bot is not configured.", 502, "telegram_not_configured");
      await sendTelegramMessage(token, chatId, reply, serverEnv().NEXT_PUBLIC_APP_URL);
    }

    if (status) {
      await setSupportStatus(id, status, note ?? reply ?? "");
    } else if (reply) {
      await setSupportStatus(id, "closed", reply);
    }

    return apiOk();
  } catch (error) {
    console.error("[admin] support update failed", error);
    return apiError("Could not update the message.", 502, "support_failed");
  }
}
