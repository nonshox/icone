"use client";

import { Bell, BellOff, CheckCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMe } from "@/lib/api/queries";
import { useHydrated } from "@/lib/client/use-hydrated";
import {
  useMarkNotificationRead,
  useNotifications,
  useClearReadNotifications,
} from "@/lib/api/customer-queries";
import { formatDate } from "@/lib/domain/time";
import { useT } from "@/lib/i18n/use-t";
import type { Notification } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/**
 * Navbar notification panel.
 *
 * The bell is a popover trigger, never a link: the full history is a separate
 * link inside the panel. It reuses `/api/notifications` and its mark-as-read
 * mutation, so there is no second notification store.
 */
export function NotificationMenu() {
  const me = useMe();
  const mounted = useHydrated();

  if (!mounted || me.isPending) {
    return <div className="size-9 animate-pulse rounded-full bg-muted" aria-hidden />;
  }
  if (!me.data?.user) return null;

  return <SignedInNotifications />;
}

function SignedInNotifications() {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const inbox = useNotifications();
  const mark = useMarkNotificationRead();
  const clear = useClearReadNotifications();

  const items = inbox.data?.notifications ?? [];
  const unread = inbox.data?.unread ?? 0;
  const recent = items.slice(0, 8);

  function openItem(item: Notification) {
    if (item.state === "new") mark.mutate({ id: item.id });
    setOpen(false);
    if (item.link.startsWith("/")) router.push(item.link);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("nav.inbox")}
            className="relative rounded-full"
          />
        }
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-80 max-w-[calc(100vw-2rem)] overflow-hidden bg-popover/95 p-0 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <p className="text-sm font-medium">
            <T k="nav.inbox" />
          </p>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label={t("inbox.markAll")}
              title={t("inbox.markAll")}
              disabled={mark.isPending || unread === 0}
              onClick={() => mark.mutate({ all: true })}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={t("inbox.clearRead")}
              title={t("inbox.clearRead")}
              disabled={clear.isPending}
              onClick={() => clear.mutate()}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {inbox.isPending ? (
            <div className="space-y-2 p-3" aria-hidden>
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : inbox.isError ? (
            <div className="space-y-2 px-3 py-6 text-center">
              <p className="text-sm text-destructive">{t("inbox.loadError")}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void inbox.refetch()}
              >
                <T k="common.tryAgain" />
              </Button>
            </div>
          ) : recent.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <BellOff className="size-5 text-muted-foreground" aria-hidden />
              <p className="text-sm font-medium">
                <T k="inbox.allCaughtUp" />
              </p>
              <p className="text-xs text-muted-foreground">
                <T k="inbox.newUpdates" />
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className={cn(
                      "flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
                      item.state === "new" && "border-l-2 border-l-primary bg-accent/60",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        item.state === "new" ? "bg-primary" : "bg-transparent",
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      {item.body ? (
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                          {item.body}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-[11px] text-muted-foreground">
                        {formatDate(item.created.slice(0, 10))}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-border p-1.5">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block rounded-md px-2 py-1.5 text-center text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <T k="inbox.viewAll" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
