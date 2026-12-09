import "server-only";

import dns from "node:dns";
import { timingSafeEqual } from "node:crypto";

// Telegram resolves to IPv6 first on some hosts, which resets the connection.
dns.setDefaultResultOrder("ipv4first");

/** Compare Telegram's secret header without leaking its length or content. */
export function isValidSecret(provided: string | null, expected: string): boolean {
  if (!provided) return false;

  const actual = Buffer.from(provided, "utf8");
  const wanted = Buffer.from(expected, "utf8");

  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

type SendMessageOptions = {
  replyMarkup?: Record<string, unknown>;
  parseMode?: "HTML";
};

/** Best-effort bot reply. The webhook stays fast even if Telegram is down. */
export async function sendMessage(
  token: string,
  chatId: number,
  text: string,
  options?: Record<string, unknown> | SendMessageOptions,
): Promise<void> {
  const replyMarkup =
    options && "replyMarkup" in options
      ? (options as SendMessageOptions).replyMarkup
      : (options as Record<string, unknown> | undefined);
  const parseMode =
    options && "parseMode" in options ? (options as SendMessageOptions).parseMode : undefined;

  const payload: Record<string, unknown> = { chat_id: chatId, text };
  if (parseMode) payload.parse_mode = parseMode;
  if (replyMarkup) payload.reply_markup = replyMarkup;

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`sendMessage returned ${response.status}`);
  }
}
