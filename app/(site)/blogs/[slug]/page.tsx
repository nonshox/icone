import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";

import { BlogPostView } from "@/components/blog/blog-post-view";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { metaText, pageMetadata } from "@/lib/metadata";
import {
  BLOG_POSTS,
  blogCategoryPath,
  blogPostPath,
  categoryLabelKey,
  getBlogPost,
} from "@/lib/seo/blog";
import { breadcrumbSchema } from "@/lib/seo/schema";
import { absoluteUrl, DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo/site";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post || post.status !== "published")
    return { title: "Not found", robots: { index: false, follow: false } };
  return pageMetadata({
    path: blogPostPath(post.slug),
    title: post.title.uz,
    description: post.description.uz,
    type: "article",
    publishedTime: post.published,
    modifiedTime: post.updated ?? post.published,
    image: { ...DEFAULT_OG_IMAGE, url: absoluteUrl(DEFAULT_OG_IMAGE.url) },
  });
}

export default function BlogPostPage({ params }: Props) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense
        fallback={
          <PageMain width="default">
            <p className="text-sm text-muted-foreground">…</p>
          </PageMain>
        }
      >
        <BlogContent params={params} />
      </Suspense>
    </div>
  );
}

async function BlogContent({ params }: Props) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post || post.status !== "published") notFound();

  const url = absoluteUrl(blogPostPath(post.slug));
  const categoryName = metaText(categoryLabelKey(post.category));
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Blog", path: "/blogs" },
            { name: categoryName, path: blogCategoryPath(post.category) },
            { name: post.title.uz, path: blogPostPath(post.slug) },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title.uz,
            description: post.description.uz,
            datePublished: post.published,
            dateModified: post.updated ?? post.published,
            inLanguage: "uz",
            mainEntityOfPage: { "@type": "WebPage", "@id": url },
            url,
            image: absoluteUrl(DEFAULT_OG_IMAGE.url),
            articleSection: categoryName,
            keywords: post.tags.join(", "),
            author: { "@type": "Organization", name: "icone", url: SITE_URL },
            publisher: {
              "@type": "Organization",
              name: "icone",
              logo: {
                "@type": "ImageObject",
                url: `${SITE_URL}/logotype/android-chrome-512x512.png`,
              },
            },
          },
        ]}
      />
      <PageMain width="default">
        <BlogPostView post={post} />
      </PageMain>
    </>
  );
}
