import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { MapBoot } from "./boot";
import { placeType, planItems, scentRoute } from "./plan";
import type { ReportFacts, ReportZone } from "./report";
import { SEASON, TREE_SPECIES } from "./species";
import {
  toLL as llOf, computeCells, computeCorridors, computeDistrict, computeRecommendations, forageCoverage,
  heatClass, hungriestMonth, parseCells, parseTrees, plantingsForRec, type Meta,
} from "./model";

// Данные читаются один раз при сборке: все страницы с цифрами статические.
const dir = path.join(process.cwd(), "public", "data");
const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8"));

let cache: ReturnType<typeof build> | null = null;

function build() {
  const meta = read("meta.json") as Meta;
  const trees = parseTrees(meta, read("trees.geojson"));
  const cells = parseCells(meta, read("cells.geojson"));
  const stats = computeCells(cells, trees);
  const district = computeDistrict(cells, stats, trees);
  const recs = computeRecommendations(meta, cells, stats);
  const hungryMonth = hungriestMonth(cells, stats);
  const plantings = recs.flatMap(plantingsForRec);
  const statsAfter = computeCells(cells, trees, plantings);
  const districtAfter = computeDistrict(cells, statsAfter, trees, plantings);
  const corrBefore = computeCorridors(cells, stats, [], hungryMonth);
  const corrAfter = computeCorridors(cells, statsAfter, plantings, hungryMonth, stats);
  return {
    meta, trees, cells, stats, district, recs, hungryMonth,
    coverage: forageCoverage(cells, stats),
    coverageAfter: forageCoverage(cells, statsAfter),
    districtAfter, corrBefore, corrAfter,
  };
}

export function getDistrict() {
  return (cache ??= build());
}

/** Компактная сводка для страниц и для промпта ИИ-отчёта. */
export function getSummary() {
  const d = getDistrict();
  return {
    trees: d.district.trees,
    identified: d.district.identified,
    usefulShare: d.district.usefulShare,
    gapMonths: d.district.gapMonths,
    hungryShare: d.district.hungryShare,
    hungryCells: d.district.hungryCells,
    greenCells: d.district.greenCells,
    bloomByMonth: d.district.bloomByMonth,
    coverage: d.coverage,
    coverageAfter: d.coverageAfter,
    hungryMonth: d.hungryMonth,
    reachBefore: d.corrBefore.reach,
    reachAfter: d.corrAfter.reach,
    recs: d.recs.map((r) => ({
      index: r.index, place: r.place, short: r.short, gaps: r.gaps, closed: r.closed,
      plants: r.plants.map((p) => p.id), hungry: r.hungry, replace: r.replace,
      green: r.green, useful: r.useful, cell: r.cell,
    })),
  };
}
export type Summary = ReturnType<typeof getSummary>;


/** Стартовые данные /map: всё, что нужно для первого кадра без расчётов в браузере. */
export function getMapBoot(): MapBoot {
  const d = getDistrict();
  const { meta, cells, stats } = d;
  const monthShare = new Array(13).fill(0);
  const reach = new Array(13).fill(0);
  const networks = new Array(13).fill(0);
  let all = 0;
  cells.forEach((c) => { if (!c.wet) all++; });
  for (let m = 1; m <= 12; m++) {
    let fed = 0;
    stats.forEach((s, i) => { if (!cells[i].wet && s.f[m] > 0) fed++; });
    monthShare[m] = Math.round((fed / Math.max(1, all)) * 100);
    if (SEASON.includes(m as never)) {
      const c = computeCorridors(cells, stats, [], m);
      reach[m] = c.reach;
      networks[m] = c.networks;
    }
  }
  return {
    meta,
    trees: d.district.trees, identified: d.district.identified, usefulShare: d.district.usefulShare, hungryShare: d.district.hungryShare,
    bloomByMonth: d.district.bloomByMonth, gapMonths: d.district.gapMonths, hungryMonth: d.hungryMonth,
    monthShare, coverage: d.coverage, reach, networks,
    recs: d.recs.map((r) => ({
      index: r.index, x: r.x, y: r.y, lngLat: llOf(meta, r.x, r.y), plants: r.plants.map((p) => p.id),
      gaps: r.gaps, closed: r.closed, place: r.place, short: r.short, hungry: r.hungry, replace: r.replace,
      green: r.green, useful: r.useful, cell: r.cell,
    })),
  };
}

/** Сетка с готовыми классами корма по месяцам: MapLibre грузит её по URL и парсит в воркере. */
export function getHeatGeoJSON() {
  const { meta, cells, stats } = getDistrict();
  const ring = (x: number, y: number) => {
    const S = meta.cellM;
    return [[x, y], [x + S, y], [x + S, y + S], [x, y + S], [x, y]].map(([a, b]) => llOf(meta, a, b).map((v) => Math.round(v * 1e5) / 1e5));
  };
  return {
    type: "FeatureCollection",
    features: cells.map((c, i) => {
      const s = stats[i];
      const props: Record<string, number | string> = { i, w: c.wet ? 1 : 0, g: s.green, u: s.useful, p: s.poor, r: c.road, n: c.street, pk: c.park };
      let fm = "";
      for (let m = 1; m <= 12; m++) {
        props[`h${m}`] = c.wet ? -1 : heatClass(s.f[m]);
        if (s.f[m] > 0) fm += `,${m}`;
      }
      props.fm = fm + ",";
      return { type: "Feature", id: i, properties: props, geometry: { type: "Polygon", coordinates: [ring(c.x, c.y)] } };
    }),
  };
}

// ---------- облёт дрона на главной ----------

const TREE_VALUE: Record<string, number> = Object.fromEntries(Object.entries(TREE_SPECIES).map(([k, v]) => [k, v.value]));

export interface HeroData {
  w: number;
  h: number;
  park: string;
  /** SVG-пути (в координатах окна): парки, дороги, здания */
  parks: string;
  roads: string;
  bld: string;
  trees: [number, number, number][]; // x, y, ценность
  cells: [number, number, number][]; // x, y, класс корма в августе
  cell: number;
  recs: [number, number][];
}

/** Оставляет подпути SVG, задевающие окно, и сдвигает их в координаты окна. */
function clipPath(d: string, x0: number, y0: number, w: number, h: number, pad = 30) {
  const out: string[] = [];
  for (const sub of d.split("M").filter(Boolean)) {
    const nums = sub.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    let hit = false;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const x = nums[i], y = nums[i + 1];
      if (x >= x0 - pad && x <= x0 + w + pad && y >= y0 - pad && y <= y0 + h + pad) { hit = true; break; }
    }
    if (!hit) continue;
    let k = 0;
    out.push("M" + sub.replace(/-?\d+(?:\.\d+)?/g, (n) => String(Math.round(Number(n) - (k++ % 2 === 0 ? x0 : y0)))));
  }
  return out.join("");
}

export function getHeroData(): HeroData {
  const raw = JSON.parse(readFileSync(path.join(process.cwd(), "data", "raw", "almaty.json"), "utf8"));
  const { cells, stats, trees, recs } = getDistrict();
  const S = raw.scale as number; // м на пиксель прототипа
  const park = (raw.parks as { n: string; a: number; cx: number; cy: number }[]).slice().sort((a, b) => b.a - a.a).find((p) => /панфилов/i.test(p.n))!;
  const W = 560, H = 400;
  const x0 = Math.max(0, Math.min(raw.W - W, park.cx - W / 2)), y0 = Math.max(0, Math.min(raw.H - H, park.cy - H / 2));
  const inWin = (x: number, y: number, m = 0) => x >= x0 - m && x <= x0 + W + m && y >= y0 - m && y <= y0 + H + m;
  return {
    w: W, h: H, park: park.n,
    parks: clipPath(raw.parksAll + raw.green, x0, y0, W, H),
    roads: clipPath(raw.roads.major + raw.roads.minor, x0, y0, W, H),
    bld: clipPath(raw.bld, x0, y0, W, H),
    trees: trees.filter((t) => inWin(t.x / S, t.y / S)).map((t) => [Math.round(t.x / S - x0), Math.round(t.y / S - y0), TREE_VALUE[t.s] ?? 0]),
    cells: cells.filter((c) => !c.wet && inWin(c.cx / S, c.cy / S, 40)).map((c) => [Math.round(c.x / S - x0), Math.round(c.y / S - y0), heatClass(stats[c.i].f[8])]),
    cell: raw.CS as number,
    recs: recs.filter((r) => inWin(r.x / S, r.y / S)).map((r) => [Math.round(r.x / S - x0), Math.round(r.y / S - y0)]),
  };
}

// ---------- отчёт для акимата ----------

/** Факты и зоны для отчёта по выбранным точкам (пусто: все). Эффект считается той же моделью, что симулятор. */
export function reportData(want: number[] | null) {
  const s = getSummary();
  const d = getDistrict();
  const picked = s.recs.filter((r) => !want || !want.length || want.includes(r.index));
  const plantings = d.recs.filter((r) => picked.some((p) => p.index === r.index)).flatMap(plantingsForRec);
  const after = computeCells(d.cells, d.trees, plantings);
  const facts: ReportFacts = {
    trees: s.trees, usefulShare: s.usefulShare, gapMonths: s.gapMonths, hungryShare: s.hungryShare, hungryMonth: s.hungryMonth,
    reachBefore: s.reachBefore,
    reachAfter: computeCorridors(d.cells, after, plantings, s.hungryMonth, d.stats).reach,
    coverage: s.coverage, coverageAfter: forageCoverage(d.cells, after),
  };
  const zones: ReportZone[] = picked.map((r) => {
    const full = d.recs.find((x) => x.index === r.index)!;
    const pt = placeType(d.cells[r.cell]);
    return {
      index: r.index, place: r.place, plants: r.plants, gaps: r.gaps, closed: r.closed,
      hungry: r.hungry, replace: r.replace, green: r.green, useful: r.useful,
      placeType: pt, items: planItems(full.plants, r.gaps, pt),
    };
  });
  const route = scentRoute(d.recs.filter((r) => picked.some((p) => p.index === r.index)));
  return { facts, zones, route };
}
