"use client";

// Вся Алматы: сетка 200 × 200 м и все деревья точками. Цвет ячейки — есть ли подтверждённый корм в выбранный месяц,
// штриховка — зелень есть, а корма нет (как на карте центра). Данные грузятся после страницы: она остаётся лёгкой.
import type { ExpressionSpecification, Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { TREE_SPECIES } from "@/lib/species";
import { CITY_V, loadCityTrees, type CityTreesMeta } from "@/lib/city-trees";

const MN = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const SHOWN = [3, 4, 5, 6, 7, 8, 9, 10];

type Cell = [number, number, number, number, number, number, number]; // индекс, деревья, га, маска корма, наблюдений, район, зелёная
interface City {
  origin: [number, number]; mPerDeg: [number, number]; cellM: number; cols: number; bbox: [number, number, number, number];
  cells: Cell[]; districtOrder: string[];
  summary: { gapMonths: number[]; fedByMonth: number[]; greenCells: number };
  picks: { n: number; ll: [number, number]; district: string | null; park: string | null }[];
  trees: CityTreesMeta;
}

function toFC(c: City): GeoJSON.FeatureCollection {
  const [lng0, lat0] = c.origin, [mx, my] = c.mPerDeg, s = c.cellM;
  const ll = (x: number, y: number) => [lng0 + x / mx, lat0 - y / my];
  return {
    type: "FeatureCollection",
    features: c.cells.map(([i, t, g, food, , d, green]) => {
      const x = (i % c.cols) * s, y = Math.floor(i / c.cols) * s;
      return {
        type: "Feature", id: i,
        properties: { t, g, food, green, d: c.districtOrder[d] ?? "" },
        geometry: { type: "Polygon", coordinates: [[ll(x, y), ll(x + s, y), ll(x + s, y + s), ll(x, y + s), ll(x, y)]] },
      };
    }),
  };
}

// есть ли бит месяца m в маске
const has = (prop: string, m: number): ExpressionSpecification => ["!=", ["%", ["floor", ["/", ["get", prop], 2 ** (m - 1)]], 2], 0];
// цвет: нет зелени — почти прозрачно; зелень без корма — оранжевый пробел; корм — зелёный
const fill = (m: number): ExpressionSpecification => [
  "case",
  ["==", ["get", "green"], 0], "rgba(255,255,255,0.03)",
  has("food", m), "#3fb67a",
  "#ff9a76",
];
const hatchFilter = (m: number): ExpressionSpecification => ["all", ["==", ["get", "green"], 1], ["!", has("food", m)]];
// деревья: цвет по пользе (как в легенде карты центра), вид не подтверждён — серые
const TREE_COLOR: ExpressionSpecification = ["match", ["get", "v"], 0, "#5fae7a", 1, "#8a8577", 2, "#7fcf8f", 3, "#ffb81c", 4, "#ff6b5a", "#6f6a5f"];

// штриховка «нет корма»: диагональные полосы, рисуем один раз в canvas
function hatchImage() {
  const s = 8, c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(255,154,118,0.9)"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, s); g.lineTo(s, 0); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(s - 2, s + 2); g.lineTo(s + 2, s - 2); g.stroke();
  return g.getImageData(0, 0, s, s);
}

export function CityMap({ gaps }: { gaps: number[] }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [month, setMonth] = useState(gaps[0] ?? 8);
  const monthRef = useRef(month);
  const [hover, setHover] = useState<{ d: string; t: number; g: number; fed: boolean; green: boolean } | null>(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let dead = false;
    fetch(`/data/city.json?v=${CITY_V}`).then((r) => r.json()).then((j: City) => { if (!dead) setCity(j); }).catch(() => setErr(true));
    return () => { dead = true; };
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || !city) return;
    let dead = false;
    (async () => {
      const ml = await import("maplibre-gl");
      if (dead || map.current) return;
      ml.setWorkerUrl(`/vendor/maplibre-gl-worker-${ml.getVersion()}.mjs`); // как на /map: воркер лежит в public/vendor
      const [w, s, e, n] = city.bbox;
      const m = new ml.Map({ container: el, style: "https://tiles.openfreemap.org/styles/dark", bounds: [[w, s], [e, n]], fitBoundsOptions: { padding: 24 }, attributionControl: { compact: false }, cooperativeGestures: true });
      map.current = m;
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        const first = m.getStyle().layers.find((l) => l.type === "symbol")?.id;
        m.addSource("cells", { type: "geojson", data: toFC(city) });
        m.addImage("hatch", hatchImage());
        m.addLayer({ id: "cells", type: "fill", source: "cells", paint: { "fill-color": fill(month), "fill-opacity": ["interpolate", ["linear"], ["zoom"], 10, 0.6, 13, 0.16], "fill-antialias": false } }, first);
        m.addLayer({ id: "cells-hatch", type: "fill", source: "cells", filter: hatchFilter(month), minzoom: 11.5, paint: { "fill-pattern": "hatch", "fill-opacity": 0.7 } }, first);
        m.addLayer({ id: "cells-line", type: "line", source: "cells", minzoom: 12, paint: { "line-color": "#0d0d0c", "line-width": 0.5, "line-opacity": 0.5 } }, first);
        // деревья: все точки из OSM и подтверждённые виды поверх; цветущие в выбранный месяц светятся
        // v: 0 — вид неизвестен, 1..4 — польза для пчёл + 1; b — маска цветения; w: 3 — дерево парка или леса
        const features: GeoJSON.Feature[] = [];
        const props = new Map<string, { v: number; b: number; w: number }>();
        loadCityTrees(city.trees, ({ lng, lat, where, s }) => {
          const key = `${s}:${where}`;
          let p = props.get(key);
          if (!p) {
            const sp = s ? TREE_SPECIES[s] : undefined;
            p = { v: sp && !sp.unknown ? sp.value + 1 : 0, b: sp ? sp.bloom.reduce((a, q) => a | (1 << (q - 1)), 0) : 0, w: where };
            props.set(key, p);
          }
          features.push({ type: "Feature", properties: p, geometry: { type: "Point", coordinates: [lng, lat] } });
        }).then(() => {
          if (!m.getStyle()) return;
          m.addSource("trees", { type: "geojson", data: { type: "FeatureCollection", features }, maxzoom: 15, buffer: 16 });
          m.addLayer({ id: "tree-bloom", type: "circle", source: "trees", filter: ["all", [">=", ["get", "v"], 2], has("b", monthRef.current)], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 16, 12], "circle-color": "#ffb81c", "circle-opacity": 0.35, "circle-blur": 0.6 } }, first);
          m.addLayer({ id: "trees", type: "circle", source: "trees", filter: ["any", ["!=", ["get", "w"], 3], [">=", ["zoom"], 12.5]], paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, ["case", [">", ["get", "v"], 0], 1.6, 0.8], 14, ["case", [">", ["get", "v"], 0], 4, 2.6], 17, ["case", [">", ["get", "v"], 0], 9, 7]],
            "circle-color": TREE_COLOR, "circle-opacity": ["case", [">", ["get", "v"], 0], 0.95, 0.7],
            "circle-stroke-color": "#0d0d0c", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 13, 0, 15, 0.8],
          } }, first);
        }).catch(() => {});
        m.addSource("picks", { type: "geojson", data: { type: "FeatureCollection", features: city.picks.map((p) => ({ type: "Feature", properties: { n: String(p.n) }, geometry: { type: "Point", coordinates: p.ll } })) } });
        m.addLayer({ id: "picks", type: "circle", source: "picks", paint: { "circle-radius": 11, "circle-color": "#ffb81c", "circle-stroke-color": "#0d0d0c", "circle-stroke-width": 2 } });
        m.addLayer({ id: "picks-n", type: "symbol", source: "picks", layout: { "text-field": ["get", "n"], "text-size": 12, "text-font": ["Noto Sans Bold"], "text-allow-overlap": true }, paint: { "text-color": "#1a1206" } });
        m.on("mousemove", "cells", (ev) => {
          const p = ev.features?.[0]?.properties as { d: string; t: number; g: number; food: number; green: number } | undefined;
          if (!p) return;
          setHover({ d: p.d, t: p.t, g: p.g, green: !!p.green, fed: !!(Math.floor(p.food / 2 ** (monthRef.current - 1)) % 2) });
        });
        m.on("mouseleave", "cells", () => setHover(null));
      });
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, [city]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    monthRef.current = month;
    const m = map.current;
    if (m?.getLayer("cells")) {
      m.setPaintProperty("cells", "fill-color", fill(month));
      m.setFilter("cells-hatch", hatchFilter(month));
    }
    if (m?.getLayer("tree-bloom")) m.setFilter("tree-bloom", ["all", [">=", ["get", "v"], 2], has("b", month)]);
  }, [month]);

  const fed = city?.summary.fedByMonth[month - 1] ?? 0;
  const green = city?.summary.greenCells ?? 0;

  return (
    <div className="hb-app">
      <div className="hb-side">
        <div className="hb-side__head">
          <div className="hb-side__title"><b>Корм по месяцам</b><span>сетка 200 м</span></div>
          <div className="hb-months" role="group" aria-label="Месяц на карте" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            {SHOWN.map((mm) => (
              <button key={mm} type="button" aria-pressed={mm === month} className={gaps.includes(mm) ? "is-gap" : undefined} onClick={() => setMonth(mm)}>{MN[mm - 1]}</button>
            ))}
          </div>
          <p className="hb-state" aria-live="polite">
            {city ? <>Подтверждённый корм в <b>{fed} из {green}</b> зелёных ячеек ({green ? Math.round((fed / green) * 100) : 0} %).</> : err ? "Данные не загрузились." : "Загружаю данные…"}
          </p>
          <ul className="mt-4 grid gap-2 text-sm text-muted">
            <li className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-sm" style={{ background: "#3fb67a" }} />есть подтверждённый медонос в цвету</li>
            <li className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-sm" style={{ background: "repeating-linear-gradient(135deg,#ff9a76 0 2px,transparent 2px 4px)" }} />зелень есть, корма не нашли</li>
            <li className="flex items-center gap-2"><i className="inline-block h-2 w-2 rounded-full" style={{ background: "#ffb81c" }} /><i className="inline-block h-2 w-2 rounded-full" style={{ background: "#ff6b5a" }} />медонос с подтверждённым видом; зелёные точки — деревья, вид неизвестен</li>
            <li className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-full" style={{ background: "#ffb81c" }} />где сажать в первую очередь</li>
          </ul>
          <p className="hb-state" style={{ minHeight: 0 }}>
            {hover ? <><b>{hover.d || "Алматы"}</b>: {hover.t} деревьев в OSM, {hover.g} га зелени. {hover.green ? (hover.fed ? "Корм есть." : "Корма нет.") : "Мало зелени."}</> : "Наведите на ячейку."}
          </p>
        </div>
        {city && (
          <ul className="hb-pts" aria-label="Где сажать в первую очередь">
            {city.picks.map((p) => (
              <li key={p.n}>
                <button type="button" onClick={() => map.current?.flyTo({ center: p.ll, zoom: 14.5, duration: 900 })}>
                  <span className="hb-no">{p.n}</span><span>{p.park ?? (p.district ? `${p.district} район` : "Алматы")}</span><small>{p.park && p.district ? p.district : ""}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="hb-mapwrap"><div ref={box} className="hb-map" role="region" aria-label="Карта корма для пчёл по всей Алматы" /></div>
    </div>
  );
}
