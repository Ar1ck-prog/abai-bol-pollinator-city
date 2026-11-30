"use client";

import {
  computeCells, parseCells, parseTrees,
  type Cell, type CellStats, type Meta, type Tree,
} from "./model";

export type FC = GeoJSON.FeatureCollection;

export interface DistrictData {
  meta: Meta;
  treesFC: FC;
  cellsFC: FC;
  trees: Tree[];
  cells: Cell[];
  base: CellStats[];
  /** центр улицы по точкам съёмки: индекс имени → [lng, lat] */
  streets: Map<number, [number, number]>;
}

const json = <T,>(u: string) => fetch(u).then((r) => {
  if (!r.ok) throw new Error(`${u}: ${r.status}`);
  return r.json() as Promise<T>;
});

let pending: Promise<DistrictData> | null = null;

/** Полная модель для симулятора: деревья и сетка на главном потоке. Грузится в фоне, когда браузер простаивает. */
export function loadDistrict(): Promise<DistrictData> {
  if (pending) return pending;
  pending = Promise.all([json<Meta>("/data/meta.json"), json<FC>("/data/trees.geojson"), json<FC>("/data/cells.geojson")])
    .then(([meta, treesFC, cellsFC]) => {
      const trees = parseTrees(meta, treesFC as never);
      const cells = parseCells(meta, cellsFC as never);
      const base = computeCells(cells, trees);
      // улицы для поиска: средняя точка деревьев, привязанных к улице
      const acc = new Map<number, [number, number, number]>();
      for (const t of trees) {
        if (t.st < 0) continue;
        const a = acc.get(t.st) ?? [0, 0, 0];
        a[0] += t.lng; a[1] += t.lat; a[2]++;
        acc.set(t.st, a);
      }
      const streets = new Map<number, [number, number]>();
      acc.forEach(([x, y, n], k) => streets.set(k, [x / n, y / n]));
      return { meta, treesFC, cellsFC, trees, cells, base, streets };
    })
    .catch((e) => { pending = null; throw e; });
  return pending;
}

const extra = new Map<string, Promise<FC>>();
/** Дополнительные слои (машина, панорамы) грузятся только при включении. */
export function loadLayer(name: "car" | "pano"): Promise<FC> {
  let p = extra.get(name);
  if (!p) { p = json<FC>(`/data/${name}.geojson`); extra.set(name, p); p.catch(() => extra.delete(name)); }
  return p;
}
