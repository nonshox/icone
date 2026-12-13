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
    <div className="flex min-h-svh flex-col bg-background">
      <Suspense fallback={null}>
        <RedirectIfSignedIn searchParams={searchParams} />
      </Suspense>

      <main
        id="main"
        className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6"
      >
        <div className="flex items-center justify-between gap-4">
          <Logo showName />
          <Link
            href="/"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span className="sr-only">
              <T k="common.back" />
            </span>
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-6 sm:py-10">
          <div className="w-full max-w-[26rem]">
            <p className="eyebrow">
              <T k="auth.members" />
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-4xl">
              <T k="auth.welcome" />
            </h1>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              <T k="auth.subtitle" />
            </p>

            <div className="mt-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <Suspense fallback={<FormSkeleton />}>
                <AuthOptions />
              </Suspense>
            </div>

            <Suspense fallback={null}>
              <PlatformNotice />
            </Suspense>

            <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
              <T k="auth.legal" />
            </p>
          </div>
        </div>

        <p className="pb-2 text-center text-xs text-muted-foreground">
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
