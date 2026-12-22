"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { T } from "@/components/i18n/t";
import { message } from "@/components/ui/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keys } from "@/lib/api/query-keys";
import { useT } from "@/lib/i18n/use-t";
import { safeNextPath } from "@/lib/next-path";
import { useLocaleStore } from "@/lib/store/locale";

/** Telegram-only sign-in: share phone in bot, enter 4-digit code here. */
export function PhoneSignInForm() {
  const [step, setStep] = useState<"start" | "code">("start");
  const [code, setCode] = useState("");
  const [botLink, setBotLink] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);

  async function request() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/phone/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lang: locale }),
      });
      const data = (await response.json().catch(() => null)) as {
        botLink?: string;
        error?: { message?: string };
      } | null;
      if (!response.ok) throw new Error(data?.error?.message ?? t("common.tryAgain"));
      const link = data?.botLink ?? "";
      setBotLink(link);
      setStep("code");
      if (link) window.open(link, "_blank", "noopener,noreferrer");
      toast.success(t("auth.codeSent"));
    } catch (cause) {
      setError(message(cause, t("common.tryAgain")));
    } finally {
      setPending(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/auth/phone/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!response.ok) throw new Error(data?.error?.message ?? t("common.tryAgain"));
      // Drop the guest ["me"] cache before leaving the auth surface.
      await queryClient.invalidateQueries({ queryKey: keys.me });
      router.push(next);
      router.refresh();
    } catch (cause) {
      setError(message(cause, t("common.tryAgain")));
    } finally {
      setPending(false);
    }
  }

  if (step === "code") {
    return (
      <form className="space-y-4" onSubmit={verifyCode}>
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            <T k="auth.telegramHelp" />
          </p>
          <Label htmlFor="otp-code">
            <T k="auth.code" />
          </Label>
          <Input
            id="otp-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            required
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            className="h-12 text-center text-2xl tracking-[0.4em]"
          />
        </div>
        {botLink ? (
          <a
            href={botLink}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <ExternalLink className="size-4" aria-hidden />
            <T k="auth.openBot" />
          </a>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          size="lg"
          className="h-11 w-full"
          disabled={pending || code.length !== 4}
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          <T k="auth.verify" />
        </Button>
        <button
          type="button"
          className="w-full text-sm text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => {
            setStep("start");
            setCode("");
            setError("");
          }}
        >
          <T k="common.back" />
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        size="lg"
        className="h-11 w-full"
        disabled={pending}
        onClick={() => void request()}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        <T k="auth.sharePhone" />
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        <T k="auth.shareHelp" />
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
