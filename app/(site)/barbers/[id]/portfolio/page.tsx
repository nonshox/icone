import { notFound, permanentRedirect } from "next/navigation";

import { resolvePublicProfileById } from "@/lib/domain/public-profile";
import { publicPortfolioHref } from "@/lib/navigation";

/** Legacy portfolio URL; the canonical page is `/b/<slug>/portfolio`. */
export default async function LegacyBarberPortfolio({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await resolvePublicProfileById(id);
  if (!profile) notFound();
  permanentRedirect(publicPortfolioHref(profile.barber));
}
