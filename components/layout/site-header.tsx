import { Logo } from "@/components/brand/logo";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { SiteNav } from "@/components/layout/site-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur-2xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        <Logo showName />
        <SiteNav />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
