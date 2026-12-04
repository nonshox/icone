import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { AccountView } from "@/components/account/account-view";
import { T } from "@/components/i18n/t";
import { getCurrentUser } from "@/lib/auth/session";
import { getActor } from "@/lib/domain/access";
import { getProfile } from "@/lib/domain/account";
import { PageMain } from "@/components/layout/page-main";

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

  return (
    <AccountView
      user={user}
      profile={profile}
      professional={Boolean(actor?.summary.professional)}
    />
  );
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
    <div className="flex flex-1 flex-col">
      <PageMain
        width="narrow"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="account.title" /> },
        ]}
      >
        <div className="mb-8 flex flex-col gap-2">
          <p className="eyebrow">
            <T k="customer.eyebrow" />
          </p>
          <h1 className="page-title">
            <T k="account.goodToSee" />
          </h1>
        </div>

        <Suspense fallback={<AccountSkeleton />}>
          <AccountPanel />
        </Suspense>
      </PageMain>
    </div>
  );
}
