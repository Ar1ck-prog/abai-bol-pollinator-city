// 3D-режим поверх MapLibre. Грузится только по кнопке «3D».
// Баг прототипа: каждые 33 мс пересоздавались ВСЕ слои deck.gl.
// Здесь статические слои создаются один раз (и при смене месяца/посадок),
// а в цикле анимации пересоздаётся только слой колец, с updateTriggers.
import { MapboxOverlay } from "@deck.gl/mapbox";
import { ColumnLayer, ScatterplotLayer } from "@deck.gl/layers";
import type { Layer } from "@deck.gl/core";
import type { Map as MLMap } from "maplibre-gl";
import type { DistrictData } from "@/lib/district.client";
import { toLL, type Planting, type Recommendation, type Tree } from "@/lib/model";
import { PLANT_BY_ID, TREE_SPECIES, seasonOf } from "@/lib/species";
import type { LayerKey } from "./controller";

type RGBA = [number, number, number, number];
const rgb = (name: string, a = 255): RGBA => {
  const h = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
};
const mix = (a: RGBA, b: RGBA, k: number): RGBA => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)).concat(a[3]) as RGBA;

export function createDeck(map: MLMap, data: DistrictData, recs: Recommendation[], getLayers: () => Set<LayerKey>) {
  // deck.gl 9.4 читает map.transform.height, которого в MapLibre 6 нет в публичном API.
  // Отдаём ему высоту контейнера (то же значение в CSS-пикселях).
  const m = map as unknown as { transform?: unknown };
  if (!m.transform) {
    Object.defineProperty(m, "transform", {
      configurable: true,
      get: () => ({ height: map.getContainer().clientHeight, width: map.getContainer().clientWidth, elevation: 0 }),
    });
  }
  const overlay = new MapboxOverlay({ interleaved: true, layers: [] });
  map.addControl(overlay);
  const meta = data.meta;
  const recPos = recs.map((r) => toLL(meta, r.x, r.y));
  let staticLayers: Layer[] = [];
  let raf = 0;
  let t0 = performance.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ringLayer = (t: number) => {
    const ph = ((t - t0) / 2200) % 1;
    return new ScatterplotLayer<Recommendation>({
      id: "rings",
      data: getLayers().has("recs") ? recs : [],
      getPosition: (_r, { index }) => recPos[index],
      stroked: true, filled: false,
      radiusUnits: "meters",
      getRadius: 18 + ph * 70,
      lineWidthUnits: "pixels",
      getLineWidth: 2.5,
      getLineColor: rgb("--violet", Math.round(230 * (1 - ph))),
      updateTriggers: { getRadius: ph, getLineColor: ph },
      parameters: { depthCompare: "always" },
    });
  };

  function build(month: number, plantings: Planting[]) {
    const L = getLayers();
    const leafless = seasonOf(month) === "winter" || month === 11;
    const t = [rgb("--t0"), rgb("--t1"), rgb("--t2"), rgb("--t3")];
    const ground = rgb("--sunken");
    const crown = (tr: Tree): RGBA => {
      const sp = TREE_SPECIES[tr.s];
      if (leafless && !sp.conifer) return mix(t[0], ground, 0.4);
      if (sp.conifer) return [52, 105, 70, 255];
      const on = sp.value >= 1 && sp.bloom.includes(month as never);
      const base = t[sp.value];
      return on ? base : mix(base, [110, 150, 100, 255], sp.value >= 2 ? 0.55 : 0.2);
    };
    const trees = L.has("trees") ? data.trees : [];
    staticLayers = [
      new ColumnLayer<Tree>({
        id: "trunks", data: trees, diskResolution: 6, radius: 0.6, extruded: true,
        getPosition: (d) => [d.lng, d.lat], getElevation: (d) => TREE_SPECIES[d.s].height * 0.55, getFillColor: [120, 96, 72, 255],
      }),
      new ColumnLayer<Tree>({
        id: "crowns", data: trees, diskResolution: 8, radius: 2.8, extruded: true, pickable: false,
        getPosition: (d) => [d.lng, d.lat, TREE_SPECIES[d.s].height * 0.45],
        getElevation: (d) => TREE_SPECIES[d.s].height * (leafless && !TREE_SPECIES[d.s].conifer ? 0.25 : 0.55),
        getFillColor: crown,
        updateTriggers: { getFillColor: month, getElevation: leafless },
        material: { ambient: 0.55, diffuse: 0.7, shininess: 8 },
      }),
      new ColumnLayer<Recommendation>({
        id: "beacons", data: L.has("recs") ? recs : [], diskResolution: 24, radius: 7, extruded: true,
        getPosition: (_r, { index }) => recPos[index], getElevation: 34, getFillColor: rgb("--violet"),
      }),
      new ColumnLayer<Planting>({
        id: "plantings", data: plantings, diskResolution: 10, radius: 4, extruded: true,
        getPosition: (p) => toLL(meta, p.x, p.y),
        getElevation: (p) => (PLANT_BY_ID[p.plantId]?.kind === "tree" ? 10 : 3),
        getFillColor: (p) => (PLANT_BY_ID[p.plantId]?.bloom.includes(month as never) ? rgb("--pollen") : rgb("--fed")),
        updateTriggers: { getFillColor: month },
      }),
    ];
    overlay.setProps({ layers: [...staticLayers, ringLayer(performance.now())] });
  }

  const loop = (ts: number) => {
    if (!document.hidden) overlay.setProps({ layers: [...staticLayers, ringLayer(ts)] });
    raf = requestAnimationFrame(loop);
  };
  if (!reduce) raf = requestAnimationFrame(loop);

  return {
    update: (month: number, plantings: Planting[]) => build(month, plantings),
    destroy: () => {
      cancelAnimationFrame(raf);
      t0 = 0;
      try { map.removeControl(overlay); } catch {}
      overlay.finalize();
    },
  };
}
