import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getCurrentUser } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/home";
import { ensureProfile, getProfile } from "@/lib/domain/account";

export const metadata = routeMetadata({
  path: "/start",
  titleKey: "app.loading",
  descriptionKey: "meta.private.description",
  private: true,
});

async function RoleHome() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/sign-in?next=${encodeURIComponent("/start")}`);
  }

  const profile = (await getProfile(user.id)) ?? (await ensureProfile({
    $id: user.id,
    name: String(user.name ?? "Member"),
    phone: String(user.phone ?? ""),
  }));

  redirect(homeForRole(profile.role));
  return null;
}

export default function StartPage() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center">
      <p className="text-sm text-muted-foreground">
        <T k="common.loading" />
      </p>
      <Suspense fallback={null}>
        <RoleHome />
      </Suspense>
    </main>
  );
}
