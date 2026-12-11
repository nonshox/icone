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
    const primary: NavItem[] = [
      { key: "dashboard", href: "/admin", labelKey: "admin.nav.dashboard", exact: true },
      { key: "users", href: "/admin/users", labelKey: "admin.nav.users" },
      { key: "barbers", href: "/admin/barbers", labelKey: "admin.nav.barbers" },
      { key: "schedule", href: "/admin/schedule", labelKey: "admin.nav.schedule" },
      { key: "appointments", href: "/admin/appointments", labelKey: "admin.nav.appointments" },
      { key: "support", href: "/admin/support", labelKey: "admin.nav.support" },
      { key: "settings", href: "/admin/settings", labelKey: "admin.nav.settings" },
    ];
    const byKey = new Map(primary.map((item) => [item.key, item]));
    return {
      primary,
      mobile: ["dashboard", "appointments", "barbers"].map((key) => byKey.get(key)!),
      more: ["users", "schedule", "support", "settings"].map((key) => byKey.get(key)!),
    };
  }

  if (input.mode === "barber" && input.workspace) {
    const base = workspaceHref();
    const primary: NavItem[] = [
      { key: "overview", href: base, labelKey: "workspace.nav.overview", exact: true },
      { key: "portfolio", href: `${base}/portfolio`, labelKey: "workspace.nav.portfolio" },
    ];
    return { primary, mobile: primary, more: [] };
  }

  return {
    primary: [
      { key: "book", href: "/book", labelKey: "nav.book" },
      { key: "visits", href: "/bookings", labelKey: "nav.myVisits" },
    ],
    mobile: [
      { key: "book", href: "/book", labelKey: "nav.book" },
      { key: "visits", href: "/bookings", labelKey: "nav.myVisits" },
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
