import "server-only";

import { Query } from "node-appwrite";

import { TABLES } from "@/lib/appwrite/db";
import { serverEnv } from "@/lib/env";
import { signalUser } from "@/lib/signals";
import { sendTelegramMessage } from "@/lib/telegram/notify";

import { getProfiles } from "./account";
import { count as countRows, create, first, list, str, update, type Row } from "./crud";
import { label } from "./time";
import type { Locale, Notification, NotificationPrefs } from "./types";

/**
 * Notifications: an in-app inbox row plus an optional Telegram message.
 *
 * Copy lives here, in all three languages, so no route handler ever builds a
 * sentence by hand. Telegram is only used when the member has not turned the
 * category off, and the message never carries anything a stranger could use.
 */

export type NotifyKey =
  | "booked"
  | "confirmed"
  | "rejected"
  | "cancelled"
  | "rescheduled"
  | "reminder"
  | "verified"
  | "review.new"
  | "support.new"
  | "workspace.new"
  | "account.suspended"
  | "account.restored"
  | "message"
  | "welcome";

type Params = Record<string, string | number>;

type Copy = { title: string; body: string };

/** Which preference category each notification belongs to. */
const PREF_OF: Record<NotifyKey, keyof NotificationPrefs> = {
  booked: "booking",
  confirmed: "booking",
  rejected: "booking",
  cancelled: "booking",
  rescheduled: "booking",
  reminder: "reminder",
  verified: "updates",
  "review.new": "updates",
  "support.new": "updates",
  "workspace.new": "updates",
  "account.suspended": "updates",
  "account.restored": "updates",
  message: "booking",
  welcome: "booking",
};

function fill(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in params ? String(params[key]) : "",
  );
}

const TEMPLATES: Record<Locale, Record<NotifyKey, Copy>> = {
  uz: {
    verified: {
      title: "Profil tasdiqlandi",
      body: "Sartarosh profilingiz tasdiqlandi va mijozlarga ko'rsatiladi.",
    },
    booked: { title: "So'rov yuborildi", body: "{date} {time} · {barber}" },
    confirmed: { title: "Tasdiqlandi", body: "{date} {time} · {barber}" },
    rejected: { title: "Rad etildi", body: "{date} {time}. Boshqa vaqt tanlang." },
    cancelled: { title: "Bekor qilindi", body: "{date} {time} · {barber}" },
    rescheduled: { title: "Vaqt o'zgardi", body: "{date} {time} · {barber}" },
    reminder: { title: "Eslatma", body: "{date} {time} · {barber}" },
    message: { title: "Yangi xabar", body: "{note}" },
    "review.new": { title: "Yangi sharh", body: "{rate}/5 baho" },
    "support.new": { title: "Yangi yordam so'rovi", body: "{name}" },
    "workspace.new": { title: "Yangi ish maydoni", body: "{name}" },
    "account.suspended": {
      title: "Hisob to'xtatildi",
      body: "Xato bo'lsa, qo'llab-quvvatlashga yozing.",
    },
    "account.restored": { title: "Hisob tiklandi", body: "Qaytganingizdan xursandmiz." },
    welcome: { title: "Xush kelibsiz", body: "Profil va xizmatlarni sozlang." },
  },

  ru: {
    verified: {
      title: "Профиль подтверждён",
      body: "Ваш профиль мастера подтверждён и будет показан клиентам.",
    },
    booked: { title: "Запрос отправлен", body: "{date} {time} · {barber}" },
    confirmed: { title: "Подтверждено", body: "{date} {time} · {barber}" },
    rejected: { title: "Отклонено", body: "{date} {time}. Выберите другое время." },
    cancelled: { title: "Отменено", body: "{date} {time} · {barber}" },
    rescheduled: { title: "Время изменено", body: "{date} {time} · {barber}" },
    reminder: { title: "Напоминание", body: "{date} {time} · {barber}" },
    message: { title: "Новое сообщение", body: "{note}" },
    "review.new": { title: "Новый отзыв", body: "Оценка {rate}/5" },
    "support.new": { title: "Новый запрос в поддержку", body: "{name}" },
    "workspace.new": { title: "Новое рабочее пространство", body: "{name}" },
    "account.suspended": {
      title: "Аккаунт приостановлен",
      body: "Если это ошибка, напишите в поддержку.",
    },
    "account.restored": { title: "Аккаунт восстановлен", body: "С возвращением." },
    welcome: { title: "Добро пожаловать", body: "Настройте профиль и услуги." },
  },

  en: {
    verified: {
      title: "Profile verified",
      body: "Your barber profile is verified and can now be shown to customers.",
    },
    booked: { title: "Request sent", body: "{date} {time} · {barber}" },
    confirmed: { title: "Confirmed", body: "{date} {time} · {barber}" },
    rejected: { title: "Declined", body: "{date} {time}. Pick another time." },
    cancelled: { title: "Cancelled", body: "{date} {time} · {barber}" },
    rescheduled: { title: "Time changed", body: "{date} {time} · {barber}" },
    reminder: { title: "Reminder", body: "{date} {time} · {barber}" },
    message: { title: "New message", body: "{note}" },
    "review.new": { title: "New review", body: "{rate}/5 rating" },
    "support.new": { title: "New support request", body: "{name}" },
    "workspace.new": { title: "New workspace", body: "{name}" },
    "account.suspended": {
      title: "Account suspended",
      body: "Contact support if this is a mistake.",
    },
    "account.restored": { title: "Account restored", body: "Welcome back." },
    welcome: { title: "Welcome", body: "Set up your profile and services." },
  },
};

const FALLBACK: Locale = "uz";

/* -------------------------------------------------------------- in-app */

export function toNotification(row: Row): Notification {
  const readAt =
    typeof row.read_at === "number" ? row.read_at : str(row.state, "new") === "read" ? 1 : 0;
  return {
    id: row.$id,
    user: str(row.user_id) || str(row.user),
    title: str(row.title),
    body: str(row.body),
    kind: str(row.kind, "info"),
    state: readAt > 0 ? "read" : "new",
    link: str(row.route) || str(row.link),
    source: str(row.source),
    target: str(row.target_id) || str(row.target),
    readat: readAt,
    created: row.$createdAt,
  };
}

/** One owner filter that matches both notification schema generations. */
function ownerQuery(userId: string): string {
  return Query.or([Query.equal("user_id", userId), Query.equal("user", userId)]);
}

/** Unread in either generation: a read timestamp or the legacy state. */
function unreadQuery(): string {
  return Query.or([Query.equal("read_at", 0), Query.equal("state", "new")]);
}

export async function listNotifications(
  userId: string,
  options: { unreadOnly?: boolean; limit?: number; offset?: number } = {},
): Promise<Notification[]> {
  const queries = [ownerQuery(userId)];
  if (options.unreadOnly) queries.push(unreadQuery());

  const rows = await list(TABLES.notifications, [
    ...queries,
    Query.orderDesc("$createdAt"),
    Query.limit(options.limit ?? 50),
    Query.offset(Math.max(0, Math.trunc(options.offset ?? 0))),
  ]);
  return rows.map(toNotification);
}

export async function unreadCount(userId: string): Promise<number> {
  return countRows(TABLES.notifications, [ownerQuery(userId), unreadQuery()]);
}

export async function markRead(userId: string, id?: string): Promise<void> {
  const now = Date.now();
  const data = { read_at: now, readat: now, state: "read" };
  if (id) {
    const row = await first(TABLES.notifications, [Query.equal("$id", id), ownerQuery(userId)]);
    if (!row) return;
    await update(TABLES.notifications, id, data);
    return;
  }
  // Page until nothing unread is left: a single capped read left the badge
  // non-zero after "mark all" for busy inboxes. Always read the first page:
  // marking rows read removes them from this filter, so offsets would skip.
  const page = 100;
  for (let round = 0; round < 100; round += 1) {
    const rows = await list(TABLES.notifications, [
      ownerQuery(userId),
      unreadQuery(),
      Query.select(["$id"]),
      Query.orderAsc("$id"),
      Query.limit(page),
    ]);
    if (rows.length === 0) break;
    await Promise.all(rows.map((row) => update(TABLES.notifications, row.$id, data)));
    if (rows.length < page) break;
  }
}

/* -------------------------------------------------------------- telegram */

/** Send to one Telegram chat. Failures are logged, never thrown at a page. */
export async function telegram(
  chatId: number,
  text: string,
  link?: string,
  buttonLabel?: string,
): Promise<boolean> {
  if (!Number.isSafeInteger(chatId) || chatId <= 0) return false;

  try {
    const env = serverEnv();
    await sendTelegramMessage(env.TELEGRAM_BOT_TOKEN, chatId, text, link, buttonLabel);
    return true;
  } catch (error) {
    console.error("[notify] telegram failed", error);
    return false;
  }
}

/** The Telegram chat id behind a `tg_<id>` account, or null. */
export function chatOf(userId: string): number | null {
  if (!userId.startsWith("tg_")) return null;
  const chatId = Number(userId.slice(3));
  return Number.isSafeInteger(chatId) && chatId > 0 ? chatId : null;
}

/* ------------------------------------------------------------------ send */

export type NotifyInput = {
  userId: string;
  key: NotifyKey;
  params?: Params;
  /** Path inside the app, e.g. "/bookings/abc". */
  link?: string;
  /** Force a category on regardless of preferences (critical messages). */
  force?: boolean;
};

/**
 * Deliver one notification to one account.
 *
 * Returns true when something was actually stored or sent, so callers can
 * decide whether a failure matters to them.
 */
export async function notify(input: NotifyInput): Promise<boolean> {
  const params = input.params ?? {};
  const profiles = await getProfiles([input.userId]);
  const profile = profiles.get(input.userId);
  const locale: Locale = profile?.locale ?? FALLBACK;

  const copy = TEMPLATES[locale]?.[input.key] ?? TEMPLATES[FALLBACK][input.key];
  const title = fill(copy.title, params);
  const body = fill(copy.body, params);

  const prefs: NotificationPrefs = profile?.prefs ?? {
    booking: true,
    reminder: true,
    updates: true,
    phoneVerified: false,
  };

  const allowed = input.force || prefs[PREF_OF[input.key]];

  let stored = false;
  try {
    await create(TABLES.notifications, {
      user: input.userId,
      user_id: input.userId,
      title: title.slice(0, 96),
      body: body.slice(0, 2000),
      kind: PREF_OF[input.key],
      state: "new",
      link: (input.link ?? "").slice(0, 256),
      route: (input.link ?? "").slice(0, 256),
      source: "",
      target: "",
      target_id: "",
      readat: 0,
      read_at: 0,
    });
    stored = true;
  } catch (error) {
    console.error("[notify] inbox write failed", error);
  }

  // Nudge this account's Appwrite Realtime subscribers (no-op without a
  // SIGNAL_SECRET or the signals collection). The inbox row already exists.
  await signalUser(input.userId, input.key);

  // Telegram is optional: accounts without a tg_ chat still get the inbox row.
  if (!allowed) return stored;

  const chatId = chatOf(input.userId);
  if (chatId === null) return stored;

  const sent = await telegram(chatId, `${title}\n${body}`, absolute(input.link));
  return stored || sent;
}

/** Build an absolute URL for the button under a Telegram message. */
function absolute(path?: string): string | undefined {
  if (!path) return undefined;
  const base = serverEnv().NEXT_PUBLIC_APP_URL;
  return `${base.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Deliver the same notification to several accounts. */
export async function notifyMany(
  userIds: string[],
  input: Omit<NotifyInput, "userId">,
): Promise<number> {
  const unique = [...new Set(userIds.filter(Boolean))];
  const results = await Promise.all(unique.map((userId) => notify({ ...input, userId })));
  return results.filter(Boolean).length;
}

/**
 * Deliver one operational notification to every platform admin.
 * `except` keeps the acting admin from notifying themselves.
 */
export async function notifyAdmins(
  input: Omit<NotifyInput, "userId">,
  except = "",
): Promise<number> {
  const rows = await list(TABLES.users, [Query.equal("role", "admin"), Query.limit(50)]);
  return notifyMany(
    rows.map((row) => row.$id).filter((id) => id !== except),
    input,
  );
}

/* --------------------------------------------------------------- helpers */

/** Standard params for an appointment-shaped notification. */
export function appointmentParams(input: { date: string; start: number; barber: string }): Params {
  return {
    date: input.date,
    time: label(input.start),
    barber: input.barber,
  };
}
