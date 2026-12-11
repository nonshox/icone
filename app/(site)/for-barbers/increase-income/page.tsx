import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Sartaroshlar daromadini oshirish | icone orqali online bron" },
  description:
    "Sartaroshlar uchun: online bron, kam bo‘sh vaqt, ko‘proq mijoz va aniq jadval bilan daromadni oshiring. icone — O‘zbekistonda, Telegram integratsiyasi, uch til.",
  alternates: { canonical: "/for-barbers/increase-income" },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function ForBarbersIncomePage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Sartaroshlar daromadini oshirish — icone",
            url: `${site}/for-barbers/increase-income`,
            isPartOf: { "@id": `${site}/#website` },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              {
                "@type": "ListItem",
                position: 2,
                name: "Sartaroshlar uchun",
                item: `${site}/for-barbers`,
              },
              {
                "@type": "ListItem",
                position: 3,
                name: "Daromadni oshirish",
                item: `${site}/for-barbers/increase-income`,
              },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="eyebrow-brand">Sartaroshlar uchun</p>
          <h1 className="page-title text-balance">Online bron bilan daromadni oshiring</h1>
          <p className="text-muted-foreground leading-relaxed">
            icone orqali mijozlar sizni 24/7 topadi va yoziladi. Qo‘lda yozib olish va
            kechiktirilgan javoblar o‘rniga aniq jadval va avtomatlashtirilgan oqim — bu bo‘sh
            vaqtni kamaytiradi va bandlikni oshiradi. Platforma O‘zbekistonda yaratilgan,{" "}
            <strong className="text-foreground">o‘zbek, rus va ingliz</strong> tillarida ishlaydi,
            mijozlar <strong className="text-foreground">Telegram</strong> orqali oson kiradi.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Ko‘proq ko‘rinish: profil, xizmatlar va sharhlarga tayyor asos</li>
            <li>Kam yo‘qotilgan bron: aniq vaqtlar va eslatmalar oqimi</li>
            <li>Xizmat narxlari va paketlarni shaffof ko‘rsatish</li>
            <li>Bir joydan boshqaruv: jadval, xizmatlar, mijozlar</li>
          </ul>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link
              href="/become-barber"
              className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}
            >
              Hoziroq boshlash
            </Link>
            <Link
              href="/for-barbers"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              Sartaroshlar uchun sahifa
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
