import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingRows } from "@/components/ui/app-state";
import { imageUrl } from "@/lib/client/files";
import { servicesFor } from "@/lib/domain/catalog";
import { getBarber } from "@/lib/domain/professional";
import { formatPrice } from "@/lib/domain/time";
import { bookingHref } from "@/lib/navigation";
import { metaText } from "@/lib/metadata";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ id: string; serviceId: string }> };

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, serviceId } = await params;
  const [barber, services] = await Promise.all([
    getBarber(id).catch(() => null),
    servicesFor(id).catch(() => []),
  ]);
  const service = services.find((s) => s.id === serviceId);
  const canonical = `${site}/barbers/${id}/services/${serviceId}`;
  const title = service
    ? `${service.name} · ${barber?.name ?? "sartarosh"}`
    : `${barber?.name ?? "Sartarosh"} · xizmat`;
  const price = service ? formatPrice(service.ownPrice ?? service.price) : "";
  const description = service
    ? `${service.name}${barber ? ` — ${barber.name}` : ""}${barber?.city ? `, ${barber.city}` : ""}. ${service.note || ""} Narx ${price}. Onlayn bron qiling.`.trim().slice(0, 200)
    : metaText("meta.services.description");
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" } },
    openGraph: { type: "website", title, description, url: canonical, siteName: "icone", images: [`${site}/opengraph-image`] },
    twitter: { card: "summary_large_image", title, description, images: [`${site}/twitter-image`] },
  };
}

export default function BarberServicePage({ params }: Props) {
  return (
    <PageMain width="narrow">
      <Suspense fallback={<LoadingRows />}>
        <ServiceContent params={params} />
      </Suspense>
    </PageMain>
  );
}

async function ServiceContent({ params }: Props) {
  const { id, serviceId } = await params;
  const [barber, services] = await Promise.all([
    getBarber(id).catch(() => null),
    servicesFor(id).catch(() => []),
  ]);
  if (!barber || barber.state === "suspended") notFound();
  const service = services.find((s) => s.id === serviceId);
  if (!service || !service.active) notFound();

  const canonical = `${site}/barbers/${id}/services/${serviceId}`;
  const price = formatPrice(service.ownPrice ?? service.price);
  const time = service.ownTime ?? service.time;
  const profileHref = `/barbers/${encodeURIComponent(barber.id)}`;
  const booking = bookingHref(barber.slug || barber.id);
  const image = service.image ? imageUrl(service.image) : "";

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "icone", item: site },
        { "@type": "ListItem", position: 2, name: barber.name, item: `${site}${profileHref}` },
        { "@type": "ListItem", position: 3, name: service.name, item: canonical },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: service.name,
      description: service.note || undefined,
      url: canonical,
      category: service.category || undefined,
      ...(image ? { image } : {}),
      serviceType: service.name,
      areaServed: { "@type": "City", name: barber.city || "Tashkent" },
      provider: {
        "@type": "BarberShop",
        name: barber.name,
        url: `${site}${profileHref}`,
        ...(barber.city ? { address: { "@type": "PostalAddress", addressLocality: barber.city, addressCountry: "UZ" } } : {}),
      },
      offers: {
        "@type": "Offer",
        price: String(service.ownPrice ?? service.price),
        priceCurrency: "UZS",
        availability: "https://schema.org/InStock",
        url: `${site}${booking}`,
      },
    },
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <p className="eyebrow">{barber.name}</p>
      <h1 className="page-title">{service.name}</h1>
      {service.category ? <p className="text-sm text-muted-foreground">{service.category}</p> : null}

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-base">{service.name}</CardTitle>
          {service.note ? <CardDescription>{service.note}</CardDescription> : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt={service.name} className="max-h-80 w-full rounded-xl object-cover" loading="lazy" decoding="async" />
          ) : null}
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Narx</dt><dd className="font-medium tabular-nums">{price}</dd></div>
            <div><dt className="text-muted-foreground">Davomiylik</dt><dd className="font-medium tabular-nums">{time} min</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Link href={booking} className={cn(buttonVariants(), "rounded-full")}>Onlayn bron qilish</Link>
            <Link href={profileHref} className={cn(buttonVariants({ variant: "outline" }), "rounded-full")}>Sartarosh profili</Link>
          </div>
        </CardContent>
      </Card>

      <p className="mt-4 text-xs text-muted-foreground">
        <Link href={profileHref} className="underline underline-offset-2">{barber.name}</Link> · {barber.city || "Toshkent"} · icone
      </p>
    </>
  );
}
