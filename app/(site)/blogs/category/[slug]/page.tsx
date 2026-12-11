import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BlogIndexView } from "@/components/blog/blog-index-view";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { metaText, pageMetadata } from "@/lib/metadata";
import { BLOG_CATEGORIES, blogCategoryPath, postsInCategory } from "@/lib/seo/blog";
import { breadcrumbSchema } from "@/lib/seo/schema";

type Props = { params: Promise<{ slug: string }> };

/**
 * A category listing exists for every pillar, but it is only indexed once it
 * has at least two published articles. One-article categories are thin pages;
 * they stay reachable (noindex, follow) and leave the sitemap.
 */
const MIN_INDEXABLE = 2;

export function generateStaticParams() {
  return BLOG_CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = BLOG_CATEGORIES.find((item) => item.slug === slug);
  if (!category) return { title: "Not found", robots: { index: false, follow: false } };
  const label = metaText(category.labelKey);
  const posts = postsInCategory(category.slug);
  return pageMetadata({
    path: blogCategoryPath(category.slug),
    title: `${label} maqolalari | icone`,
    description: `${label} bo‘yicha icone maqolalari: amaliy maslahatlar, mahalliy qo‘llanmalar va sartaroshga yozilish bo‘yicha tavsiyalar.`,
    private: posts.length < MIN_INDEXABLE,
  });
}

export default async function BlogCategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = BLOG_CATEGORIES.find((item) => item.slug === slug);
  if (!category) notFound();
  const label = metaText(category.labelKey);
  const posts = postsInCategory(category.slug);

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Blog", path: "/blogs" },
          { name: label, path: blogCategoryPath(category.slug) },
        ])}
      />
      <PageMain width="wide">
        <div className="max-w-3xl space-y-3">
          <p className="eyebrow-brand">icone</p>
          <h1 className="page-title">{label}</h1>
          <p className="text-sm text-muted-foreground">
            {label} bo‘yicha maqolalar.{" "}
            <Link href="/blogs" className="font-medium text-brand-strong hover:underline">
              Barcha maqolalar
            </Link>
          </p>
        </div>
        <div className="mt-8">
          <BlogIndexView posts={posts} />
        </div>
      </PageMain>
    </div>
  );
}
