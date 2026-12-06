/** Shared helpers for AI-SEO (GEO/LLMO) machine-readable indexes. */
import { PUBLIC_SERVICES } from "@/lib/seo/services";

export async function publicServicesLine(site: string): Promise<string> {
  try {
    return PUBLIC_SERVICES.map(
      (service) => `- [${service.slug}](${site}/services/${service.slug})`,
    ).join("\n");
  } catch {
    return PUBLIC_SERVICES.map((service) => `- ${service.slug}`).join("\n");
  }
}
