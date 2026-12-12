import "server-only";

import { Query } from "node-appwrite";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guard";
import { TABLES } from "@/lib/appwrite/db";
import { get, list, remove, str, type Row } from "@/lib/domain/crud";
import { listNotifications, markRead, unreadCount } from "@/lib/domain/notify";
import type { Notification } from "@/lib/domain/types";
import { apiError, apiOk, isSameOrigin, tooManyRequests } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const NOTIFICATION_PAGE_SIZE = 100;

const bodySchema = z
  .object({
    id: z.string().trim().min(1).max(36).optional(),
    all: z.boolean().optional(),
  })
  .refine((value) => value.all === true || Boolean(value.id), {
    message: "Pick a notification or mark all as read.",
  });

/** The inbox uses the canonical `new`/`read` states from the domain. */
function clientNotification(item: Notification): Notification {
  return item;
}

async function listAllReadNotifications(queries: string[]): Promise<Row[]> {
  const rows: Row[] = [];
  let cursor = "";

  while (true) {
    const page = await list(TABLES.notifications, [
      ...queries,
      Query.orderAsc("$id"),
      Query.limit(NOTIFICATION_PAGE_SIZE),
      ...(cursor ? [Query.cursorAfter(cursor)] : []),
    ]);
    rows.push(...page);
    if (page.length < NOTIFICATION_PAGE_SIZE) return rows;
    cursor = page[page.length - 1].$id;
  }
}

/** GET /api/notifications?limit= — inbox preview and unread count. */
export async function GET(request: NextRequest) {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const raw = Number(request.nextUrl.searchParams.get("limit") ?? 20);
  const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 50) : 20;
  const rawOffset = Number(request.nextUrl.searchParams.get("offset") ?? 0);
  const offset = Number.isFinite(rawOffset)
    ? Math.min(Math.max(Math.trunc(rawOffset), 0), 10_000)
    : 0;

  try {
    const [notifications, unread] = await Promise.all([
      listNotifications(guarded.actor.userId, { limit, offset }),
      unreadCount(guarded.actor.userId),
    ]);
    return apiOk({
      notifications: notifications.map(clientNotification),
      unread,
    });
  } catch (error) {
    console.error("[api] notifications failed", error);
    return apiError("Could not load your inbox.", 502, "notifications_failed");
  }
}

/** PATCH /api/notifications — mark one or every notification as read. */
export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`notifications:${guarded.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("Invalid request body.", 400, "invalid_body");
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Pick a notification to update.", 400, "bad_notification");
  }

  try {
    const userId = guarded.actor.userId;
    let count: number;

    if (parsed.data.all) {
      count = await unreadCount(userId);
      await markRead(userId);
    } else {
      const id = parsed.data.id ?? "";
      const row = await get(TABLES.notifications, id);
      const owner = str(row?.user_id) || str(row?.user);
      if (!row || owner !== userId) {
        return apiError("That notification was not found.", 404, "not_found");
      }
      await markRead(userId, id);
      count = 1;
    }

    return apiOk({ count });
  } catch (error) {
    console.error("[api] notification update failed", error);
    return apiError("Could not update your inbox.", 502, "notification_failed");
  }
}

/**
 * DELETE /api/notifications - remove the caller's already-read notifications.
 * Uses the same collection and both schema generations; never touches another
 * account's rows.
 */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return apiError("This request came from an unexpected origin.", 403, "bad_origin");
  }

  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;

  const limit = await rateLimit(`notifications:${guarded.actor.userId}`, 60, 10 * 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  try {
    const userId = guarded.actor.userId;
    const [current, legacy] = await Promise.all([
      listAllReadNotifications([Query.equal("user_id", userId), Query.greaterThan("read_at", 0)]),
      listAllReadNotifications([Query.equal("user", userId), Query.equal("state", "read")]),
    ]);
    const ids = [...new Set([...current, ...legacy].map((row) => row.$id))];
    for (let offset = 0; offset < ids.length; offset += 25) {
      await Promise.all(
        ids.slice(offset, offset + 25).map((id) => remove(TABLES.notifications, id)),
      );
    }
    return apiOk({ removed: ids.length });
  } catch (error) {
    console.error("[api] notification clear failed", error);
    return apiError("Could not clear your notifications.", 502, "notification_failed");
  }
}
