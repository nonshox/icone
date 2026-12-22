import "server-only";

import { AppwriteException, Users } from "node-appwrite";
import { NextResponse, type NextRequest } from "next/server";

import { createAdminClient } from "@/lib/appwrite/server";
import { linkTelegramPhone, markPhoneRequest, pendingNonceForChat } from "@/lib/auth/phone";
import { ensureProfile, updateProfile } from "@/lib/domain/account";
import { serverEnv } from "@/lib/env";
import { isValidSecret, sendMessage } from "@/lib/telegram/webhook";

type Update = {
  message?: {
    chat?: { id?: number };
    from?: { id?: number; first_name?: string; username?: string };
    text?: string;
    contact?: { phone_number?: string; user_id?: number };
  };
};

const ok = () => NextResponse.json({ ok: true });

export async function GET() {
  return NextResponse.json({ ok: true, service: "telegram-webhook" });
}

async function ensureUser(userId: string, name: string): Promise<void> {
  const users = new Users(createAdminClient());
  try {
    await users.get({ userId });
  } catch (error) {
    if (!(error instanceof AppwriteException) || error.code !== 404) throw error;
    await users.create({ userId, name });
  }
}

const shareKeyboard = {
  keyboard: [[{ text: "Share phone / Telefon yuborish", request_contact: true }]],
  resize_keyboard: true,
  one_time_keyboard: true,
};

const BOT_COPY = {
  sharePhone: "<b>Telefon raqamni ulashing</b>\nShare your phone number to continue.",
  open: "<b>icone</b>\nDavom etish uchun oching · Open to continue",
} as const;

/**
 * POST /api/telegram/webhook
 * Telegram-only auth. The bot asks for a phone with one tap and sends the
 * 4-digit code to the same chat. The code is entered where it was requested.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();
  if (
    !isValidSecret(
      request.headers.get("x-telegram-bot-api-secret-token"),
      env.TELEGRAM_WEBHOOK_SECRET,
    )
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: Update;
  try {
    update = (await request.json()) as Update;
  } catch {
    return ok();
  }

  const chatId = update.message?.chat?.id;
  if (!chatId) return ok();

  const token = env.TELEGRAM_BOT_TOKEN;
  const text = update.message?.text?.trim();
  const telegramUser = update.message?.from;
  const name = telegramUser?.first_name?.trim() || "Telegram member";
  const username = telegramUser?.username ?? "";

  try {
    // One-tap phone share from the website or the app.
    const contact = update.message?.contact;
    if (contact?.phone_number) {
      // A contact card may name somebody else; only the sender's own phone is
      // an identity signal. Telegram sets user_id for the request_contact
      // button, so a card without it (a person with no Telegram account) is
      // not proof of ownership either.
      if (!update.message?.from?.id || contact.user_id !== update.message.from.id) {
        return ok();
      }
      const phone = contact.phone_number.replace(/[^\d]/g, "").slice(0, 15);
      const nonce = await pendingNonceForChat(chatId);
      let codeSent = false;
      if (nonce && phone) {
        codeSent = await linkTelegramPhone(nonce, chatId, phone);
      } else if (phone) {
        const userId = `tg_${chatId}`;
        await ensureUser(userId, name);
        await ensureProfile({ $id: userId, name, username });
        await updateProfile(userId, { phone });
      }
      if (!codeSent) {
        await sendMessage(token, chatId, BOT_COPY.open, {
          parseMode: "HTML",
          replyMarkup: { remove_keyboard: true },
        });
      }
      return ok();
    }

    if (text?.startsWith("/start phone_")) {
      const nonce = text.slice("/start phone_".length).trim();
      if (nonce) {
        await markPhoneRequest(chatId, nonce);
        await sendMessage(token, chatId, BOT_COPY.sharePhone, {
          parseMode: "HTML",
          replyMarkup: shareKeyboard,
        });
      }
      return ok();
    }

    if (text?.startsWith("/start")) {
      const userId = `tg_${chatId}`;
      await ensureUser(userId, name);
      const profile = await ensureProfile({ $id: userId, name, username });
      await sendMessage(token, chatId, BOT_COPY.open, {
        parseMode: "HTML",
        replyMarkup: {
          inline_keyboard: [[{ text: "Open icone", url: env.NEXT_PUBLIC_APP_URL }]],
        },
      });
      if (!profile.phone) {
        await sendMessage(token, chatId, BOT_COPY.sharePhone, {
          parseMode: "HTML",
          replyMarkup: shareKeyboard,
        });
      }
    }
  } catch (error) {
    console.error("[telegram] webhook failed", error instanceof Error ? error.message : "unknown");
  }

  return ok();
}
