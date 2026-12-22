"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { T } from "@/components/i18n/t";
import { Button } from "@/components/ui/button";
import { keys } from "@/lib/api/query-keys";

/**
 * The whole site is the Telegram Mini App. Any page opened from Telegram signs
 * in from signed data; if the phone is missing, one tap shares it.
 */
export function TelegramAutoSignIn() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [needPhone, setNeedPhone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      const webapp = window.Telegram?.WebApp;
      const initData = webapp?.initData;
      if (!initData || cancelled) return;
      webapp?.ready();
      webapp?.expand();

      try {
        const response = await fetch("/api/auth/telegram/mini", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData }),
        });
        if (!response.ok || cancelled) return;

        // The header/nav read ["me"] through TanStack Query; without this the
        // guest payload survives the sign-in and the UI stays signed out.
        await queryClient.invalidateQueries({ queryKey: keys.me });

        const me = await fetch("/api/me").catch(() => null);
        const data = (await me?.json().catch(() => null)) as {
          profile?: { phone?: string };
          context?: string;
          home?: string;
        } | null;
        // Inside Telegram, reopening Icone restores the saved context. Customer
        // stays on the marketplace home; barber/admin enter their workspace.
        if (
          !cancelled &&
          data?.context &&
          data.context !== "customer" &&
          data.home &&
          window.location.pathname === "/"
        ) {
          router.replace(data.home);
          return;
        }
        if (!data?.profile?.phone && !cancelled) setNeedPhone(true);
        router.refresh();
      } catch {
        // Ordinary browser: nothing to do.
      }
    }

    // Only attempt Telegram WebApp init inside Telegram (avoids loading the script for normal web visitors).
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const inTelegram =
      /Telegram/i.test(ua) || (typeof window !== "undefined" && "TelegramWebview" in window);
    if (!inTelegram && !window.Telegram?.WebApp) {
      return () => {
        cancelled = true;
      };
    }

    if (window.Telegram?.WebApp) {
      void Promise.resolve().then(boot);
      return () => {
        cancelled = true;
      };
    }

    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-web-app.js";
    script.async = true;
    script.onload = () => void Promise.resolve().then(boot);
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [queryClient, router]);

  async function sharePhone() {
    const webapp = window.Telegram?.WebApp;
    if (!webapp?.requestContact || !webapp.initData) return;
    setBusy(true);
    webapp.requestContact(async (contact) => {
      const phone = contact?.phone_number;
      if (phone) {
        try {
          const response = await fetch("/api/auth/telegram/phone", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ initData: webapp.initData, phone }),
          });
          if (response.ok) {
            setNeedPhone(false);
            router.refresh();
          }
        } catch {
          // Keep the prompt visible for a retry.
        }
      }
      setBusy(false);
    });
  }

  if (!needPhone) return null;

  return (
    <div className="glass fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl p-4 text-center sm:inset-x-5">
      <p className="text-sm text-muted-foreground">
        <T k="auth.phonePrompt" />
      </p>
      <Button
        type="button"
        size="sm"
        className="mt-3 h-10 w-full rounded-xl"
        disabled={busy}
        onClick={() => void sharePhone()}
      >
        <T k="auth.sharePhone" />
      </Button>
    </div>
  );
}
