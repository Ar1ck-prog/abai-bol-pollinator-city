import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  computeCells, computeCorridors, computeDistrict, computeRecommendations, forageCoverage,
  hungriestMonth, parseCells, parseTrees, plantingsForRec, type Meta,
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
