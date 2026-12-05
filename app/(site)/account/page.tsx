import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { AccountView } from "@/components/account/account-view";
import { BarberAccount } from "@/components/barber/barber-account";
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

  const actor = await getActor();
  const profile = actor?.profile ?? (await getProfile(user.id));
  if (!profile) {
    redirect(`/sign-in?next=${encodeURIComponent("/account")}`);
  }

  if (actor?.summary.professional) {
    return <BarberAccount />;
  }

  return <AccountView profile={profile} />;
}

function AccountSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

export default function AccountPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain>
        <h1 className="page-title mb-4"><T k="account.title" /></h1>
        <Suspense fallback={<AccountSkeleton />}>
          <AccountPanel />
        </Suspense>
      </PageMain>
    </div>
  );
}
