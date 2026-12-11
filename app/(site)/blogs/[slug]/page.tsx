import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";

import { BlogPostView } from "@/components/blog/blog-post-view";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { routeMetadata } from "@/lib/metadata";
import { BLOG_POSTS, getBlogPost } from "@/lib/seo/blog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post)
    return routeMetadata({
      path: "/blogs",
      titleKey: "meta.blog.title",
      descriptionKey: "meta.blog.description",
    });
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  const url = new URL(`/blogs/${post.slug}`, site);
  return {
    title: post.title.uz,
    description: post.description.uz,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: post.title.uz,
      description: post.description.uz,
      publishedTime: post.published,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title.uz,
      description: post.description.uz,
    },
    robots: { index: true, follow: true },
  };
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
  if (!post) notFound();
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
  const url = `${site}/blogs/${post.slug}`;
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "icone", item: site },
              { "@type": "ListItem", position: 2, name: "Blog", item: `${site}/blogs` },
              { "@type": "ListItem", position: 3, name: post.title.en, item: url },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title.uz,
            description: post.description.uz,
            datePublished: post.published,
            dateModified: post.published,
            inLanguage: "uz",
            mainEntityOfPage: url,
            author: { "@type": "Organization", name: "icone" },
            publisher: {
              "@type": "Organization",
              name: "icone",
              logo: { "@type": "ImageObject", url: `${site}/logotype/android-chrome-512x512.png` },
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
