// Модель района: корм по ячейкам сетки, KPI, рекомендации, пчелиные коридоры.
// Чистые функции без DOM: работают и при статической генерации, и в браузере (симулятор).
// Формулы те же, что в прототипе, описаны на странице /how.

import { PLANTS, SEASON, TREE_SPECIES, UNKNOWN_SPECIES, type Month, type Plant } from "./species";

export interface Meta {
  bbox: [number, number, number, number];
  origin: [number, number];
  mPerDeg: [number, number];
  sizeM: [number, number];
  cellM: number;
  cols: number;
  rows: number;
  names: string[];
  parks: { n: string; c: [number, number]; a: number }[];
  drone: { park: string; poly: [number, number][] };
  streetLabels: { n: string; c: [number, number]; a: number }[];
}

export interface Tree {
  id: number;
  lng: number;
  lat: number;
  x: number; // метры от северо-западного угла
  y: number;
  s: string; // ключ вида
  c: number; // контекст: 0 отдельное, 1 аллея, 2 массив
  src: number; // 1 дрон, 2 машина, 4 панорама, 8 житель
  cf: number; // уверенность, %
  st: number; // индекс улицы
  pk: number; // индекс парка
}

export interface Cell {
  i: number;
  x: number; // левый верхний угол, м
  y: number;
  cx: number;
  cy: number;
  road: number; // % площади под дорогами
  street: number;
  park: number;
  wet: boolean;
}

export interface Planting {
  id: string;
  plantId: string;
  x: number;
  y: number;
  source: "rec" | "user";
  recIndex?: number;
  /** посадки одного умного подбора показываем одним ростком */
  hub?: string;
}

export interface CellStats {
  /** f[m] — сумма ценности цветущих растений в радиусе R, m = 1..12 */
  f: number[];
  green: number;
  useful: number;
  poor: number;
}

export interface Recommendation {
  index: number;
  cell: number;
  x: number;
  y: number;
  gaps: Month[];
  closed: Month[];
  plants: Plant[];
  place: string;
  short: string;
  hungry: boolean;
  replace: boolean;
  green: number;
  useful: number;
}

/** Радиус, в котором растение кормит ячейку: 180 м (как в прототипе). */
export const FORAGE_R = 180;
/** Дальность полёта диких пчёл за кормом 300–600 м; для коридоров берём середину. */
export const BEE_RANGE = 450;

export const toXY = (meta: Meta, lng: number, lat: number): [number, number] => [
  (lng - meta.origin[0]) * meta.mPerDeg[0],
  (meta.origin[1] - lat) * meta.mPerDeg[1],
];
export const toLL = (meta: Meta, x: number, y: number): [number, number] => [
  meta.origin[0] + x / meta.mPerDeg[0],
  meta.origin[1] - y / meta.mPerDeg[1],
];

// детерминированный генератор, чтобы рекомендации не прыгали между сборками
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type GeoFC = { features: { id?: number | string; geometry: { coordinates: unknown }; properties: Record<string, unknown> }[] };

export function parseTrees(meta: Meta, fc: GeoFC): Tree[] {
  return fc.features.map((f, i) => {
    const [lng, lat] = f.geometry.coordinates as [number, number];
    const p = f.properties as { s: string; c: number; src: number; cf: number; st: number; pk: number };
    const [x, y] = toXY(meta, lng, lat);
    return { id: i, lng, lat, x, y, ...p };
  });
}

export function parseCells(meta: Meta, fc: GeoFC): Cell[] {
  const S = meta.cellM;
  return fc.features.map((f) => {
    const p = f.properties as { i: number; r: number; n: number; p: number; w: number };
    const x = (p.i % meta.cols) * S, y = Math.floor(p.i / meta.cols) * S;
    return { i: p.i, x, y, cx: x + S / 2, cy: y + S / 2, road: p.r, street: p.n, park: p.p, wet: !!p.w };
  });
}

interface Source { x: number; y: number; value: number; bloom: readonly number[] }

function sourcesOf(trees: Tree[], plantings: Planting[]): Source[] {
  // value -1: дерево есть (зелень), но вид не определён — ни «полезным», ни «бесполезным» не считаем
  const out: Source[] = trees.map((t) => {
    const sp = TREE_SPECIES[t.s] ?? TREE_SPECIES[UNKNOWN_SPECIES];
    return { x: t.x, y: t.y, value: sp.unknown ? -1 : sp.value, bloom: sp.bloom };
  });
  for (const p of plantings) {
    const pl = PLANTS.find((q) => q.id === p.plantId);
    if (pl) out.push({ x: p.x, y: p.y, value: pl.value, bloom: pl.bloom });
  }
  return out;
}

/** Корм по каждой ячейке. Сетка-индекс, чтобы не перебирать все пары. */
export function computeCells(cells: Cell[], trees: Tree[], plantings: Planting[] = []): CellStats[] {
  const src = sourcesOf(trees, plantings);
  const B = FORAGE_R;
  const grid = new Map<string, Source[]>();
  for (const s of src) {
    const k = `${Math.floor(s.x / B)}:${Math.floor(s.y / B)}`;
    let l = grid.get(k);
    if (!l) grid.set(k, (l = []));
    l.push(s);
  }
  const nTrees = trees.length;
  return cells.map((c) => {
    const st: CellStats = { f: new Array(13).fill(0), green: 0, useful: 0, poor: 0 };
    const gx = Math.floor(c.cx / B), gy = Math.floor(c.cy / B);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = grid.get(`${gx + a}:${gy + b}`);
        if (!l) continue;
        for (const s of l) {
          if (Math.hypot(s.x - c.cx, s.y - c.cy) > B) continue;
          st.green++;
          if (s.value >= 2) st.useful++;
          if (s.value === 0) st.poor++;
          if (s.value >= 1) for (const m of s.bloom) st.f[m] += s.value;
        }
      }
    void nTrees;
    return st;
  });
}

/** Класс тепловой сетки: 0 голодно, 1 мало, 2 есть, 3 много. */
export const heatClass = (v: number) => (v <= 0 ? 0 : v < 3 ? 1 : v < 8 ? 2 : 3);

export interface District {
  trees: number;
  /** у скольких деревьев вид подтверждён наблюдением */
  identified: number;
  usefulShare: number;
  bloomByMonth: number[]; // 13 элементов, [m] — число цветущих полезных растений
  gapMonths: Month[];
  hungryShare: number;
  greenCells: number;
  hungryCells: number;
  plantings: number;
}

export function computeDistrict(cells: Cell[], stats: CellStats[], trees: Tree[], plantings: Planting[] = []): District {
  const bloom = new Array(13).fill(0);
  for (const t of trees) {
    const sp = TREE_SPECIES[t.s];
    if (sp && !sp.unknown && sp.value >= 2) for (const m of sp.bloom) bloom[m]++;
  }
  for (const p of plantings) {
    const pl = PLANTS.find((q) => q.id === p.plantId);
    if (pl && pl.value >= 2) for (const m of pl.bloom) bloom[m]++;
  }
  // Разрыв считаем по исходному району: месяцы, где цветёт меньше 12% от пика.
  const max = Math.max(...SEASON.map((m) => bloom[m]));
  const gapMonths = SEASON.filter((m) => bloom[m] < max * 0.12);
  // доля полезных — среди деревьев с известным видом: про остальные мы честно не знаем
  const known = trees.filter((t) => TREE_SPECIES[t.s] && !TREE_SPECIES[t.s].unknown);
  const useful = known.filter((t) => TREE_SPECIES[t.s].value >= 2).length;
  let greenCells = 0, hungry = 0;
  stats.forEach((s, i) => {
    if (cells[i].wet || s.green < 12) return;
    greenCells++;
    if (s.useful / s.green < 0.2) hungry++;
  });
  return {
    trees: trees.length,
    identified: known.length,
    usefulShare: Math.round((useful / Math.max(1, known.length)) * 100),
    bloomByMonth: bloom,
    gapMonths,
    hungryShare: Math.round((hungry / Math.max(1, greenCells)) * 100),
    greenCells,
    hungryCells: hungry,
    plantings: plantings.length,
  };
}

/** Доля сезона (месяцы × ячейки), когда в ячейке есть корм. Главная метрика «кормового покрытия». */
export function forageCoverage(cells: Cell[], stats: CellStats[]): number {
  let ok = 0, all = 0;
  stats.forEach((s, i) => {
    if (cells[i].wet) return;
    for (const m of SEASON) {
      all++;
      if (s.f[m] > 0) ok++;
    }
  });
  return Math.round((ok / Math.max(1, all)) * 100);
}

/** 8 точек посадки: где больше всего пустых месяцев и «голодной» зелени. */
export function computeRecommendations(meta: Meta, cells: Cell[], stats: CellStats[], count = 8): Recommendation[] {
  const rnd = rng(20261130);
  const [W, H] = meta.sizeM;
  const cand = cells
    .map((c, i) => ({ c, s: stats[i] }))
    .filter(({ c }) => !c.wet && c.cx > 80 && c.cx < W - 80 && c.cy > 80 && c.cy < H - 80 && c.road < 70)
    .map(({ c, s }) => {
      const gaps = SEASON.filter((m) => s.f[m] < 1);
      const hungry = s.green >= 12 && s.useful / s.green < 0.2;
      return { c, s, gaps, hungry, score: gaps.length + (hungry ? 2.5 : 0) + (s.green < 5 ? 1 : 0) + (c.park >= 0 ? 0.8 : 0) + rnd() * 0.3 };
    })
    .sort((a, b) => b.score - a.score);
  const recs: Recommendation[] = [];
  const used: Record<string, number> = {};
  for (const k of cand) {
    if (recs.length >= count) break;
    if (recs.some((r) => Math.hypot(r.x - k.c.cx, r.y - k.c.cy) < 400)) continue;
    const left = new Set<number>(k.gaps);
    const chosen: Plant[] = [];
    for (let n = 0; n < 3 && left.size; n++) {
      let best: Plant | null = null, bs = 0;
      for (const p of PLANTS) {
        if (chosen.includes(p)) continue;
        const hit = p.bloom.filter((m) => left.has(m)).length;
        if (!hit) continue;
        const sc = hit + (p.kind === "tree" && k.s.useful < 3 ? 0.5 : 0) - 0.9 * (used[p.id] || 0) + rnd() * 0.4;
        if (best === null || sc > bs) { bs = sc; best = p; }
      }
      if (!best) break;
      chosen.push(best);
      used[best.id] = (used[best.id] || 0) + 1;
      best.bloom.forEach((m) => left.delete(m));
    }
    const st = k.c.street >= 0 ? meta.names[k.c.street] ?? "" : "";
    const parkName = k.c.park >= 0 ? meta.parks[k.c.park]?.n : undefined;
    const place = parkName ? `в парке «${parkName}»` : placeOn(st, k.c.road < 14);
    recs.push({
      index: recs.length + 1, cell: k.c.i, x: k.c.cx, y: k.c.cy,
      gaps: k.gaps, closed: k.gaps.filter((m) => !left.has(m)), plants: chosen,
      place, short: parkName || st || "двор", hungry: k.hungry, replace: k.s.poor >= 8,
      green: k.s.green, useful: k.s.useful,
    });
  }
  return recs;
}

/** «вдоль улицы Толе би», «во дворе на проспекте Достык»; для прочих названий без склонения. */
function placeOn(st: string, alongStreet: boolean): string {
  if (!st) return "во дворе";
  const m = st.match(/^(улица|проспект|переулок|бульвар) (.+)$/);
  if (!m) return alongStreet ? `вдоль: ${st}` : `во дворе: ${st}`;
  const [, kind, name] = m;
  const gen: Record<string, string> = { улица: "улицы", проспект: "проспекта", переулок: "переулка", бульвар: "бульвара" };
  const loc: Record<string, string> = { улица: "улице", проспект: "проспекте", переулок: "переулке", бульвар: "бульваре" };
  return alongStreet ? `вдоль ${gen[kind]} ${name}` : `во дворе на ${loc[kind]} ${name}`;
}

/** Посадки, которые даёт рекомендация (по одной точке на растение, рядом с центром ячейки). */
export function plantingsForRec(r: Recommendation): Planting[] {
  return r.plants.map((p, k) => ({
    id: `rec-${r.index}-${p.id}`, plantId: p.id,
    x: r.x + Math.cos(k * 2.1) * 12, y: r.y + Math.sin(k * 2.1) * 12,
    source: "rec", recIndex: r.index,
  }));
}


// ---------- пчелиные коридоры ----------

/** Нижняя граница полёта диких пчёл: по ней считаем, долетит ли пчела до корма. */
export const BEE_REACH = 300;
/** Верхняя граница: длиннее этого коридор не рисуем. */
export const BEE_MAX = 600;

export interface Corridors {
  month: number;
  /** доля зелёных ячеек, откуда до корма в этом месяце не дальше 300 м, % */
  reach: number;
  /** сколько отдельных кормовых сетей (корм в пределах 300 м друг от друга) */
  networks: number;
  forageCells: number;
  links: { a: [number, number]; b: [number, number]; len: number; kind: "planting" | "zone" }[];
}

/**
 * Коридоры в выбранном месяце. Кормовая ячейка: в этом месяце в радиусе 180 м
 * что-то полезное цветёт. Сеть: кормовые ячейки, между которыми ≤ 300 м.
 * Линии: остовное дерево между точками посадки (≤ 600 м) и от каждой посадки
 * до ближайшей кормовой ячейки уже существующей зелени.
 */
export function computeCorridors(cells: Cell[], stats: CellStats[], plantings: Planting[], month: number, base?: CellStats[]): Corridors {
  const F: number[] = [];
  stats.forEach((s, i) => { if (!cells[i].wet && s.f[month] > 0) F.push(i); });
  // сети: union-find по сетке-индексу
  const B = BEE_REACH;
  const key = (x: number, y: number) => `${Math.floor(x / B)}:${Math.floor(y / B)}`;
  const grid = new Map<string, number[]>();
  F.forEach((ci, k) => { const c = cells[ci]; const kk = key(c.cx, c.cy); (grid.get(kk) ?? grid.set(kk, []).get(kk)!).push(k); });
  const par = F.map((_, k) => k);
  const find = (k: number): number => (par[k] === k ? k : (par[k] = find(par[k])));
  F.forEach((ci, k) => {
    const c = cells[ci]; const gx = Math.floor(c.cx / B), gy = Math.floor(c.cy / B);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const j of grid.get(`${gx + a}:${gy + b}`) ?? []) {
        if (j <= k) continue;
        const d = cells[F[j]];
        if (Math.hypot(d.cx - c.cx, d.cy - c.cy) <= B) par[find(k)] = find(j);
      }
    }
  });
  const roots = new Set(F.map((_, k) => find(k)));
  // досягаемость из зелёных ячеек
  let green = 0, reach = 0;
  cells.forEach((c, i) => {
    if (c.wet || stats[i].green < 5) return;
    green++;
    const gx = Math.floor(c.cx / B), gy = Math.floor(c.cy / B);
    outer: for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const j of grid.get(`${gx + a}:${gy + b}`) ?? []) {
        const d = cells[F[j]];
        if (Math.hypot(d.cx - c.cx, d.cy - c.cy) <= B) { reach++; break outer; }
      }
    }
  });

  // линии коридоров: только посадки, цветущие в этом месяце
  const blooming = plantings.filter((p) => PLANTS.find((q) => q.id === p.plantId)?.bloom.includes(month as Month));
  // объединяем посадки одной точки (рекомендации дают 2–3 растения рядом)
  const hubs: [number, number][] = [];
  for (const p of blooming) if (!hubs.some((h) => Math.hypot(h[0] - p.x, h[1] - p.y) < 40)) hubs.push([p.x, p.y]);
  const links: Corridors["links"] = [];
  // Прим: остовное дерево (алгоритм Прима) по хабам
  if (hubs.length > 1) {
    const inT = new Set([0]);
    while (inT.size < hubs.length) {
      let best: [number, number, number] | null = null;
      for (const a of inT) for (let b = 0; b < hubs.length; b++) {
        if (inT.has(b)) continue;
        const d = Math.hypot(hubs[a][0] - hubs[b][0], hubs[a][1] - hubs[b][1]);
        if (!best || d < best[2]) best = [a, b, d];
      }
      if (!best) break;
      inT.add(best[1]);
      if (best[2] <= BEE_MAX) links.push({ a: hubs[best[0]], b: hubs[best[1]], len: Math.round(best[2]), kind: "planting" });
    }
  }
  // от посадки к существующей зелени, которая кормит в этом месяце
  const baseStats = base ?? stats;
  for (const h of hubs) {
    let bd = Infinity, bp: [number, number] | null = null;
    baseStats.forEach((s, i) => {
      if (cells[i].wet || s.f[month] <= 0) return;
      const d = Math.hypot(cells[i].cx - h[0], cells[i].cy - h[1]);
      if (d > 60 && d < bd) { bd = d; bp = [cells[i].cx, cells[i].cy]; }
    });
    if (bp && bd <= BEE_MAX) links.push({ a: h, b: bp, len: Math.round(bd), kind: "zone" });
  }
  return { month, reach: green ? Math.round((reach / green) * 100) : 0, networks: roots.size, forageCells: F.length, links };
}

/** Самый голодный месяц сезона: где меньше всего зелёных ячеек с кормом. */
export function hungriestMonth(cells: Cell[], stats: CellStats[]): Month {
  let best: Month = 9, bv = Infinity;
  for (const m of SEASON) {
    let n = 0;
    stats.forEach((s, i) => { if (!cells[i].wet && s.f[m] > 0) n++; });
    if (n < bv) { bv = n; best = m; }
  }
  return best;
}

/** Рекомендации из стартовых данных страницы (посчитаны при сборке). */
export function recsFromBoot(list: { index: number; x: number; y: number; plants: string[]; gaps: Month[]; closed: Month[]; place: string; short: string; hungry: boolean; replace: boolean; green: number; useful: number; cell: number }[]): Recommendation[] {
  return list.map((r) => ({ ...r, plants: r.plants.map((id) => PLANTS.find((p) => p.id === id)!).filter(Boolean) }));
}
