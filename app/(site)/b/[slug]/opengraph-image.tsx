import { ImageResponse } from "next/og";

import { imageUrl } from "@/lib/client/files";
import { resolvePublicProfile } from "@/lib/domain/public-profile";

/** Per-barber dynamic Open Graph image. */
export const alt = "sartarosh · icone";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0e1116";
const FG = "#f5f5f5";
const MUTED = "#9aa3af";
const ACCENT = "#34d399";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const barber = (await resolvePublicProfile(slug).catch(() => null))?.barber ?? null;

  const name = barber?.name?.trim() || "icone";
  const place = [barber?.district, barber?.city].filter(Boolean).join(", ") || "Toshkent";
  const photo = barber ? imageUrl(barber.photo) : "";
  const subtitle = barber?.title?.trim() || barber?.skills || "sartarosh";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: BG,
        color: FG,
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          flex: 1,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            fontSize: "28px",
            fontWeight: 700,
          }}
        >
          <div
            style={{ width: "14px", height: "14px", borderRadius: "9999px", background: ACCENT }}
          />
          icone
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "760px" }}>
          <div
            style={{
              fontSize: "72px",
              fontWeight: 700,
              lineHeight: 1.02,
              letterSpacing: "-0.03em",
            }}
          >
            {name}
          </div>
          <div style={{ fontSize: "32px", color: MUTED }}>{subtitle}</div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: "26px",
              color: MUTED,
            }}
          >
            📍 {place}
          </div>
        </div>

        <div style={{ fontSize: "24px", color: MUTED }}>Bron qilish · icone.uz</div>
      </div>

      {photo ? (
        <div
          style={{ display: "flex", width: "380px", height: "100%", padding: "72px 72px 72px 0" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              borderRadius: "28px",
              border: `1px solid ${MUTED}`,
            }}
          />
        </div>
      ) : null}
    </div>,
    { ...size },
  );
}
