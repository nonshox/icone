import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { SiteFooter } from "@/components/layout/site-footer";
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
      <main id="main" className="flex flex-1">
        <DiscoveryExperience />
      </main>

      <SiteFooter />
    </div>
  );
}
