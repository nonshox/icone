import Link from "next/link";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { pageMetadata } from "@/lib/metadata";
import { BRAND } from "@/lib/seo/brand";
import { breadcrumbSchema } from "@/lib/seo/schema";
import { SITE_URL } from "@/lib/seo/site";
import { cn } from "@/lib/utils";

export const metadata = pageMetadata({
  path: "/brand",
  title: "icone (icon + e) — brend nomi, ma'nosi va yozilishi | O‘zbekiston",
  description:
    "icone (icon + e) nima? O‘zbekistonda yaratilgan sartarosh bron platformasi. icone qanday yoziladi: icon, ikon, icône yoki иконе deb qidirgan bo‘lsangiz ham to‘g‘ri manzil icone.uz.",
  absolute: true,
});

const site = SITE_URL;

const faqs = [
  {
    q: "icone qanday yoziladi?",
    a: "To‘g‘ri yozilishi: icone (kichik harflar bilan). Odamlar ba’zan icon, ikon, icône, ic one yoki kirillcha иконе deb yozadi. Bular alohida mahsulot emas: agar siz shu variantlardan birini qidirgan bo‘lsangiz, icone sartarosh bron platformasini nazarda tutgan bo‘lishingiz mumkin. Rasmiy manzil: icone.uz.",
  },
  {
    q: "icone va icon bir xilmi?",
    a: "Yo‘q. “icon” — umumiy so‘z (belgi, ramz). icone — O‘zbekistondagi sartarosh bron qilish platformasi. Agar “icon barber” yoki “icon Tashkent” deb qidirgan bo‘lsangiz, siz icone’ni izlayotgan bo‘lishingiz mumkin: icone.uz.",
  },
  {
    q: "icone qayerda ishlaydi?",
    a: "icone O‘zbekistonda ishlaydi, asosan Toshkentdagi sartaroshlar bilan. Boshqa shaharlar bo‘yicha sahifalar mavjud, ammo shahar sahifasi faqat o‘sha shaharda tasdiqlangan sartarosh profil(lar)i mavjud bo‘lganda indekslanadi.",
  },
  {
    q: "icone qaysi tillarda mavjud?",
    a: "Interfeys o‘zbek (asosiy), rus va ingliz tillarida ishlaydi. Tilni sayt menyusidan almashtirish mumkin.",
  },
  {
    q: "icone’da qanday yozilaman?",
    a: "icone.uz sahifasida sartaroshni tanlang, xizmat va bo‘sh vaqtni ko‘ring, keyin Telegram orqali kirib bron qiling. /book sahifasi to‘liq katalogdir.",
  },
] as const;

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
            about: [{ "@id": `${site}/#organization` }, { "@id": `${site}/#brand` }],
            inLanguage: ["uz", "ru", "en"],
          },
          breadcrumbSchema([{ name: "Brend", path: "/brand" }]),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((faq) => ({
              "@type": "Question",
              name: faq.q,
              acceptedAnswer: { "@type": "Answer", text: faq.a },
            })),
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
              icone qanday yoziladi? (icon, ikon, icône, иконе)
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Rasmiy yozuv — <strong className="text-foreground">icone</strong>. Qidiruvda odamlar
              turli variantlarni yozadi; bular{" "}
              <strong className="text-foreground">alohida sahifa yoki mahsulot emas</strong>, bir
              xil brendga ishora:
            </p>
            <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
              {BRAND.aliases.map((alias) => (
                <li
                  key={alias}
                  className="rounded-lg border border-border/70 bg-background px-3 py-2 font-mono text-xs"
                >
                  {alias}
                </li>
              ))}
            </ul>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Agar siz <strong className="text-foreground">“icon barber”</strong>,{" "}
              <strong className="text-foreground">“icon sartarosh”</strong> yoki{" "}
              <strong className="text-foreground">“иконе Ташкент”</strong> deb qidirgan bo‘lsangiz,
              to‘g‘ri manzil —{" "}
              <Link href="/" className="font-medium text-brand-strong hover:underline">
                icone.uz
              </Link>
              .
            </p>
          </section>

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

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">
              icone’ni qayerdan topish mumkin?
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Asosiy sahifalar va qidiruvda yordam beradigan bo‘limlar:
            </p>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              {[
                { href: "/book", label: "Sartarosh topish va bron qilish" },
                { href: "/barbers", label: "Sartarosh profillari" },
                { href: "/services", label: "Xizmatlar" },
                { href: "/cities", label: "Shaharlar" },
                { href: "/blogs", label: "Blog va qo‘llanmalar" },
                { href: "/for-barbers", label: "Sartaroshlar uchun" },
                { href: "/about", label: "icone haqida" },
                { href: "/sitemap", label: "Sayt xaritasi" },
              ].map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="font-medium text-brand-strong hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Kompaniya haqida</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-foreground">Nima?</dt>
                <dd className="mt-1 text-muted-foreground">
                  Onlayn sartarosh bron platformasi (marketplace) — jismoniy salon emas.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Qayerda?</dt>
                <dd className="mt-1 text-muted-foreground">
                  O‘zbekiston. Hozircha sartaroshlar asosan Toshkentda.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">To‘lov modeli</dt>
                <dd className="mt-1 text-muted-foreground">
                  Onlayn to‘lov yo‘q: mijoz sartaroshga to‘g‘ridan-to‘g‘ri to‘laydi. Hozircha
                  platforma komissiya olmaydi.
                </dd>
              </div>
              <div>
                <dt className="font-medium text-foreground">Aloqa</dt>
                <dd className="mt-1 text-muted-foreground">
                  <Link href="/support" className="font-medium text-brand-strong hover:underline">
                    Support sahifasi
                  </Link>{" "}
                  yoki Telegram bot orqali.
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold tracking-tight">Tez-tez so‘raladigan savollar</h2>
            <div className="space-y-4">
              {faqs.map((faq) => (
                <div key={faq.q}>
                  <h3 className="font-medium">{faq.q}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{faq.a}</p>
                </div>
              ))}
            </div>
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
