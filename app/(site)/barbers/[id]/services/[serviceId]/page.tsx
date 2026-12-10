import { notFound, permanentRedirect } from "next/navigation";

import { resolvePublicProfileById } from "@/lib/domain/public-profile";
import { publicServiceHref } from "@/lib/navigation";

/** Legacy service URL; the canonical page is `/b/<slug>/services/<id>`. */
export default async function LegacyBarberService({
  params,
}: {
  params: Promise<{ id: string; serviceId: string }>;
}) {
  const { id, serviceId } = await params;
  const profile = await resolvePublicProfileById(id);
  if (!profile) notFound();
  permanentRedirect(publicServiceHref(profile.barber, serviceId));
}
