import {
  pickActiveWorkspace,
  workspaceHref,
  type AppContext,
  type WorkspaceLike,
} from "./workspace";

/**
 * One source of truth for what navigation a context shows.
 *
 * Contexts come from server-authorized account facts (owned workspaces, admin
 * capability), never from a client-supplied role. The saved context decides
 * what the navbar shows on public pages; a private route overrides it.
 *
 * `primary` is the desktop navbar, `mobile` the bottom bar and `more` the
 * secondary sheet behind the mobile "More" action.
 */

export type NavContext = AppContext;

export type NavItem = {
  key: string;
  href?: string;
  labelKey: string;
  exact?: boolean;
  /** A trigger menu instead of a direct link. */
  children?: NavItem[];
};

export type NavSet = {
  primary: NavItem[];
  mobile: NavItem[];
  more: NavItem[];
};

export type ContextWorkspace = WorkspaceLike & {
  name?: string;
  state?: string;
};

/** Customer is always available; barber and admin need a real capability. */
export function authorizedContexts(input: {
  workspaces?: ContextWorkspace[];
  admin?: boolean;
}): NavContext[] {
  const contexts: NavContext[] = ["customer"];
  if ((input.workspaces ?? []).some((workspace) => workspace.state !== "suspended")) {
    contexts.push("barber");
  }
  if (input.admin) contexts.push("admin");
  return contexts;
}

export function navigationFor(input: {
  mode: NavContext;
  workspace?: ContextWorkspace | null;
}): NavSet {
  if (input.mode === "admin") {
    const items = {
      dashboard: { key: "dashboard", href: "/admin", labelKey: "admin.nav.dashboard", exact: true },
      users: { key: "users", href: "/admin/users", labelKey: "admin.nav.users" },
      barbers: { key: "barbers", href: "/admin/barbers", labelKey: "admin.nav.barbers" },
      schedule: { key: "schedule", href: "/admin/schedule", labelKey: "admin.nav.schedule" },
      appointments: {
        key: "appointments",
        href: "/admin/appointments",
        labelKey: "admin.nav.appointments",
      },
      services: { key: "services", href: "/admin/services", labelKey: "admin.nav.services" },
      reviews: { key: "reviews", href: "/admin/reviews", labelKey: "admin.nav.reviews" },
    } satisfies Record<string, NavItem>;

    const manage: NavItem = {
      key: "manage",
      labelKey: "workspace.nav.manage",
      children: [items.schedule, items.services, items.reviews],
    };

    return {
      primary: [items.dashboard, items.users, items.barbers, items.appointments, manage],
      mobile: [items.dashboard, items.appointments, items.barbers],
      more: [items.users, items.schedule, items.services, items.reviews],
    };
  }

  if (input.mode === "barber" && input.workspace) {
    const base = workspaceHref();
    const primary: NavItem[] = [
      { key: "overview", href: base, labelKey: "workspace.nav.overview", exact: true },
      { key: "analytics", href: `${base}/analytics`, labelKey: "workspace.nav.analytics" },
      { key: "portfolio", href: `${base}/portfolio`, labelKey: "workspace.nav.portfolio" },
    ];
    return { primary, mobile: primary, more: [] };
  }

  return {
    primary: [
      { key: "book", href: "/book", labelKey: "nav.book" },
      { key: "visits", href: "/bookings", labelKey: "nav.myVisits" },
    ],
    // Customer tabs mirror an app: discover, book, manage visits, account.
    mobile: [
      { key: "home", href: "/", labelKey: "nav.home", exact: true },
      { key: "book", href: "/book", labelKey: "nav.book" },
      { key: "visits", href: "/bookings", labelKey: "nav.myVisits" },
      { key: "account", href: "/account", labelKey: "nav.account" },
    ],
    more: [],
  };
}

/** The workspace a barber context should open (saved key wins when valid). */
export function contextWorkspace(
  workspaces: ContextWorkspace[],
  requested?: string | null,
): ContextWorkspace | null {
  return pickActiveWorkspace(workspaces, requested);
}

/** True when the item or one of its children matches the current route. */
export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (item.children?.length) {
    return item.children.some((child) => isNavItemActive(pathname, child));
  }
  if (!item.href) return false;
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
