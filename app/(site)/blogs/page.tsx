import Link from "next/link";

import { BlogIndexView } from "@/components/blog/blog-index-view";
import { T } from "@/components/i18n/t";
import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { buttonVariants } from "@/components/ui/button";
import { routeMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = routeMetadata({
  path: "/blogs",
  titleKey: "meta.blog.title",
  descriptionKey: "meta.blog.description",
});

export default function BlogsPage() {
  const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";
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
            "@type": "CollectionPage",
            name: "Blog",
            url: `${site}/blogs`,
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: [
              { "@type": "ListItem", position: 1, url: `${site}/blogs/how-to-choose-barber-in-tashkent`, name: "How to choose a barber in Tashkent" },
              { "@type": "ListItem", position: 2, url: `${site}/blogs/how-to-book-barber-online-in-tashkent`, name: "How to book a barber online in Tashkent" },
              { "@type": "ListItem", position: 3, url: `${site}/blogs/barber-visit-tips-tashkent`, name: "What to know before your barber visit in Tashkent" },
            ],
          },
        ]}
      />
      <PageMain width="wide">
        <div className="max-w-3xl space-y-3">
          <p className="eyebrow-brand"><T k="blog.eyebrow" /></p>
          <h1 className="page-title"><T k="blog.title" /></h1>
          <p className="max-w-2xl text-sm text-muted-foreground"><T k="blog.subtitle" /></p>
        </div>
        <div className="mt-8">
          <BlogIndexView />
        </div>
        <section className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <h2 className="text-2xl font-semibold tracking-tight"><T k="blog.cta.title" /></h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground"><T k="blog.cta.body" /></p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/book" className={cn(buttonVariants(), "rounded-xl")}><T k="nav.book" /></Link>
            <Link href="/services" className={cn(buttonVariants({ variant: "outline" }), "rounded-xl")}><T k="nav.services" /></Link>
            <Link href="/about" className={cn(buttonVariants({ variant: "ghost" }), "rounded-xl")}><T k="nav.about" /></Link>
          </div>
        </section>
      </PageMain>
    </div>
  );
}
