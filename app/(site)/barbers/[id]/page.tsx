import { notFound, permanentRedirect } from "next/navigation";

import {
  resolvePublicProfile,
  resolvePublicProfileById,
} from "@/lib/domain/public-profile";

/**
 * Legacy profile URL. The canonical public profile lives at `/b/<slug>`, so
 * this route resolves the old document id (or a slug that older share links
 * mistakenly put here) and permanently redirects.
 */
export default async function LegacyBarberProfile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = (await resolvePublicProfileById(id)) ?? (await resolvePublicProfile(id));
  if (!profile) notFound();
  permanentRedirect(profile.canonical);
}
