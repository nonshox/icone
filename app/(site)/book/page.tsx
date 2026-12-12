import type { Metadata } from "next";
import { Suspense } from "react";

import { BookExperience } from "@/components/book/book-experience";
import { PageMain } from "@/components/layout/page-main";
import { T } from "@/components/i18n/t";
import { routeMetadata } from "@/lib/metadata";
import { JsonLd } from "@/components/seo/json-ld";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/** Allow blocking metadata: we read `searchParams` to noindex booking query variants. */
export const instant = false;

/**
 * Booking flow. Clean /book is indexable; query variants (service/barber/filters/drafts)
 * are noindex,follow and canonicalize to /book. Sitemap only lists clean /book.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const hasQuery = Object.entries(sp).some(([, value]) => {
    if (value == null) return false;
    if (Array.isArray(value)) return value.some((v) => v !== "" && v != null);
    return value !== "";
  });

  const base = routeMetadata({
    path: "/book",
    titleKey: "booking.title",
    descriptionKey: "booking.subtitle",
  });
  return {
    ...base,
    alternates: { canonical: `${site}/book` },
    robots: hasQuery
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
        },
  };
}

export default function BookPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="wide" className="pt-3 sm:pt-4">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Book", item: `${site}/book` },
            ],
          }}
        />
        <div className="mb-5">
          <h1 className="page-title">
            <T k="booking.title" />
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            <T k="booking.subtitle" />
          </p>
        </div>
        <Suspense
          fallback={
            <div className="flex min-h-[240px] items-center justify-center rounded-2xl border border-border/70 bg-card/50 text-sm text-muted-foreground backdrop-blur-md">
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
