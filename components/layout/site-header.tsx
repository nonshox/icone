import { Logo } from "@/components/brand/logo";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { SiteNav } from "@/components/layout/site-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 glass-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <Logo showName />
        <SiteNav />
        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <NotificationMenu />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
