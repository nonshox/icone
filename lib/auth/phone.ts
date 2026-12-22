import "server-only";

import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { Account, Query, Users, type Models } from "node-appwrite";

import { createAdminClient } from "@/lib/appwrite/server";
import { withBookingLeases } from "@/lib/domain/booking-lock";
import { serverEnv } from "@/lib/env";
import { publicConfig } from "@/lib/public-config";
import { sendMessage } from "@/lib/telegram/webhook";

const OTP_TTL_MS = 5 * 60_000;
const MAX_TRIES = 5;

type OtpLang = "uz" | "ru" | "en";

const OTP_COPY: Record<OtpLang, { code: string; paste: string; ttl: string }> = {
  uz: {
    code: "Kirish kodi",
    paste: "Kodni saytda kiriting",
    ttl: "5 daqiqa amal qiladi",
  },
  ru: {
    code: "Код входа",
    paste: "Вставьте код на сайте",
    ttl: "Действует 5 минут",
  },
  en: {
    code: "Sign-in code",
    paste: "Paste the code on the website",
    ttl: "Valid for 5 minutes",
  },
};

function normalizeOtpLang(value: unknown): OtpLang {
  return value === "ru" || value === "en" ? value : "uz";
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function formatOtpMessage(code: string, lang: OtpLang): string {
  const copy = OTP_COPY[lang];
  // Monospace code is tap-to-copy friendly in Telegram clients.
  return [
    `<b>${escapeHtml(copy.code)}</b>`,
    `<code>${escapeHtml(code)}</code>`,
    `${escapeHtml(copy.paste)} · ${escapeHtml(copy.ttl)}`,
  ].join("\n");
}

type Prefs = Record<string, unknown>;

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  // icone only serves Uzbekistan: accept +998 XX XXX XX XX, the 8-prefixed
  // local dialing form, or the bare 9-digit number. Keep the caller's digits.
  const local = digits.startsWith("998")
    ? digits.slice(3)
    : digits.startsWith("8")
      ? digits.slice(1)
      : digits;
  return local.length === 9 ? digits : null;
}

/** A short-lived, throwaway account that only holds an OTP request. */
export function pendingUserId(nonce: string): string {
  return `otp_${nonce}`;
}

function telegramUserId(chatId: number): string {
  return `tg_${chatId}`;
}

function sign(payload: string): string {
  return createHmac("sha256", serverEnv().TELEGRAM_WEBHOOK_SECRET)
    .update(payload)
    .digest("base64url");
}

/** The cookie holds only a signed request id — never the code. */
export function makeOtpCookie(nonce: string): string {
  const payload = Buffer.from(JSON.stringify({ nonce, exp: Date.now() + OTP_TTL_MS })).toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

export function readOtpCookie(token: string | undefined): { nonce: string; exp: number } | null {
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;

  const provided = Buffer.from(signature, "utf8");
  const expected = Buffer.from(sign(payload), "utf8");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      nonce?: string;
      exp?: number;
    };
    if (!data.nonce || !data.exp || data.exp <= Date.now()) return null;
    return { nonce: data.nonce, exp: data.exp };
  } catch {
    return null;
  }
}

async function ensureUser(
  userId: string,
  name = "Member",
): Promise<Models.User<Models.Preferences>> {
  const users = new Users(createAdminClient());
  try {
    return await users.get({ userId });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 404) {
      return users.create({ userId, name });
    }
    throw error;
  }
}

/**
 * Delete abandoned `otp_` users. A pending account only lives for the OTP
 * window (5 minutes); anything older is a login the user never finished.
 * Best effort, one bounded page, never blocks the login itself.
 */
async function pruneExpiredPendingUsers(users: Users): Promise<void> {
  const page = await users.list({ queries: [Query.limit(100)] });
  const cutoff = Date.now() - 15 * 60_000;
  const stale = page.users.filter(
    (user) => user.$id.startsWith("otp_") && Date.parse(user.$createdAt) < cutoff,
  );
  await Promise.allSettled(stale.map((user) => users.delete({ userId: user.$id })));
}

/**
 * Start a login: the bot asks for the phone with a one-tap contact button and
 * sends the code to the same chat.
 */
export async function startPhoneLogin(lang: OtpLang = "uz"): Promise<{
  nonce: string;
  botLink: string;
}> {
  const users = new Users(createAdminClient());
  await pruneExpiredPendingUsers(users).catch(() => undefined);
  const nonce = randomBytes(8).toString("hex");
  const userId = pendingUserId(nonce);
  await ensureUser(userId);

  await users.updatePrefs({
    userId,
    prefs: { phone: "", otpTries: 0, otpLang: normalizeOtpLang(lang) },
  });

  const bot = `https://t.me/${publicConfig.telegramBotUsername}`;
  return { nonce, botLink: `${bot}?start=phone_${nonce}` };
}

/** Bot received a shared contact for a pending web request. */
export async function linkTelegramPhone(
  nonce: string,
  chatId: number,
  phone: string,
): Promise<boolean> {
  const users = new Users(createAdminClient());
  const userId = pendingUserId(nonce);
  let user: Models.User<Models.Preferences>;
  try {
    user = await users.get({ userId });
  } catch {
    return false;
  }

  const code = String(randomInt(0, 10_000)).padStart(4, "0");
  await users.updatePrefs({
    userId,
    prefs: {
      ...(user.prefs ?? {}),
      phone,
      otpCode: code,
      otpExp: Date.now() + OTP_TTL_MS,
      otpTries: 0,
      telegramChat: chatId,
    },
  });
  return sendCode(nonce, chatId);
}

/** Send the pending code to the Telegram chat that owns the request. */
async function sendCode(nonce: string, chatId: number): Promise<boolean> {
  const users = new Users(createAdminClient());
  const userId = pendingUserId(nonce);
  let user: Models.User<Models.Preferences>;
  try {
    user = await users.get({ userId });
  } catch {
    return false;
  }

  const prefs = (user.prefs ?? {}) as Prefs;
  const code = String(prefs.otpCode ?? "");
  if (!code || !prefs.otpExp || Number(prefs.otpExp) <= Date.now()) return false;

  const lang = normalizeOtpLang(prefs.otpLang);
  await sendMessage(serverEnv().TELEGRAM_BOT_TOKEN, chatId, formatOtpMessage(code, lang), {
    parseMode: "HTML",
  });
  await users.updatePrefs({
    userId,
    prefs: { ...prefs, telegramChat: chatId },
  });
  return true;
}

/** Remember which chat owes a phone number for a one-tap share. */
export async function markPhoneRequest(chatId: number, nonce: string): Promise<void> {
  const users = new Users(createAdminClient());
  const userId = telegramUserId(chatId);
  const user = await ensureUser(userId, "Telegram member");
  await users.updatePrefs({
    userId: user.$id,
    prefs: { ...(user.prefs ?? {}), pendingNonce: nonce },
  });
}

/** Read the pending request created by `/start phone_<nonce>`. */
export async function pendingNonceForChat(chatId: number): Promise<string | null> {
  try {
    const user = await new Users(createAdminClient()).get({ userId: telegramUserId(chatId) });
    const nonce = String((user.prefs as Prefs).pendingNonce ?? "");
    return nonce || null;
  } catch {
    return null;
  }
}

type PhoneLoginResult = {
  session: Models.Session | null;
  userId: string;
  phone: string;
  triesLeft: number;
};

/**
 * Redeem the code in the same browser/app that requested it.
 *
 * Attempts for one nonce are serialized with a short lease: without it, two
 * concurrent guesses both read the same tries count and the 5-try cap can be
 * exceeded.
 */
export async function verifyPhoneLogin(nonce: string, code: string): Promise<PhoneLoginResult> {
  const locked = await withBookingLeases([`otp:verify:${nonce}`], async (guard) => {
    await guard.assert();
    return verifyPhoneLoginLocked(nonce, code);
  });
  if (!locked.ok) {
    return { session: null, userId: "", phone: "", triesLeft: MAX_TRIES - 1 };
  }
  return locked.value;
}

async function verifyPhoneLoginLocked(nonce: string, code: string): Promise<PhoneLoginResult> {
  const users = new Users(createAdminClient());
  const pendingId = pendingUserId(nonce);
  let pending: Models.User<Models.Preferences>;
  try {
    pending = await users.get({ userId: pendingId });
  } catch {
    return { session: null, userId: "", phone: "", triesLeft: 0 };
  }

  const prefs = (pending.prefs ?? {}) as Prefs;
  const tries = Number(prefs.otpTries ?? 0);
  if (!prefs.otpCode || !prefs.otpExp || Number(prefs.otpExp) <= Date.now() || tries >= MAX_TRIES) {
    return { session: null, userId: "", phone: "", triesLeft: Math.max(0, MAX_TRIES - tries) };
  }

  const provided = Buffer.from(code, "utf8");
  const expected = Buffer.from(String(prefs.otpCode), "utf8");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    await users.updatePrefs({
      userId: pendingId,
      prefs: { ...prefs, otpTries: tries + 1 },
    });
    return { session: null, userId: "", phone: "", triesLeft: MAX_TRIES - tries - 1 };
  }

  const phone = String(prefs.phone ?? "");
  const chatId = Number(prefs.telegramChat ?? 0);
  // The code is only ever delivered through Telegram, so a verified request
  // without a chat id is not a valid identity and must not create a session.
  if (!Number.isSafeInteger(chatId) || chatId <= 0) {
    return { session: null, userId: "", phone: "", triesLeft: 0 };
  }
  const canonicalId = telegramUserId(chatId);

  const canonical = await ensureUser(canonicalId);
  await users.updatePrefs({
    userId: canonicalId,
    prefs: {
      ...(canonical.prefs ?? {}),
      phone,
      telegramId: String(chatId),
      pendingNonce: "",
      otpCode: "",
      otpExp: 0,
      otpTries: 0,
    },
  });
  await users.delete({ userId: pendingId }).catch(() => {});

  const token = await users.createToken({ userId: canonicalId, length: 64, expire: 120 });
  const session = await new Account(createAdminClient()).createSession({
    userId: canonicalId,
    secret: token.secret,
  });
  return { session, userId: canonicalId, phone, triesLeft: MAX_TRIES };
}
