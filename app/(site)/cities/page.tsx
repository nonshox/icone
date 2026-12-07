import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { CITY_SEOS } from "@/lib/seo/cities";

export const metadata: Metadata = {
  title: "O‘zbekiston shaharlarida sartaroshga yozilish | icone",
  description:
    "icone bilan O‘zbekistonning turli shaharlarida sartaroshlarni toping va onlayn yoziling. Toshkent, Samarqand, Buxoro va boshqa shaharlar uchun qo‘llanma.",
  alternates: { canonical: "/cities" },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function CitiesIndexPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "O‘zbekiston shaharlarida sartaroshga yozilish",
            url: `${site}/cities`,
            isPartOf: { "@id": `${site}/#website` },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Shaharlar", item: `${site}/cities` },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-6">
          <p className="eyebrow-brand">icone — O‘zbekiston</p>
          <h1 className="page-title text-balance">Shaharlar bo‘yicha sartaroshga yozilish</h1>
          <p className="max-w-2xl text-muted-foreground">
            icone O‘zbekistonda ishlaydi. Quyidagi shaharlardan birini tanlang va sartaroshlarni ko‘rib, onlayn yoziling.
            Platforma <strong className="text-foreground">o‘zbek, rus va ingliz</strong> tillarida, kirish esa <strong className="text-foreground">Telegram</strong> orqali oson.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CITY_SEOS.map((city) => (
              <Link
                key={city.slug}
                href={`/cities/${city.slug}`}
                className="rounded-2xl border border-border bg-card p-4 text-sm font-medium transition-colors hover:bg-muted/30"
              >
                {city.nameUz}
              </Link>
            ))}
          </div>
        </div>
      </PageMain>
    </div>
  );
}
