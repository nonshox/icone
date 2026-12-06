import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { Card } from "@/components/ui/card";
import { LoadingRows } from "@/components/ui/app-state";
import { imageUrl } from "@/lib/client/files";
import { getBarber } from "@/lib/domain/professional";
import { publicPortfolio } from "@/lib/domain/portfolio";
import { metaText } from "@/lib/metadata";

type Props = { params: Promise<{ id: string }> };

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const barber = await getBarber(id).catch(() => null);
  const canonical = `${site}/barbers/${id}/portfolio`;
  const title = `${barber?.name ?? "Sartarosh"} · Portfolio`;
  const description = barber
    ? `${barber.name}${barber.city ? `, ${barber.city}` : ""} — ishlar, soch olish natijalari va dizaynlar portfoliosi. Onlayn bron qiling.`.slice(0, 200)
    : metaText("meta.barber.title");
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    openGraph: { type: "website", title, description, url: canonical, siteName: "icone", images: [`${site}/opengraph-image`] },
    twitter: { card: "summary_large_image", title, description, images: [`${site}/twitter-image`] },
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
  const { id } = await params;
  const [barber, items] = await Promise.all([
    getBarber(id).catch(() => null),
    publicPortfolio(id).catch(() => []),
  ]);
  if (!barber || barber.state === "suspended") notFound();

  const canonical = `${site}/barbers/${id}/portfolio`;
  const profileHref = `/barbers/${encodeURIComponent(barber.id)}`;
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
      <p className="mt-1 text-sm text-muted-foreground">{barber.name} · {barber.city || "Toshkent"}</p>
      <p className="mt-3">
        <Link href={profileHref} className="text-sm underline underline-offset-2">Sartarosh profili</Link>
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
                  <img src={src} alt={item.note || `${barber.name} portfolio`} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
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
