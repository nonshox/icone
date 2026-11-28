import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { AccountView } from "@/components/account/account-view";
import { T } from "@/components/i18n/t";
import { SiteHeader } from "@/components/layout/site-header";
import { getCurrentUser } from "@/lib/auth/session";
import { getActor } from "@/lib/domain/access";
import { getProfile } from "@/lib/domain/account";

export const metadata = routeMetadata({
  path: "/account",
  titleKey: "account.title",
  descriptionKey: "meta.private.description",
  private: true,
});

async function AccountPanel() {
  const user = await getCurrentUser();

  if (!user) {
    redirect(`/sign-in?next=${encodeURIComponent("/account")}`);
  }

  // An approved professional is still a customer. Read the actor only to
  // resolve the profile; this page never renders workspace navigation.
  const actor = await getActor();
  const profile = actor?.profile ?? (await getProfile(user.id));
  if (!profile) {
    redirect(`/sign-in?next=${encodeURIComponent("/account")}`);
  }

  return <AccountView user={user} profile={profile} />;
}

function AccountSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
      <div className="h-24 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main id="main" className="flex-1">
        <div className="mx-auto w-full max-w-5xl px-4 pt-10 pb-28 sm:px-6 lg:pb-10">
          <div className="mb-6 flex flex-col gap-2">
            <p className="text-xs font-medium tracking-[0.18em] text-brand-strong uppercase">
              <T k="customer.eyebrow" />
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">
              <T k="account.goodToSee" />
            </h1>
          </div>

          <Suspense fallback={<AccountSkeleton />}>
            <AccountPanel />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
