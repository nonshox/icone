import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { PageMain } from "@/components/layout/page-main";
import { getActor } from "@/lib/domain/access";

/** Session check happens inside Suspense so the page shell stays static. */
export async function BarberGate({
  children,
  signInNext = "/workspace",
}: {
  children: ReactNode;
  signInNext?: string;
}) {
  const actor = await getActor();

  if (!actor) {
    redirect(`/sign-in?next=${encodeURIComponent(signInNext)}`);
  }
  // Admins can also use barber/customer areas when they have the right profile.
  // A promoted account can still book as a customer: only a chair or an
  // active membership makes this account a professional.
  if (!actor.summary.professional) {
    redirect(actor.profile.role === "admin" ? "/admin" : "/account");
  }

  return <>{children}</>;
}

export function BarberSkeleton() {
  return (
    <div className="space-y-3 py-4" aria-hidden>
      <div className="h-10 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-24 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-72 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}

/**
 * One compact shell for all professional workspace pages. Navigation lives in the
 * shared navbar menu and the mobile bar — no second tab strip or badge.
 */
export function BarberShell({
  title,
  children,
  signInNext = "/workspace",
}: {
  title?: ReactNode;
  children: ReactNode;
  signInNext?: string;
}) {
  return (
    <PageMain>
      {title ? <h1 className="page-title mb-4">{title}</h1> : null}
      <Suspense fallback={<BarberSkeleton />}>
        <BarberGate signInNext={signInNext}>{children}</BarberGate>
      </Suspense>
    </PageMain>
  );
}
