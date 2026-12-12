import {
  BarChart3,
  CalendarClock,
  CalendarDays,
  CircleUserRound,
  Home,
  Images,
  LayoutDashboard,
  LifeBuoy,
  Scissors,
  Settings,
  Store,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";

/** One lucide-style icon: size and accessibility come from the caller. */
export type NavIcon = ComponentType<{
  className?: string;
  strokeWidth?: number;
  "aria-hidden"?: boolean;
}>;

/** Shared navigation iconography, keyed by the stable `NavItem.key`. */
export const NAV_ICONS: Record<string, NavIcon> = {
  home: Home,
  book: Scissors,
  visits: CalendarClock,
  account: CircleUserRound,
  overview: LayoutDashboard,
  analytics: BarChart3,
  appointments: CalendarClock,
  schedule: CalendarDays,
  services: Scissors,
  customers: Users,
  portfolio: Images,
  settings: Settings,
  dashboard: LayoutDashboard,
  users: Users,
  barbers: Store,
  support: LifeBuoy,
};
