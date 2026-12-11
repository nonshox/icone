import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CITY_SEOS, getCitySeo } from "@/lib/seo/cities";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return CITY_SEOS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const city = getCitySeo(slug);
  if (!city) return { title: "Not found" };
  return {
    title: city.metaTitleUz,
    description: city.metaDescriptionUz,
    alternates: { canonical: `/cities/${city.slug}` },
    openGraph: {
      type: "website",
      title: city.metaTitleUz,
      description: city.metaDescriptionUz,
      url: `/cities/${city.slug}`,
    },
  };
}

export default async function CityPage({ params }: Props) {
  const { slug } = await params;
  const city = getCitySeo(slug);
  if (!city) notFound();
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: city.metaTitleUz,
            url: `${site}/cities/${city.slug}`,
            description: city.metaDescriptionUz,
            isPartOf: { "@id": `${site}/#website` },
            about: { "@id": `${site}/#organization` },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Shaharlar", item: `${site}/cities` },
              {
                "@type": "ListItem",
                position: 3,
                name: city.nameUz,
                item: `${site}/cities/${city.slug}`,
              },
            ],
          },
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
          <p className="text-sm text-muted-foreground leading-relaxed">
            icone O‘zbekistonda yaratilgan mahalliy platforma bo‘lib,{" "}
            <strong className="text-foreground">o‘zbek, rus va ingliz</strong> tillarida ishlaydi.
            Kirish <strong className="text-foreground">Telegram</strong> orqali oson amalga
            oshiriladi — uzun ro‘yxatdan o‘tishsiz tez bron qiling.
          </p>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link
              href={city.placeId ? `/book?cityId=${encodeURIComponent(city.placeId)}` : "/book"}
              className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}
            >
              Sartarosh topish va yozilish
            </Link>
            <Link
              href="/features/online-booking"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              Onlayn yozilish haqida
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
