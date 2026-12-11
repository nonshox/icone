import { ImageResponse } from "next/og";

import { metaText } from "@/lib/metadata";

/** 1200×630 Open Graph image for every route (Next.js `opengraph-image` convention). */
export const alt = metaText("meta.site.title");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0e1116";
const FG = "#f5f5f5";
const MUTED = "#9aa3af";
const ACCENT = "#34d399";

export default function OpengraphImage() {
  const title = metaText("meta.site.title");
  const description = metaText("meta.site.description");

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
        <div style={{ fontSize: "34px", fontWeight: 700, letterSpacing: "-0.02em" }}>icone</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "900px" }}>
        <div
          style={{ fontSize: "68px", fontWeight: 700, lineHeight: 1.05, letterSpacing: "-0.03em" }}
        >
          {title}
        </div>
        <div style={{ fontSize: "30px", color: MUTED, lineHeight: 1.3 }}>{description}</div>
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
        Toshkent · sartarosh bron qilish · icone.uz
      </div>
    </div>,
    { ...size },
  );
}
