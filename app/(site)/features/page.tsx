import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "icone imkoniyatlari — onlayn sartarosh bron qilish platformasi",
  description:
    "icone imkoniyatlari: mijozlar uchun qulay onlayn bron, sartaroshlar uchun jadval va mijozlar boshqaruvi, uch tilli interfeys, Toshkent bo‘yicha qidiruv va xarita.",
  alternates: { canonical: "/features" },
  openGraph: {
    type: "website",
    title: "icone imkoniyatlari",
    description:
      "Mijozlar va sartaroshlar uchun yaratilgan to‘liq bron platformasi imkoniyatlari.",
    url: "/features",
  },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

const features = [
  {
    href: "/features/online-booking",
    title: "Onlayn bron qilish",
    body: "Mijozlar sartaroshni tanlaydi, xizmat va bo‘sh vaqtni ko‘radi, Telegram orqali tezda yoziladi.",
  },
  {
    href: "/features/for-barbers",
    title: "Sartaroshlar uchun ish paneli",
    body: "Jadval, xizmatlar, profil, portfolio, mijozlar va analitika — barchasi bitta joyda.",
  },
  {
    href: "/features/multi-language",
    title: "Uch til: o‘zbek, rus, ingliz",
    body: "Interfeys o‘zbek, rus va ingliz tillarida. Tilni istalgan vaqtda almashtirish mumkin.",
  },
] as const;

export default function FeaturesPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": `${site}/features#webpage`,
            name: "icone imkoniyatlari",
            url: `${site}/features`,
            description:
              "icone platformasining asosiy imkoniyatlari: onlayn bron, sartarosh paneli, ko‘p tillilik.",
            isPartOf: { "@id": `${site}/#website` },
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Imkoniyatlar", item: `${site}/features` },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-8">
          <header className="space-y-4">
            <p className="eyebrow-brand">Imkoniyatlar</p>
            <h1 className="page-title text-balance">icone nima taklif qiladi</h1>
            <p className="max-w-2xl text-muted-foreground">
              icone — Toshkentdagi sartaroshlar va mijozlar uchun yaratilgan zamonaviy bron platformasi. Quyida asosiy imkoniyatlar bilan tanishing.
            </p>
          </header>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Link
                key={f.href}
                href={f.href}
                className="group rounded-2xl border border-border bg-card p-6 transition-colors hover:bg-muted/30"
              >
                <h2 className="text-lg font-semibold tracking-tight group-hover:underline">{f.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                <span className="mt-4 inline-block text-sm font-medium text-foreground">Batafsil →</span>
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-4">
            <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>
              Bron qilishni boshlash
            </Link>
            <Link href="/become-barber" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-xl")}>
              Sartarosh sifatida qo‘shilish
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
