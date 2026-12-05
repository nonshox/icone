import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { AuthOptions } from "@/components/auth/auth-options";
import { T } from "@/components/i18n/t";
import { Logo } from "@/components/brand/logo";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/next-path";
import { publicConfig } from "@/lib/public-config";

const botLink = `https://t.me/${publicConfig.telegramBotUsername}?start=web`;

export const metadata = routeMetadata({
  path: "/sign-in",
  titleKey: "auth.welcome",
  descriptionKey: "auth.subtitle",
  private: true,
});

async function RedirectIfSignedIn({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const [{ next }, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (user) {
    redirect(safeNextPath(Array.isArray(next) ? next[0] : next));
  }
  return null;
}

function FormSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-11 animate-pulse rounded-xl bg-foreground/[0.06]" />
      <div className="h-11 animate-pulse rounded-xl bg-foreground/[0.06]" />
      <div className="h-11 animate-pulse rounded-xl bg-foreground/[0.04]" />
    </div>
  );
}

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <Suspense fallback={null}>
        <RedirectIfSignedIn searchParams={searchParams} />
      </Suspense>

      <main
        id="main"
        className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-6 py-8 sm:px-10"
      >
        <div className="flex items-center justify-between gap-4">
          <Logo showName />
          <Link
            href="/"
            aria-label="Back"
            className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-10 sm:py-16">
          <div className="w-full max-w-[28rem]">
            <p className="eyebrow">
              <T k="auth.members" />
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
              <T k="auth.welcome" />
            </h1>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
              <T k="auth.subtitle" />
            </p>

            <div className="mt-10 rounded-3xl border border-border bg-card p-6 shadow-[var(--glass-shadow)] sm:p-7">
              <Suspense fallback={<FormSkeleton />}>
                <AuthOptions />
              </Suspense>
            </div>

            <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
              <T k="auth.legal" />
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
          <T k="auth.needHelp" />{" "}
          <a
            href={botLink}
            target="_blank"
            rel="noreferrer noopener"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            <T k="auth.messageBot" />
          </a>
        </p>
      </main>
    </div>
  );
}
