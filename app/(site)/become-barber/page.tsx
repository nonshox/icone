import { Suspense } from "react";
import Link from "next/link";

import { routeMetadata } from "@/lib/metadata";
import { BecomeBarberForm } from "@/components/barber/become-barber-form";
import { T } from "@/components/i18n/t";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata = routeMetadata({
  path: "/become-barber",
  titleKey: "apply.title",
  descriptionKey: "apply.subtitle",
});

async function ApplyGate() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="mt-6">
      <BecomeBarberForm />
    </div>
  );
}

async function AuthAction() {
  const user = await getCurrentUser();
  if (user) return null;
  return (
    <Link
      href="/sign-in?next=%2Fbecome-barber"
      className={buttonVariants({ size: "sm", variant: "outline" })}
    >
      <T k="nav.signIn" />
    </Link>
  );
}

export default function BecomeBarberPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="narrow">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "icone",
                item: process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz",
              },
              {
                "@type": "ListItem",
                position: 2,
                name: "Become a barber",
                item: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz"}/become-barber`,
              },
            ],
          }}
        />
        <div className="flex items-center justify-between gap-3">
          <h1 className="page-title">
            <T k="apply.title" />
          </h1>
          <Suspense fallback={null}>
            <AuthAction />
          </Suspense>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          <T k="apply.subtitle" />
        </p>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <ApplyGate />
        </Suspense>
      </PageMain>
    </div>
  );
}
