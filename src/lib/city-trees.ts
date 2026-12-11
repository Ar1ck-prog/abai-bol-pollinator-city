// Деревья всей Алматы из scripts/build-city.mjs: бинарный файл, 6 байт на точку
// (uint16 долгота, uint16 широта от угла рамки, uint8 где, uint8 вид). Так 233 тыс. точек весят 1,4 МБ, а не 5.

export const CITY_V = "200m-3";

export interface CityTreesMeta { origin: [number, number]; step: number; species: string[]; count: number }
/** где: 0 — отдельное дерево OSM, 1 — ряд деревьев, 2 — наблюдение GBIF, 3 — дерево зелёного массива или парка */
export interface CityTree { lng: number; lat: number; where: number; s: string | null }

export async function loadCityTrees(meta: CityTreesMeta, each: (t: CityTree) => void) {
  const buf = await fetch(`/data/city-trees.bin?v=${CITY_V}`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.arrayBuffer();
  });
  const dv = new DataView(buf), [lng0, lat0] = meta.origin, st = meta.step;
  const n = Math.floor(buf.byteLength / 6);
  for (let j = 0; j < n; j++) {
    const o = j * 6, s = dv.getUint8(o + 5);
    each({ lng: lng0 + dv.getUint16(o, true) * st, lat: lat0 + dv.getUint16(o + 2, true) * st, where: dv.getUint8(o + 4), s: s ? meta.species[s - 1] ?? null : null });
  }
}
