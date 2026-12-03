import { redirect } from "next/navigation";
import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { Invitations } from "@/components/team/invitations";
import { getActor } from "@/lib/domain/access";
import { PageMain } from "@/components/layout/page-main";

async function InvitesGate() {
  const actor = await getActor();
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent("/invites")}`);
  return <Invitations />;
}

export const metadata = routeMetadata({
  path: "/invites",
  titleKey: "invites.title",
  descriptionKey: "invites.subtitle",
  private: true,
});

export default function InvitesPage() {
  return (
    <PageMain width="narrow">
      <h1 className="page-title">
        <T k="invites.title" />
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        <T k="invites.subtitle" />
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
          <InvitesGate />
        </Suspense>
      </div>
    </PageMain>
  );
}
