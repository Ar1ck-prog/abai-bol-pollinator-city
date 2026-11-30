import { ImageResponse } from "next/og";
import { getSummary } from "@/lib/data.server";
import { OG, OgFrame, OgMonths, ogFonts } from "@/lib/og";
import { SEASON } from "@/lib/species";

export const alt = "Pollinator City: город зелёный, но голодный для пчёл. Карта корма для опылителей в центре Алматы";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const s = getSummary();
  const on = SEASON.filter((m) => !s.gapMonths.includes(m));
  return new ImageResponse(
    (
      <OgFrame footer="Карта корма для опылителей · центр Алматы">
        <div style={{ display: "flex", fontFamily: "Unbounded", fontSize: 72, lineHeight: 1.05, maxWidth: 980 }}>Город зелёный, но голодный для пчёл</div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 30, color: OG.muted }}>
          {`Полезны пчёлам ${s.usefulShare}% из ${s.trees.toLocaleString("ru-RU")} деревьев. Связность в сентябре: ${s.reachBefore}% → ${s.reachAfter}% после ${s.recs.length} посадок.`}
        </div>
        <div style={{ display: "flex", marginTop: 32 }}><OgMonths on={on} gaps={s.gapMonths} /></div>
      </OgFrame>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
