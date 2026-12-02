import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#F5F2EA" }}>
        <svg width="132" height="132" viewBox="0 0 28 28"><ellipse cx="8.6" cy="8.2" rx="4.6" ry="2.7" transform="rotate(-32 8.6 8.2)" fill="#C98F0A" fillOpacity=".28" stroke="#C98F0A" strokeWidth="1.1" /><ellipse cx="19.4" cy="8.2" rx="4.6" ry="2.7" transform="rotate(32 19.4 8.2)" fill="#C98F0A" fillOpacity=".28" stroke="#C98F0A" strokeWidth="1.1" /><circle cx="14" cy="6.4" r="2.5" fill="#C98F0A" /><path d="M14 10.2l6.2 3.6v7.2L14 24.6l-6.2-3.6v-7.2z" fill="none" stroke="#C98F0A" strokeWidth="2" strokeLinejoin="round" /><path d="M9.4 16.4h9.2M9.4 19.6h9.2" stroke="#C98F0A" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </div>
    ),
    size,
  );
}
