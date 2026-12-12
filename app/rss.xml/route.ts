import { BLOG_POSTS, blogPostPath } from "@/lib/seo/blog";
import { SITE_URL } from "@/lib/seo/site";

const site = SITE_URL;

/** Minimal XML escaping for feed text. */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * /rss.xml — the published blog as an RSS 2.0 feed.
 *
 * Only `BLOG_POSTS` (published, public) is exported; drafts never reach the
 * feed. Dates are ISO content dates, not request time.
 */
export function GET() {
  const posts = [...BLOG_POSTS].sort((a, b) =>
    (b.updated ?? b.published).localeCompare(a.updated ?? a.published),
  );
  const latest = posts[0]?.updated ?? posts[0]?.published;
  const items = posts
    .map((post) => {
      const url = `${site}${blogPostPath(post.slug)}`;
      return `    <item>
      <title>${escapeXml(post.title.uz)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.published).toUTCString()}</pubDate>
      <description>${escapeXml(post.description.uz)}</description>
      <category>${escapeXml(post.category)}</category>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>icone blog</title>
    <link>${site}/blogs</link>
    <description>Sartarosh tanlash, soch va soqol parvarishi, bron qilish va barber biznesi haqida amaliy maqolalar.</description>
    <language>uz</language>
    <atom:link href="${site}/rss.xml" rel="self" type="application/rss+xml" />
${latest ? `    <lastBuildDate>${new Date(latest).toUTCString()}</lastBuildDate>\n` : ""}${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
