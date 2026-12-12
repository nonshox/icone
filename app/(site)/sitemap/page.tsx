import Link from "next/link";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { metaText, pageMetadata } from "@/lib/metadata";
import { BLOG_CATEGORIES, BLOG_POSTS, blogCategoryPath, blogPostPath } from "@/lib/seo/blog";
import { CITY_SEOS, cityPath } from "@/lib/seo/cities";
import { breadcrumbSchema } from "@/lib/seo/schema";
import { PUBLIC_SERVICES } from "@/lib/seo/services";
import { SITE_URL } from "@/lib/seo/site";

export const metadata = pageMetadata({
  path: "/sitemap",
  title: "Sayt xaritasi — icone sahifalari",
  description:
    "icone saytining barcha ommaviy sahifalari: sartarosh profillari, xizmatlar, shaharlar, blog va sartaroshlar uchun bo‘limlar.",
});

const site = SITE_URL;

type Group = { title: string; links: { href: string; label: string }[] };

const groups: Group[] = [
  {
    title: "Asosiy",
    links: [
      { href: "/", label: "Bosh sahifa" },
      { href: "/book", label: "Sartarosh topish va bron qilish" },
      { href: "/barbers", label: "Sartarosh profillari" },
      { href: "/services", label: "Xizmatlar" },
      { href: "/cities", label: "Shaharlar" },
      { href: "/blogs", label: "Blog" },
      { href: "/about", label: "icone haqida" },
      { href: "/brand", label: "Brend: nomi va yozilishi" },
      { href: "/help", label: "Yordam" },
      { href: "/support", label: "Qo‘llab-quvvatlash" },
    ],
  },
  {
    title: "Sartaroshlar uchun",
    links: [
      { href: "/become-barber", label: "Sartarosh bo‘lib qo‘shilish" },
      { href: "/for-barbers", label: "icone sartaroshlar uchun" },
      { href: "/for-barbers/increase-income", label: "Daromadni oshirish" },
      { href: "/features", label: "Barcha imkoniyatlar" },
      { href: "/features/online-booking", label: "Onlayn bron qilish" },
      { href: "/features/for-barbers", label: "Ish paneli" },
      { href: "/features/multi-language", label: "Uch tilli interfeys" },
    ],
  },
  {
    title: "Xizmat sahifalari",
    links: PUBLIC_SERVICES.map((service) => ({
      href: `/services/${service.slug}`,
      label: service.name,
    })),
  },
  {
    title: "Shaharlar",
    links: CITY_SEOS.map((city) => ({ href: cityPath(city), label: city.nameUz })),
  },
  {
    title: "Blog mavzulari",
    links: BLOG_CATEGORIES.map((category) => ({
      href: blogCategoryPath(category.slug),
      label: metaText(category.labelKey),
    })),
  },
  {
    title: "Maqolalar",
    links: BLOG_POSTS.map((post) => ({ href: blogPostPath(post.slug), label: post.title.uz })),
  },
  {
    title: "Huquqiy",
    links: [
      { href: "/legal", label: "Huquqiy ma’lumotlar" },
      { href: "/legal/terms", label: "Foydalanish shartlari" },
      { href: "/legal/privacy", label: "Maxfiylik siyosati" },
    ],
  },
];

export default function SitemapPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "icone sayt xaritasi",
            url: `${site}/sitemap`,
            isPartOf: { "@id": `${site}/#website` },
          },
          breadcrumbSchema([{ name: "Sayt xaritasi", path: "/sitemap" }]),
        ]}
      />
      <PageMain width="default" className="py-8 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-8">
          <header className="space-y-3">
            <p className="eyebrow-brand">icone</p>
            <h1 className="page-title text-balance">Sayt xaritasi</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Barcha ommaviy sahifalar bir joyda. Qidiruv tizimlari uchun mashina o‘qiydigan
              versiya:{" "}
              <a href="/sitemap.xml" className="font-medium text-brand-strong hover:underline">
                sitemap.xml
              </a>
              .
            </p>
          </header>

          <div className="grid gap-6 sm:grid-cols-2">
            {groups.map((group) => (
              <section
                key={group.title}
                className="rounded-2xl border border-border bg-card p-5"
                aria-labelledby={`sitemap-${group.title}`}
              >
                <h2
                  id={`sitemap-${group.title}`}
                  className="text-base font-semibold tracking-tight"
                >
                  {group.title}
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Mashina o‘qiydigan resurslar
            </h2>
            <ul className="mt-3 space-y-2">
              <li>
                <a href="/sitemap.xml" className="font-medium text-brand-strong hover:underline">
                  /sitemap.xml
                </a>{" "}
                — barcha indekslanadigan URLlar.
              </li>
              <li>
                <a href="/robots.txt" className="font-medium text-brand-strong hover:underline">
                  /robots.txt
                </a>{" "}
                — crawler qoidalari.
              </li>
              <li>
                <a href="/llms.txt" className="font-medium text-brand-strong hover:underline">
                  /llms.txt
                </a>{" "}
                — AI qidiruv tizimlari uchun qisqa indeks.
              </li>
              <li>
                <a href="/rss.xml" className="font-medium text-brand-strong hover:underline">
                  /rss.xml
                </a>{" "}
                — blog maqolalari RSS oqimi.
              </li>
            </ul>
          </section>
        </div>
      </PageMain>
    </div>
  );
}
