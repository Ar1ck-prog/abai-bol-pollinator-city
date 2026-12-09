// План посадок: что, сколько и где сажать в каждой точке, и ароматный маршрут между точками.
// Чистые функции без DOM: одни и те же цифры на карте, в отчёте для акимата и в тестах.

import { BEE_MAX, BEE_REACH, toLL, type Cell, type Meta, type Recommendation } from "./model";
import { SEASON, type Month, type Plant, type PlantKind } from "./species";

// ---------- что и сколько сажать ----------

export type PlaceType = "road" | "park" | "yard";

export const PLACE_LABEL: Record<PlaceType, string> = {
  road: "Полоса вдоль дороги",
  park: "Медоносная поляна в парке",
  yard: "Клумба во дворе",
};

export const PLACE_HOW: Record<PlaceType, string> = {
  road: "Низкие многолетники полосой не ближе 3 м к проезжей части, деревья только в существующие лунки при замене.",
  park: "Посев и клумба на газоне парка: места много, полив уже есть.",
  yard: "Клумба у дома или школы: сажают жители, поливает управляющая компания.",
};

/** Тип места по ячейке: много дорог → полоса, парк → поляна, иначе двор. */
export function placeType(c: Pick<Cell, "road" | "park"> | undefined): PlaceType {
  if (!c) return "yard";
  if (c.road >= 40) return "road";
  if (c.park >= 0) return "park";
  return "yard";
}

/**
 * Сколько сажать: примерные объёмы одной точки по типу места.
 * Деревья — штуки, клумбы и газоны — м². Это оценка для плана, перед посадкой точку проверяют на месте.
 */
const AMOUNT: Record<PlaceType, Record<PlantKind, number>> = {
  road: { tree: 3, bed: 30, lawn: 40 },
  park: { tree: 5, bed: 20, lawn: 100 },
  yard: { tree: 2, bed: 15, lawn: 20 },
};

/** Где именно в точке: короткая подсказка по виду посадки. */
const SPOT: Record<PlaceType, Record<PlantKind, string>> = {
  road: { tree: "деревья в лунки вдоль тротуара", bed: "клумба-полоса 1,5 м вдоль тротуара", lawn: "газон разделительной полосы" },
  park: { tree: "деревья по краю поляны", bed: "клумба у входа и дорожек", lawn: "газон поляны вместо стриженого" },
  yard: { tree: "деревья у детской площадки или забора", bed: "клумба у подъезда", lawn: "солнечный газон двора" },
};

/** Растения с сильным запахом цветов: из них собираются ароматные маячки. Пахнут сами цветы, без приманок. */
export const SCENT: Record<string, string> = {
  shalfey: "пряный, травянистый",
  chabrec: "тимьян, пряный",
  issop: "камфорный, мятный",
  lipa: "медовый, сладкий",
  akaciya: "сладкий, медовый",
};

export interface PlanItem {
  plantId: string;
  amount: number;
  unit: "шт." | "м²";
  spot: string;
  /** какие из пустых месяцев точки это растение закрывает */
  closes: Month[];
  scent?: string;
}

export function planItems(plants: Plant[], gaps: readonly Month[], place: PlaceType): PlanItem[] {
  return plants.map((p) => ({
    plantId: p.id,
    amount: AMOUNT[place][p.kind],
    unit: p.kind === "tree" ? "шт." : "м²",
    spot: SPOT[place][p.kind],
    closes: p.bloom.filter((m) => gaps.includes(m)),
    scent: SCENT[p.id],
  }));
}

/** «5 шт. и 35 м²» — итог по точке или по району. */
export function amountText(items: PlanItem[]): string {
  const trees = items.filter((i) => i.unit === "шт.").reduce((a, i) => a + i.amount, 0);
  const area = items.filter((i) => i.unit === "м²").reduce((a, i) => a + i.amount, 0);
  return [trees ? `${trees} дер.` : "", area ? `${area} м²` : ""].filter(Boolean).join(" и ") || "—";
}

// ---------- ароматный маршрут ----------

export interface RouteLeg {
  from: number; // номер точки
  to: number;
  len: number; // м
  /** пчела не перелетит: длиннее 300 м */
  gap: boolean;
  /** где поставить дополнительные маячки, чтобы шаг был не больше 300 м (метры от северо-западного угла) */
  bridges: [number, number][];
}

export interface ScentRoute {
  /** номера точек в порядке маршрута */
  order: number[];
  legs: RouteLeg[];
  length: number; // м
  gaps: number;
  /** сколько дополнительных маячков нужно, чтобы маршрут не рвался */
  bridgesNeeded: number;
  /** точек с ароматными растениями */
  scented: number;
  /** месяцы сезона, когда на маршруте что-то цветёт */
  months: Month[];
  /** месяцы сезона, когда на маршруте не цветёт ничего */
  emptyMonths: Month[];
}

type Pt = Pick<Recommendation, "index" | "x" | "y" | "plants">;

/**
 * Маршрут от точки №1: каждый раз к ближайшей ещё не пройденной (по нему же летают пчёлы на карте).
 * Отрезок длиннее 300 м пчела не перелетит — предлагаем промежуточные маячки через равные шаги.
 */
export function scentRoute(recs: Pt[]): ScentRoute {
  const empty: ScentRoute = { order: [], legs: [], length: 0, gaps: 0, bridgesNeeded: 0, scented: 0, months: [], emptyMonths: [...SEASON] };
  if (!recs.length) return empty;
  const left = recs.slice(1), path = [recs[0]];
  while (left.length) {
    const cur = path[path.length - 1];
    let k = 0;
    left.forEach((r, i) => { if (Math.hypot(r.x - cur.x, r.y - cur.y) < Math.hypot(left[k].x - cur.x, left[k].y - cur.y)) k = i; });
    path.push(left.splice(k, 1)[0]);
  }
  const legs: RouteLeg[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
    const n = len > BEE_REACH ? Math.ceil(len / BEE_REACH) - 1 : 0;
    const bridges: [number, number][] = [];
    for (let k = 1; k <= n; k++) bridges.push([a.x + ((b.x - a.x) * k) / (n + 1), a.y + ((b.y - a.y) * k) / (n + 1)]);
    legs.push({ from: a.index, to: b.index, len, gap: len > BEE_REACH, bridges });
  }
  const bloom = new Set(path.flatMap((r) => r.plants.flatMap((p) => p.bloom)));
  return {
    order: path.map((r) => r.index),
    legs,
    length: legs.reduce((s, l) => s + l.len, 0),
    gaps: legs.filter((l) => l.gap).length,
    bridgesNeeded: legs.reduce((s, l) => s + l.bridges.length, 0),
    scented: path.filter((r) => r.plants.some((p) => SCENT[p.id])).length,
    months: SEASON.filter((m) => bloom.has(m)),
    emptyMonths: SEASON.filter((m) => !bloom.has(m)),
  };
}

/**
 * GeoJSON маршрута для слоя на карте: отрезки (gap — пчела не перелетит, long — длиннее 600 м)
 * и точки, где нужны дополнительные маячки.
 */
export function routeGeoJSON(meta: Meta, recs: Pt[], route = scentRoute(recs)) {
  const at = new Map(recs.map((r) => [r.index, r]));
  const ll = (x: number, y: number) => toLL(meta, x, y).map((v) => Math.round(v * 1e6) / 1e6);
  return {
    type: "FeatureCollection" as const,
    features: [
      ...route.legs.map((l) => {
        const a = at.get(l.from)!, b = at.get(l.to)!;
        return {
          type: "Feature" as const,
          geometry: { type: "LineString" as const, coordinates: [ll(a.x, a.y), ll(b.x, b.y)] },
          properties: { kind: "leg", from: l.from, to: l.to, len: l.len, gap: l.gap, long: l.len > BEE_MAX },
        };
      }),
      ...route.legs.flatMap((l) => l.bridges.map(([x, y], k) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: ll(x, y) },
        properties: { kind: "bridge", from: l.from, to: l.to, n: k + 1 },
      }))),
    ],
  };
}
