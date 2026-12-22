"use client";

import Link from "next/link";

import { T } from "@/components/i18n/t";
import { buttonVariants } from "@/components/ui/button";
import { useLocaleStore } from "@/lib/store/locale";
import {
  blogCategoryPath,
  blogText,
  categoryLabelKey,
  readingMinutes,
  relatedPosts,
  type BlogPost,
} from "@/lib/seo/blog";
import { cn } from "@/lib/utils";

export function BlogPostView({ post }: { post: BlogPost }) {
  const locale = useLocaleStore((s) => s.locale);
  const related = relatedPosts(post);
  const minutes = readingMinutes(post, locale);
  const showToc = post.sections.length >= 4;

  return (
    <article>
      <div className="space-y-3">
        <p className="eyebrow-brand">
          <T k="blog.eyebrow" />
        </p>
        <h1 className="page-title text-balance">{blogText(post.title, locale)}</h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
          {blogText(post.intro, locale)}
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{post.author}</span>
          <span aria-hidden>·</span>
          <Link
            href={blogCategoryPath(post.category)}
            className="text-brand-strong hover:underline"
          >
            <T k={categoryLabelKey(post.category)} />
          </Link>
          <span aria-hidden>·</span>
          <time dateTime={post.published}>{post.published}</time>
          {post.updated ? (
            <>
              <span aria-hidden>·</span>
              <span>
                <T k="blog.updated" />: <time dateTime={post.updated}>{post.updated}</time>
              </span>
            </>
          ) : null}
          <span aria-hidden>·</span>
          <span>
            {minutes} <T k="blog.readingTime" />
          </span>
        </p>
      </div>

      {showToc ? (
        <nav
          aria-labelledby="post-toc"
          className="mt-8 max-w-3xl rounded-2xl border border-border bg-card p-4"
        >
          <h2 id="post-toc" className="text-sm font-semibold">
            <T k="blog.toc" />
          </h2>
          <ol className="mt-2 space-y-1 text-sm">
            {post.sections.map((section, index) => (
              <li key={index}>
                <a
                  href={`#section-${index + 1}`}
                  className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {blogText(section.heading, locale)}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      <div className="mt-10 space-y-10">
        {post.sections.map((section, i) => (
          <section key={i} className="max-w-3xl scroll-mt-24" id={`section-${i + 1}`}>
            <h2 className="text-xl font-semibold tracking-tight">
              {blogText(section.heading, locale)}
            </h2>
            <div className="mt-3 space-y-3">
              {section.paragraphs.map((p, j) => (
                <p key={j} className="text-sm leading-relaxed text-muted-foreground">
                  {blogText(p, locale)}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">
          <T k="blog.takeaways" />
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          {post.takeaways.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
              {blogText(item, locale)}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="text-xl font-semibold tracking-tight">
          <T k="blog.cta.title" />
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          <T k="blog.cta.body" />
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}>
            <T k="nav.book" />
          </Link>
          <Link
            href="/services"
            className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}
          >
            <T k="nav.services" />
          </Link>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="mt-10">
          <h2 className="text-xl font-semibold tracking-tight">
            <T k="blog.related" />
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/blogs/${item.slug}`}
                className="rounded-2xl border border-border bg-card px-4 py-4 transition-colors hover:bg-muted/30"
              >
                <p className="font-medium">{blogText(item.title, locale)}</p>
                <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                  {blogText(item.description, locale)}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-8">
        <Link
          href="/blogs"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          <T k="blog.back" />
        </Link>
      </div>
    </article>
  );
}
