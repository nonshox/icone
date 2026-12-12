import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { pageMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  path: "/features",
  title: "icone imkoniyatlari — O‘zbek mahalliy, Telegram, uch til",
  description:
    "icone imkoniyatlari: O‘zbekistonda yaratilgan platforma, uch tilda (o‘zbek, rus, ingliz), Telegram orqali oson kirish va onlayn bron, sartaroshlar uchun ish paneli.",
});

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

const features = [
  {
    href: "/features/online-booking",
    title: "Onlayn bron qilish (Telegram bilan)",
    body: "Mijozlar sartaroshni tanlaydi, bo‘sh vaqtni ko‘radi va Telegram orqali oson kirib tezda yoziladi.",
  },
  {
    href: "/features/for-barbers",
    title: "Sartaroshlar uchun ish paneli",
    body: "Jadval, xizmatlar, profil, portfolio, mijozlar va analitika — barchasi bitta joyda.",
  },
  {
    href: "/features/multi-language",
    title: "Uch til: o‘zbek, rus, ingliz",
    body: "Interfeys o‘zbek (asosiy), rus va ingliz tillarida. Tilni istalgan vaqtda almashtiring.",
  },
  {
    href: "/barbers",
    title: "Ochiq profil va portfolio",
    body: "Har bir sartaroshning ommaviy profili: xizmatlar, narxlar, portfolio va bo‘sh vaqtni ko‘rish.",
  },
  {
    href: "/book",
    title: "Xarita va joylashuv bo‘yicha qidiruv",
    body: "Sartaroshlarni joylashuv, xizmat turi va bo‘sh vaqt bo‘yicha filtrlang, keyin bron qiling.",
  },
  {
    href: "/for-barbers",
    title: "Komissiyasiz to‘lov modeli",
    body: "Onlayn to‘lov yo‘q: mijoz sartaroshga to‘g‘ridan-to‘g‘ri to‘laydi, ko‘rsatilgan narx haqiqiy summa.",
  },
] as const;

const faqs = [
  {
    q: "icone mijozlar uchun bepulmi?",
    a: "Ha. Sartaroshlarni ko‘rish va bron qilish bepul; xizmat narxi sartaroshga to‘lanadi.",
  },
  {
    q: "Telegram orqali kirish shartmi?",
    a: "Ha. Kirish Telegram orqali amalga oshiriladi; alohida parol yo‘q.",
  },
  {
    q: "Sartarosh bo‘lib qanday qo‘shilaman?",
    a: "Telegram bilan kiring, /become-barber sahifasida profil yarating. Platforma tasdiqlagach ishni boshlaysiz.",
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
              "icone platformasining imkoniyatlari: onlayn bron, sartarosh paneli, ochiq profil, xarita va ko‘p tillilik.",
            isPartOf: { "@id": `${site}/#website` },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((faq) => ({
              "@type": "Question",
              name: faq.q,
              acceptedAnswer: { "@type": "Answer", text: faq.a },
            })),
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
              icone — O‘zbekiston uchun yaratilgan mahalliy bron platformasi. Hozircha asosiy qamrov
              Toshkent, boshqa shaharlar sartarosh paydo bo‘lganda qo‘shiladi. Interfeys{" "}
              <strong className="text-foreground">o‘zbek, rus va ingliz</strong> tillarida ishlaydi,
              kirish esa <strong className="text-foreground">Telegram</strong> orqali oson (tez
              autentifikatsiya). Quyida asosiy imkoniyatlar bilan tanishing.
            </p>
          </header>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Link
                key={f.href}
                href={f.href}
                className="group rounded-2xl border border-border bg-card p-6 transition-colors hover:bg-muted/30"
              >
                <h2 className="text-lg font-semibold tracking-tight group-hover:underline">
                  {f.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                <span className="mt-4 inline-block text-sm font-medium text-foreground">
                  Batafsil →
                </span>
              </Link>
            ))}
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">Tez-tez so‘raladigan savollar</h2>
            <div className="space-y-2">
              {faqs.map((faq) => (
                <details
                  key={faq.q}
                  className="group rounded-2xl border border-border/70 bg-card/60 px-4 py-3"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
                    {faq.q}
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap gap-3 pt-4">
            <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>
              Bron qilishni boshlash
            </Link>
            <Link
              href="/become-barber"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-xl")}
            >
              Sartarosh sifatida qo‘shilish
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
