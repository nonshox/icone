import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { AuthOptions } from "@/components/auth/auth-options";
import { T } from "@/components/i18n/t";
import { Logo } from "@/components/brand/logo";
import { getSettings } from "@/lib/domain/admin";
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

/** The one platform-wide message an admin can publish. */
async function PlatformNotice() {
  const settings = await getSettings().catch(() => null);
  const notice = settings?.notice?.trim();
  if (!notice) return null;
  return (
    <p className="mt-[clamp(0.375rem,1.2svh,1.25rem)] rounded-xl border border-border bg-muted/40 px-3 py-2 text-center text-xs leading-relaxed text-muted-foreground">
      {notice}
    </p>
  );
}

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <div className="flex min-h-svh flex-col overflow-x-clip bg-background">
      <Suspense fallback={null}>
        <RedirectIfSignedIn searchParams={searchParams} />
      </Suspense>

      <main
        id="main"
        className="mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-y-[clamp(0.25rem,1svh,0.75rem)] px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-10 sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:pt-[max(1rem,env(safe-area-inset-top))]"
      >
        <div className="flex items-center justify-between gap-4">
          <Logo showName />
          <Link
            href="/"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted"
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span className="sr-only">
              <T k="common.back" />
            </span>
          </Link>
        </div>

        <div className="flex min-h-0 items-center justify-center">
          <div className="w-full max-w-[28rem]">
            <p className="eyebrow text-[10px] sm:text-[11px]">
              <T k="auth.members" />
            </p>
            <h1 className="mt-[clamp(0.25rem,1svh,0.75rem)] text-[clamp(1.5rem,5.2svh,3rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-balance sm:text-5xl">
              <T k="auth.welcome" />
            </h1>
            <p className="mt-[clamp(0.25rem,0.9svh,0.75rem)] max-w-sm text-[clamp(0.75rem,1.8svh,0.9375rem)] leading-[1.4] text-muted-foreground sm:text-[15px] sm:leading-relaxed">
              <T k="auth.subtitle" />
            </p>

            <div className="mt-[clamp(0.625rem,2svh,2rem)] rounded-3xl border border-border bg-card p-[clamp(0.875rem,2svh,1.75rem)]">
              <Suspense fallback={<FormSkeleton />}>
                <AuthOptions />
              </Suspense>
            </div>

            <Suspense fallback={null}>
              <PlatformNotice />
            </Suspense>

            <p className="mt-[clamp(0.375rem,1.2svh,1.25rem)] text-center text-[10px] leading-snug text-muted-foreground sm:text-xs sm:leading-relaxed">
              <T k="auth.legal" />
            </p>
          </div>
        </div>

        <p className="text-center text-[11px] leading-tight text-muted-foreground sm:text-xs">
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
