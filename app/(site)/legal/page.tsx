import Link from "next/link";

import { PageMain } from "@/components/layout/page-main";
import { JsonLd } from "@/components/seo/json-ld";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/legal",
  titleKey: "nav.legal",
  descriptionKey: "meta.private.description",
});

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

/** Legal hub. Keeps /legal/terms + /legal/privacy links valid. */
export default function LegalPage() {
  return (
    <div className="flex flex-1 flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "icone", item: site },
            { "@type": "ListItem", position: 2, name: "Legal", item: `${site}/legal` },
          ],
        }}
      />
      <PageMain width="narrow">
        <h1 className="page-title">Legal</h1>
        <p className="mt-3 text-sm text-muted-foreground">ICONE qoidalari va maxfiylik siyosati.</p>
        <div className="mt-6 space-y-3">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Terms</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Booking, barber and platform rules.
            </p>
            <Link
              href="/legal/terms"
              className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
            >
              Read terms
            </Link>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Privacy</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              What data is collected and how it is used.
            </p>
            <Link
              href="/legal/privacy"
              className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
            >
              Read privacy
            </Link>
          </div>
        </div>
        <p className="mt-6 text-sm">
          <Link href="/" className="text-primary hover:underline">
            Back to icone
          </Link>
        </p>
      </PageMain>
    </div>
  );
}
