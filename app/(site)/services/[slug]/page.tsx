import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { routeMetadata } from "@/lib/metadata";
import { getPublicService, PUBLIC_SERVICES } from "@/lib/seo/services";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PUBLIC_SERVICES.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = getPublicService(slug);
  if (!service) return routeMetadata({ path: "/services", titleKey: "meta.services.title", descriptionKey: "meta.services.description" });
  const base = routeMetadata({
    path: `/services/${service.slug}`,
    titleKey: service.titleKey,
    descriptionKey: service.descriptionKey,
  });
  const image = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz"}${service.image}`;
  return {
    ...base,
    openGraph: { ...(base.openGraph ?? {}), images: [{ url: image, alt: service.imageAlt }] },
    twitter: { ...(base.twitter ?? {}), card: "summary_large_image", images: [image] },
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = getPublicService(slug);
  if (!service) notFound();

  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  const url = `${site}/services/${service.slug}`;
  const names: Record<string, string> = { "haircut": "Haircut", "beard-trim": "Beard trim", "hair-and-beard": "Haircut and beard", "kids-haircut": "Kids haircut", "styling": "Hair styling" };
  const name = names[service.slug] ?? service.slug;
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Services", item: `${site}/services` },
              { "@type": "ListItem", position: 3, name, item: url },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "Service",
            name,
            serviceType: service.category,
            url,
            image: `${site}${service.image}`,
            description: service.imageAlt,
            provider: { "@type": "Organization", name: "icone", url: site },
            areaServed: { "@type": "City", name: "Tashkent" },
            availableChannel: { "@type": "ServiceChannel", serviceUrl: `${site}/book` },
          },
        ]}
      />
      <PageMain width="default">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={service.image}
          alt={service.imageAlt}
          width={1200}
          height={630}
          loading="eager"
          decoding="async"
          fetchPriority="high"
          className="mb-6 aspect-[1200/630] w-full rounded-2xl border border-border object-cover"
        />
        <div className="space-y-2">
          <p className="eyebrow-brand"><T k="services.eyebrow" /></p>
          <h1 className="page-title"><T k={service.titleKey} /></h1>
          <p className="max-w-2xl text-sm text-muted-foreground"><T k={service.introKey} /></p>
          <div className="pt-2">
            <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}>
              <T k="services.book" />
            </Link>
          </div>
        </div>

        <section className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight"><T k="services.whatToExpect" /></h2>
          <Card className="mt-4 border-border/70 shadow-none">
            <CardContent className="divide-y divide-border/60 p-0">
              {service.detailKeys.map((key) => (
                <div key={key} className="px-5 py-4 text-sm text-muted-foreground">
                  <T k={key} />
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="mt-10">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight"><T k="services.viewAll" /></h2>
            <Link href="/services" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              <T k="services.browse" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PUBLIC_SERVICES.filter((item) => item.slug !== service.slug).map((item) => (
              <Link key={item.slug} href={`/services/${item.slug}`} className="rounded-2xl border border-border bg-card px-4 py-4 transition-colors hover:bg-muted/30">
                <p className="font-medium"><T k={item.nameKey} /></p>
                <p className="mt-1 text-sm text-muted-foreground line-clamp-2"><T k={item.descriptionKey} /></p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-semibold tracking-tight"><T k="services.ctaTitle" /></h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground"><T k="services.ctaBody" /></p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}><T k="nav.book" /></Link>
            <Link href="/services" className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}><T k="services.viewAll" /></Link>
          </div>
        </section>
      </PageMain>
    </div>
  );
}
