import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Uch tilli interfeys — o‘zbek, rus, ingliz | icone" },
  description:
    "icone sayti va ilovasi o‘zbek, rus va ingliz tillarida. Tilni menyudan tanlang — barcha asosiy sahifalar tarjima qilingan.",
  alternates: { canonical: "/features/multi-language" },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function FeatureMultiLanguagePage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Uch tilli interfeys — icone",
            url: `${site}/features/multi-language`,
            isPartOf: { "@id": `${site}/#website` },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Imkoniyatlar", item: `${site}/features` },
              {
                "@type": "ListItem",
                position: 3,
                name: "Uch til",
                item: `${site}/features/multi-language`,
              },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="eyebrow-brand">Imkoniyat</p>
          <h1 className="page-title text-balance">Uch tilda ishlash: o‘zbek, rus, ingliz</h1>
          <p className="text-muted-foreground leading-relaxed">
            icone foydalanuvchilarga qulay bo‘lishi uchun interfeys uch tilda tarjima qilingan.
            Tilni sayt menyusidagi til tanlovidan o‘zgartirishingiz mumkin; tanlangan til keyingi
            kirishlarda ham saqlanadi.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              <strong className="text-foreground">O‘zbek</strong> — asosiy til
            </li>
            <li>
              <strong className="text-foreground">Rus</strong> — to‘liq tarjima
            </li>
            <li>
              <strong className="text-foreground">Ingliz</strong> — xalqaro foydalanuvchilar uchun
            </li>
          </ul>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>
              Platformani ko‘rish
            </Link>
            <Link
              href="/features"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              Barcha imkoniyatlar
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
