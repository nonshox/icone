import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

type Frequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

function route(path: string, changeFrequency: Frequency, priority: number): MetadataRoute.Sitemap[number] {
  return {
    url: `${site}${path}`,
    lastModified: new Date("2026-12-06"),
    changeFrequency,
    priority,
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    route("/", "daily", 1),
    route("/book", "daily", 0.9),
    route("/services", "weekly", 0.8),
    route("/services/haircut", "weekly", 0.8),
    route("/services/beard-trim", "weekly", 0.8),
    route("/services/hair-and-beard", "weekly", 0.8),
    route("/services/kids-haircut", "weekly", 0.8),
    route("/services/styling", "weekly", 0.8),
    route("/about", "monthly", 0.7),
    route("/blogs", "weekly", 0.7),
    route("/blogs/how-to-choose-barber-in-tashkent", "monthly", 0.7),
    route("/blogs/how-to-book-barber-online-in-tashkent", "monthly", 0.7),
    route("/blogs/barber-visit-tips-tashkent", "monthly", 0.7),
    route("/become-barber", "monthly", 0.7),
    route("/help", "monthly", 0.6),
    route("/support", "monthly", 0.5),
    route("/legal/terms", "yearly", 0.3),
    route("/legal/privacy", "yearly", 0.3),
  ];

  try {
    const { listBarbers } = await import("@/lib/domain/professional");
    const { servicesFor } = await import("@/lib/domain/catalog");
    const { publicPortfolio } = await import("@/lib/domain/portfolio");
    const barbers = await listBarbers([], 500);
    const barberRoutes = barbers.map((barber) =>
      route(`/barbers/${encodeURIComponent(barber.id)}`, "weekly", 0.8),
    );
    const detailRoutes = await Promise.all(
      barbers.map(async (barber) => {
        const id = encodeURIComponent(barber.id);
        const [services, portfolio] = await Promise.all([
          servicesFor(barber.id).catch(() => []),
          publicPortfolio(barber.id).catch(() => []),
        ]);
        const serviceRoutes = services.map((service) =>
          route(`/barbers/${id}/services/${encodeURIComponent(service.id)}`, "weekly", 0.7),
        );
        const portfolioRoutes = portfolio.length
          ? [route(`/barbers/${id}/portfolio`, "weekly", 0.7)]
          : [];
        return [...serviceRoutes, ...portfolioRoutes];
      }),
    );
    return [...staticRoutes, ...barberRoutes, ...detailRoutes.flat()];
  } catch {
    return staticRoutes;
  }
}
