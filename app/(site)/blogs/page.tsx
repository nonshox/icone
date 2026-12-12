import type { Metadata } from "next";
import Link from "next/link";

import { BlogIndexView } from "@/components/blog/blog-index-view";
import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { metaText, routeMetadata } from "@/lib/metadata";
import { BLOG_CATEGORIES, BLOG_POSTS, blogCategoryPath, blogPostPath } from "@/lib/seo/blog";
import { SITE_URL } from "@/lib/seo/site";
import { cn } from "@/lib/utils";

const baseMetadata = routeMetadata({
  path: "/blogs",
  titleKey: "meta.blog.title",
  descriptionKey: "meta.blog.description",
});

export const metadata: Metadata = {
  ...baseMetadata,
  alternates: {
    ...baseMetadata.alternates,
    types: { "application/rss+xml": "/rss.xml" },
  },
};

export default function BlogsPage() {
  const site = SITE_URL;
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Blog", item: `${site}/blogs` },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "Blog",
            name: "icone blogi",
            url: `${site}/blogs`,
            inLanguage: "uz",
            publisher: { "@id": `${site}/#organization` },
            description:
              "icone blogi — sartarosh tanlash, onlayn bron qilish, soch va soqol parvarishi hamda barber biznesi haqida amaliy maqolalar. icone O‘zbekistonda ishlab chiqilgan, uch tilda ishlaydi va Telegram orqali oson kirish taklif etadi.",
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Maqolalar",
            itemListElement: BLOG_POSTS.map((post, index) => ({
              "@type": "ListItem",
              position: index + 1,
              url: `${site}${blogPostPath(post.slug)}`,
              name: post.title.uz,
            })),
          },
        ]}
      />
      <PageMain width="wide">
        <div className="max-w-3xl space-y-3">
          <p className="eyebrow-brand">
            <T k="blog.eyebrow" />
          </p>
          <h1 className="page-title">
            <T k="blog.title" />
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            <T k="blog.subtitle" />
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {BLOG_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={blogCategoryPath(category.slug)}
              className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {metaText(category.labelKey)}
            </Link>
          ))}
        </div>
        <div className="mt-8">
          <BlogIndexView />
        </div>
        <section className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight">
            <T k="blog.cta.title" />
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            <T k="blog.cta.body" />
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}>
              <T k="nav.book" />
            </Link>
            <Link
              href="/services"
              className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
            >
              <T k="nav.services" />
            </Link>
            <Link href="/about" className={cn(buttonVariants({ variant: "ghost" }), "rounded-xl")}>
              <T k="nav.about" />
            </Link>
          </div>
        </section>
      </PageMain>
    </div>
  );
}
