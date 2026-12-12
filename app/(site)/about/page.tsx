import Link from "next/link";

import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { routeMetadata } from "@/lib/metadata";
import { publicConfig } from "@/lib/public-config";
import { cn } from "@/lib/utils";

export const metadata = routeMetadata({
  path: "/about",
  titleKey: "meta.about.title",
  descriptionKey: "meta.about.description",
});

const how = [
  { title: "about.how.1.title", body: "about.how.1.body", n: "01" },
  { title: "about.how.2.title", body: "about.how.2.body", n: "02" },
  { title: "about.how.3.title", body: "about.how.3.body", n: "03" },
] as const;

const trust = ["about.trust.1", "about.trust.2", "about.trust.3"] as const;
const faqs = [
  { q: "about.faq.1.q", a: "about.faq.1.a" },
  { q: "about.faq.2.q", a: "about.faq.2.a" },
  { q: "about.faq.3.q", a: "about.faq.3.a" },
  { q: "about.faq.4.q", a: "about.faq.4.a" },
] as const;

const explore = [
  { href: "/book", k: "about.links.book" },
  { href: "/services", k: "about.links.services" },
  { href: "/blogs", k: "about.links.blog" },
  { href: "/help", k: "about.links.help" },
  { href: "/support", k: "about.links.support" },
  { href: "/become-barber", k: "about.links.become" },
  { href: "/brand", k: "nav.brand" },
  { href: "/legal/terms", k: "about.links.terms" },
  { href: "/legal/privacy", k: "about.links.privacy" },
] as const;

export default function AboutPage() {
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  const t = dictionaries.uz;
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "About", item: `${site}/about` },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "AboutPage",
            "@id": `${site}/about#webpage`,
            name: t["meta.about.title"],
            description: t["meta.about.description"],
            url: `${site}/about`,
            inLanguage: ["uz", "ru", "en"],
            isPartOf: { "@type": "WebSite", name: "icone", url: site },
            keywords:
              "icone, sartarosh bron qilish, barber booking Tashkent, Toshkent sartarosh, icone bron",
            mainEntity: {
              "@type": "Organization",
              name: "icone",
              url: site,
              alternateName: ["icone.uz", "icone bron"],
            },
            about: { "@type": "Organization", name: "icone", url: site },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            inLanguage: ["uz", "ru", "en"],
            mainEntity: faqs.map((item) => ({
              "@type": "Question",
              name: t[item.q] ?? item.q,
              acceptedAnswer: { "@type": "Answer", text: t[item.a] ?? item.a },
            })),
          },
        ]}
      />
      <PageMain width="wide">
        <section className="max-w-3xl space-y-4">
          <p className="eyebrow-brand">
            <T k="about.eyebrow" />
          </p>
          <h1 className="page-title text-balance">
            <T k="about.hero.title" />
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            <T k="about.hero.body" />
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}>
              <T k="about.cta.book" />
            </Link>
            <Link
              href="/become-barber"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              <T k="about.cta.barber" />
            </Link>
            <Link
              href="/support"
              className={cn(buttonVariants({ variant: "ghost" }), "rounded-xl")}
            >
              <T k="about.cta.support" />
            </Link>
          </div>
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-2">
          <Card className="border-border/70 ">
            <CardHeader>
              <CardTitle className="text-xl">
                <T k="about.section.what.title" />
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-muted-foreground">
              <T k="about.section.what.body" />
            </CardContent>
          </Card>
          <Card className="border-border/70 ">
            <CardHeader>
              <CardTitle className="text-xl">
                <T k="about.section.local.title" />
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-muted-foreground">
              <T k="about.section.local.body" />
            </CardContent>
          </Card>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">
            <T k="about.section.how.title" />
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {how.map((step) => (
              <div key={step.n} className="rounded-2xl border border-border bg-card p-5">
                <p className="text-xs font-semibold tracking-[0.2em] text-muted-foreground">
                  {step.n}
                </p>
                <h3 className="mt-2 text-lg font-semibold">
                  <T k={step.title} />
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  <T k={step.body} />
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">
              <T k="about.section.customers.title" />
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              <T k="about.section.customers.body" />
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/book"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <T k="about.links.book" />
              </Link>
              <Link
                href="/services"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <T k="about.links.services" />
              </Link>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">
              <T k="about.section.barbers.title" />
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              <T k="about.section.barbers.body" />
            </p>
            <div className="mt-4">
              <Link
                href="/become-barber"
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                <T k="about.links.become" />
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">
            <T k="about.section.trust.title" />
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {trust.map((key) => (
              <li
                key={key}
                className="rounded-2xl border border-border/70 bg-card/60 px-4 py-4 text-sm text-muted-foreground"
              >
                <T k={key} />
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">
            <T k="about.section.links.title" />
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {explore.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-2xl border border-border bg-card px-4 py-4 text-sm font-medium transition-colors hover:bg-muted/30"
              >
                <T k={link.k} />
              </Link>
            ))}
            <a
              href={`https://t.me/${publicConfig.telegramBotUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl border border-border bg-card px-4 py-4 text-sm font-medium transition-colors hover:bg-muted/30"
            >
              <T k="nav.telegram" />
            </a>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">
            <T k="about.faq.title" />
          </h2>
          <div className="mt-4 space-y-2">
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

        <section className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            <T k="about.contact.title" />
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            <T k="about.contact.body" />
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/support" className={cn(buttonVariants(), "rounded-xl")}>
              <T k="about.cta.support" />
            </Link>
            <Link href="/help" className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}>
              <T k="about.links.help" />
            </Link>
            <Link href="/book" className={cn(buttonVariants({ variant: "ghost" }), "rounded-xl")}>
              <T k="nav.book" />
            </Link>
          </div>
        </section>
      </PageMain>
    </div>
  );
}
