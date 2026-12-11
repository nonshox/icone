import Link from "next/link";

import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { routeMetadata } from "@/lib/metadata";
import { PUBLIC_SERVICES } from "@/lib/seo/services";
import { cn } from "@/lib/utils";
import { JsonLd } from "@/components/seo/json-ld";
import { dictionaries } from "@/lib/i18n/dictionaries";

export const metadata = routeMetadata({
  path: "/services",
  titleKey: "meta.services.title",
  descriptionKey: "meta.services.description",
});

export default function ServicesPage() {
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  const t = dictionaries.uz;
  const faqs = [
    { q: "services.faq1.q", a: "services.faq1.a" },
    { q: "services.faq2.q", a: "services.faq2.a" },
    { q: "services.faq3.q", a: "services.faq3.a" },
  ] as const;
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
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: PUBLIC_SERVICES.map((service, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: service.name,
              url: `${site}/services/${service.slug}`,
              image: `${site}${service.image}`,
            })),
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((item) => ({
              "@type": "Question",
              name: t[item.q] ?? item.q,
              acceptedAnswer: { "@type": "Answer", text: t[item.a] ?? item.a },
            })),
          },
        ]}
      />
      <PageMain width="default">
        <div className="space-y-2">
          <p className="eyebrow-brand">
            <T k="services.eyebrow" />
          </p>
          <h1 className="page-title">
            <T k="services.title" />
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            <T k="services.subtitle" />
          </p>
        </div>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Services">
          {PUBLIC_SERVICES.map((service) => (
            <Card key={service.slug} className="h-full overflow-hidden border-border/70 ">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={service.image}
                alt={service.imageAlt}
                width={1200}
                height={630}
                loading="lazy"
                decoding="async"
                className="aspect-[1200/630] w-full border-b border-border object-cover"
              />
              <CardHeader>
                <p className="text-xs font-medium text-muted-foreground">
                  <T k="services.available" />
                </p>
                <CardTitle className="text-lg">{service.name}</CardTitle>
                <CardDescription>{service.intro}</CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-3">
                <Link
                  href={`/services/${service.slug}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-xl")}
                >
                  <T k="services.browse" />
                </Link>
                <Link
                  href="/book"
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  <T k="nav.book" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="mt-10 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="services.faqTitle" />
          </h2>
          <div className="space-y-2">
            {faqs.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-border/70 bg-card/60 px-4 py-3"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                  <T k={item.q} />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  <T k={item.a} />
                </p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-10 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="services.ctaTitle" />
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            <T k="services.ctaBody" />
          </p>
          <div className="mt-4">
            <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}>
              <T k="nav.book" />
            </Link>
          </div>
        </section>
      </PageMain>
    </div>
  );
}
