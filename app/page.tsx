import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { routeMetadata } from "@/lib/metadata";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

/** One screen: a short headline and one card that sends the visitor to /book
 *  with every filter in the URL. Results, rails and booking live there only. */
export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main id="main" className="flex flex-1">
        <DiscoveryExperience />
      </main>

      <SiteFooter />
    </div>
  );
}
