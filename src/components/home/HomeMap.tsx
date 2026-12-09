"use client";

// Живая карта на главной: 8 точек посадки, ароматный маршрут и маячки-мостики.
// Месяц меняет цвет маршрута: в голодные месяцы он горит мёдом.
import type { Map as MLMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";

export interface HomePoint { n: number; name: string; ll: [number, number]; next: number | null }

const MN = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const SHOWN = [5, 6, 7, 8, 9, 10];

export function HomeMap({ points, bridges, bloom, gaps, lengthKm }: {
  points: HomePoint[]; bridges: [number, number][]; bloom: number[]; gaps: number[]; lengthKm: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [month, setMonth] = useState(gaps[0] ?? 8);
  const [cur, setCur] = useState<number | null>(null);
  const v = bloom[month - 1] ?? 0;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let dead = false;
    const boot = async () => {
      const ml = await import("maplibre-gl");
      if (dead || map.current) return;
      const m = new ml.Map({ container: el, style: "https://tiles.openfreemap.org/styles/dark", center: points[0]?.ll ?? [76.948, 43.258], zoom: 14, attributionControl: { compact: false }, cooperativeGestures: true });
      map.current = m;
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        m.addSource("r", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: points.map((p) => p.ll) } } });
        m.addLayer({ id: "glow", type: "line", source: "r", paint: { "line-color": "#ffb81c", "line-width": 12, "line-blur": 8, "line-opacity": 0.35 } });
        m.addLayer({ id: "route", type: "line", source: "r", paint: { "line-color": "#ffb81c", "line-width": 3 } });
        m.addSource("b", { type: "geojson", data: { type: "FeatureCollection", features: bridges.map((c) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: c } })) } });
        m.addLayer({ id: "bridges", type: "circle", source: "b", paint: { "circle-radius": 5, "circle-color": "#151514", "circle-stroke-color": "#ffb81c", "circle-stroke-width": 2 } });
        points.forEach((p, i) => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "hb-pin"; b.textContent = String(p.n);
          b.setAttribute("aria-label", `Точка ${p.n}: ${p.name}`);
          b.addEventListener("click", () => setCur(i));
          markers.current.push(new ml.Marker({ element: b }).setLngLat(p.ll).addTo(m));
        });
        const bounds = new ml.LngLatBounds();
        points.forEach((p) => bounds.extend(p.ll));
        m.fitBounds(bounds, { padding: 60, duration: 0 });
      });
    };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); void boot(); } }, { rootMargin: "400px" });
    io.observe(el);
    const t = window.setTimeout(() => { io.disconnect(); void boot(); }, 4000);
    return () => { dead = true; io.disconnect(); window.clearTimeout(t); markers.current = []; map.current?.remove(); map.current = null; };
  }, [points, bridges]);

  useEffect(() => {
    const m = map.current;
    if (!m || !m.getLayer("route")) return;
    m.setPaintProperty("route", "line-color", v ? "#8a8577" : "#ffb81c");
    m.setPaintProperty("glow", "line-opacity", v ? 0 : 0.35);
    m.setPaintProperty("bridges", "circle-stroke-color", v ? "#8a8577" : "#ffb81c");
  }, [v]);

  useEffect(() => {
    markers.current.forEach((mk, j) => mk.getElement().classList.toggle("is-on", j === cur));
    if (cur != null) map.current?.flyTo({ center: points[cur].ll, zoom: 15.6, duration: 900 });
  }, [cur, points]);

  return (
    <div className="hb-app">
      <div className="hb-side">
        <div className="hb-side__head">
          <div className="hb-side__title"><b>Маршрут медоносов</b><span>{lengthKm} км · {points.length} точек</span></div>
          <div className="hb-months" role="group" aria-label="Месяц на карте">
            {SHOWN.map((mm) => (
              <button key={mm} type="button" aria-pressed={mm === month} className={gaps.includes(mm) ? "is-gap" : undefined} onClick={() => setMonth(mm)}>{MN[mm - 1]}</button>
            ))}
          </div>
          <p className="hb-state" aria-live="polite">
            {v ? <><b>{v} видов</b> в цвету. Пчёлам есть чем кормиться.</> : <><b>0 видов</b> в цвету. Все улицы центра голодные — посадки закрывают этот месяц.</>}
          </p>
        </div>
        <ul className="hb-pts" aria-label="Точки посадки">
          {points.map((p, i) => (
            <li key={p.n}>
              <button type="button" aria-current={cur === i} onClick={() => setCur(i)}>
                <span className="hb-no">{p.n}</span><span>{p.name}</span><small>{p.next != null ? `${p.next} м` : "финиш"}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="hb-mapwrap"><div ref={box} className="hb-map" role="region" aria-label="Карта центра Алматы с точками посадки" /></div>
    </div>
  );
}
