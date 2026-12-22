import { ArrowRight, Scissors } from "lucide-react";
import Link from "next/link";

import { DiscoveryExperience } from "@/components/discovery/discovery-experience";
import { HomeServices } from "@/components/discovery/home-services";
import { T } from "@/components/i18n/t";
import { SiteFooter } from "@/components/layout/site-footer";
import { buttonVariants } from "@/components/ui/button";
import { routeMetadata } from "@/lib/metadata";
import { cn } from "@/lib/utils";

export const metadata = routeMetadata({
  path: "/",
  titleKey: "meta.home.title",
  descriptionKey: "meta.home.description",
  absolute: true,
});

/** Marketplace entry: search, real service shortcuts and recommended barbers. */
export default function HomePage() {
  return (
    <div className="flex flex-1 flex-col bg-background">
      <main id="main" className="flex flex-1 flex-col">
        <DiscoveryExperience />
      </main>

      {/* Real menu data only; the section renders nothing while the menu is empty. */}
      <HomeServices />

      {/* One short strip: who it is for, what it does, one button. */}
      <section className="border-t border-border/70">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-2 px-4 py-4 text-center sm:flex-row sm:justify-between sm:gap-4 sm:px-6 sm:text-left lg:px-8">
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              <T k="discovery.forBarbersTitle" />
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              <T k="discovery.forBarbersBody" />
            </p>
          </div>
          <Link
            href="/become-barber"
            className={cn(buttonVariants({ size: "sm" }), "shrink-0 rounded-full")}
          >
            <Scissors className="size-3.5" aria-hidden />
            <T k="discovery.forBarbersCta" />
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
