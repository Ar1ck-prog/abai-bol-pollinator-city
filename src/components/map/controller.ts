// Императивная часть карты. Модуль грузится через dynamic import только на /map,
// поэтому MapLibre (и тем более deck.gl) не попадает в бандл других страниц.
import * as maplibregl from "maplibre-gl";
import type { ExpressionSpecification, GeoJSONSource, Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./map.css";
import { heatClass, toLL, toXY, type CellStats, type Corridors, type Planting, type Recommendation } from "@/lib/model";
import { routeGeoJSON, scentRoute } from "@/lib/plan";
import { PLANT_BY_ID, SPECIES_KEYS, TREE_SPECIES, monthsText, seasonOf } from "@/lib/species";
import type { MapBoot } from "@/lib/boot";
import { CITY_V, loadCityTrees, type CityTreesMeta } from "@/lib/city-trees";
import type { DistrictData } from "@/lib/district.client";
import { loadLayer } from "@/lib/district.client";

maplibregl.setWorkerUrl(`/vendor/maplibre-gl-worker-${maplibregl.getVersion()}.mjs`);

export type LayerKey = "heat" | "trees" | "drone" | "car" | "pano" | "citizen" | "recs" | "corridors";
export type Selection =
  | { kind: "tree"; id: number; lngLat: [number, number]; props: { s: string; c: number; src: number; st: number; pk: number; v?: string } }
  | { kind: "cell"; id: number }
  | { kind: "rec"; id: number }
  | { kind: "car" | "pano"; id: number; props: { n: number; g: number; f: number } }
  | { kind: "planting"; id: string }
  | { kind: "drone" }
  | { kind: "city"; id: number; info: CityCellInfo }
  | null;

export interface ControllerOptions {
  month: number;
  onSelect: (s: Selection) => void;
  onMapClick: (lngLat: [number, number]) => void;
  onWheelHint: () => void;
  onError: (msg: string) => void;
  onReady: () => void;
  /** Цифры по тому, что сейчас на экране: город, район или центр. */
  onView?: (v: AreaView) => void;
  /** Вторая карта для сравнения месяцев: без ввода и маркеров, камера синхронизируется снаружи. */
  passive?: boolean;
}

const STYLE = { light: "https://tiles.openfreemap.org/styles/liberty", dark: "https://tiles.openfreemap.org/styles/dark" };

// Слои подложки, которые не нужны продукту: значки POI, щиты трасс, аэропорты, границы,
// штриховка путей. Убираем их до разбора стиля: меньше работы и в воркере, и на главном потоке.
const PRUNE = /^(poi|highway-shield|road_shield|airport|aeroway|natural_earth|boundary|label_country|label_state|road_one_way|road_area_pattern|landuse_track|landcover_ice|building-3d)|hatching$/;
type StyleJSON = { layers: { id: string; source?: string }[]; sources: Record<string, unknown> };
const pruneStyle = (_prev: unknown, next: StyleJSON) => {
  const layers = next.layers.filter((l) => !PRUNE.test(l.id));
  const used = new Set(layers.map((l) => l.source).filter(Boolean));
  const sources = Object.fromEntries(Object.entries(next.sources).filter(([k]) => used.has(k)));
  return { ...next, layers, sources } as never;
};
const EMPTY_STYLE = { version: 8 as const, sources: {}, layers: [] };

// одна тёмная тема на весь сайт
const isDark = () => true;
const token = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/** Отступы под панель, шкалу сезона и шторку, чтобы район не прятался под ними. */
const fitPadding = () => window.innerWidth >= 1024
  ? { top: 72, right: 404, bottom: 150, left: 24 }
  : { top: 68, right: 12, bottom: 190, left: 12 };
// сетка корма полупрозрачная: под ней видны кварталы и кроны деревьев
const HEAT_OP = 0.62;

// ---------- вся Алматы: обзорная сетка 200 м вокруг детального центра (scripts/build-city.mjs) ----------
type CityCell = [number, number, number, number, number, number, number]; // индекс, деревья, га, маска корма, наблюдений, район, зелёная
export interface CityData {
  origin: [number, number]; mPerDeg: [number, number]; cellM: number; cols: number; rows: number; bbox: [number, number, number, number];
  cells: CityCell[]; districts: { name: string }[]; picks: { n: number; ll: [number, number]; district: string | null; park: string | null }[];
  trees: CityTreesMeta;
  summary?: { areaKm2: number };
}
/** Цифры видимой области. fed[m-1] — сколько зелёных ячеек с кормом в месяц m (с учётом посадок). */
export interface AreaView { scope: "city" | "district" | "centre"; name: string; km2: number; trees: number; greenCells: number; verified: number; fed: number[]; planted: number }
/** Ячейка города для панели «Точка». food — месяцы с кормом с учётом посадок, base — без них. */
export interface CityCellInfo { i: number; ll: [number, number]; trees: number; ha: number; verified: number; district: string | null; green: boolean; food: number; base: number }
type CityLoaded = { city: CityData; cells: GeoJSON.FeatureCollection; trees: Promise<GeoJSON.FeatureCollection | null> };
let cityPromise: Promise<CityLoaded | null> | null = null;
/** Город грузится один раз и после карты центра; ячейки и деревья внутри детального района не дублируем. */
function loadCity(bbox: [number, number, number, number]) {
  cityPromise ??= (async () => {
    try {
      const city = await fetch(`/data/city.json?v=${CITY_V}`).then((r) => r.json()) as CityData;
      const [w, s, e, n] = bbox;
      const inCentre = (lng: number, lat: number) => lng > w && lng < e && lat > s && lat < n;
      const [lng0, lat0] = city.origin, [mx, my] = city.mPerDeg, c = city.cellM;
      const ll = (x: number, y: number) => [lng0 + x / mx, lat0 - y / my];
      const cells: GeoJSON.Feature[] = [];
      for (const [i, , , food, , , green] of city.cells) {
        const x = (i % city.cols) * c, y = Math.floor(i / city.cols) * c;
        const [cx, cy] = ll(x + c / 2, y + c / 2);
        if (inCentre(cx, cy)) continue;
        cells.push({ type: "Feature", id: i, properties: { food, green }, geometry: { type: "Polygon", coordinates: [[ll(x, y), ll(x + c, y), ll(x + c, y + c), ll(x, y + c), ll(x, y)]] } });
      }
      const trees: GeoJSON.Feature[] = [];
      // свойства как у деревьев центра, чтобы панель «Точка» показывала их так же: вид, где растёт, источник
      const props = new Map<string, Record<string, number | string>>();
      let id = 1_000_000;
      // сетку города показываем сразу (65 КБ), а деревья (1 МБ) догружаются следом
      const treesP = loadCityTrees(city.trees, ({ lng, lat, where, s }) => {
        if (inCentre(lng, lat)) return;
        const key = `${s ?? "nv"}:${where}`;
        let p = props.get(key);
        if (!p) {
          const sp = TREE_SPECIES[s ?? "nv"] ?? TREE_SPECIES.nv;
          // одинаковые свойства делим между точками: 230 тыс. объектов не плодят 230 тыс. копий
          p = { s: s ?? "nv", c: where === 1 ? 1 : where === 3 ? 2 : 0, src: where === 2 ? 16 : 0, st: -1, pk: -1, val: sp.unknown ? -1 : sp.value, b: sp.bloom.reduce((a, m) => a | (1 << (m - 1)), 0), cf: sp.conifer ? 1 : 0, w: where };
          props.set(key, p);
        }
        trees.push({ type: "Feature", id: id++, properties: p, geometry: { type: "Point", coordinates: [lng, lat] } });
      }).then((): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features: trees }), () => null);
      return { city, cells: { type: "FeatureCollection", features: cells }, trees: treesP };
    } catch { cityPromise = null; return null; }
  })();
  return cityPromise;
}
/** Бит месяца m в маске свойства prop. */
const bit = (prop: string, m: number): ExpressionSpecification => ["!=", ["%", ["floor", ["/", ["get", prop], 2 ** (m - 1)]], 2], 0];
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function hexA(hex: string, a: number) {
  const h = hex.replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(v, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// Свойства дерева считаются выражениями стиля по ключу вида: файл деревьев
// уходит в MapLibre по URL и парсится в воркере, главный поток его не трогает.
const byKind = <T,>(f: (k: string) => T, fallback: T) =>
  ["match", ["get", "s"], ...SPECIES_KEYS.flatMap((k) => [k, f(k)]), fallback] as unknown as ExpressionSpecification;
// -1 — вид не определён: серая точка, в корм не идёт
const V = byKind((k) => (TREE_SPECIES[k].unknown ? -1 : TREE_SPECIES[k].value), -1);
const CONIFER = byKind((k) => (TREE_SPECIES[k].conifer ? 1 : 0), 0);
const bloomsIn = (m: number) => byKind((k) => TREE_SPECIES[k].bloom.includes(m as never), false);
// вид подтверждён: 8 — фото жителя, 16 — наблюдение GBIF
const CITIZEN: ExpressionSpecification = [">=", ["get", "src"], 8];

/** Штриховка для голодных ячеек: второй признак кроме цвета (дальтонизм). */
function hatchImage(color: string) {
  const s = 12, c = document.createElement("canvas");
  c.width = c.height = s * 2;
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  g.strokeStyle = color;
  g.lineWidth = 1.2;
  g.beginPath();
  for (let k = -s; k <= s * 2; k += 4) { g.moveTo(k, s); g.lineTo(k + s, 0); }
  g.stroke();
  return g.getImageData(0, 0, s * 2, s * 2);
}

export class MapController {
  map: MLMap;
  private boot: MapBoot;
  private model: DistrictData | null = null;
  private opts: ControllerOptions;
  private month: number;
  private stats: CellStats[] | null = null;
  private active: "a" | "b" = "a";
  private layers = new Set<LayerKey>(["heat", "trees", "citizen", "recs"]);
  private recMarkers: maplibregl.Marker[] = [];
  private plantMarkers = new Map<string, maplibregl.Marker>();
  private recs: Recommendation[] = [];
  private plantings: Planting[] = [];
  private grown = new Set<string>();
  private corridors: Corridors["links"] = [];
  private sel: Selection = null;
  private placing = false;
  private wheelOn = false;
  private deck: { destroy: () => void; update: (month: number, plantings: Planting[]) => void } | null = null;
  private is3D = false;
  private destroyed = false;
  private cleanup: (() => void)[] = [];

  constructor(container: HTMLElement, boot: MapBoot, opts: ControllerOptions) {
    this.boot = boot;
    this.opts = opts;
    this.month = opts.month;
    const [w, s, e, n] = boot.meta.bbox;
    const pad = 0.012;
    this.map = new maplibregl.Map({
      container,
      style: EMPTY_STYLE,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      bounds: [[w, s], [e, n]],
      fitBoundsOptions: { padding: fitPadding() },
      maxBounds: [[w - pad * 2, s - pad], [e + pad * 2, n + pad]],
      minZoom: 11.5,
      maxZoom: 19,
      maxPitch: 65,
      scrollZoom: false, // колесо не перехватывает прокрутку: только Ctrl/⌘ или после клика по карте
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      cooperativeGestures: false,
      interactive: !opts.passive,
      attributionControl: opts.passive ? false : { compact: true },
      fadeDuration: 0,
    });
    this.map.touchZoomRotate.disableRotation(); // щипок масштабирует, но не крутит
    if (process.env.NODE_ENV !== "production" && !opts.passive) (window as unknown as { __hbMap?: maplibregl.Map }).__hbMap = this.map; // для отладки в dev
    this.map.getCanvas().setAttribute("aria-label", opts.passive ? "Карта для сравнения месяцев" : "Карта: перетаскивание сдвигает, плюс и минус масштабируют, стрелки двигают карту");
    this.map.setStyle(isDark() ? STYLE.dark : STYLE.light, { transformStyle: pruneStyle as never });
    this.map.on("style.load", () => { if (this.map.getSource("openmaptiles")) this.addOverlay(); });
    this.map.on("error", (e) => { if (String(e.error?.message ?? "").includes("Failed to fetch")) this.opts.onError("Подложка карты не загрузилась. Проверьте интернет: данные района уже на месте."); });
    if (!opts.passive) this.bindInput(container);
    const onTheme = () => this.applyTheme();
    window.addEventListener("pc-theme", onTheme);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", onTheme);
    this.cleanup.push(() => { window.removeEventListener("pc-theme", onTheme); mq.removeEventListener("change", onTheme); });
  }

  // ---------- ввод ----------
  private bindInput(container: HTMLElement) {
    const map = this.map;
    const enable = () => { if (!this.wheelOn) { this.wheelOn = true; map.scrollZoom.enable(); } };
    const disable = () => { if (this.wheelOn) { this.wheelOn = false; map.scrollZoom.disable(); } };
    let clicked = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Control" || e.key === "Meta") { if (e.type === "keydown") enable(); else if (!clicked) disable(); }
      if (e.key === "Escape") { clicked = false; disable(); }
    };
    const onWheel = (e: WheelEvent) => { if (!this.wheelOn && !e.ctrlKey && !e.metaKey) this.opts.onWheelHint(); };
    const onDown = (e: PointerEvent) => { if (e.pointerType === "mouse") { clicked = true; enable(); } };
    const onLeave = () => { clicked = false; disable(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    container.addEventListener("wheel", onWheel, { passive: true });
    container.addEventListener("pointerdown", onDown);
    container.addEventListener("mouseleave", onLeave);
    this.cleanup.push(() => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("pointerdown", onDown);
      container.removeEventListener("mouseleave", onLeave);
    });

    map.on("click", (e) => {
      if (this.placing) { this.opts.onMapClick([e.lngLat.lng, e.lngLat.lat]); return; }
      const box: [maplibregl.PointLike, maplibregl.PointLike] = [[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]];
      // на масштабе всего города деревья — мелкие точки: клик открывает клетку, а не случайное дерево
      const far = map.getZoom() < 13;
      const ids = ["citizen", ...(far ? [] : ["trees", "city-trees", "city-wood"]), "car", "pano", "city-picks"].filter((l) => map.getLayer(l));
      const f = map.queryRenderedFeatures(box, { layers: ids })[0];
      if (f?.layer.id === "city-picks") {
        const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
        return this.selectCity(lng, lat);
      }
      if (f) {
        const id = Number(f.id ?? f.properties?.id);
        if (f.layer.id === "trees" || f.layer.id === "citizen" || f.layer.id === "city-trees" || f.layer.id === "city-wood") {
          const g = f.geometry as GeoJSON.Point;
          return this.opts.onSelect({ kind: "tree", id, lngLat: g.coordinates as [number, number], props: f.properties as never });
        }
        if (f.layer.id === "car" || f.layer.id === "pano") return this.opts.onSelect({ kind: f.layer.id, id, props: f.properties as never });
      }
      const cell = this.cellAt(e.lngLat.lng, e.lngLat.lat);
      if (cell >= 0) return this.opts.onSelect({ kind: "cell", id: cell });
      this.selectCity(e.lngLat.lng, e.lngLat.lat);
    });
    for (const l of ["trees", "city-trees", "city-wood", "city-picks", "citizen", "car", "pano"]) {
      map.on("mouseenter", l, () => { if (!this.placing) map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", l, () => { map.getCanvas().style.cursor = this.placing ? "crosshair" : ""; });
    }
    map.on("moveend", () => this.emitView());
  }

  /** Что сейчас на экране: вся Алматы, район под центром карты или детальный центр — и цифры по нему. */
  private emitView() {
    const d = this.city, cb = this.opts.onView;
    if (!d || !cb || this.destroyed) return;
    const map = this.map, z = map.getZoom(), c = map.getCenter();
    const [bw, bs, be, bn] = this.boot.meta.bbox;
    if (z >= 12.5 && c.lng > bw && c.lng < be && c.lat > bs && c.lat < bn) return cb({ scope: "centre", name: "Центр", km2: 0, trees: 0, greenCells: 0, verified: 0, fed: [], planted: 0 });
    let dist = -1;
    if (z >= 11.6) {
      const i = this.cityCellAt(c.lng, c.lat);
      dist = d.city.cells.find((x) => x[0] === i)?.[5] ?? -1;
    }
    const food = new Map<number, number>();
    for (const f of d.cells.features) food.set(f.id as number, f.properties!.food as number);
    const fed = new Array(12).fill(0) as number[];
    let n = 0, trees = 0, verified = 0, green = 0, planted = 0;
    for (const [i, t, , base, v, di, g] of d.city.cells) {
      if (dist >= 0 && di !== dist) continue;
      n++; trees += t; verified += v;
      if (g !== 1) continue;
      green++;
      const mask = food.get(i) ?? base;
      if (mask !== base) planted++;
      for (let m = 1; m <= 12; m++) if (mask & (1 << (m - 1))) fed[m - 1]++;
    }
    const km2 = dist < 0 && d.city.summary ? d.city.summary.areaKm2 : Math.round(n * d.city.cellM ** 2 / 1e6);
    cb({ scope: dist < 0 ? "city" : "district", name: dist < 0 ? "Вся Алматы" : `${d.city.districts[dist]?.name ?? ""} район`, km2, trees, greenCells: green, verified, fed, planted });
  }

  cellAt(lng: number, lat: number) {
    const { meta } = this.boot;
    const x = (lng - meta.origin[0]) * meta.mPerDeg[0], y = (meta.origin[1] - lat) * meta.mPerDeg[1];
    const cx = Math.floor(x / meta.cellM), cy = Math.floor(y / meta.cellM);
    if (cx < 0 || cy < 0 || cx >= meta.cols || cy >= meta.rows) return -1;
    return cy * meta.cols + cx;
  }

  // ---------- слои ----------
  private cellsFC() {
    if (!this.model || !this.stats) return "/data/heat.geojson";
    const fc = this.model.cellsFC, stats = this.stats, cells = this.model.cells;
    return {
      ...fc,
      features: fc.features.map((f, i) => {
        const st = stats[i];
        const props: Record<string, number> = { i };
        for (let m = 1; m <= 12; m++) props[`h${m}`] = cells[i].wet ? -1 : heatClass(st.f[m]);
        return { ...f, properties: props };
      }),
    } as GeoJSON.FeatureCollection;
  }

  private beforeId() {
    const layers = this.map.getStyle().layers ?? [];
    return layers.find((l) => l.type === "symbol" && (l.layout as Record<string, unknown> | undefined)?.["text-field"])?.id;
  }

  private heatColor(m: number): ExpressionSpecification {
    const dark = isDark();
    const a = dark ? [0.32, 0.4, 0.42, 0.5] : [0.3, 0.42, 0.38, 0.55];
    return ["match", ["get", `h${m}`],
      0, hexA(token("--heat-0"), a[0]), 1, hexA(token("--heat-1"), a[1]), 2, hexA(token("--heat-2"), a[2]), 3, hexA(token("--heat-3"), a[3]),
      "rgba(0,0,0,0)"];
  }

  private addOverlay() {
    const map = this.map, { meta } = this.boot;
    const before = this.beforeId();
    const dark = isDark();
    // подложка: фон в цвет продукта, подписи по-русски
    try { if (map.getLayer("background")) map.setPaintProperty("background", "background-color", token("--bg")); } catch {}
    for (const l of map.getStyle().layers ?? []) {
      // значки POI и остановок перебивают данные: прячем
      if (l.type === "symbol" && /^(poi|transit|airport|highway-shield|road_shield)/.test(l.id)) { map.setLayoutProperty(l.id, "visibility", "none"); continue; }
      if (l.type !== "symbol" || !(l.layout as Record<string, unknown> | undefined)?.["text-field"]) continue;
      try { map.setLayoutProperty(l.id, "text-field", ["coalesce", ["get", "name:ru"], ["get", "name"]]); } catch {}
    }

    if (!map.hasImage("hatch")) map.addImage("hatch", hatchImage(dark ? "rgba(240,138,75,.9)" : "rgba(168,67,12,.75)"), { pixelRatio: 2 });
    map.addSource("cells", { type: "geojson", data: this.cellsFC(), promoteId: "i" });
    map.addSource("trees", { type: "geojson", data: "/data/trees.geojson" });
    map.addSource("drone", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [meta.drone.poly] } } });
    map.addSource("corr", { type: "geojson", data: this.corrFC() });
    map.addSource("sel", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addSource("route", { type: "geojson", data: this.routeFC() });

    const tr = { duration: reduceMotion() ? 0 : 600, delay: 0 };
    for (const k of ["a", "b"] as const) {
      map.addLayer({ id: `heat-${k}`, type: "fill", source: "cells", paint: { "fill-color": this.heatColor(this.month), "fill-opacity": k === this.active ? HEAT_OP : 0, "fill-opacity-transition": tr, "fill-antialias": false } }, before);
    }
    map.addLayer({ id: "heat-hatch", type: "fill", source: "cells", filter: ["==", ["get", `h${this.month}`], 0], paint: { "fill-pattern": "hatch", "fill-opacity": 0.55 } }, before);
    map.addLayer({ id: "drone-fill", type: "fill", source: "drone", paint: { "fill-color": token("--violet"), "fill-opacity": 0.06 } }, before);
    map.addLayer({ id: "drone-line", type: "line", source: "drone", paint: { "line-color": token("--violet"), "line-width": 1.5, "line-dasharray": [3, 2] } }, before);
    // кроны: мягкое пятно под каждой точкой — район читается как живой сад, а не как сетка точек
    map.addLayer({
      id: "tree-canopy", type: "circle", source: "trees",
      paint: {
        "circle-color": ["match", V, 0, dark ? "#3c5a3f" : "#7d9b6f", 1, dark ? "#4f7a46" : "#6f9a5a", -1, dark ? "#3f7d4c" : "#8fae84", dark ? "#5f9a4c" : "#5e9a4a"],
        "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 13, 3.2, 16, 11, 18.5, 30],
        "circle-blur": 0.55,
        "circle-opacity": dark ? 0.8 : 0.6,
        "circle-opacity-transition": tr,
      },
    }, before);
    // цветение: янтарный ореол «дышит» у деревьев, которые цветут в выбранном месяце
    map.addLayer({
      id: "tree-bloom", type: "circle", source: "trees", filter: ["all", [">=", V, 1], bloomsIn(this.month)],
      paint: {
        "circle-color": "#ffb81c",
        "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 13, 6, 16, 18, 18.5, 46],
        "circle-blur": 1,
        "circle-opacity": 0.55,
      },
    }, before);
    map.addLayer({
      id: "trees", type: "circle", source: "trees",
      paint: {
        "circle-color": ["match", V, -1, token("--muted"), 0, token("--t0"), 1, token("--t1"), 2, token("--t2"), token("--t3")],
        "circle-opacity": ["case", ["<", V, 0], 0.45, 1],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, ["case", [">=", V, 2], 1.8, 1.3], 16, ["case", [">=", V, 2], 4, 3.2], 18.5, ["case", [">=", V, 2], 9, 7]],
        "circle-stroke-color": token("--ink"),
      },
    }, before);
    map.addLayer({
      id: "citizen", type: "circle", source: "trees", filter: CITIZEN,
      paint: {
        "circle-color": token("--violet"), "circle-stroke-color": token("--surface"), "circle-stroke-width": 1.5,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 1.6, 16, 3.6, 18, 7], "circle-translate": [0, -3],
      },
    }, before);
    map.addLayer({ id: "corr-glow", type: "line", source: "corr", layout: { "line-cap": "round" }, paint: { "line-color": token("--violet"), "line-width": ["interpolate", ["linear"], ["zoom"], 13, 6, 17, 16], "line-opacity": 0.16, "line-blur": 3 } });
    map.addLayer({ id: "corr", type: "line", source: "corr", layout: { "line-cap": "round" }, paint: { "line-color": token("--violet"), "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.8, 17, 3.5], "line-dasharray": ["case", ["==", ["get", "kind"], "zone"], ["literal", [1, 2]], ["literal", [3, 1.5]]] } });
    // ароматный маршрут: янтарная тропа между точками посадки, мостики — маленькие клумбы на длинных отрезках
    const LEG: ExpressionSpecification = ["==", ["get", "kind"], "leg"];
    map.addLayer({ id: "route-glow", type: "line", source: "route", filter: LEG, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffb81c", "line-width": ["interpolate", ["linear"], ["zoom"], 13, 8, 17, 22], "line-opacity": 0.18, "line-blur": 4 } });
    map.addLayer({ id: "route", type: "line", source: "route", filter: LEG, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffb81c", "line-width": ["interpolate", ["linear"], ["zoom"], 13, 1.6, 17, 3.2], "line-opacity": 0.9, "line-dasharray": [0.5, 2.2] } });
    map.addLayer({ id: "route-bridge", type: "circle", source: "route", filter: ["==", ["get", "kind"], "bridge"], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 3, 17, 7], "circle-color": token("--surface"), "circle-stroke-color": "#ffb81c", "circle-stroke-width": 2 } });
    map.addLayer({ id: "sel", type: "circle", source: "sel", paint: { "circle-radius": ["get", "r"], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": token("--violet"), "circle-stroke-width": 2.5 } });
    if (this.is3D) this.addBuildings();
    this.addCity();
    this.applyMonth(true);
    this.applyLayers();
    this.applySelection();
    this.renderRecs();
    if (this.layers.has("car")) this.ensureExtra("car");
    if (this.layers.has("pano")) this.ensureExtra("pano");
    this.opts.onReady();
  }

  /** Вся Алматы под детальным центром: те же цвета корма и штриховка, деревья точками. */
  private async addCity() {
    const data = await loadCity(this.boot.meta.bbox as [number, number, number, number]);
    const map = this.map;
    if (!data || this.destroyed || !map.getLayer("heat-a") || map.getSource("city-cells")) return;
    const [w, s, e, n] = data.city.bbox;
    map.setMaxBounds([[w - 0.03, s - 0.02], [e + 0.03, n + 0.02]]);
    map.setMinZoom(10);
    const dark = isDark();
    this.city = data;
    for (const f of data.cells.features) f.properties!.base ??= f.properties!.food;
    this.applyCityPlantings(false);
    this.emitView();
    map.addSource("city-cells", { type: "geojson", data: data.cells });
    // 230 тыс. точек: тайлы режем только до 15-го зума, дальше карта растягивает готовые — меньше работы воркеру
    map.addSource("city-trees", { type: "geojson", data: { type: "FeatureCollection", features: [] }, maxzoom: 15, buffer: 16 });
    void data.trees.then((fc) => { if (fc && !this.destroyed) (map.getSource("city-trees") as GeoJSONSource | undefined)?.setData(fc); });
    map.addSource("city-picks", { type: "geojson", data: { type: "FeatureCollection", features: data.city.picks.map((p) => ({ type: "Feature", properties: { n: p.n }, geometry: { type: "Point", coordinates: p.ll } })) } });
    // слои города кладём под слои центра: центр всегда сверху и детальнее
    map.addLayer({ id: "city-heat", type: "fill", source: "city-cells", filter: ["==", ["get", "green"], 1], paint: { "fill-color": hexA(token("--heat-0"), 0.32), "fill-opacity": HEAT_OP, "fill-antialias": false } }, "heat-a");
    map.addLayer({ id: "city-hatch", type: "fill", source: "city-cells", paint: { "fill-pattern": "hatch", "fill-opacity": 0.55 } }, "heat-a");
    map.addLayer({ id: "city-canopy", type: "circle", source: "city-trees", minzoom: 12, paint: {
      "circle-color": dark ? "#3c5a3f" : "#7d9b6f", "circle-blur": 0.55, "circle-opacity": dark ? 0.8 : 0.6,
      "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 13, 3.2, 16, 11, 18.5, 30],
    } }, "heat-a");
    const VAL: ExpressionSpecification = ["get", "val"];
    // цветение, как в центре: янтарный ореол у полезных деревьев, которые цветут в выбранном месяце
    map.addLayer({ id: "city-bloom", type: "circle", source: "city-trees", filter: ["all", [">=", VAL, 1], bit("b", this.month)], paint: {
      "circle-color": "#ffb81c", "circle-blur": 1, "circle-opacity": 0.55,
      "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 11, 3, 13, 6, 16, 18, 18.5, 46],
    } }, "heat-a");
    const treePaint = {
      "circle-color": ["match", VAL, -1, token("--muted"), 0, token("--t0"), 1, token("--t1"), 2, token("--t2"), token("--t3")],
      "circle-opacity": ["case", ["<", VAL, 0], 0.45, 1],
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, ["case", [">=", VAL, 0], 1.4, 0.5], 13, ["case", [">=", VAL, 2], 1.8, 1.3], 16, ["case", [">=", VAL, 2], 4, 3.2], 18.5, ["case", [">=", VAL, 2], 9, 7]],
      "circle-stroke-color": token("--ink"),
    } as maplibregl.CircleLayerSpecification["paint"];
    map.addLayer({ id: "city-trees", type: "circle", source: "city-trees", filter: ["!=", ["get", "w"], 3], paint: treePaint }, "heat-a");
    // деревья парков и лесов (их больше всего) — только вблизи, когда их видно по одному
    map.addLayer({ id: "city-wood", type: "circle", source: "city-trees", minzoom: 12.5, filter: ["==", ["get", "w"], 3], paint: treePaint }, "heat-a");
    // точки посадки по городу: по две на район, там, где деревьев много, а корма нет
    map.addLayer({ id: "city-picks", type: "circle", source: "city-picks", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 5, 14, 9], "circle-color": "#ffb81c", "circle-opacity": 0.9,
      "circle-stroke-color": dark ? "#1a1408" : "#fff", "circle-stroke-width": 2,
    } }, "route");
    this.applyMonth(true);
    this.applyLayers();
    this.renderBees();
  }

  // ---------- посадки и выбор в городе ----------
  private city: CityLoaded | null = null;

  /** Индекс ячейки города под точкой или -1. */
  cityCellAt(lng: number, lat: number) {
    const c = this.city?.city;
    if (!c) return -1;
    const x = (lng - c.origin[0]) * c.mPerDeg[0], y = (c.origin[1] - lat) * c.mPerDeg[1];
    const col = Math.floor(x / c.cellM), row = Math.floor(y / c.cellM);
    if (col < 0 || row < 0 || col >= c.cols || row >= c.rows) return -1;
    return row * c.cols + col;
  }

  /** Выбрать ячейку города под точкой (вне детального центра). */
  selectCity(lng: number, lat: number) {
    const i = this.cityCellAt(lng, lat), info = i >= 0 ? this.cityCellInfo(i) : null;
    this.opts.onSelect(info ? { kind: "city", id: i, info } : null);
  }

  cityCellInfo(i: number): CityCellInfo | null {
    const d = this.city;
    if (!d) return null;
    const cell = d.city.cells.find((c) => c[0] === i);
    const f = d.cells.features.find((q) => q.id === i);
    if (!cell || !f) return null;
    const c = d.city.cellM, [lng0, lat0] = d.city.origin, [mx, my] = d.city.mPerDeg;
    const ll: [number, number] = [lng0 + ((i % d.city.cols) + 0.5) * c / mx, lat0 - (Math.floor(i / d.city.cols) + 0.5) * c / my];
    return { i, ll, trees: cell[1], ha: cell[2], verified: cell[4], district: d.city.districts[cell[5]]?.name ?? null, green: cell[6] === 1, food: f.properties!.food as number, base: f.properties!.base as number };
  }

  /** Посадки вне центра добавляют корм ячейкам города в радиусе полёта пчелы, как в центре. */
  private applyCityPlantings(push = true) {
    const d = this.city;
    if (!d) return;
    const add = new Map<number, number>();
    const [bw, bs, be, bn] = this.boot.meta.bbox;
    const R = 180, c = d.city.cellM;
    for (const p of this.plantings) {
      const pl = PLANT_BY_ID[p.plantId];
      if (!pl || pl.value < 1) continue;
      const [lng, lat] = toLL(this.boot.meta, p.x, p.y);
      if (lng > bw && lng < be && lat > bs && lat < bn) continue;
      const mask = pl.bloom.reduce((a, m) => a | (1 << (m - 1)), 0);
      const x = (lng - d.city.origin[0]) * d.city.mPerDeg[0], y = (d.city.origin[1] - lat) * d.city.mPerDeg[1];
      for (let r = Math.floor((y - R) / c); r <= Math.floor((y + R) / c); r++)
        for (let q = Math.floor((x - R) / c); q <= Math.floor((x + R) / c); q++) {
          if (q < 0 || r < 0 || q >= d.city.cols) continue;
          const cx = (q + 0.5) * c, cy = (r + 0.5) * c;
          if (Math.hypot(cx - x, cy - y) > R + c / 2) continue;
          const i = r * d.city.cols + q;
          add.set(i, (add.get(i) ?? 0) | mask);
        }
    }
    let changed = false;
    for (const f of d.cells.features) {
      const pr = f.properties!, food = (pr.base as number) | (add.get(f.id as number) ?? 0);
      if (pr.food !== food) { pr.food = food; changed = true; }
    }
    if (changed && push) (this.map.getSource("city-cells") as GeoJSONSource | undefined)?.setData(d.cells);
    if (changed && push) this.emitView();
  }

  private applyCityMonth(m: number, showHeat: boolean) {
    const map = this.map;
    if (!map.getLayer("city-heat")) return;
    const food = bit("food", m);
    // корм есть — цвет «есть», нет — цвет «нет» и штриховка, как в центре
    map.setPaintProperty("city-heat", "fill-color", ["case", food, hexA(token("--heat-2"), 0.42), hexA(token("--heat-0"), 0.32)]);
    map.setFilter("city-hatch", ["all", ["==", ["get", "green"], 1], ["!", food]]);
    map.setLayoutProperty("city-heat", "visibility", showHeat ? "visible" : "none");
    map.setLayoutProperty("city-hatch", "visibility", showHeat ? "visible" : "none");
    // как в центре: цветущие полезные — яркие с обводкой, остальные приглушены; зимой у лиственных нет кроны
    const winter = seasonOf(m) === "winter" || m === 11;
    const on: ExpressionSpecification = ["all", [">=", ["get", "val"], 1], bit("b", m)];
    const bare: ExpressionSpecification = winter ? ["==", ["get", "cf"], 0] : ["boolean", false];
    map.setFilter("city-bloom", on);
    for (const l of ["city-trees", "city-wood"]) {
      map.setPaintProperty(l, "circle-opacity", ["case", bare, 0, on, 1, ["<", ["get", "val"], 0], 0.45, 0.6]);
      map.setPaintProperty(l, "circle-stroke-width", ["case", bare, 0, on, 0.9, 0]);
    }
    map.setPaintProperty("city-canopy", "circle-opacity", ["case", bare, 0.1, isDark() ? 0.8 : 0.6]);
  }

  /** Объёмные здания нужны только в 3D: в 2D их не рисуем вовсе. */
  private addBuildings() {
    const map = this.map;
    const dark = isDark();
    if (!map.getLayer("building-3d") && map.getSource("openmaptiles")) {
      const h: ExpressionSpecification = ["coalesce", ["get", "render_height"], 9];
      // цвет по высоте: низкие дома темнее, высотки светлее — город читается объёмом
      const color: ExpressionSpecification = dark
        ? ["interpolate", ["linear"], h, 0, "#1f2a25", 20, "#2c3a33", 60, "#3d4f45", 120, "#566a5e"]
        : ["interpolate", ["linear"], h, 0, "#d6cfc1", 20, "#e3ddd0", 60, "#efe9dd", 120, "#faf6ee"];
      map.addLayer({ id: "building-3d", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 13,
        paint: {
          "fill-extrusion-color": color,
          // дома «вырастают» при приближении, а не появляются скачком
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, h],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.92,
          "fill-extrusion-vertical-gradient": true,
        } }, this.beforeId());
    }
    // мягкий свет с юго-запада и дымка на горизонте вместо пустого неба
    map.setLight({ anchor: "map", position: [1.4, 210, 35], color: dark ? "#ffe7b8" : "#fff4dc", intensity: dark ? 0.35 : 0.45 });
    map.setSky(dark
      ? { "sky-color": "#0b1310", "horizon-color": "#1f3a2c", "fog-color": "#0e1a15", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.55, "atmosphere-blend": 0.6 }
      : { "sky-color": "#bfdcf2", "horizon-color": "#f4ead4", "fog-color": "#efe8d8", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.6, "atmosphere-blend": 0.6 });
  }

  private applyTheme() {
    if (this.destroyed) return;
    this.map.setStyle(isDark() ? STYLE.dark : STYLE.light, { transformStyle: pruneStyle as never });
    // слои добавятся заново в style.load
  }

  // ---------- месяц ----------
  setMonth(m: number) {
    if (m === this.month) return;
    this.month = m;
    this.applyMonth(false);
  }

  private applyMonth(initial: boolean) {
    const map = this.map, m = this.month;
    if (!map.getLayer("heat-a")) return;
    const winter = seasonOf(m) === "winter" || m === 11;
    const showHeat = this.layers.has("heat") && !winter;
    if (initial) {
      map.setPaintProperty(`heat-${this.active}`, "fill-color", this.heatColor(m));
    } else {
      // перекраска кроссфейдом двух слоёв: меняются только opacity, плавно
      const next = this.active === "a" ? "b" : "a";
      map.setPaintProperty(`heat-${next}`, "fill-color", this.heatColor(m));
      map.setPaintProperty(`heat-${next}`, "fill-opacity", showHeat ? HEAT_OP : 0);
      map.setPaintProperty(`heat-${this.active}`, "fill-opacity", 0);
      this.active = next;
    }
    if (initial) {
      map.setPaintProperty("heat-a", "fill-opacity", this.active === "a" && showHeat ? HEAT_OP : 0);
      map.setPaintProperty("heat-b", "fill-opacity", this.active === "b" && showHeat ? HEAT_OP : 0);
    }
    map.setFilter("heat-hatch", ["==", ["get", `h${m}`], 0]);
    map.setLayoutProperty("heat-hatch", "visibility", showHeat ? "visible" : "none");
    this.applyCityMonth(m, showHeat);
    const on: ExpressionSpecification = ["all", [">=", V, 1], bloomsIn(m)];
    const bare: ExpressionSpecification = winter ? ["==", CONIFER, 0] : ["boolean", false];
    map.setPaintProperty("trees", "circle-opacity", ["case", bare, 0, on, 1, 0.42]);
    map.setPaintProperty("trees", "circle-stroke-width", ["case", bare, 1, on, 0.9, 0]);
    map.setPaintProperty("trees", "circle-stroke-color", ["case", bare, token("--t0"), token("--ink")]);
    // зимой у лиственных нет кроны; цветение — только у полезных видов в этом месяце
    map.setPaintProperty("tree-canopy", "circle-opacity", ["case", bare, 0.1, isDark() ? 0.8 : 0.6]);
    map.setFilter("tree-bloom", on);
    this.startBloomPulse();
    this.deck?.update(m, this.plantings);
  }

  private pulseT = 0;
  /** Ореол цветения медленно «дышит» (~10 кадров в секунду — достаточно для плавности, без нагрузки). */
  private startBloomPulse() {
    if (this.pulseT || reduceMotion() || this.opts.passive) return;
    const t0 = performance.now();
    this.pulseT = window.setInterval(() => {
      const map = this.map;
      if (this.destroyed || !map.getLayer("tree-bloom")) { clearInterval(this.pulseT); this.pulseT = 0; return; }
      // скрытая вкладка, пустой фильтр (месяц без цветения) или слой выключен: не перерисовываем карту зря
      if (document.hidden || map.isMoving() || map.getLayoutProperty("tree-bloom", "visibility") === "none") return;
      const k = (Math.sin((performance.now() - t0) / 700) + 1) / 2; // 0..1, период ~4.4 с
      // меняем только прозрачность: смена радиуса заставляла пересчитывать выражение по зуму на каждом кадре
      map.setPaintProperty("tree-bloom", "circle-opacity", 0.25 + k * 0.45);
    }, 150);
  }

  /** Полная модель (деревья, сетка) пришла в фоне: нужна симулятору и 3D. */
  attachModel(d: DistrictData) {
    this.model = d;
  }

  /** Новые расчёты сетки (симулятор, посадки). null: вернуть базовую сетку со статики. */
  setStats(stats: CellStats[] | null) {
    if (stats === this.stats) return;
    this.stats = stats;
    (this.map.getSource("cells") as GeoJSONSource | undefined)?.setData(this.cellsFC());
  }

  // ---------- видимость слоёв ----------
  setLayers(next: Set<LayerKey>) {
    this.layers = new Set(next);
    this.applyLayers();
  }

  private applyLayers() {
    const map = this.map;
    if (!map.getLayer("trees")) return;
    const vis = (id: string, on: boolean) => map.getLayer(id) && map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    vis("trees", this.layers.has("trees"));
    vis("tree-canopy", this.layers.has("trees"));
    vis("tree-bloom", this.layers.has("trees"));
    vis("city-trees", this.layers.has("trees"));
    vis("city-bloom", this.layers.has("trees"));
    vis("city-wood", this.layers.has("trees"));
    vis("city-picks", this.layers.has("recs"));
    vis("city-canopy", this.layers.has("trees"));
    vis("citizen", this.layers.has("citizen"));
    vis("drone-fill", this.layers.has("drone"));
    vis("drone-line", this.layers.has("drone"));
    vis("corr", this.layers.has("corridors"));
    vis("corr-glow", this.layers.has("corridors"));
    for (const id of ["route", "route-glow", "route-bridge"]) vis(id, this.layers.has("recs"));
    vis("car", this.layers.has("car"));
    vis("pano", this.layers.has("pano"));
    this.applyMonth(true);
    for (const k of ["car", "pano"] as const) if (this.layers.has(k)) this.ensureExtra(k);
    this.recMarkers.forEach((mk) => { mk.getElement().hidden = !this.layers.has("recs"); });
  }

  private async ensureExtra(k: "car" | "pano") {
    const map = this.map;
    if (map.getSource(k)) return;
    try {
      const fc = await loadLayer(k);
      if (this.destroyed || map.getSource(k) || !map.isStyleLoaded()) return;
      map.addSource(k, { type: "geojson", data: fc });
      map.addLayer(k === "car"
        ? { id: "car", type: "circle", source: "car", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 1.2, 17, 3.5], "circle-color": token("--ink"), "circle-opacity": 0.55 } }
        : { id: "pano", type: "circle", source: "pano", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 2, 17, 5], "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": token("--ink"), "circle-stroke-width": 1.2, "circle-stroke-opacity": 0.65 } },
      "trees");
      map.setLayoutProperty(k, "visibility", this.layers.has(k) ? "visible" : "none");
    } catch {
      this.opts.onError("Слой не загрузился. Попробуйте включить его ещё раз.");
    }
  }

  // ---------- рекомендации и посадки (DOM-маркеры: их мало, зато доступны с клавиатуры) ----------
  setRecs(recs: Recommendation[]) {
    this.recs = recs;
    this.renderRecs();
  }

  private routeFC(): GeoJSON.FeatureCollection {
    if (this.opts.passive || this.recs.length < 2) return { type: "FeatureCollection", features: [] };
    return routeGeoJSON(this.boot.meta, this.recs) as GeoJSON.FeatureCollection;
  }

  private renderRecs() {
    (this.map.getSource("route") as GeoJSONSource | undefined)?.setData(this.routeFC());
    if (this.opts.passive) return;
    this.recMarkers.forEach((m) => m.remove());
    this.recMarkers = this.recs.map((r) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "rec-pin";
      el.setAttribute("aria-label", `Рекомендация ${r.index}: ${r.plants.map((p) => p.name).join(", ")}, ${r.short}`);
      el.innerHTML = `<span class="rec-ring" aria-hidden="true"></span><span class="rec-ring rec-ring-2" aria-hidden="true"></span><b>${r.index}</b>`;
      el.style.setProperty("--d", `${(r.index * 0.3) % 2.6}s`);
      el.hidden = !this.layers.has("recs");
      el.addEventListener("click", (e) => { e.stopPropagation(); this.opts.onSelect({ kind: "rec", id: r.index }); });
      return new maplibregl.Marker({ element: el }).setLngLat(toLL(this.boot.meta, r.x, r.y)).addTo(this.map);
    });
    this.renderBees();
  }

  // ---------- пчёлы: летают по ароматному маршруту между точками посадки ----------
  private bees: { mk: maplibregl.Marker; a: [number, number]; b: [number, number]; t0: number; dur: number }[] = [];
  private beeRaf = 0;

  private renderBees() {
    cancelAnimationFrame(this.beeRaf);
    this.bees.forEach((b) => b.mk.remove());
    this.bees = [];
    if (this.opts.passive || this.recs.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // тот же ароматный маршрут, что в панели: от точки №1 каждый раз к ближайшей
    const legs: [[number, number], [number, number]][] = [];
    const route = scentRoute(this.recs).order.map((i) => this.recs.find((r) => r.index === i)!);
    for (let i = 0; i + 1 < route.length; i++) legs.push([[route[i].x, route[i].y], [route[i + 1].x, route[i + 1].y]]);
    // по городу: от каждой точки посадки к ближайшей соседней, а самые близкие к центру — к центру
    const picks = (this.city?.city.picks ?? []).map((p) => toXY(this.boot.meta, p.ll[0], p.ll[1]));
    const seen = new Set<string>();
    for (const [k, a] of picks.entries()) {
      const others = [...picks.filter((_, j) => j !== k), [route[0].x, route[0].y] as [number, number]];
      const b = others.reduce((best, q) => (Math.hypot(q[0] - a[0], q[1] - a[1]) < Math.hypot(best[0] - a[0], best[1] - a[1]) ? q : best));
      const key = [a, b].map((p) => p.join(",")).sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      legs.push([a, b]);
    }
    const now = performance.now();
    for (const [i, [a, b]] of legs.entries()) {
      const el = document.createElement("div");
      el.className = "map-bee";
      el.setAttribute("aria-hidden", "true");
      el.innerHTML = BEE_SVG;
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.bees.push({
        mk: new maplibregl.Marker({ element: el }).setLngLat(toLL(this.boot.meta, a[0], a[1])).addTo(this.map),
        a, b, t0: now - i * 1700, dur: Math.min(40000, Math.max(5000, d * 14)),
      });
    }
    const tick = (t: number) => {
      if (this.destroyed) return;
      if (document.hidden) { this.beeRaf = requestAnimationFrame(tick); return; }
      const show = this.layers.has("recs");
      // пчёл за краем экрана не двигаем: на всю Алматы их два десятка, а видно обычно несколько
      const vb = this.map.getBounds().toArray(), pad = 0.01;
      const inView = (x: number, y: number) => { const [lng, lat] = toLL(this.boot.meta, x, y); return lng > vb[0][0] - pad && lng < vb[1][0] + pad && lat > vb[0][1] - pad && lat < vb[1][1] + pad; };
      for (const bee of this.bees) {
        const el = bee.mk.getElement();
        const vis = show && (inView(...bee.a) || inView(...bee.b) || inView((bee.a[0] + bee.b[0]) / 2, (bee.a[1] + bee.b[1]) / 2));
        el.hidden = !vis;
        if (!vis) continue;
        // туда и обратно, с паузой у цветов на концах
        const p = ((t - bee.t0) % (bee.dur * 2)) / bee.dur;
        const leg = p < 1 ? p : 2 - p;
        const e = Math.min(1, Math.max(0, (leg - 0.08) / 0.84));
        const s = e * e * (3 - 2 * e);
        const [ax, ay] = bee.a, [bx, by] = bee.b;
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        // пчела не летит по линейке: петляет поперёк пути
        const wob = Math.sin(s * Math.PI * 5 + bee.t0) * Math.min(35, len * 0.06) * Math.sin(s * Math.PI);
        const x = ax + dx * s - (dy / len) * wob, y = ay + dy * s + (dx / len) * wob;
        bee.mk.setLngLat(toLL(this.boot.meta, x, y));
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI + (p < 1 ? 0 : 180);
        (el.firstElementChild as HTMLElement | null)?.style.setProperty("transform", `rotate(${ang}deg)`);
      }
      this.beeRaf = requestAnimationFrame(tick);
    };
    this.beeRaf = requestAnimationFrame(tick);
  }

  setPlantings(list: Planting[]) {
    this.plantings = list;
    if (this.opts.passive) return;
    const keep = new Set(list.map((p) => p.id));
    for (const [id, mk] of this.plantMarkers) if (!keep.has(id)) { mk.remove(); this.plantMarkers.delete(id); }
    // точки одной рекомендации показываем одним ростком
    const byHub = new Map<string, Planting[]>();
    for (const p of list) {
      const key = p.recIndex ? `rec-${p.recIndex}` : p.hub ?? p.id;
      (byHub.get(key) ?? byHub.set(key, []).get(key)!).push(p);
    }
    for (const [key, ps] of byHub) {
      if (this.plantMarkers.has(key)) continue;
      const p = ps[0];
      const plants = ps.map((q) => PLANT_BY_ID[q.plantId]).filter(Boolean);
      const months = [...new Set(plants.flatMap((q) => q.bloom))];
      const tree = plants.some((q) => q.kind === "tree");
      const el = document.createElement("button");
      el.type = "button";
      el.className = `grow-pin${this.grown.has(key) || reduceMotion() ? " grown" : ""}`;
      el.setAttribute("aria-label", `Посадка: ${plants.map((q) => q.name).join(", ")}, цветёт ${monthsText(months)}`);
      const rec = p.recIndex ? this.recs.find((r) => r.index === p.recIndex) : undefined;
      el.innerHTML = growSVG(tree, rec ? rec.closed.length : months.length);
      el.addEventListener("click", (e) => { e.stopPropagation(); this.opts.onSelect({ kind: "planting", id: p.id }); });
      const [x, y] = rec ? [rec.x, rec.y] : [p.x, p.y];
      const mk = new maplibregl.Marker({ element: el, anchor: "bottom", offset: p.recIndex ? [0, -14] : [0, 0] }).setLngLat(toLL(this.boot.meta, x, y)).addTo(this.map);
      this.plantMarkers.set(key, mk);
      this.grown.add(key);
    }
    for (const [id, mk] of this.plantMarkers) if (!byHub.has(id)) { mk.remove(); this.plantMarkers.delete(id); }
    this.deck?.update(this.month, list);
    this.applyCityPlantings();
  }

  setCorridors(links: Corridors["links"]) {
    this.corridors = links;
    (this.map.getSource("corr") as GeoJSONSource | undefined)?.setData(this.corrFC());
  }

  private corrFC(): GeoJSON.FeatureCollection {
    const meta = this.boot.meta;
    return {
      type: "FeatureCollection",
      features: this.corridors.map((l) => ({
        type: "Feature", properties: { kind: l.kind, len: l.len },
        geometry: { type: "LineString", coordinates: [toLL(meta, l.a[0], l.a[1]), toLL(meta, l.b[0], l.b[1])] },
      })),
    };
  }

  // ---------- выделение и камера ----------
  setSelection(s: Selection) {
    this.sel = s;
    this.applySelection();
  }

  private applySelection() {
    const src = this.map.getSource("sel") as GeoJSONSource | undefined;
    if (!src) return;
    const s = this.sel, meta = this.boot.meta;
    let pt: [number, number] | null = null, r = 10;
    if (s?.kind === "tree") pt = s.lngLat;
    if (s?.kind === "cell") { pt = toLL(meta, ((s.id % meta.cols) + 0.5) * meta.cellM, (Math.floor(s.id / meta.cols) + 0.5) * meta.cellM); r = 22; }
    if (s?.kind === "city") { pt = s.info.ll; r = 30; }
    this.recMarkers.forEach((m, i) => m.getElement().classList.toggle("is-active", s?.kind === "rec" && this.recs[i]?.index === s.id));
    src.setData({ type: "FeatureCollection", features: pt ? [{ type: "Feature", properties: { r }, geometry: { type: "Point", coordinates: pt } }] : [] });
  }

  flyTo(lngLat: [number, number], zoom = 16.2) {
    const pad = window.innerWidth >= 1024 ? { right: 400, left: 0, top: 40, bottom: 140 } : { bottom: window.innerHeight * 0.5, top: 60, left: 0, right: 0 };
    this.map.flyTo({ center: lngLat, zoom, padding: pad, duration: reduceMotion() ? 0 : 1100, essential: true });
  }

  flyToXY(x: number, y: number, zoom?: number) {
    this.flyTo(toLL(this.boot.meta, x, y), zoom);
  }

  fitDistrict() {
    const [w, s, e, n] = this.boot.meta.bbox;
    this.map.fitBounds([[w, s], [e, n]], { padding: fitPadding(), duration: reduceMotion() ? 0 : 800 });
  }

  zoomBy(d: number) {
    this.map.easeTo({ zoom: this.map.getZoom() + d, duration: reduceMotion() ? 0 : 250 });
  }

  setPlacing(on: boolean) {
    this.placing = on;
    this.map.getCanvas().style.cursor = on ? "crosshair" : "";
  }

  // ---------- 3D (deck.gl грузится только по кнопке) ----------
  async set3D(on: boolean): Promise<boolean> {
    if (on === this.is3D) return true;
    this.is3D = on;
    const map = this.map;
    map.dragRotate[on ? "enable" : "disable"]();
    map.touchPitch[on ? "enable" : "disable"]();
    if (!on) {
      if (map.getLayer("building-3d")) map.removeLayer("building-3d");
      map.setSky({ "sky-color": "transparent", "horizon-color": "transparent", "fog-color": "transparent", "atmosphere-blend": 0 });
      this.deck?.destroy();
      this.deck = null;
      map.easeTo({ pitch: 0, bearing: 0, duration: reduceMotion() ? 0 : 800 });
      map.once("moveend", () => { if (!this.is3D) map.setMaxPitch(65); });
      return true;
    }
    try {
      const { createDeck } = await import("./deck3d");
      if (!this.is3D || this.destroyed || !this.model) return false;
      this.addBuildings();
      this.deck = createDeck(map, this.model, this.recs, () => this.layers);
      this.deck.update(this.month, this.plantings);
      // кинематографичный облёт: наклон, поворот и плавное приближение по дуге
      map.setMaxPitch(78); // чтобы был виден горизонт с дымкой
      map.flyTo({ center: map.getCenter(), pitch: 70, bearing: -28, zoom: Math.max(map.getZoom(), 15.4), duration: reduceMotion() ? 0 : 2400, curve: 1.2, essential: false });
      return true;
    } catch (e) {
      console.error(e);
      this.is3D = false;
      this.opts.onError("3D не запустилось на этом устройстве (нужен WebGL2). Карта осталась в 2D.");
      return false;
    }
  }

  destroy() {
    this.destroyed = true;
    this.cleanup.forEach((f) => f());
    this.deck?.destroy();
    this.recMarkers.forEach((m) => m.remove());
    this.plantMarkers.forEach((m) => m.remove());
    cancelAnimationFrame(this.beeRaf);
    clearInterval(this.pulseT);
    this.bees.forEach((b) => b.mk.remove());
    this.map.remove();
  }
}

/** Пчела сверху (смотрит вправо, поворот задаёт контроллер): полосатое брюшко, крылья взмахивают в CSS. */
const BEE_SVG = `<svg width="22" height="22" viewBox="-11 -11 22 22"><g>
<ellipse class="bee-wing" cx="-1" cy="-5" rx="4.5" ry="3" fill="rgba(235,245,255,.75)" stroke="rgba(255,255,255,.9)" stroke-width=".6"/>
<ellipse class="bee-wing bee-wing-2" cx="-1" cy="5" rx="4.5" ry="3" fill="rgba(235,245,255,.75)" stroke="rgba(255,255,255,.9)" stroke-width=".6"/>
<ellipse cx="-1.5" cy="0" rx="6" ry="3.6" fill="#ffb81c" stroke="#2a1a05" stroke-width=".8"/>
<path d="M-4 -3.3v6.6M-1.4 -3.6v7.2M1.2 -3.3v6.6" stroke="#2a1a05" stroke-width="1.3"/>
<circle cx="5.6" cy="0" r="2.4" fill="#2a1a05"/></g></svg>`;

/** Росток: стебель, листья, крона, цветы. Анимация только transform/opacity (CSS). */
function growSVG(tree: boolean, months: number) {
  const dots = [[-9, -44], [6, -48], [11, -36], [-12, -33], [0, -40], [4, -30], [-5, -50]]
    .map(([dx, dy], k) => `<circle cx="${dx}" cy="${dy}" r="2.4" style="--k:${k}"/>`).join("");
  return `<svg class="grow" width="48" height="66" viewBox="-24 -62 48 66" aria-hidden="true">
<ellipse class="soil" cx="0" cy="0" rx="12" ry="3.5"/>
<g class="stem"><path d="M0 0 C 1.5 -10 -1.5 -20 0 -32"/></g>
<g class="leaves"><path d="M0 -12 q -9 -3 -11 -11 q 9 0 11 11z"/><path d="M0 -19 q 9 -3 11 -11 q -9 0 -11 11z"/></g>
<g class="crown">${tree ? `<circle cx="0" cy="-40" r="13"/><circle cx="-10" cy="-33" r="9"/><circle cx="10" cy="-33" r="9"/>` : `<circle cx="0" cy="-36" r="9"/><circle cx="-8" cy="-30" r="6"/><circle cx="8" cy="-30" r="6"/>`}</g>
<g class="bloomdots">${dots}</g></svg><span class="grow-lbl">+${months} мес. корма</span>`;
}
