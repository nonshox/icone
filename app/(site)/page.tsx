import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { SiteFooter } from "@/components/layout/site-footer";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

/** One screen: a short headline and one rounded bar — service, location and
 *  time — that sends the visitor to /book with every filter in the URL. */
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
