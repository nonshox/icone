"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { T } from "@/components/i18n/t";
import { cn } from "@/lib/utils";

const items = [
  { href: "/barber", label: "nav.workspace", exact: true },
  { href: "/barber/bookings", label: "nav.bookings" },
  { href: "/barber/services", label: "nav.services" },
  { href: "/barber/clients", label: "work.customers.title" },
  { href: "/barber/settings", label: "nav.settings" },
] as const;

export function BarberNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace" className="-mx-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex min-w-max items-center gap-1 px-1">
        {items.map((item) => {
          const exact = "exact" in item && item.exact;
          const active = exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition-colors",
                active ? "bg-muted text-foreground font-medium" : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
              )}
            >
              <T k={item.label} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
