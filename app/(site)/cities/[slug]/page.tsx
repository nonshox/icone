import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { imageUrl } from "@/lib/client/files";
import { listBarbers } from "@/lib/domain/professional";
import { pageMetadata } from "@/lib/metadata";
import { bookingHref, publicProfileHref } from "@/lib/navigation";
import { barbersInCity, cityPath, CITY_SEOS, getCitySeo, type CitySeo } from "@/lib/seo/cities";
import { breadcrumbSchema } from "@/lib/seo/schema";
import { SITE_URL } from "@/lib/seo/site";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

/**
 * City landing page.
 *
 * Indexability is data-driven: a city is only indexable when at least one real
 * professional matches it. An empty city keeps its editorial page but stays
 * noindex, so the platform never publishes thin local landing pages. The
 * sitemap applies the same rule.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const city = getCitySeo(slug);
  if (!city) return { title: "Not found", robots: { index: false, follow: false } };

  const barbers = await barbersHere(city);
  const path = cityPath(city);
  return pageMetadata({
    path,
    title: city.metaTitleUz,
    description: city.metaDescriptionUz,
    private: barbers.length === 0,
  });
}

async function barbersHere(city: CitySeo) {
  const all = await listBarbers([], 500).catch(() => []);
  return barbersInCity(city, all);
}

export default async function CityPage({ params }: Props) {
  const { slug } = await params;
  const city = getCitySeo(slug);
  if (!city) notFound();

  const barbers = await barbersHere(city);
  const site = SITE_URL;
  const path = cityPath(city);

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: city.metaTitleUz,
            url: `${site}${path}`,
            description: city.metaDescriptionUz,
            isPartOf: { "@id": `${site}/#website` },
            about: { "@id": `${site}/#organization` },
            ...(barbers.length > 0
              ? {
                  mainEntity: {
                    "@type": "ItemList",
                    numberOfItems: barbers.length,
                    itemListElement: barbers.slice(0, 50).map((barber, index) => ({
                      "@type": "ListItem",
                      position: index + 1,
                      url: `${site}${publicProfileHref(barber)}`,
                      name: barber.name,
                    })),
                  },
                }
              : {}),
          },
          breadcrumbSchema([
            { name: "Shaharlar", path: "/cities" },
            { name: city.nameUz, path },
          ]),
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="eyebrow-brand">icone — O‘zbekiston</p>
          <h1 className="page-title text-balance">{city.h1Uz}</h1>
          <p className="text-muted-foreground leading-relaxed">{city.introUz}</p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            {city.bulletsUz.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>

          {barbers.length > 0 ? (
            <section aria-labelledby="city-barbers" className="space-y-3 pt-2">
              <h2 id="city-barbers" className="section-title">
                {city.nameUz}da mavjud sartaroshlar
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {barbers.map((barber) => {
                  const photo = imageUrl(barber.photo);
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
                          <div className="min-w-0 space-y-1">
                            <h3 className="truncate font-semibold">
                              <Link href={publicProfileHref(barber)} className="hover:underline">
                                {barber.name}
                              </Link>
                            </h3>
                            <p className="truncate text-xs text-muted-foreground">
                              {[barber.district, barber.city].filter(Boolean).join(", ") ||
                                barber.title ||
                                "sartarosh"}
                            </p>
                            <Link
                              href={bookingHref(barber)}
                              className="text-xs font-medium text-brand-strong hover:underline"
                            >
                              Bron qilish
                            </Link>
                          </div>
                        </CardContent>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : (
            <p className="rounded-2xl border border-border bg-card p-4 text-sm leading-relaxed text-muted-foreground">
              Bu shaharda hozircha tasdiqlangan sartarosh profillari yo‘q. Barcha mavjud
              sartaroshlarni{" "}
              <Link href="/barbers" className="font-medium text-brand-strong hover:underline">
                barbers
              </Link>{" "}
              sahifasida ko‘ring yoki{" "}
              <Link href="/book" className="font-medium text-brand-strong hover:underline">
                onlayn yozilish
              </Link>{" "}
              orqali yaqin imkoniyatlarni tekshiring.
            </p>
          )}

          <p className="text-sm text-muted-foreground leading-relaxed">
            icone O‘zbekistonda yaratilgan mahalliy platforma bo‘lib,{" "}
            <strong className="text-foreground">o‘zbek, rus va ingliz</strong> tillarida ishlaydi.
            Kirish <strong className="text-foreground">Telegram</strong> orqali oson amalga
            oshiriladi — uzun ro‘yxatdan o‘tishsiz tez bron qiling.
          </p>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>
              Sartarosh topish va yozilish
            </Link>
            <Link
              href="/features/online-booking"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              Onlayn yozilish haqida
            </Link>
          </div>

          <nav aria-label="Boshqa shaharlar" className="pt-2">
            <h2 className="text-sm font-semibold">Boshqa shaharlar</h2>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {CITY_SEOS.filter((item) => item.slug !== city.slug).map((item) => (
                <li key={item.slug}>
                  <Link href={cityPath(item)} className="text-brand-strong hover:underline">
                    {item.nameUz}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </PageMain>
    </div>
  );
}
