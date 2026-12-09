import { ImageResponse } from "next/og";

export const alt = "Kova — Reproductor de música local offline-first";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 40,
          backgroundColor: "#0B0A0B",
          color: "#F5F3F0",
          fontFamily: "Georgia, serif",
        }}
      >
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
            borderRadius: 32,
            backgroundColor: "#141213",
            border: "1px solid rgba(245, 243, 240, 0.09)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div
              style={{
                width: 84,
                height: 84,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 22,
                backgroundColor: "#0B0A0B",
                border: "1px solid rgba(245, 243, 240, 0.09)",
              }}
            >
              <svg width="46" height="46" viewBox="0 0 24 24" fill="none">
                <path
                  d="M7.5 6.5V17.5M16.5 6.5L11 12L16.5 17.5"
                  stroke="#E85D4A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 18px",
                borderRadius: 14,
                backgroundColor: "#1C191A",
                border: "1px solid rgba(245, 243, 240, 0.09)",
                fontSize: 18,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#C2BCB9",
                fontFamily: "sans-serif",
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 9999,
                  backgroundColor: "#E85D4A",
                }}
              />
              <span>PWA · 100 % LOCAL</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div
              style={{
                width: 72,
                height: 4,
                borderRadius: 9999,
                backgroundColor: "#E85D4A",
              }}
            />
            <div
              style={{
                display: "flex",
                fontSize: 112,
                fontWeight: 400,
                lineHeight: 1,
                letterSpacing: "-0.02em",
                color: "#F5F3F0",
              }}
            >
              Kova
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 32,
                lineHeight: 1.35,
                color: "#C2BCB9",
                fontFamily: "sans-serif",
              }}
            >
              Reproductor de música local offline-first
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: 24,
              borderTop: "1px solid rgba(245, 243, 240, 0.09)",
              fontSize: 20,
              color: "#C2BCB9",
              fontFamily: "monospace",
            }}
          >
            <span>Sin servidores · Sin anuncios · Sin rastreo</span>
            <span style={{ color: "#E85D4A" }}>kova-player.vercel.app</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
