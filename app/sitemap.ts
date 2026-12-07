import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_APP_URL ?? "https://icone.uz";

type Frequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;

function route(path: string, changeFrequency: Frequency, priority: number): MetadataRoute.Sitemap[number] {
  return {
    url: `${site}${path}`,
    lastModified: new Date(),
    changeFrequency,
    priority,
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    route("/", "daily", 1),
    route("/brand", "monthly", 0.7),
    route("/features", "weekly", 0.8),
    route("/features/online-booking", "monthly", 0.7),
    route("/features/for-barbers", "monthly", 0.7),
    route("/features/multi-language", "monthly", 0.7),
    route("/for-barbers", "monthly", 0.8),
    route("/for-barbers/increase-income", "monthly", 0.7),
    route("/cities", "weekly", 0.8),
    route("/book", "daily", 0.9),
    route("/barbers", "daily", 0.9),
    route("/services", "weekly", 0.8),
    route("/services/erkaklar-soch-turmagi", "weekly", 0.8),
    route("/services/fade-soch-turmagi", "weekly", 0.8),
    route("/services/soqol-parvarishi", "weekly", 0.8),
    route("/services/soch-soqol-kompleksi", "weekly", 0.8),
    route("/services/klassik-soch-turmagi", "weekly", 0.8),
    route("/services/soch-turmaklash", "weekly", 0.8),
    route("/services/boshni-qirib-olish", "weekly", 0.8),
    route("/services/boshni-qirib-olish", "weekly", 0.8),
    route("/about", "monthly", 0.7),
    route("/blogs", "weekly", 0.7),
    route("/become-barber", "monthly", 0.7),
    route("/help", "monthly", 0.6),
    route("/support", "monthly", 0.5),
    route("/legal", "yearly", 0.3),
    route("/legal/terms", "yearly", 0.3),
    route("/legal/privacy", "yearly", 0.3),
  ];

  // Blog posts + city pages
  try {
    const { BLOG_POSTS } = await import("@/lib/seo/blog");
    const { CITY_SEOS } = await import("@/lib/seo/cities");
    const blogRoutes = BLOG_POSTS.map((post) => ({
      url: `${site}/blogs/${encodeURIComponent(post.slug)}`,
      lastModified: new Date(post.published),
      changeFrequency: "monthly" as Frequency,
      priority: 0.7,
    }));
    const cityRoutes = CITY_SEOS.map((city) => ({
      url: `${site}/cities/${encodeURIComponent(city.slug)}`,
      lastModified: new Date(),
      changeFrequency: "monthly" as Frequency,
      priority: 0.8,
    }));
    return [...staticRoutes, ...blogRoutes, ...cityRoutes, ...(await barberRoutes())];
  } catch {
    return [...staticRoutes, ...(await barberRoutes())];
  }
}

async function barberRoutes(): Promise<MetadataRoute.Sitemap> {
  try {
    const { listBarbers } = await import("@/lib/domain/professional");
    const { servicesFor } = await import("@/lib/domain/catalog");
    const { publicPortfolio } = await import("@/lib/domain/portfolio");
    const barbers = await listBarbers([], 500);
    const base = barbers.map((barber) =>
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
    return [...base, ...detailRoutes.flat()];
  } catch {
    return [];
  }
}



