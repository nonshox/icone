import { Suspense } from "react";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { MessagesView } from "@/components/messages/messages-view";
import { Skeleton } from "@/components/ui/skeleton";
import { redirect } from "next/navigation";

import { getActor } from "@/lib/domain/access";
import { getBarber } from "@/lib/domain/professional";
import { PageMain } from "@/components/layout/page-main";

export const metadata = routeMetadata({
  path: "/messages",
  titleKey: "nav.messages",
  descriptionKey: "msg.subtitle",
  private: true,
});

type Search = { searchParams: Promise<{ with?: string; barber?: string }> };

async function MessagesGate({ searchParams }: Search) {
  const params = await searchParams;
  const actor = await getActor();
  if (!actor) redirect(`/sign-in?next=${encodeURIComponent("/messages")}`);

  let target: string | null = null;

  if (params.barber) {
    // A booking holds a barber id; conversations are between user ids.
    const barber = await getBarber(params.barber.slice(0, 36));
    target = barber?.user ?? null;
  } else if (params.with) {
    target = params.with.slice(0, 36);
  }

  return <MessagesView initialWith={target} />;
}

function MessagesSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-[18rem_minmax(0,1fr)]" aria-hidden>
      <div className="space-y-2">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export default function MessagesPage({ searchParams }: Search) {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain
        width="default"
        breadcrumbs={[
          { label: <T k="nav.home" />, href: "/" },
          { label: <T k="nav.messages" /> },
        ]}
      >
        <h1 className="page-title"><T k="nav.messages" /></h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <T k="msg.subtitle" />
        </p>

        <div className="mt-6">
          <Suspense fallback={<MessagesSkeleton />}>
            <MessagesGate searchParams={searchParams} />
          </Suspense>
        </div>
      </PageMain>

    </div>
  );
}
