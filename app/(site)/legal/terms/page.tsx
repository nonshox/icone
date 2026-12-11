import Link from "next/link";

import { routeMetadata } from "@/lib/metadata";
import { T } from "@/components/i18n/t";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata = routeMetadata({
  path: "/legal/terms",
  titleKey: "legal.terms.title",
  descriptionKey: "meta.terms.description",
});

const sections = [
  { titleKey: "legal.terms.s1.title", bodyKey: "legal.terms.s1.body" },
  { titleKey: "legal.terms.s2.title", bodyKey: "legal.terms.s2.body" },
  { titleKey: "legal.terms.s3.title", bodyKey: "legal.terms.s3.body" },
  { titleKey: "legal.terms.s4.title", bodyKey: "legal.terms.s4.body" },
  { titleKey: "legal.terms.s5.title", bodyKey: "legal.terms.s5.body" },
  { titleKey: "legal.terms.s6.title", bodyKey: "legal.terms.s6.body" },
  { titleKey: "legal.terms.s7.title", bodyKey: "legal.terms.s7.body" },
  { titleKey: "legal.terms.s8.title", bodyKey: "legal.terms.s8.body" },
  { titleKey: "legal.terms.s9.title", bodyKey: "legal.terms.s9.body" },
] as const;

export default function TermsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageMain width="narrow">
        <JsonLd
          data={{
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
                name: "Terms",
                item: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz"}/legal/terms`,
              },
            ],
          }}
        />
        <div className="space-y-2">
          <p className="eyebrow-brand">
            <T k="legal.eyebrow" />
          </p>
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">
            <T k="legal.terms.title" />
          </h1>
          <p className="text-sm text-muted-foreground">
            <T k="legal.updated" />
          </p>
        </div>

        <div className="mt-8 space-y-4">
          {sections.map((section) => (
            <Card key={section.titleKey} size="sm">
              <CardHeader>
                <CardTitle>
                  <T k={section.titleKey} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <T k={section.bodyKey} />
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>
              <T k="legal.terms.law.title" />
            </CardTitle>
            <CardDescription>
              <T k="legal.terms.law.body" />
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href="/legal/privacy" className="font-medium text-brand-strong hover:underline">
              <T k="legal.privacyLink" />
            </Link>
            <Link href="/support" className="font-medium text-brand-strong hover:underline">
              <T k="legal.supportLink" />
            </Link>
          </CardContent>
        </Card>
      </PageMain>
    </div>
  );
}
