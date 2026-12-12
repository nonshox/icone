import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { pageMetadata } from "@/lib/metadata";
import { CITY_SEOS, cityPath } from "@/lib/seo/cities";

export const metadata: Metadata = pageMetadata({
  path: "/cities",
  title: "O‘zbekiston shaharlarida sartaroshga yozilish | icone",
  description:
    "icone bilan O‘zbekistonning turli shaharlarida sartaroshlarni toping va onlayn yoziling. Toshkent, Samarqand, Buxoro va boshqa shaharlar uchun qo‘llanma.",
});

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

const faqs = [
  {
    q: "icone qaysi shaharlarda ishlaydi?",
    a: "icone O'zbekiston uchun yaratilgan. Hozircha sartaroshlar asosan Toshkentda; boshqa shahar sahifasi o'sha shaharda tasdiqlangan sartarosh paydo bo'lganda indekslanadi. Shahar sahifasida mavjud sartaroshlar ko'rsatiladi.",
  },
  {
    q: "Sartaroshga yozilish uchun qanday kirish kerak?",
    a: "Kirish Telegram orqali amalga oshiriladi — bu oson va tez. Telefon raqamini alohida kiritish shart emas, Telegram orqali tasdiqlaysiz.",
  },
  {
    q: "Platforma qaysi tillarda?",
    a: "icone o‘zbek (asosiy), rus va ingliz tillarida ishlaydi. Tilni sayt menyusidan almashtirish mumkin.",
  },
] as const;

export default function CitiesIndexPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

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
          faqSchema,
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="space-y-4">
            <p className="eyebrow-brand">icone — O‘zbekiston</p>
            <h1 className="page-title text-balance">Shaharlar bo‘yicha sartaroshga yozilish</h1>
            <p className="max-w-2xl text-muted-foreground">
              icone O‘zbekistonda ishlaydi. Quyidagi shaharlardan birini tanlang va sartaroshlarni
              ko‘rib, onlayn yoziling. Platforma{" "}
              <strong className="text-foreground">o‘zbek, rus va ingliz</strong> tillarida, kirish
              esa <strong className="text-foreground">Telegram</strong> orqali oson.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CITY_SEOS.map((city) => (
              <Link
                key={city.slug}
                href={cityPath(city)}
                className="rounded-2xl border border-border bg-card p-4 text-sm font-medium transition-colors hover:bg-muted/30"
              >
                {city.nameUz}
              </Link>
            ))}
          </div>
          <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Tez-tez so‘raladigan savollar</h2>
            <div className="space-y-4">
              {faqs.map((f) => (
                <div key={f.q}>
                  <h3 className="font-medium">{f.q}</h3>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </PageMain>
    </div>
  );
}
