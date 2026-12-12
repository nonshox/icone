import { describe, expect, it } from "vitest";

import { pageMetadata, PRIVATE_ROBOTS, routeMetadata } from "@/lib/metadata";
import { barbersInCity, getCitySeo, matchesCity } from "@/lib/seo/cities";
import {
  BLOG_POSTS,
  blogPostPath,
  postsInCategory,
  readingMinutes,
  relatedPosts,
} from "@/lib/seo/blog";
import { breadcrumbSchema, brandSchema, organizationSchema, websiteSchema } from "@/lib/seo/schema";
import { absoluteUrl, SITE_URL } from "@/lib/seo/site";

describe("site URLs", () => {
  it("normalizes paths against one origin", () => {
    expect(SITE_URL.endsWith("/")).toBe(false);
    expect(absoluteUrl("/b/ali")).toBe(`${SITE_URL}/b/ali`);
    expect(absoluteUrl("b/ali")).toBe(`${SITE_URL}/b/ali`);
    expect(absoluteUrl("https://example.com/x")).toBe("https://example.com/x");
  });
});

describe("metadata", () => {
  it("emits one absolute canonical and public robots", () => {
    const meta = pageMetadata({ path: "/book", title: "Bron", description: "Vaqtni tanlang" });
    expect(meta.alternates?.canonical).toBe(`${SITE_URL}/book`);
    expect(meta.robots).toMatchObject({ index: true, follow: true });
    expect(meta.openGraph?.url).toBe(`${SITE_URL}/book`);
  });

  it("never emits hreflang for a single shared URL", () => {
    const meta = pageMetadata({ path: "/services", title: "Xizmatlar", description: "..." });
    expect(meta.alternates).not.toHaveProperty("languages");
  });

  it("does not double the brand on already-branded titles", () => {
    const meta = pageMetadata({
      path: "/blogs",
      title: "Blog | icone",
      description: "...",
    });
    expect(meta.title).toEqual({ absolute: "Blog | icone" });
    const plain = pageMetadata({ path: "/help", title: "Yordam", description: "..." });
    expect(plain.title).toBe("Yordam");
  });

  it("marks private routes noindex and hides social previews", () => {
    const meta = routeMetadata({
      path: "/admin",
      titleKey: "admin.dashboard.title",
      descriptionKey: "admin.dashboard.description",
      private: true,
    });
    expect(meta.robots).toEqual(PRIVATE_ROBOTS);
    expect(meta.openGraph).toBeUndefined();
    expect(meta.twitter).toBeUndefined();
  });
});

describe("structured data", () => {
  it("describes icone as an organization without inventing an address", () => {
    const org = organizationSchema();
    expect(org["@type"]).toBe("Organization");
    expect(JSON.stringify(org)).not.toContain("PostalAddress");
    expect(org["@id"]).toBe(`${SITE_URL}/#organization`);
    // Common typed spellings resolve to the same entity, not new pages.
    expect(org.alternateName).toEqual(
      expect.arrayContaining(["icon", "ikon", "иконе", "icone.uz"]),
    );
  });

  it("points the website search action at the real /book?q=", () => {
    const site = websiteSchema();
    expect(JSON.stringify(site)).toContain("/book?q={search_term_string}");
  });

  it("publishes one brand node with the typed variants", () => {
    const brand = brandSchema();
    expect(brand["@type"]).toBe("Brand");
    expect(brand["@id"]).toBe(`${SITE_URL}/#brand`);
    expect(brand.alternateName).toEqual(expect.arrayContaining(["icon", "ikon", "иконе"]));
  });

  it("numbers breadcrumbs from the home crumb", () => {
    const crumbs = breadcrumbSchema([{ name: "Blog", path: "/blogs" }]);
    const items = crumbs.itemListElement as Array<Record<string, unknown>>;
    expect(items.map((item) => item.position)).toEqual([1, 2]);
    expect(items[0].item).toBe(`${SITE_URL}/`);
    expect(items[1].item).toBe(`${SITE_URL}/blogs`);
  });
});

describe("city landing pages", () => {
  const tashkent = getCitySeo("toshkent")!;

  it("matches any supported spelling of a city", () => {
    expect(matchesCity(tashkent, "Tashkent")).toBe(true);
    expect(matchesCity(tashkent, "Toshkent shahri")).toBe(true);
    expect(matchesCity(tashkent, "Ташкент")).toBe(true);
    expect(matchesCity(tashkent, "Samarqand")).toBe(false);
  });

  it("only groups professionals that really belong to the city", () => {
    const grouped = barbersInCity(tashkent, [
      { city: "Tashkent", region: "Toshkent shahri" },
      { city: "Samarqand", region: "Samarqand viloyati" },
    ]);
    expect(grouped).toHaveLength(1);
  });
});

describe("blog registry", () => {
  it("ships only published articles", () => {
    expect(BLOG_POSTS.length).toBeGreaterThan(0);
    expect(BLOG_POSTS.every((post) => post.status === "published")).toBe(true);
  });

  it("uses canonical /blogs paths", () => {
    expect(blogPostPath("abc")).toBe("/blogs/abc");
  });

  it("computes reading time and related posts per article", () => {
    for (const post of BLOG_POSTS) {
      expect(readingMinutes(post, "uz")).toBeGreaterThanOrEqual(1);
      const related = relatedPosts(post);
      expect(related.length).toBeLessThanOrEqual(2);
      expect(related.some((item) => item.slug === post.slug)).toBe(false);
    }
  });

  it("filters by editorial pillar", () => {
    const local = postsInCategory("local");
    expect(local.every((post) => post.category === "local")).toBe(true);
    expect(postsInCategory("business")).toEqual([]);
  });
});
