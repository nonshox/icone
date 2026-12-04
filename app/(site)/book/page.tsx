import { Suspense } from "react";
import Link from "next/link";

import { BookExperience } from "@/components/booking/book-experience";
import { PageMain } from "@/components/layout/page-main";
import { T } from "@/components/i18n/t";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { routeMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = routeMetadata({
  path: "/book",
  titleKey: "booking.title",
  descriptionKey: "booking.subtitle",
});

async function BookGate() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 text-center">
        <h2 className="text-lg font-semibold tracking-[-0.02em]"><T k="auth.welcome" /></h2>
        <p className="mt-2 text-sm text-muted-foreground"><T k="auth.subtitle" /></p>
        <Link href="/sign-in?next=%2Fbook" className={cn(buttonVariants({ size: "lg" }), "mt-5 h-11 w-full rounded-xl")}>
          <T k="nav.signIn" />
        </Link>
      </div>
    );
  }
  return <BookExperience />;
}

export default function BookPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="wide" className="pt-3 sm:pt-4">
        <h1 className="sr-only"><T k="booking.title" /></h1>
        <Suspense
          fallback={
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="h-52 animate-pulse rounded-2xl bg-muted" />
              <div className="h-52 animate-pulse rounded-2xl bg-muted" />
            </div>
          }
        >
          <BookGate />
        </Suspense>
      </PageMain>
    </div>
  );
}
