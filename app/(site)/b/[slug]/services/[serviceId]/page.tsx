import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingRows } from "@/components/ui/app-state";
import { imageUrl } from "@/lib/client/files";
import { servicesFor } from "@/lib/domain/catalog";
import { isCanonicalKey, resolvePublicProfile } from "@/lib/domain/public-profile";
import { formatPrice } from "@/lib/domain/time";
import { bookingHref, publicProfileHref, publicServiceHref } from "@/lib/navigation";
import { metaText } from "@/lib/metadata";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string; serviceId: string }> };

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, serviceId } = await params;
  const profile = await resolvePublicProfile(slug).catch(() => null);
  const barber = profile?.barber ?? null;
  const services = barber ? await servicesFor(barber.id).catch(() => []) : [];
  const service = services.find((s) => s.id === serviceId);
  const canonical = profile
    ? `${site}${publicServiceHref(profile.barber, serviceId)}`
    : `${site}/b`;
  const title = service
    ? `${service.name} · ${barber?.name ?? "sartarosh"}`
    : `${barber?.name ?? "Sartarosh"} · xizmat`;
  const price = service ? formatPrice(service.ownPrice ?? service.price) : "";
  const description = service
    ? `${service.name}${barber ? ` — ${barber.name}` : ""}${barber?.city ? `, ${barber.city}` : ""}. ${service.note || ""} Narx ${price}. Onlayn bron qiling.`
        .trim()
        .slice(0, 200)
    : metaText("meta.services.description");
  return {
    title,
    description,
    alternates: { canonical },
    robots: barber
      ? {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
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
  const { slug, serviceId } = await params;
  const profile = await resolvePublicProfile(slug);
  if (!profile) notFound();
  if (!isCanonicalKey(slug, profile.barber.slug)) permanentRedirect(profile.canonical);

  const barber = profile.barber;
  const services = await servicesFor(barber.id).catch(() => []);
  const service = services.find((s) => s.id === serviceId);
  if (!service || !service.active) notFound();

  const canonical = `${site}${publicServiceHref(barber, serviceId)}`;
  const price = formatPrice(service.ownPrice ?? service.price);
  const time = service.ownTime ?? service.time;
  const profileHref = publicProfileHref(barber);
  const booking = bookingHref(barber);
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
        ...(barber.city
          ? {
              address: {
                "@type": "PostalAddress",
                addressLocality: barber.city,
                addressCountry: "UZ",
              },
            }
          : {}),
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
      {service.category ? (
        <p className="text-sm text-muted-foreground">{service.category}</p>
      ) : null}

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="text-base">{service.name}</CardTitle>
          {service.note ? <CardDescription>{service.note}</CardDescription> : null}
        </CardHeader>
        <CardContent className="space-y-3">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image}
              alt={service.name}
              className="max-h-80 w-full rounded-xl object-cover"
              loading="lazy"
              decoding="async"
            />
          ) : null}
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Narx</dt>
              <dd className="font-medium tabular-nums">{price}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Davomiylik</dt>
              <dd className="font-medium tabular-nums">{time} min</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Link href={booking} className={cn(buttonVariants(), "rounded-full")}>
              Onlayn bron qilish
            </Link>
            <Link
              href={profileHref}
              className={cn(buttonVariants({ variant: "outline" }), "rounded-full")}
            >
              Sartarosh profili
            </Link>
          </div>
        </CardContent>
      </Card>

      <p className="mt-4 text-xs text-muted-foreground">
        <Link href={profileHref} className="underline underline-offset-2">
          {barber.name}
        </Link>{" "}
        · {barber.city || "Toshkent"} · icone
      </p>
    </>
  );
}
