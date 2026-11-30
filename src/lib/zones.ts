// Сетка H3 по району и оценка каждой ячейки для опылителей.
import { cellToBoundary, cellToLatLng, latLngToCell } from "h3-js";
import cellsRaw from "../../data/cells.json";
import seedRaw from "../../data/seed-trees.json";
import { distM, H3_RES } from "./area";
import { getPlant, MONTHS_IN, monthsText, SEASON } from "./plants";
import type { Zone } from "./types";

/** Одно растение на карте: из OSM (оценка) или из распознанного фото. */
export interface PlantPoint { lat: number; lng: number; plantId: string; source: "osm" | "photo" }

/** Сколько «единиц корма» в месяц нужно ячейке, чтобы считаться сытой (≈ две цветущие липы). */
export const FULL_FOOD = 6;
/** Ниже этого месяц считается голодным. */
export const HUNGRY = 2;
/** Дикие пчёлы летают за кормом на 300–600 м. */
const FLIGHT_OK_M = 150, FLIGHT_MAX_M = 600;
const GREEN_CELL = 0.5;

interface CellBase { id: string; greenness: number; ndvi: number; lat: number; lng: number }
const CELLS: CellBase[] = (cellsRaw as unknown as { cells: [string, number, number][] }).cells.map(([id, greenness, ndvi]) => {
  const [lat, lng] = cellToLatLng(id);
  return { id, greenness, ndvi, lat, lng };
});
const CELL_BY_ID = new Map(CELLS.map((c) => [c.id, c]));

const seed = seedRaw as unknown as { plants: string[]; trees: [number, number, number, number][] };
export const SEED_POINTS: PlantPoint[] = seed.trees.map(([lng, lat, i]) => ({ lat, lng, plantId: seed.plants[i], source: "osm" }));

/** Расстояние от каждой ячейки до ближайшей зелёной (считается один раз, NDVI статичен). */
const DIST_TO_GREEN = new Map<string, number>();
{
  const green = CELLS.filter((c) => c.greenness >= GREEN_CELL);
  for (const c of CELLS) {
    if (c.greenness >= GREEN_CELL) { DIST_TO_GREEN.set(c.id, 0); continue; }
    let best = Infinity;
    for (const g of green) best = Math.min(best, distM(c.lat, c.lng, g.lat, g.lng));
    DIST_TO_GREEN.set(c.id, Math.round(best === Infinity ? 9999 : best));
  }
}

export function cellIds(): string[] { return CELLS.map((c) => c.id); }
export function hasCell(id: string) { return CELL_BY_ID.has(id); }

export interface CellStats {
  id: string;
  greenness: number;
  ndvi: number;
  plantsCount: number;
  /** корм по месяцам: сумма pollinatorValue цветущих растений, индекс 0 = январь */
  food: number[];
  /** сколько полезных для пчёл растений цветёт в каждом месяце */
  bloomByMonth: number[];
  distanceToGreenM: number;
  plantIds: Map<string, number>;
}

export function groupByCell(points: PlantPoint[]): Map<string, PlantPoint[]> {
  const m = new Map<string, PlantPoint[]>();
  for (const p of points) {
    const id = latLngToCell(p.lat, p.lng, H3_RES);
    if (!CELL_BY_ID.has(id)) continue;
    (m.get(id) ?? m.set(id, []).get(id)!).push(p);
  }
  return m;
}

export function cellStats(id: string, points: PlantPoint[]): CellStats {
  const c = CELL_BY_ID.get(id)!;
  const food = new Array(12).fill(0), bloom = new Array(12).fill(0);
  const plantIds = new Map<string, number>();
  for (const p of points) {
    const pl = getPlant(p.plantId);
    if (!pl) continue;
    plantIds.set(pl.id, (plantIds.get(pl.id) ?? 0) + 1);
    if (pl.pollinatorValue === 0) continue;
    for (const m of pl.bloomMonths) { food[m - 1] += pl.pollinatorValue; bloom[m - 1] += 1; }
  }
  return { id, greenness: c.greenness, ndvi: c.ndvi, plantsCount: points.length, food, bloomByMonth: bloom, distanceToGreenM: DIST_TO_GREEN.get(id) ?? 9999, plantIds };
}

export function hungryMonths(food: number[]): number[] {
  return SEASON.filter((m) => food[m - 1] < HUNGRY);
}

/** 0..100, чем ниже, тем хуже для опылителей. */
export function scoreOf(s: Pick<CellStats, "food" | "greenness" | "distanceToGreenM">, month: number): number {
  const sat = (m: number) => Math.min(1, s.food[m - 1] / FULL_FOOD);
  const coverage = SEASON.reduce((a, m) => a + sat(m), 0) / SEASON.length;
  const now = SEASON.includes(month) ? sat(month) : coverage; // зимой пчёлы спят — смотрим на сезон целиком
  const prox = Math.max(0, Math.min(1, 1 - (s.distanceToGreenM - FLIGHT_OK_M) / (FLIGHT_MAX_M - FLIGHT_OK_M)));
  return Math.round(100 * (0.4 * coverage + 0.25 * now + 0.2 * s.greenness + 0.15 * prox));
}

export function problemOf(s: CellStats, month: number): string {
  const gaps = hungryMonths(s.food);
  if (SEASON.includes(month) && s.food[month - 1] < HUNGRY)
    return `В ${MONTHS_IN[month - 1]} здесь почти ничего не цветёт` + (gaps.length > 1 ? `; голодные месяцы: ${monthsText(gaps)}` : "");
  if (gaps.length >= 3) return `Голодные месяцы: ${monthsText(gaps)}`;
  if (s.distanceToGreenM > 300) return `До ближайшей зелени ${s.distanceToGreenM} м — дикие пчёлы сюда почти не долетают`;
  if (s.greenness < 0.25) return `Мало зелени: асфальт и крыши (NDVI ${s.ndvi.toFixed(2)})`;
  if (gaps.length) return `Корма мало: ${monthsText(gaps)}`;
  return "Корма хватает почти весь сезон";
}

export function toZone(s: CellStats, month: number): Zone {
  const ring = cellToBoundary(s.id, true) as [number, number][];
  return {
    id: s.id,
    polygon: ring.map(([lng, lat]) => [+lng.toFixed(6), +lat.toFixed(6)]),
    score: scoreOf(s, month),
    greenness: s.greenness,
    plantsCount: s.plantsCount,
    bloomByMonth: s.bloomByMonth,
    distanceToGreenM: s.distanceToGreenM,
    problem: problemOf(s, month),
  };
}

/** Все зоны района за месяц. extra — растения с распознанных фото. */
export function computeZones(month: number, extra: PlantPoint[] = []): Zone[] {
  const by = groupByCell([...SEED_POINTS, ...extra]);
  return CELLS.map((c) => toZone(cellStats(c.id, by.get(c.id) ?? []), month));
}

export function statsFor(id: string, extra: PlantPoint[] = []): CellStats | null {
  if (!CELL_BY_ID.has(id)) return null;
  const pts = [...SEED_POINTS, ...extra].filter((p) => latLngToCell(p.lat, p.lng, H3_RES) === id);
  return cellStats(id, pts);
}
