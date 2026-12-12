import type { Metadata } from "next";
import Link from "next/link";

import { PageMain } from "@/components/layout/page-main";
import { T } from "@/components/i18n/t";
import { JsonLd } from "@/components/seo/json-ld";
import { Card, CardContent } from "@/components/ui/card";
import { routeMetadata } from "@/lib/metadata";
import { listBarbers } from "@/lib/domain/professional";
import { imageUrl } from "@/lib/client/files";
import { bookingHref, publicPortfolioHref, publicProfileHref } from "@/lib/navigation";

export const metadata: Metadata = routeMetadata({
  path: "/barbers",
  titleKey: "nav.barbers",
  descriptionKey: "meta.barbers.description",
});

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/** Public, indexable barber directory. */
export default async function BarbersIndexPage() {
  const barbers = await listBarbers([], 500).catch(() => []);
  // Only slug URLs are canonical; a legacy row without a slug is skipped here
  // (its profile still resolves and generates one on first visit).
  const listed = barbers.filter((barber) => barber.slug);

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Toshkent sartaroshlari",
    url: `${site}/barbers`,
    numberOfItems: listed.length,
    itemListElement: listed.slice(0, 100).map((barber, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${site}${publicProfileHref(barber)}`,
      name: barber.name,
    })),
  };

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Barbers", item: `${site}/barbers` },
            ],
          },
          itemList,
        ]}
      />
      <PageMain width="wide">
        <p className="eyebrow-brand">ICONE</p>
        <h1 className="page-title text-balance">
          <T k="nav.barbers" />
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
          <T k="barbers.intro" />
        </p>
        <p className="mt-4 text-sm">
          <Link href="/book" className="font-medium text-brand-strong hover:underline">
            <T k="nav.book" />
          </Link>
          {" · "}
          <Link href="/services" className="font-medium text-brand-strong hover:underline">
            <T k="nav.services" />
          </Link>
        </p>

        {barbers.length === 0 ? (
          <p className="mt-8 text-sm text-muted-foreground">
            <T k="search.empty" />
          </p>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {barbers.map((barber) => {
              const photo = imageUrl(barber.photo);
              const profile = barber.slug ? publicProfileHref(barber) : "";
              return (
                <li key={barber.id}>
                  <Card className="h-full">
                    <CardContent className="flex gap-3 p-4">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo}
                          alt={barber.name}
                          className="size-14 shrink-0 rounded-xl object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold">
                          {profile ? (
                            <Link href={profile} className="hover:underline">
                              {barber.name}
                            </Link>
                          ) : (
                            barber.name
                          )}
                        </h2>
                        <p className="truncate text-xs text-muted-foreground">
                          {barber.title || <T k="booking.barber" />}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {[barber.district, barber.city].filter(Boolean).join(", ")}
                        </p>
                        <p className="mt-2 text-xs">
                          {profile ? (
                            <>
                              <Link
                                href={publicPortfolioHref(barber)}
                                className="text-brand-strong hover:underline"
                              >
                                <T k="work.portfolio.title" />
                              </Link>
                              {" · "}
                            </>
                          ) : null}
                          <Link
                            href={bookingHref(barber)}
                            className="text-brand-strong hover:underline"
                          >
                            <T k="common.book" />
                          </Link>
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </PageMain>
    </div>
  );
}
