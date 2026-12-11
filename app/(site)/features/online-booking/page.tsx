import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Onlayn sartarosh bron qilish — icone imkoniyati" },
  description:
    "icone orqali sartaroshni tanlang, xizmat va bo‘sh vaqtni ko‘ring, Telegram bilan tezda bron qiling. Toshkentdagi mustaqil sartaroshlar uchun qulay tizim.",
  alternates: { canonical: "/features/online-booking" },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function FeatureOnlineBookingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Onlayn sartarosh bron qilish — icone",
            url: `${site}/features/online-booking`,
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
                name: "Onlayn bron",
                item: `${site}/features/online-booking`,
              },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="eyebrow-brand">Imkoniyat</p>
          <h1 className="page-title text-balance">Onlayn sartarosh bron qilish</h1>
          <p className="text-muted-foreground leading-relaxed">
            icone’da mijozlar Toshkentdagi sartaroshlarni ko‘radi, xizmat narxi va davomiyligini
            solishtiradi, bo‘sh vaqtlarni real vaqtda ko‘rib bron qiladi. Ro‘yxatdan o‘tish jarayoni
            Telegram orqali tez va oddiy.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Sartarosh profili, xizmatlar va jadvalni ko‘rish</li>
            <li>Bo‘sh vaqtlarni jonli ko‘rish va tanlash</li>
            <li>Telegram orqali xavfsiz kirish va bron tasdiqlash</li>
            <li>Bronlarni “Mening tashriflarim” bo‘limida kuzatish</li>
          </ul>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>
              Hozir bron qilish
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
