/**
 * Client/server-safe workspace URL, context and preference helpers.
 *
 * Private workspace navigation uses one stable path (`/workspace/...`). The
 * active workspace comes from a saved preference, never from the URL and never
 * from a client-supplied id; `getActor()` validates it against the account's
 * own workspaces. Legacy `/workspace/<slug>` URLs are recognized here so the
 * proxy can redirect them while preserving the tab.
 */

export const WORKSPACE_COOKIE = "icone_workspace";
export const CONTEXT_COOKIE = "icone_context";
export const PREFERENCE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Reserved private workspace first segments. A workspace slug equal to one is
 * ambiguous. `profile` is retired as a page but stays reserved so old URLs 404
 * instead of resolving as a workspace slug.
 */
export const WORKSPACE_TABS = [
  "analytics",
  "appointments",
  "schedule",
  "services",
  "customers",
  "profile",
  "portfolio",
  "settings",
] as const;

export type WorkspaceLike = {
  id: string;
  slug?: string;
  name?: string;
  state?: string;
};

export type AppContext = "customer" | "barber" | "admin";

export function parseAppContext(value: string | null | undefined): AppContext | null {
  return value === "customer" || value === "barber" || value === "admin" ? value : null;
}

/** The URL key: the public slug, or the document id while a slug is missing. */
export function workspaceKey(workspace: Pick<WorkspaceLike, "id" | "slug">): string {
  return (workspace.slug ?? "").trim() || workspace.id;
}

/** Stable private workspace path. The workspace is a preference, not a segment. */
export function workspaceHref(suffix = ""): string {
  const tail = suffix ? (suffix.startsWith("/") ? suffix : `/${suffix}`) : "";
  return `/workspace${tail}`;
}

/**
 * Resolve the workspace a request should act on.
 * A suspended workspace is never selected for an API action.
 */
export function pickActiveWorkspace<T extends WorkspaceLike>(
  workspaces: T[],
  requested?: string | null,
): T | null {
  const usable = workspaces.filter((workspace) => workspace.state !== "suspended");
  const key = (requested ?? "").trim();
  if (key) {
    const hit = usable.find((workspace) => workspace.slug === key || workspace.id === key);
    if (hit) return hit;
  }
  return usable[0] ?? null;
}

/** Find a workspace by slug or id, including suspended ones (display only). */
export function findWorkspace<T extends WorkspaceLike>(
  workspaces: T[],
  key: string,
): T | undefined {
  const value = key.trim();
  if (!value) return undefined;
  return workspaces.find((workspace) => workspace.slug === value || workspace.id === value);
}

/**
 * Restore a context: the saved one only when it is still authorized, then the
 * product defaults (a barber enters their workspace, an admin their cabin).
 */
export function resolveAppContext(input: {
  saved?: string | null;
  hasWorkspace: boolean;
  admin: boolean;
}): AppContext {
  const saved = parseAppContext(input.saved);
  if (saved === "admin" && input.admin) return "admin";
  if (saved === "barber" && input.hasWorkspace) return "barber";
  if (saved === "customer") return "customer";
  if (input.hasWorkspace) return "barber";
  if (input.admin) return "admin";
  return "customer";
}

export function contextHome(context: AppContext): string {
  if (context === "admin") return "/admin";
  if (context === "barber") return "/workspace";
  return "/account";
}

/** Explicit context owned by a private route, or null on public pages. */
export function contextFromPath(pathname: string): AppContext | null {
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) return "barber";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "admin";
  if (
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/bookings" ||
    pathname.startsWith("/bookings/") ||
    pathname === "/notifications" ||
    pathname.startsWith("/notifications/")
  ) {
    return "customer";
  }
  return null;
}

/**
 * The context the navigation should display.
 *
 * The last selected context wins everywhere, including public pages. Entering
 * a private route updates that preference (proxy), so the route is reflected
 * too; the path is only a fallback while no preference exists. This is display
 * logic only: `getActor()` and the route guards still decide access.
 */
export function effectiveContext(pathname: string, saved?: string | null): AppContext {
  return parseAppContext(saved) ?? contextFromPath(pathname) ?? "customer";
}

/** Durable, HttpOnly preference cookie (not an authentication token). */
export function preferenceCookieOptions() {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: PREFERENCE_MAX_AGE,
  };
}

/**
 * Split private workspace segments into a stable tab path and an optional
 * legacy workspace key. Tab names are reserved and win over a slug.
 */
export function workspaceRoute(segments: string[] = []): { tab: string[]; legacy: string } {
  const [first, ...rest] = segments;
  if (first && !(WORKSPACE_TABS as readonly string[]).includes(first)) {
    return { tab: rest, legacy: first };
  }
  return { tab: segments, legacy: "" };
}

/** Which context the current route belongs to (display only, never auth). */
export function navMode(pathname: string): AppContext {
  return contextFromPath(pathname) ?? "customer";
}
