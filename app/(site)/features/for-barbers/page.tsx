import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Sartaroshlar uchun icone — ish paneli va boshqaruv" },
  description:
    "Sartaroshlar uchun: jadval, xizmatlar, profil, portfolio, mijozlar va analitika. icone ish paneli bilan vaqtni tejang va bronlarni tartiblang.",
  alternates: { canonical: "/features/for-barbers" },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function FeatureForBarbersPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Sartaroshlar uchun icone",
            url: `${site}/features/for-barbers`,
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
                name: "Sartaroshlar uchun",
                item: `${site}/features/for-barbers`,
              },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="eyebrow-brand">Imkoniyat</p>
          <h1 className="page-title text-balance">Sartaroshlar uchun ish paneli</h1>
          <p className="text-muted-foreground leading-relaxed">
            icone sartaroshga o‘z ishini raqamli boshqarishga yordam beradi: ish kunlari va
            soatlarini sozlash, xizmatlar va narxlarni qo‘shish, mijozlar bazasini yuritish hamda
            kelgan bronlarni bir joydan ko‘rish.
          </p>
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Kundalik bronlar va kunlik reja</li>
            <li>Xizmatlar, narxlar va ish vaqti sozlamalari</li>
            <li>Profil, portfolio va joylashuv ma’lumotlari</li>
            <li>Mijozlar tarixi va asosiy statistika</li>
          </ul>
          <div className="flex flex-wrap gap-3 pt-4">
            <Link
              href="/become-barber"
              className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}
            >
              Sartarosh sifatida qo‘shilish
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
