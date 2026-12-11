import { ChevronDown } from "lucide-react";
import Link from "next/link";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { SiteFooter } from "@/components/layout/site-footer";
import { buttonVariants } from "@/components/ui/button";
import { publicConfig } from "@/lib/public-config";
import { cn } from "@/lib/utils";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { dictionaries } from "@/lib/i18n/dictionaries";

export const metadata = routeMetadata({
  path: "/help",
  titleKey: "help.title",
  descriptionKey: "help.intro",
});

const steps = [
  { number: "01", title: "help.step1", body: "help.step1Body" },
  { number: "02", title: "help.step2", body: "help.step2Body" },
  { number: "03", title: "help.step3", body: "help.step3Body" },
  { number: "04", title: "help.step4", body: "help.step4Body" },
] as const;

const faqs = [
  { q: "help.q1", a: "help.a1" },
  { q: "help.q2", a: "help.a2" },
  { q: "help.q3", a: "help.a3" },
  { q: "help.q4", a: "help.a4" },
  { q: "help.q5", a: "help.a5" },
  { q: "help.q6", a: "help.a6" },
  { q: "help.q8", a: "help.a8" },
] as const;

const linkGroups = [
  {
    title: "nav.discover",
    links: [{ href: "/book", label: "nav.book" }],
  },
  {
    title: "help.yourAccount",
    links: [
      { href: "/bookings", label: "nav.myVisits" },
      { href: "/settings", label: "nav.settings" },
    ],
  },
  {
    title: "nav.forBarbers",
    links: [{ href: "/become-barber", label: "nav.becomeBarber" }],
  },
  {
    title: "help.stillStuck",
    links: [
      { href: "/support", label: "nav.contact" },
      { href: "/legal/terms", label: "nav.terms" },
      { href: "/legal/privacy", label: "nav.privacy" },
    ],
  },
] as const;

export default function HelpPage() {
  const t = dictionaries.uz;
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: t[item.q] ?? item.q,
      acceptedAnswer: { "@type": "Answer", text: t[item.a] ?? item.a },
    })),
  };
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="default">
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "icone",
                  item: process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz",
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Help",
                  item: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz"}/help`,
                },
              ],
            },
            faqSchema,
          ]}
        />
        <div className="space-y-2">
          <p className="eyebrow-brand">
            <T k="help.eyebrow" />
          </p>
          <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
            <T k="help.title" />
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            <T k="help.intro" />
          </p>
        </div>

        <section className="mt-10 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="landing.how" />
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {steps.map((step) => (
              <div key={step.number} className="rounded-2xl border border-border/70 bg-card/60 p-4">
                <p className="text-xs font-medium tabular-nums text-brand-strong">{step.number}</p>
                <h3 className="mt-2 font-medium">
                  <T k={step.title} />
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  <T k={step.body} />
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="help.faqTitle" />
          </h2>
          <div className="space-y-2">
            {faqs.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-border/70 bg-card/60 px-4 py-3"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                  <T k={item.q} />
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  <T k={item.a} />
                </p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-12 space-y-4">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="nav.help" />
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {linkGroups.map((group) => (
              <div key={group.title} className="rounded-2xl border border-border/70 bg-card/60 p-4">
                <h3 className="eyebrow-brand">
                  <T k={group.title} />
                </h3>
                <ul className="mt-3 grid gap-2">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        <T k={link.label} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-border/70 bg-card/60 p-5">
            <h2 className="font-medium">
              <T k="nav.telegram" />
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              <T k="auth.telegramHelp" />
            </p>
            <a
              href={`https://t.me/${publicConfig.telegramBotUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "mt-4 h-9 rounded-xl",
              )}
            >
              <T k="nav.telegram" />
            </a>
          </div>
          <div className="rounded-2xl border border-border/70 bg-card/60 p-5">
            <h2 className="font-medium">
              <T k="help.stillStuck" />
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              <T k="help.stillStuckBody" />
            </p>
            <Link
              href="/support"
              className={cn(buttonVariants({ size: "sm" }), "mt-4 h-9 rounded-xl")}
            >
              <T k="help.contactSupport" />
            </Link>
          </div>
          <div className="rounded-2xl border border-border/70 bg-card/60 p-5">
            <h2 className="font-medium">
              <T k="help.yourAccount" />
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              <T k="help.accountBody" />
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/settings"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-xl")}
              >
                <T k="nav.settings" />
              </Link>
              <Link
                href="/bookings"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-xl")}
              >
                <T k="nav.myVisits" />
              </Link>
            </div>
          </div>
        </section>
      </PageMain>

      <SiteFooter />
    </div>
  );
}
