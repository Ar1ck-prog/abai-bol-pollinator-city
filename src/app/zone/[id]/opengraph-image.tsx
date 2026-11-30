import { ImageResponse } from "next/og";
import { getSummary } from "@/lib/data.server";
import { OG, OgFrame, OgMonths, ogFonts } from "@/lib/og";
import { PLANT_BY_ID, monthsText, plural } from "@/lib/species";

export const alt = "Зона посадки медоносов на карте Pollinator City";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return getSummary().recs.map((r) => ({ id: String(r.index) }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getSummary().recs.find((x) => x.index === Number(id));
  const fonts = await ogFonts();
  if (!r) return new ImageResponse(<OgFrame footer="Pollinator City"><div style={{ display: "flex", fontSize: 48 }}>Зона не найдена</div></OgFrame>, { ...size, fonts });
  return new ImageResponse(
    (
      <OgFrame footer={`Зона ${r.index} из ${getSummary().recs.length} · центр Алматы`}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", width: 76, height: 76, borderRadius: 38, border: `5px solid ${OG.violet}`, background: OG.violetSoft, color: OG.violet, alignItems: "center", justifyContent: "center", fontSize: 36, fontWeight: 600 }}>{r.index}</div>
          <div style={{ display: "flex", fontSize: 30, color: OG.muted }}>{r.hungry ? "Зелёная, но голодная зона" : "Точка посадки медоносов"}</div>
        </div>
        <div style={{ display: "flex", marginTop: 20, fontFamily: "Unbounded", fontSize: 56, lineHeight: 1.08, maxWidth: 1040 }}>{r.short}</div>
        <div style={{ display: "flex", marginTop: 22, fontSize: 32 }}>{`Посадить: ${r.plants.map((p) => PLANT_BY_ID[p]?.name).join(", ")}`}</div>
        <div style={{ display: "flex", marginTop: 10, fontSize: 28, color: OG.fed, fontWeight: 600 }}>{`Закроет ${r.closed.length} ${plural(r.closed.length, ["пустой месяц", "пустых месяца", "пустых месяцев"])}: ${monthsText(r.closed)}`}</div>
        <div style={{ display: "flex", marginTop: 28 }}><OgMonths on={r.closed} gaps={r.gaps} /></div>
      </OgFrame>
    ),
    { ...size, fonts },
  );
}
