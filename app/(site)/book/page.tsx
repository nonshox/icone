import { Suspense } from "react";

import { BookExperience } from "@/components/book/book-experience";
import { PageMain } from "@/components/layout/page-main";
import { T } from "@/components/i18n/t";
import { routeMetadata } from "@/lib/metadata";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata = routeMetadata({
  path: "/book",
  titleKey: "booking.title",
  descriptionKey: "booking.subtitle",
});

export default function BookPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="wide" className="pt-3 sm:pt-4">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [ { "@type": "ListItem", position: 1, name: "icone", item: (process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz") }, { "@type": "ListItem", position: 2, name: "Book", item: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz"}/book` } ] }} />
        <h1 className="sr-only">
          <T k="booking.title" />
        </h1>
        <Suspense
          fallback={
            <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-border/70 bg-card/40 text-sm text-muted-foreground">
              <T k="common.loading" />
            </div>
          }
        >
          <BookExperience />
        </Suspense>
      </PageMain>
    </div>
  );
}
