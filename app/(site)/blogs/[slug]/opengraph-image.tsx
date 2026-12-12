import { ImageResponse } from "next/og";

import { getBlogPost, readingMinutes } from "@/lib/seo/blog";

/** Per-article Open Graph image (social shares, not a ranking factor). */
export const alt = "icone blog maqolasi";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0e1116";
const FG = "#f5f5f5";
const MUTED = "#9aa3af";
const ACCENT = "#34d399";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  const title = post?.title.uz ?? "icone blog";
  const minutes = post ? readingMinutes(post, "uz") : 1;
  const short = title.length <= 62;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px",
        background: BG,
        color: FG,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            background: FG,
            color: BG,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "28px",
            fontWeight: 700,
          }}
        >
          i
        </div>
        <div style={{ fontSize: "32px", fontWeight: 700, letterSpacing: "-0.02em" }}>icone</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "980px" }}>
        <div style={{ fontSize: "24px", color: ACCENT, textTransform: "uppercase" }}>
          {post?.category ?? "blog"}
        </div>
        <div
          style={{
            fontSize: short ? "64px" : "52px",
            fontWeight: 700,
            lineHeight: 1.06,
            letterSpacing: "-0.03em",
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: "26px", color: MUTED }}>{`${minutes} daqiqa o‘qish`}</div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          fontSize: "24px",
          color: MUTED,
        }}
      >
        <div
          style={{ width: "10px", height: "10px", borderRadius: "9999px", background: ACCENT }}
        />
        icone.uz · blog
      </div>
    </div>,
    { ...size },
  );
}
