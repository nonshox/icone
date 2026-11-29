import { redirectWithQuery, type RouteParams } from "@/lib/redirect";

/** Moved to `/barber/settings`; preserves every deep-link query parameter. */
export default async function RedirectPage({
  searchParams,
}: {
  searchParams: Promise<RouteParams>;
}) {
  redirectWithQuery("/barber/settings", await searchParams);
}
