import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { CityMap } from "@/components/city/CityMap";
import { MONTH_SHORT, monthsInText } from "@/lib/species";
import "../home.css";

export const metadata: Metadata = {
  title: "Вся Алматы: где пчёлам нечего есть",
  description: "Карта корма для пчёл по всей Алматы, сетка 200 м: деревья и зелень из OpenStreetMap, виды из подтверждённых наблюдений GBIF. Голодные месяцы по районам.",
  alternates: { canonical: "/city" },
};

interface District { name: string; trees: number; greenHa: number; greenCells: number; verified: number; fedAug: number; hungry: number }
interface Summary { areaKm2: number; trees: number; osmTrees: number; rowTrees: number; greenHa: number; greenCells: number; verified: number; fedByMonth: number[]; gapMonths: number[]; hungryCells: number }

const nf = (n: number) => n.toLocaleString("ru-RU");

export default function CityPage() {
  const c = JSON.parse(readFileSync(path.join(process.cwd(), "public", "data", "city.json"), "utf8")) as { summary: Summary; districts: District[]; built: string };
  const s = c.summary;
  const gapA = Math.min(...s.gapMonths), gapB = Math.max(...s.gapMonths);
  const hungryPct = s.greenCells ? Math.round((s.hungryCells / s.greenCells) * 100) : 0;

  return (
    <div className="hb">
      <section className="hb-sec" style={{ paddingBottom: 48 }}>
        <div className="hb-wrap">
          <p className="hb-pill"><span>Вся Алматы</span><span>{nf(s.areaKm2)} км²</span></p>
          <h1 style={{ fontSize: "clamp(40px, 6vw, 64px)", lineHeight: 1.04, maxWidth: "16ch" }}>Где пчёлам нечего есть во всей Алматы</h1>
          <p className="hb-lead" style={{ color: "var(--muted)" }}>
            Тот же расчёт, что в центре, но на весь город: сетка 200 × 200 м и все деревья из OpenStreetMap. {monthsInText(s.gapMonths).replace(/^./, (x) => x.toUpperCase())} подтверждённого корма нет в {hungryPct} % зелёных ячеек.
          </p>
          <div className="hb-btns hb-btns--left">
            <Link href="/map" className="hb-btn hb-btn--honey">Подробная карта центра</Link>
            <Link href="/how" className="hb-btn hb-btn--ghost">Как считаем</Link>
          </div>
        </div>
      </section>

      <section className="hb-sec" style={{ paddingTop: 0 }}>
        <div className="hb-wrap">
          <div className="hb-cards" style={{ marginTop: 0, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <div className="hb-card"><span className="hb-big">{nf(s.trees)}</span><p>деревьев в OpenStreetMap по городу</p></div>
            <div className="hb-card"><span className="hb-big">{nf(s.greenHa)}<small>га</small></span><p>парков, скверов, газонов и лесов</p></div>
            <div className="hb-card"><span className="hb-big">{nf(s.verified)}</span><p>деревьев с подтверждённым видом (GBIF)</p></div>
            <div className="hb-card"><span className="hb-big">{MONTH_SHORT[gapA]}–{MONTH_SHORT[gapB]}</span><p>голодные месяцы по городу</p></div>
          </div>

          <div style={{ marginTop: 32 }}><CityMap gaps={s.gapMonths} /></div>

          <h2 style={{ marginTop: 80 }}>Районы</h2>
          <p className="hb-lead" style={{ color: "var(--muted)" }}>Сначала районы, где больше всего зелёных ячеек без корма {monthsInText(s.gapMonths)}.</p>
          <div style={{ overflowX: "auto", marginTop: 32 }}>
            <table className="w-full text-left text-sm" style={{ fontVariantNumeric: "tabular-nums", borderCollapse: "collapse" }}>
              <thead className="text-muted">
                <tr>{["Район", "Деревьев в OSM", "Зелени, га", "Зелёных ячеек", "Без корма", "Видов подтверждено"].map((h) => <th key={h} className="border-b border-line py-3 pr-4 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {c.districts.map((d) => (
                  <tr key={d.name}>
                    <td className="border-b border-line py-3 pr-4 font-medium">{d.name}</td>
                    <td className="border-b border-line py-3 pr-4">{nf(d.trees)}</td>
                    <td className="border-b border-line py-3 pr-4">{nf(d.greenHa)}</td>
                    <td className="border-b border-line py-3 pr-4">{nf(d.greenCells)}</td>
                    <td className="border-b border-line py-3 pr-4" style={{ color: "var(--hb-gapc)" }}>{nf(d.hungry)}</td>
                    <td className="border-b border-line py-3 pr-4">{nf(d.verified)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="hb-faq" style={{ marginTop: 64 }}>
            <div><h3>Почему сетка 200 м, а не 80 м, как в центре?</h3><p>Город в {Math.round(s.areaKm2 / 5)} раз больше центра. Сетка 80 м на весь город — больше 100 тысяч ячеек, на телефоне карта бы не открылась. Поэтому для города 200 м, а точный план посадок с маршрутом считаем по центру.</p></div>
            <div><h3>Откуда данные?</h3><p>Деревья ({nf(s.osmTrees)} отдельных и {nf(s.rowTrees)} в рядах, по одному на 8 м), парки и газоны — OpenStreetMap. Вид дерева — только подтверждённые наблюдения GBIF. Дерево без вида в корм не идёт, поэтому корм занижен, а не завышен. Данные от {c.built}.</p></div>
          </div>
        </div>
      </section>
    </div>
  );
}
