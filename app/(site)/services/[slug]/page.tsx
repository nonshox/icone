import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { pageMetadata, routeMetadata } from "@/lib/metadata";
import { BLOG_POSTS, blogPostPath } from "@/lib/seo/blog";
import { getPublicService, PUBLIC_SERVICES } from "@/lib/seo/services";
import { SITE_URL } from "@/lib/seo/site";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

const site = SITE_URL;

/** Next16 Cache Components: `params` (URL data) read in async page; allow blocking instead of warning. */
export const instant = false;

export function generateStaticParams() {
  return PUBLIC_SERVICES.map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = getPublicService(slug);
  if (!service)
    return routeMetadata({
      path: "/services",
      titleKey: "meta.services.title",
      descriptionKey: "meta.services.description",
    });
  return pageMetadata({
    path: `/services/${service.slug}`,
    title: service.title,
    description: service.description,
    image: {
      url: service.image,
      width: 1200,
      height: 630,
      alt: service.imageAlt,
    },
  });
}

/** Old service slugs -> new Uzbek barbering slugs (keep search equity; not duplicate pages). */
const OLD_SERVICE_REDIRECTS: Record<string, string> = {
  haircut: "erkaklar-soch-turmagi",
  "beard-trim": "soqol-parvarishi",
  "hair-and-beard": "soch-soqol-kompleksi",
  "kids-haircut": "erkaklar-soch-turmagi",
  styling: "soch-turmaklash",
};

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = getPublicService(slug);
  if (!service) {
    const destination = OLD_SERVICE_REDIRECTS[slug];
    if (destination) permanentRedirect(`/services/${destination}`);
    notFound();
  }

  const url = `${site}/services/${service.slug}`;
  const name = service.name;
  const categoryMap: Record<string, (typeof BLOG_POSTS)[number]["category"]> = {
    Hair: "hair",
    Beard: "beard",
    Combo: "hair",
    Styling: "hair",
  };
  const preferred = categoryMap[service.category];
  const relatedArticles = [...BLOG_POSTS]
    .sort((a, b) => Number(b.category === preferred) - Number(a.category === preferred))
    .slice(0, 2);
  const bookingHref = `/book?service=${encodeURIComponent(service.category)}`;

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
            description: service.intro,
            provider: { "@type": "Organization", name: "icone", url: site },
            areaServed: { "@type": "Country", name: "Uzbekistan" },
            availableChannel: { "@type": "ServiceChannel", serviceUrl: `${site}/book` },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: service.faqs.map((faq) => ({
              "@type": "Question",
              name: faq.q,
              acceptedAnswer: { "@type": "Answer", text: faq.a },
            })),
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
          <p className="eyebrow-brand">
            <T k="services.eyebrow" />
          </p>
          <h1 className="page-title">{name}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{service.intro}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href={bookingHref} className={cn(buttonVariants(), "rounded-xl")}>
              <T k="services.book" />
            </Link>
            <Link
              href="/barbers"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              <T k="nav.barbers" />
            </Link>
          </div>
        </div>

        <section className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="services.whatToExpect" />
          </h2>
          <Card className="mt-4 border-border/70 ">
            <CardContent className="divide-y divide-border/60 p-0">
              {service.details.map((detail) => (
                <div key={detail} className="px-5 py-4 text-sm text-muted-foreground">
                  {detail}
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="services.faqTitle" />
          </h2>
          <div className="mt-4 divide-y divide-border/60 rounded-2xl border border-border bg-card px-5">
            {service.faqs.map((faq) => (
              <div key={faq.q} className="py-4">
                <h3 className="text-sm font-medium">{faq.q}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight">
              <T k="services.viewAll" />
            </h2>
            <Link
              href="/services"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <T k="services.browse" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PUBLIC_SERVICES.filter((item) => item.slug !== service.slug).map((item) => (
              <Link
                key={item.slug}
                href={`/services/${item.slug}`}
                className="rounded-2xl border border-border bg-card px-4 py-4 transition-colors hover:bg-muted/30"
              >
                <p className="font-medium">{item.name}</p>
                <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                  {item.description}
                </p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight">
              <T k="blog.related" />
            </h2>
            <Link
              href="/blogs"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <T k="nav.blog" />
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {relatedArticles.map((post) => (
              <Link
                key={post.slug}
                href={blogPostPath(post.slug)}
                className="rounded-2xl border border-border bg-card px-4 py-4 transition-colors hover:bg-muted/30"
              >
                <p className="font-medium">{post.title.uz}</p>
                <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                  {post.description.uz}
                </p>
              </Link>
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
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={bookingHref} className={cn(buttonVariants(), "rounded-xl")}>
              <T k="nav.book" />
            </Link>
            <Link
              href="/services"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              <T k="services.viewAll" />
            </Link>
          </div>
        </section>
      </PageMain>
    </div>
  );
}
