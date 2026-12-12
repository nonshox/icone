import type { MetadataRoute } from "next";

import { imageUrl } from "@/lib/client/files";
import { publicPortfolioHref, publicProfileHref, publicServiceHref } from "@/lib/navigation";
import { SITE_URL } from "@/lib/seo/site";

const site = SITE_URL;

type Frequency = NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
type Entry = MetadataRoute.Sitemap[number];

/**
 * Sitemap policy
 * --------------
 * Only canonical, indexable URLs belong here. Private surfaces, noindex pages,
 * legacy redirect shims and entries without real content are excluded.
 *
 * `lastModified` is omitted unless the route has a real content date (blog
 * posts). Stamping `new Date()` on every request teaches crawlers that lastmod
 * is noise, which devalues the one signal it could carry.
 */
function route(path: string, changeFrequency: Frequency, priority: number): Entry {
  return { url: `${site}${path}`, changeFrequency, priority };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const barbers = await publicBarbers();
  const barberEntries = await barberRoutes(barbers);
  const cities = await cityRoutes(barbers);
  const content = await contentRoutes();

  const staticRoutes: MetadataRoute.Sitemap = [
    route("/", "daily", 1),
    route("/book", "daily", 0.9),
    route("/barbers", "daily", 0.9),
    route("/services", "weekly", 0.8),
    route("/cities", "weekly", 0.8),
    route("/features", "weekly", 0.8),
    route("/features/online-booking", "monthly", 0.7),
    route("/features/for-barbers", "monthly", 0.7),
    route("/features/multi-language", "monthly", 0.7),
    route("/for-barbers", "monthly", 0.8),
    route("/for-barbers/increase-income", "monthly", 0.7),
    route("/become-barber", "monthly", 0.7),
    route("/about", "monthly", 0.7),
    route("/brand", "monthly", 0.6),
    route("/sitemap", "monthly", 0.4),
    route("/help", "monthly", 0.6),
    route("/support", "monthly", 0.5),
    route("/legal", "yearly", 0.3),
    route("/legal/terms", "yearly", 0.3),
    route("/legal/privacy", "yearly", 0.3),
  ];

  return [...staticRoutes, ...content, ...cities, ...barberEntries];
}

/** All publicly bookable barbers with a canonical slug. */
async function publicBarbers() {
  try {
    const { listBarbers } = await import("@/lib/domain/professional");
    const barbers = await listBarbers([], 500);
    return barbers.filter((barber) => barber.slug);
  } catch {
    return [];
  }
}

/** Published articles and the static service landing pages. */
async function contentRoutes(): Promise<MetadataRoute.Sitemap> {
  try {
    const { BLOG_POSTS, BLOG_CATEGORIES, postsInCategory } = await import("@/lib/seo/blog");
    const { PUBLIC_SERVICES } = await import("@/lib/seo/services");

    const blogRoutes = BLOG_POSTS.map((post) => ({
      ...route(`/blogs/${encodeURIComponent(post.slug)}`, "monthly", 0.7),
      lastModified: post.updated ?? post.published,
    }));
    const categoryRoutes = BLOG_CATEGORIES.flatMap((category) =>
      postsInCategory(category.slug).length >= 2
        ? [route(`/blogs/category/${encodeURIComponent(category.slug)}`, "monthly", 0.6)]
        : [],
    );
    const serviceRoutes = PUBLIC_SERVICES.map((service) => ({
      ...route(`/services/${encodeURIComponent(service.slug)}`, "monthly", 0.7),
      images: [`${site}${service.image}`],
    }));

    return [route("/blogs", "weekly", 0.7), ...blogRoutes, ...categoryRoutes, ...serviceRoutes];
  } catch {
    return [];
  }
}

/**
 * City landing pages are only listed when at least one real professional
 * matches the city. The city page applies the same rule for its robots tag,
 * so the sitemap can never advertise a noindex page.
 */
async function cityRoutes(
  barbers: Awaited<ReturnType<typeof publicBarbers>>,
): Promise<MetadataRoute.Sitemap> {
  try {
    const { CITY_SEOS, barbersInCity } = await import("@/lib/seo/cities");
    return CITY_SEOS.flatMap((city) =>
      barbersInCity(city, barbers).length > 0
        ? [route(`/cities/${encodeURIComponent(city.slug)}`, "monthly", 0.8)]
        : [],
    );
  } catch {
    return [];
  }
}

async function barberRoutes(
  barbers: Awaited<ReturnType<typeof publicBarbers>>,
): Promise<MetadataRoute.Sitemap> {
  try {
    const [{ servicesForMany }, { publicPortfolioForMany }] = await Promise.all([
      import("@/lib/domain/catalog"),
      import("@/lib/domain/portfolio"),
    ]);
    const ids = barbers.map((barber) => barber.id);
    // Two chunked reads for every barber instead of two per barber.
    const [services, portfolios] = await Promise.all([
      servicesForMany(ids),
      publicPortfolioForMany(ids),
    ]);

    const base = barbers.map((barber) => {
      const entry = route(publicProfileHref(barber), "weekly", 0.8);
      const photo = imageUrl(barber.photo);
      return photo ? { ...entry, images: [photo] } : entry;
    });
    const detailRoutes = barbers.map((barber) => {
      const serviceRoutes = (services.get(barber.id) ?? []).map((service) =>
        route(publicServiceHref(barber, service.id), "weekly", 0.7),
      );
      const portfolio = portfolios.get(barber.id) ?? [];
      const portfolioImages = portfolio
        .map((item) => imageUrl(item.fileId || item.url))
        .filter(Boolean)
        .slice(0, 100);
      const portfolioRoutes = portfolio.length
        ? [
            {
              ...route(publicPortfolioHref(barber), "weekly", 0.7),
              ...(portfolioImages.length ? { images: portfolioImages } : {}),
            },
          ]
        : [];
      return [...serviceRoutes, ...portfolioRoutes];
    });
    return [...base, ...detailRoutes.flat()];
  } catch {
    return [];
  }
}
