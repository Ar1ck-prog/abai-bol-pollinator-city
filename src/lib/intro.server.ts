import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getPlant } from "./plants";
import { computeZones, SEED_POINTS } from "./zones";

// Данные кинематографичной сцены на главной, в локальных метрах района (как в prototype/almaty.json:
// x вправо, y вниз, 1 единица = 2 м). Всё настоящее: здания и деревья из OSM, зоны из src/lib/zones.ts.

export interface IntroData {
  w: number;
  h: number;
  /** здания: [этажность, x0, y0, x1, y1, …] */
  b: number[][];
  /** деревья: x, y, ценность для пчёл 0..3 — плоский массив */
  t: number[];
  /** зоны H3: id, контур [x,y,…], сколько полезных растений цветёт в каждом месяце 1..12 */
  z: { id: string; p: number[]; f: number[] }[];
  /** главные улицы: полилинии [x,y,…] */
  r: number[][];
}

let cache: IntroData | null = null;

export function getIntroData(): IntroData {
  if (cache) return cache;
  const raw = JSON.parse(readFileSync(path.join(process.cwd(), "data", "raw", "almaty.json"), "utf8"));
  const [, LON0, LAT0] = raw.bbox as number[]; // [minLat, minLon, maxLat, maxLon]
  const sc = raw.scale as number;
  const X = (lng: number) => Math.round(((lng - LON0) * 81068) / sc);
  const Y = (lat: number) => Math.round(((LAT0 - lat) * 111132) / sc);

  const b: number[][] = (raw.b3 as [number, number[]][]).map(([lv, pts]) => [lv, ...pts]);

  const t: number[] = [];
  for (const p of SEED_POINTS) t.push(X(p.lng), Y(p.lat), getPlant(p.plantId)?.pollinatorValue ?? 0);

  // bloomByMonth не зависит от выбранного месяца, поэтому хватает одного расчёта
  const z = computeZones(8).map((zone) => ({
    id: zone.id,
    p: zone.polygon.slice(0, -1).flatMap(([lng, lat]) => [X(lng), Y(lat)]),
    f: zone.bloomByMonth,
  }));

  // главные улицы из SVG-путей прототипа: "M x y L x y …"
  const r: number[][] = [];
  for (const key of ["major", "minor"]) {
    const d: string = raw.roads?.[key] ?? "";
    for (const seg of d.split("M").slice(1)) {
      const nums = seg.replace(/L/g, " ").trim().split(/\s+/).map(Number);
      if (nums.length >= 4 && nums.every(Number.isFinite)) r.push(key === "major" ? [1, ...nums] : [0, ...nums]);
    }
  }

  cache = { w: raw.W, h: raw.H, b, t, z, r };
  return cache;
}
