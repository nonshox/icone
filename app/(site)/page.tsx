import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { SiteFooter } from "@/components/layout/site-footer";
import { T } from "@/components/i18n/t";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

/** Marketplace entry: search, service shortcuts and a small live profile sample. */
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6">
        <Breadcrumbs items={[{ label: <T k="nav.home" /> }]} />
      </div>
      <main id="main" className="flex flex-1">
        <DiscoveryExperience />
      </main>

      <SiteFooter />
    </div>
  );
}
