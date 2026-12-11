import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { Card } from "@/components/ui/card";
import { LoadingRows } from "@/components/ui/app-state";
import { imageUrl } from "@/lib/client/files";
import { publicPortfolio } from "@/lib/domain/portfolio";
import { isCanonicalKey, resolvePublicProfile } from "@/lib/domain/public-profile";
import { metaText } from "@/lib/metadata";
import { publicPortfolioHref, publicProfileHref } from "@/lib/navigation";

type Props = { params: Promise<{ slug: string }> };

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = await resolvePublicProfile(slug).catch(() => null);
  const barber = profile?.barber ?? null;
  const canonical = profile ? `${site}${publicPortfolioHref(profile.barber)}` : `${site}/b`;
  const title = `${barber?.name ?? "Sartarosh"} · Portfolio`;
  const description = barber
    ? `${barber.name}${barber.city ? `, ${barber.city}` : ""} — ishlar, soch olish natijalari va dizaynlar portfoliosi. Onlayn bron qiling.`.slice(
        0,
        200,
      )
    : metaText("meta.barber.title");
  return {
    title,
    description,
    alternates: { canonical },
    robots: barber
      ? {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, "max-image-preview": "large" },
        }
      : { index: false, follow: true },
    openGraph: barber
      ? {
          type: "website",
          title,
          description,
          url: canonical,
          siteName: "icone",
          images: [`${site}/opengraph-image`],
        }
      : undefined,
    twitter: barber
      ? { card: "summary_large_image", title, description, images: [`${site}/twitter-image`] }
      : undefined,
  };
}

export default function BarberPortfolioPage({ params }: Props) {
  return (
    <PageMain width="default">
      <Suspense fallback={<LoadingRows />}>
        <PortfolioContent params={params} />
      </Suspense>
    </PageMain>
  );
}

async function PortfolioContent({ params }: Props) {
  const { slug } = await params;
  const profile = await resolvePublicProfile(slug);
  if (!profile) notFound();
  if (!isCanonicalKey(slug, profile.barber.slug)) permanentRedirect(profile.canonical);

  const barber = profile.barber;
  const items = await publicPortfolio(barber.id).catch(() => []);

  const canonical = `${site}${publicPortfolioHref(barber)}`;
  const profileHref = publicProfileHref(barber);
  const publicItems = items.filter((item) => item.public);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "icone", item: site },
        { "@type": "ListItem", position: 2, name: barber.name, item: `${site}${profileHref}` },
        { "@type": "ListItem", position: 3, name: "Portfolio", item: canonical },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ImageGallery",
      name: `${barber.name} portfolio`,
      url: canonical,
      author: { "@type": "BarberShop", name: barber.name, url: `${site}${profileHref}` },
      image: publicItems.map((item) => imageUrl(item.url || item.fileId)).filter(Boolean),
      numberOfItems: publicItems.length,
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <p className="eyebrow">{barber.name}</p>
      <h1 className="page-title">Portfolio</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {barber.name} · {barber.city || "Toshkent"}
      </p>
      <p className="mt-3">
        <Link href={profileHref} className="text-sm underline underline-offset-2">
          Sartarosh profili
        </Link>
      </p>

      {publicItems.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Hali portfolio ishlar qo‘shilmagan.</p>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {publicItems.map((item) => {
            const src = imageUrl(item.url || item.fileId);
            return (
              <Card key={item.id} className="overflow-hidden">
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={src}
                    alt={item.note || `${barber.name} portfolio`}
                    loading="lazy"
                    decoding="async"
                    className="aspect-square w-full object-cover"
                  />
                ) : null}
                <div className="p-3 text-xs text-muted-foreground">
                  {item.note || item.group || barber.name}
                  {item.group ? <span className="mt-1 block">{item.group}</span> : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
