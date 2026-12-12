import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  path: "/for-barbers",
  title: "Sartaroshlar uchun icone — daromadni oshiring | O‘zbekiston",
  description:
    "icone orqali sartarosh sifatida online bron qabul qiling, bo‘sh vaqtni kamaytiring va mijozlar oqimini oshiring. O‘zbekistonda yaratilgan platforma, uch tilda, Telegram integratsiyasi.",
});

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function ForBarbersSeoPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Sartaroshlar uchun icone — daromadni oshiring",
            url: `${site}/for-barbers`,
            description:
              "icone sartaroshlarga online bron, mijozlar boshqaruvi va ko‘proq bandlik orqali daromadni oshirishda yordam beradi.",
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
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="eyebrow-brand">Sartaroshlar uchun</p>
          <h1 className="page-title text-balance">icone bilan daromadingizni oshiring</h1>
          <p className="text-muted-foreground leading-relaxed">
            icone — O‘zbekistonda yaratilgan sartarosh bron platformasi. Online yozilish orqali
            bo‘sh vaqtlarni kamaytiring, mijozlar sizni osongina topsin va kunlik bandlikni
            oshiring. Interfeys <strong className="text-foreground">o‘zbek, rus va ingliz</strong>{" "}
            tillarida, mijozlar <strong className="text-foreground">Telegram</strong> orqali oson
            kiradi.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>24/7 online bron — mijozlar tunu kun yozilishi mumkin</li>
            <li>Jadval va xizmatlarni bir joydan boshqarish</li>
            <li>Profil va portfolio bilan ishonch va ko‘rinishni oshirish</li>
            <li>Telegram integratsiyasi orqali tez aloqa va eslatmalar oqimi</li>
          </ul>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                title: "Komissiya yo‘q",
                body: "Hozircha icone bron uchun komissiya olmaydi.",
              },
              {
                title: "Onlayn to‘lov yo‘q",
                body: "Mijoz sartaroshga to‘g‘ridan-to‘g‘ri to‘laydi.",
              },
              {
                title: "Narx aniq",
                body: "Ko‘rsatilgan narx — stulda to‘lanadigan haqiqiy summa.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-border bg-card px-4 py-3">
                <p className="text-sm font-medium">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Tafsilotlar:{" "}
            <Link href="/help" className="font-medium text-brand-strong hover:underline">
              Yordam
            </Link>{" "}
            va{" "}
            <Link href="/legal/terms" className="font-medium text-brand-strong hover:underline">
              Foydalanish shartlari
            </Link>
            .
          </p>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link
              href="/become-barber"
              className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}
            >
              Sartarosh sifatida qo‘shilish
            </Link>
            <Link
              href="/for-barbers/increase-income"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              Daromadni oshirish bo‘yicha yo‘l-yo‘riq
            </Link>
            <Link
              href="/features/for-barbers"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              Imkoniyatlar
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
