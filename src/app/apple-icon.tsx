import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#F5F2EA" }}>
        <svg width="132" height="132" viewBox="0 0 28 28"><path d="M14 2l10.4 6v12L14 26 3.6 20V8z" fill="#E2A91B" /><circle cx="14" cy="14" r="4.5" fill="#1B231E" /></svg>
      </div>
    ),
    size,
  );
}
