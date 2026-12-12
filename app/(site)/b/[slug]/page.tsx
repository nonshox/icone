import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  Award,
  BadgeCheck,
  CalendarDays,
  Clock3,
  ExternalLink,
  ImageIcon,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";

import { NextSlots } from "@/components/barber-profile/next-slots";
import { PortfolioGallery } from "@/components/barber-profile/portfolio-gallery";
import { ProfileMobileCta } from "@/components/barber-profile/profile-mobile-cta";
import { T } from "@/components/i18n/t";
import { ShareProfile } from "@/components/share/share-profile";
import { ErrorState } from "@/components/ui/app-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { imageUrl } from "@/lib/client/files";
import { metaText } from "@/lib/metadata";
import { servicesFor } from "@/lib/domain/catalog";
import { publicPortfolio } from "@/lib/domain/portfolio";
import { priceOf } from "@/lib/domain/pricing";
import {
  isCanonicalKey,
  profilePath,
  profileUrl,
  resolvePublicProfile,
} from "@/lib/domain/public-profile";
import { reviewsWithAuthors } from "@/lib/domain/review";
import { getBarberHours } from "@/lib/domain/schedule";
import { formatDate, formatPrice, label } from "@/lib/domain/time";
import type { HourRow, PortfolioItem, Review } from "@/lib/domain/types";
import { bookingHref, publicPortfolioHref, publicServiceHref } from "@/lib/navigation";
import { CITY_SEOS, cityPath, matchesCity } from "@/lib/seo/cities";
import { cn, displayPlaceName } from "@/lib/utils";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { MapCanvas } from "@/components/map/map-canvas";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = await resolvePublicProfile(slug).catch(() => null);
  const barber = profile?.barber ?? null;
  const fallback = metaText("barber.bioFallback");
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  // Never canonicalize a legacy id URL: it points at the slug route.
  const canonicalUrl = profile ? profileUrl(site, profile.barber.slug) : `${site}/b`;
  const barberTitle = barber
    ? `${barber.name} · ${metaText("meta.barber.suffix")}`
    : metaText("meta.barber.title");
  const barberDescription = barber?.bio || fallback;
  return {
    title: barberTitle,
    description: barberDescription,
    alternates: { canonical: canonicalUrl },
    robots: barber
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-snippet": -1,
            "max-image-preview": "large",
            "max-video-preview": -1,
          },
        }
      : { index: false, follow: true },
    openGraph: barber
      ? {
          type: "profile",
          title: barberTitle,
          description: barberDescription,
          url: canonicalUrl,
          siteName: "icone",
        }
      : undefined,
    twitter: barber
      ? { card: "summary_large_image", title: barberTitle, description: barberDescription }
      : undefined,
  };
}

const SCHEMA_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Minutes since midnight → schema.org HH:MM. */
function hm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** schema.org OpeningHoursSpecification from weekly hour rows. */
function buildOpeningHours(hours: HourRow[]): Array<Record<string, unknown>> {
  return hours
    .filter((row) => row.end > row.start)
    .map((row) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: SCHEMA_DAYS[row.day] ?? SCHEMA_DAYS[1],
      opens: hm(row.start),
      closes: hm(row.end),
    }));
}

/** schema.org AggregateRating from real reviews. */
function buildAggregateRating(reviews: Review[]): Record<string, unknown> | null {
  const rated = reviews.filter((r) => r.rate > 0);
  if (rated.length === 0) return null;
  const avg = rated.reduce((sum, r) => sum + r.rate, 0) / rated.length;
  return {
    "@type": "AggregateRating",
    ratingValue: Number(avg.toFixed(2)),
    reviewCount: rated.length,
    bestRating: 5,
    worstRating: 1,
  };
}

function Stars({ rate }: { rate: number }) {
  const rounded = Math.round(rate);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rate} / 5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          aria-hidden
          className={cn(
            "size-3.5",
            index < rounded ? "fill-brand text-brand" : "text-muted-foreground/50",
          )}
        />
      ))}
    </span>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="border-border/70 soft-shadow">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm leading-relaxed text-muted-foreground">{children}</p>;
}

function ErrorPanel() {
  return (
    <ErrorState
      title={<T k="common.error" />}
      fallback={metaText("barbers.loadError")}
      className="mx-auto max-w-lg"
    />
  );
}

async function BarberDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await resolvePublicProfile(slug);
  if (!profile) notFound();
  // Legacy id / non-canonical key: one permanent hop to the slug URL.
  if (!isCanonicalKey(slug, profile.barber.slug)) permanentRedirect(profile.canonical);

  const barber = profile.barber;
  const id = barber.id;
  // A profile links back to its city hub only when one really matches.
  const citySeo =
    CITY_SEOS.find((city) => matchesCity(city, barber.city) || matchesCity(city, barber.region)) ??
    null;
  const placeParts = [
    { key: "district", name: displayPlaceName(barber.district), href: undefined },
    {
      key: "city",
      name: displayPlaceName(barber.city),
      href: citySeo ? cityPath(citySeo) : undefined,
    },
    { key: "region", name: displayPlaceName(barber.region), href: undefined },
  ].filter((part) => part.name);

  const loaded = await Promise.all([
    getBarberHours(id).catch(() => []),
    reviewsWithAuthors(id).catch(() => [] as Review[]),
    servicesFor(id).catch(() => []),
    publicPortfolio(id).catch(() => [] as PortfolioItem[]),
  ]).catch(() => null);

  if (!loaded) return <ErrorPanel />;

  const [hours, reviews, menu, portfolio] = loaded;
  const previewService = menu.find((service) => service.featured) ?? menu[0] ?? null;
  const fromPrice = menu.reduce(
    (min, service) => (service.price > 0 && service.price < min ? service.price : min),
    Number.POSITIVE_INFINITY,
  );

  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  const url = profileUrl(site, barber.slug);
  const openingHours = buildOpeningHours(hours);
  const aggregateRating = buildAggregateRating(reviews);
  // The barber row has no stored rating; the visible score is the same
  // published-review average used for the JSON-LD aggregate.
  const averageRating =
    typeof aggregateRating?.ratingValue === "number" ? aggregateRating.ratingValue : 0;
  const jsonLd: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "icone", item: site },
        { "@type": "ListItem", position: 2, name: "Barbers", item: `${site}/barbers` },
        { "@type": "ListItem", position: 3, name: barber.name, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      "@id": `${url}#profile`,
      url,
      isPartOf: { "@id": `${site}/#website` },
      mainEntity: { "@id": `${url}#barber` },
    },
    {
      "@context": "https://schema.org",
      "@type": "BarberShop",
      "@id": `${url}#barber`,
      name: barber.name,
      url,
      ...(imageUrl(barber.photo) ? { image: imageUrl(barber.photo) } : {}),
      ...(barber.showPhone && barber.phone ? { telephone: barber.phone } : {}),
      ...(barber.bio ? { description: barber.bio } : {}),
      ...(barber.lat !== 0 || barber.lng !== 0
        ? { geo: { "@type": "GeoCoordinates", latitude: barber.lat, longitude: barber.lng } }
        : {}),
      ...(menu.some((s) => s.price > 0)
        ? {
            priceRange: `UZS ${Math.min(...menu.filter((s) => s.price > 0).map((s) => s.price))}–${Math.max(...menu.map((s) => s.price))}`,
            hasOfferCatalog: {
              "@type": "OfferCatalog",
              name: "Xizmatlar",
              itemListElement: menu
                .filter((service) => service.price > 0)
                .map((service) => ({
                  "@type": "Offer",
                  price: service.price,
                  priceCurrency: "UZS",
                  itemOffered: {
                    "@type": "Service",
                    name: service.name,
                    url: `${site}${publicServiceHref(barber, service.id)}`,
                  },
                })),
            },
          }
        : {}),
      ...(openingHours.length > 0 ? { openingHoursSpecification: openingHours } : {}),
      ...(aggregateRating ? { aggregateRating } : {}),
      ...(reviews.filter((review) => review.rate > 0).length > 0
        ? {
            review: reviews
              .filter((review) => review.rate > 0)
              .slice(0, 5)
              .map((review) => ({
                "@type": "Review",
                author: { "@type": "Person", name: review.userName || "Mijoz" },
                reviewRating: {
                  "@type": "Rating",
                  ratingValue: review.rate,
                  bestRating: 5,
                  worstRating: 1,
                },
                ...(review.note ? { reviewBody: review.note } : {}),
                datePublished: review.created.slice(0, 10),
              })),
          }
        : {}),
      // Only a real known place becomes an address; never a made-up city.
      ...(barber.city || barber.region
        ? {
            address: {
              "@type": "PostalAddress",
              ...(barber.city ? { addressLocality: barber.city } : {}),
              ...(barber.region ? { addressRegion: barber.region } : {}),
              addressCountry: "UZ",
            },
          }
        : {}),
    },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
      <JsonLd data={jsonLd} />
      <div className="space-y-4">
        <Card className="overflow-hidden border-border/70 bg-gradient-to-br from-card via-card to-primary/[0.035] soft-shadow">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <span
                  aria-hidden
                  className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-[1.25rem] bg-muted text-muted-foreground ring-1 ring-black/[0.05] sm:size-20"
                >
                  {imageUrl(barber.photo) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl(barber.photo)} alt="" className="size-full object-cover" />
                  ) : (
                    <ImageIcon className="size-7" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                      {barber.name}
                    </h1>
                    {barber.verified ? (
                      <Badge variant="outline" className="gap-1 border-foreground/15 bg-background">
                        <BadgeCheck aria-hidden />
                        <T k="admin.verified" />
                      </Badge>
                    ) : null}
                    {barber.featured ? (
                      <Badge variant="secondary">
                        <T k="barber.featured" />
                      </Badge>
                    ) : null}
                  </div>
                  {barber.title ? (
                    <p className="text-sm text-brand-strong">{barber.title}</p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {averageRating > 0 ? (
                      <span className="flex items-center gap-1.5">
                        <Stars rate={averageRating} />
                        <span className="font-medium tabular-nums text-foreground">
                          {averageRating.toFixed(1)}
                        </span>
                        <span>({reviews.length})</span>
                      </span>
                    ) : null}
                    {(barber.years ?? 0) > 0 ? (
                      <span className="flex items-center gap-1.5">
                        <Award className="size-3.5" aria-hidden />
                        {barber.years ?? 0} <T k="barber.years" />
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  id="profile-book-cta"
                  href={bookingHref(barber)}
                  className={cn(buttonVariants({ size: "sm" }), "h-9 rounded-full px-4 lip-shadow")}
                >
                  <CalendarDays className="size-3.5" aria-hidden />
                  <T k="barber.bookChair" />
                </Link>
                <ShareProfile path={profilePath(barber.slug)} title={barber.name} barber={barber} />
              </div>
            </div>

            {displayPlaceName(barber.city) || barber.lat || barber.lng ? (
              <div className="mt-4 space-y-2">
                <p className="flex items-start gap-2 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden />
                  {placeParts.map((part, index) => (
                    <span key={part.key}>
                      {index > 0 ? " · " : null}
                      {part.href ? (
                        <Link href={part.href} className="underline-offset-2 hover:underline">
                          {part.name}
                        </Link>
                      ) : (
                        part.name
                      )}
                    </span>
                  ))}
                  {barber.entrance ? (
                    <span className="mt-1 block text-muted-foreground">
                      <span className="font-medium text-foreground/80">
                        <T k="barber.entrance" />:
                      </span>{" "}
                      {barber.entrance}
                    </span>
                  ) : null}
                </p>
                <div className="flex flex-wrap items-center gap-4 pl-6 text-xs">
                  {(() => {
                    const q = [
                      displayPlaceName(barber.district),
                      displayPlaceName(barber.city),
                      displayPlaceName(barber.region),
                    ]
                      .filter(Boolean)
                      .join(", ");
                    const google =
                      barber.lat && barber.lng
                        ? `https://www.google.com/maps/dir/?api=1&destination=${barber.lat},${barber.lng}`
                        : q
                          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
                          : "";
                    const yandex =
                      barber.lat && barber.lng
                        ? `https://yandex.com/maps/?rtext=~${barber.lat},${barber.lng}&rtt=auto`
                        : q
                          ? `https://yandex.com/maps/?text=${encodeURIComponent(q)}`
                          : "";
                    return (
                      <>
                        {google ? (
                          <a
                            href={google}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-brand-strong hover:underline"
                          >
                            <Navigation className="size-3" aria-hidden />
                            <T k="map.directions" />
                          </a>
                        ) : null}
                        {yandex ? (
                          <a
                            href={yandex}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-brand-strong hover:underline"
                          >
                            <Navigation className="size-3" aria-hidden />
                            Yandex Maps
                          </a>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
                {barber.lat && barber.lng ? (
                  <div className="mt-3 space-y-1.5">
                    <div className="overflow-hidden rounded-2xl border border-border/70 soft-shadow">
                      <MapCanvas
                        center={{ lat: barber.lat, lng: barber.lng }}
                        points={[
                          {
                            id: barber.id,
                            lat: barber.lat,
                            lng: barber.lng,
                            label: barber.name,
                            subtitle: [barber.city, barber.region].filter(Boolean).join(", "),
                            photos: barber.photo ? [imageUrl(barber.photo)] : [],
                            slug: barber.slug,
                          },
                        ]}
                        selected={barber.id}
                        className="h-[260px] min-h-[260px] border-0 "
                      />
                    </div>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {[
                          displayPlaceName(barber.district),
                          displayPlaceName(barber.city),
                          displayPlaceName(barber.region),
                        ]
                          .filter(Boolean)
                          .join(", ") || barber.name}
                      </span>
                      <span className="font-mono tabular-nums">
                        Lat {barber.lat.toFixed(5)} · Lng {barber.lng.toFixed(5)}
                      </span>
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${barber.lat}&mlon=${barber.lng}#map=16/${barber.lat}/${barber.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-brand-strong hover:underline"
                      >
                        <Navigation className="size-3" aria-hidden />
                        OpenStreetMap
                      </a>
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}

            {(barber.phone && barber.showPhone !== false) ||
            (barber.telegram && barber.showTelegram !== false) ||
            barber.social ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {barber.phone && barber.showPhone !== false ? (
                  <a
                    href={`tel:${barber.phone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3.5 text-sm font-medium backdrop-blur-md hover:bg-card"
                  >
                    <Phone className="size-4 text-brand-strong" aria-hidden />
                    {barber.phone}
                  </a>
                ) : null}
                {barber.telegram && barber.showTelegram !== false ? (
                  <a
                    href={`https://t.me/${barber.telegram.replace(/^@/, "")}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3.5 text-sm font-medium backdrop-blur-md hover:bg-card"
                  >
                    <ExternalLink className="size-4 text-brand-strong" aria-hidden />@
                    {barber.telegram.replace(/^@/, "")}
                  </a>
                ) : null}
                {barber.social
                  ? (() => {
                      const raw = barber.social.trim();
                      const handle = raw
                        .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
                        .replace(/^@/, "")
                        .replace(/\/$/, "")
                        .split(/[/?#]/)[0];
                      const href = /^https?:\/\//.test(raw)
                        ? raw
                        : `https://instagram.com/${handle}`;
                      const label = handle ? `@${handle}` : "Instagram";
                      return (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline-flex h-9 items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3.5 text-sm font-medium backdrop-blur-md hover:bg-card"
                        >
                          <ExternalLink className="size-4 text-brand-strong" aria-hidden />
                          {label}
                        </a>
                      );
                    })()
                  : null}
              </div>
            ) : null}

            {barber.bio ? (
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{barber.bio}</p>
            ) : null}
          </CardContent>
        </Card>

        <Section title={<T k="barber.services" />}>
          {menu.length === 0 ? (
            <Empty>
              <T k="barber.menuUpdating" />
            </Empty>
          ) : (
            <ul className="divide-y divide-border/60">
              {menu.map((service) => (
                <li
                  key={service.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={publicServiceHref(barber, service.id)}
                        className="font-medium hover:underline"
                      >
                        {service.name}
                      </Link>
                      {service.featured ? (
                        <Badge variant="secondary">
                          <T k="barber.popular" />
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {service.category || <T k="barber.hair" />} · {service.time}{" "}
                      <T k="common.minutes" />
                    </p>
                    {service.note ? (
                      <p className="text-sm text-muted-foreground">{service.note}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <p className="font-medium tabular-nums">{formatPrice(priceOf(service))}</p>
                    <Link
                      href={`/book?barber=${encodeURIComponent(barber.id)}&service=${encodeURIComponent(service.id)}`}
                      className="text-xs font-medium text-brand-strong hover:underline"
                    >
                      <T k="barber.bookLink" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {portfolio.length > 0 ? (
          <Section title={<T k="barber.recentWork" />}>
            <PortfolioGallery items={portfolio} />
            <p className="mt-3">
              <Link
                href={publicPortfolioHref(barber)}
                className="text-xs font-medium text-brand-strong hover:underline"
              >
                <T k="work.portfolio.title" />
              </Link>
            </p>
          </Section>
        ) : null}

        {reviews.length > 0 ? (
          <Section title={<T k="barber.reviews" />}>
            <ul className="divide-y divide-border/60">
              {reviews.map((review) => (
                <li key={review.id} className="space-y-1 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium">
                      {review.userName || <T k="common.member" />}
                    </span>
                    <Stars rate={review.rate} />
                  </div>
                  {review.note ? (
                    <p className="text-sm leading-relaxed text-muted-foreground">{review.note}</p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {formatDate(review.created.slice(0, 10))}
                  </p>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>

      <div className="space-y-4">
        <NextSlots barber={barber.id} slug={barber.slug} service={previewService} />

        <Section title={<T k="barber.hours" />}>
          {hours.length === 0 ? (
            <Empty>
              <T k="barber.hoursUpdating" />
            </Empty>
          ) : (
            <ul className="divide-y divide-border/60">
              {hours
                .slice()
                .sort((a: HourRow, b: HourRow) => a.day - b.day)
                .map((row) => (
                  <li
                    key={row.day}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                  >
                    <span className="text-muted-foreground">
                      <T k={`day.${row.day}`} />
                    </span>
                    <span className="font-medium tabular-nums">
                      {label(row.start)}–{label(row.end)}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </Section>

        {barber.policy ? (
          <Section title={<T k="barber.goodToKnow" />}>
            <div className="space-y-3">
              <div className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden />
                <p>{barber.policy}</p>
              </div>
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock3 className="size-3.5" aria-hidden />
                {barber.confirm ? <T k="barber.confirmYes" /> : <T k="barber.confirmNo" />}
              </p>
            </div>
          </Section>
        ) : null}
      </div>
      <ProfileMobileCta
        targetId="profile-book-cta"
        href={bookingHref(barber)}
        name={barber.name}
        title={barber.title}
        price={Number.isFinite(fromPrice) ? fromPrice : null}
      />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]" aria-hidden>
      <div className="space-y-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

export default function BarberPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="default" className="pb-20 sm:pb-16">
        <Suspense fallback={<DetailSkeleton />}>
          <BarberDetail params={params} />
        </Suspense>
      </PageMain>
    </div>
  );
}
