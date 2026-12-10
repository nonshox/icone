import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { T } from "@/components/i18n/t";
import { getActor } from "@/lib/domain/access";
import { routeMetadata } from "@/lib/metadata";
import { CONTEXT_COOKIE, contextHome, resolveAppContext } from "@/lib/workspace";

export const metadata = routeMetadata({
  path: "/start",
  titleKey: "app.loading",
  descriptionKey: "meta.private.description",
  private: true,
});

/**
 * Auth landing. Restores the last authorized context instead of collapsing the
 * account to one role: Barber -> workspace, Admin -> admin cabin, Customer ->
 * account. An invalid saved context falls back to a usable one; the workspace
 * preference is validated again by the workspace shell.
 */
async function ContextHome() {
  const actor = await getActor();
  if (!actor) {
    redirect(`/sign-in?next=${encodeURIComponent("/start")}`);
  }

  const saved = (await cookies()).get(CONTEXT_COOKIE)?.value;
  const context = resolveAppContext({
    saved,
    hasWorkspace: Boolean(actor.barber),
    admin: actor.profile.role === "admin",
  });

  redirect(contextHome(context));
  return null;
}

export default function StartPage() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center">
      <p className="text-sm text-muted-foreground">
        <T k="common.loading" />
      </p>
      <Suspense fallback={null}>
        <ContextHome />
      </Suspense>
    </main>
  );
}
