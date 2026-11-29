import { Suspense, type ReactNode } from "react";

import { routeMetadata } from "@/lib/metadata";
import { BarberPortfolio } from "@/components/barber/barber-portfolio";
import { BarberServices } from "@/components/barber/barber-services";
import { BarberShell, BarberSkeleton } from "@/components/barber/barber-shell";
import { T } from "@/components/i18n/t";
import { Card, CardContent } from "@/components/ui/card";
import { BranchManager } from "@/components/team/branch-manager";
import { TeamManager } from "@/components/team/team-manager";
import { activeBusinessId, can, getActor, isOwner } from "@/lib/domain/access";

export const metadata = routeMetadata({
  path: "/barber/manage",
  titleKey: "nav.manage",
  descriptionKey: "meta.private.description",
  private: true,
});

function Notice({ k }: { k: string }) {
  return (
    <Card className="rounded-2xl border border-border bg-card shadow-none ring-0">
      <CardContent className="py-6 text-sm text-muted-foreground">
        <T k={k} />
      </CardContent>
    </Card>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground">
        <T k={title} />
      </h2>
      {children}
    </section>
  );
}

/** One management page: menu, people, places and work samples. */
async function ManagePanel() {
  const actor = await getActor();
  if (!actor) return null;
  const business = activeBusinessId(actor);

  return (
    <div className="space-y-8">
      <Section title="nav.services">
        <BarberServices />
      </Section>

      <Section title="nav.team">
        {!business ? (
          <Notice k="work.team.noBusiness" />
        ) : !can(actor, "team.read", { business }) ? (
          <Notice k="work.team.denied" />
        ) : (
          <TeamManager
            business={business}
            canManage={can(actor, "team.manage", { business })}
            canPromoteOwner={isOwner(actor, business)}
          />
        )}
      </Section>

      <Section title="nav.branches">
        {!business ? (
          <Notice k="work.branches.noBusiness" />
        ) : !can(actor, "branch.read", { business }) ? (
          <Notice k="work.branches.denied" />
        ) : (
          <BranchManager
            business={business}
            canManage={can(actor, "branch.manage", { business })}
          />
        )}
      </Section>

      <Section title="work.portfolio.work">
        <BarberPortfolio />
      </Section>
    </div>
  );
}

export default function ManagePage() {
  return (
    <BarberShell title={<T k="nav.manage" />}>
      <Suspense fallback={<BarberSkeleton />}>
        <ManagePanel />
      </Suspense>
    </BarberShell>
  );
}
