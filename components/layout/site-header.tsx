import { Logo } from "@/components/brand/logo";
import { SiteMenu, ThemeControl } from "@/components/layout/site-menu";

export function SiteHeader() {
  return (
    <header className="glass-blur sticky top-0 z-40 w-full border-b border-border/80">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        <Logo showName />
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <ThemeControl />
          <SiteMenu />
        </div>
      </div>
    </header>
  );
}
