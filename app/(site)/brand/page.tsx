import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/json-ld";
import { PageMain } from "@/components/layout/page-main";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "icone brendi — nomi va ma'nosi" },
  description:
    "icone (icon + e) nima? O'zbekistonda yaratilgan minimal va professional sartarosh bron platformasi, uch tilda ishlaydi (o'zbek, rus, ingliz).",
  alternates: { canonical: "/brand" },
  openGraph: {
    type: "website",
    title: "icone brendi — nomi va ma'nosi",
    description:
      "icone (icon + e) nima? O'zbekistonda yaratilgan minimal va professional sartarosh bron platformasi, uch tilda ishlaydi.",
    url: "/brand",
  },
};

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

export default function BrandPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": `${site}/brand#webpage`,
            name: "icone — brend haqida",
            url: `${site}/brand`,
            description:
              "icone (icon + e) — O‘zbekistondagi sartaroshlar uchun zamonaviy, minimal va professional onlayn bron platformasi. Uch tilda: o‘zbek, rus, ingliz.",
            isPartOf: { "@id": `${site}/#website` },
            about: { "@id": `${site}/#organization` },
            inLanguage: ["uz", "ru", "en"],
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Brand", item: `${site}/brand` },
            ],
          },
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-4">
            <p className="eyebrow-brand">Brend</p>
            <h1 className="page-title text-balance">icone — bu nima?</h1>
            <p className="text-lg leading-relaxed text-muted-foreground">
              <strong className="text-foreground">icone</strong> nomi{" "}
              <strong className="text-foreground">“icon”</strong> (belgi, ramz) va{" "}
              <strong className="text-foreground">“e”</strong> harfidan olingan stilize shakl:{" "}
              <strong className="text-foreground">icon + e = icone</strong>. Bu nom{" "}
              <em>“icon material”</em> yoki boshqa xalqaro brendlar bilan chalkashmasligi uchun
              o‘ziga xos yozuvga ega.
            </p>
          </header>

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">
              Minimal, zamonaviy, professional
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              icone — O‘zbekiston, ayniqsa Toshkent uchun yaratilgan sartarosh bron qilish
              platformasi. Dizayn tamoyillari: toza interfeys, ortiqcha bezaksiz, tez va tushunarli
              oqim. Maqsad — mijoz va sartarosh o‘rtasida oddiy, ishonchli aloqa.
            </p>
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">O‘zbek mahalliy brendi</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              icone O‘zbekistonda ishlaydi: joylar, vaqt zonasi va xizmatlar mahalliy kontekstga
              moslangan. Platforma Toshkentdagi mustaqil sartaroshlarni topish, xizmatlarni
              solishtirish va onlayn yozilish uchun mo‘ljallangan.
            </p>
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Uch tilda: o‘zbek, rus, ingliz</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Sayt va ilova interfeysi <strong className="text-foreground">o‘zbek (asosiy)</strong>,{" "}
              <strong className="text-foreground">rus</strong> va{" "}
              <strong className="text-foreground">ingliz</strong> tillarida mavjud. Tilni sayt
              menyusidan istalgan vaqtda almashtirish mumkin.
            </p>
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Nega “icone” (icon + e)?</h2>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>
                <strong className="text-foreground">icon</strong> — belgi, identitet, vizual ramz
                ma’nosini beradi.
              </li>
              <li>
                <strong className="text-foreground">e</strong> — zamonaviy, raqamli va
                “experience/edition” ruhini ifodalaydi; yozilishi esa noyobdir.
              </li>
              <li>
                Natija: <strong className="text-foreground">icone</strong> — qisqa, yodda qoladigan
                va brendga xos nom.
              </li>
            </ul>
            <p className="text-sm text-muted-foreground">
              Eslatma: bu brend <em>“icon material”</em> (dizayn material kutubxonasi) yoki{" "}
              <em>“IconAcademy”</em> bilan bog‘liq emas. icone — O‘zbekistondagi sartarosh bron
              qilish xizmati.
            </p>
          </section>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/book" className={cn(buttonVariants({ size: "lg" }), "rounded-xl")}>
              Bron qilishni boshlash
            </Link>
            <Link
              href="/about"
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "rounded-xl")}
            >
              Loyiha haqida
            </Link>
          </div>
        </div>
      </PageMain>
    </div>
  );
}
