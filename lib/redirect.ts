import { redirect, RedirectType } from "next/navigation";

export type RouteParams = Record<string, string | string[] | undefined>;

/**
 * Thin compatibility routes forward their query string to the canonical page.
 * `RedirectType.replace` keeps browser history clean for moved barber screens.
 */
export function redirectWithQuery(to: string, params: RouteParams): never {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") next.set(key, value);
    else if (Array.isArray(value)) value.forEach((item) => next.append(key, item));
  }
  const query = next.toString();
  redirect(query ? `${to}?${query}` : to, RedirectType.replace);
}
