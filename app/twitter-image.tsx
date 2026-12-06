import { ImageResponse } from "next/og";

import { metaText } from "@/lib/metadata";

/** Twitter/X card image (1200×630). */
export const alt = metaText("meta.site.title");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0e1116";
const FG = "#f5f5f5";
const MUTED = "#9aa3af";

export default function TwitterImage() {
  const title = metaText("meta.site.title");
  const description = metaText("meta.site.description");

  return new ImageResponse(
    (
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
        <div style={{ fontSize: "34px", fontWeight: 700, letterSpacing: "-0.02em" }}>icone</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "900px" }}>
          <div style={{ fontSize: "62px", fontWeight: 700, lineHeight: 1.05, letterSpacing: "-0.03em" }}>
            {title}
          </div>
          <div style={{ fontSize: "28px", color: MUTED, lineHeight: 1.3 }}>{description}</div>
        </div>
        <div style={{ fontSize: "24px", color: MUTED }}>icone.uz</div>
      </div>
    ),
    { ...size },
  );
}
