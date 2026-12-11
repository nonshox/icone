"use client";

import Link from "next/link";

import { T } from "@/components/i18n/t";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocaleStore } from "@/lib/store/locale";
import { BLOG_POSTS, blogText, type BlogPost } from "@/lib/seo/blog";

export function BlogIndexView({ posts = BLOG_POSTS }: { posts?: BlogPost[] }) {
  const locale = useLocaleStore((s) => s.locale);
  if (posts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        <T k="blog.empty" />
      </p>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <Card key={post.slug} className="h-full border-border/70 ">
          <CardHeader>
            <p className="text-xs text-muted-foreground">{post.published}</p>
            <CardTitle className="text-lg leading-snug">{blogText(post.title, locale)}</CardTitle>
            <CardDescription className="line-clamp-3">
              {blogText(post.description, locale)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href={`/blogs/${post.slug}`}
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <T k="blog.readMore" />
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
