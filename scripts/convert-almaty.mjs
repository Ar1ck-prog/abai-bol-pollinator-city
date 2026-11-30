// Конвертация карты прототипа (data/raw/almaty.json, пиксельные координаты)
// в слои GeoJSON с координатами lng/lat для MapLibre.
//
// Запуск: node scripts/convert-almaty.mjs
// Результат: public/data/*.geojson и public/data/meta.json
//
// Что реально (OpenStreetMap, ODbL): положения деревьев, парки, улицы, сетка ячеек.
// Что смоделировано: вид каждого дерева, точки съёмки машиной/панорамами,
// уверенность ИИ, фото жителей. Генератор тот же, что в прототипе
// (seed 20261130), поэтому виды совпадают с прототипом один в один.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const SRC = process.argv[2] ?? "data/raw/almaty.json";
const OUT = "public/data";
const D = JSON.parse(readFileSync(SRC, "utf8"));

// Проекция прототипа: x вправо от западной границы, y вниз от северной, D.scale метров на пиксель.
const [, LON0, LAT0] = D.bbox; // bbox = [minLat, minLng, maxLat, maxLng]
const M_PER_DEG_LNG = 81068; // на широте ~43.26°
const M_PER_DEG_LAT = 111132;
const r5 = (v) => Math.round(v * 1e5) / 1e5;
const toLL = (x, y) => [
  r5(LON0 + (x * D.scale) / M_PER_DEG_LNG),
  r5(LAT0 - (y * D.scale) / M_PER_DEG_LAT),
];
const ring = (flat) => {
  const r = [];
  for (let i = 0; i < flat.length; i += 2) r.push(toLL(flat[i], flat[i + 1]));
  const [a, b] = [r[0], r[r.length - 1]];
  if (a[0] !== b[0] || a[1] !== b[1]) r.push(a);
  return r;
};

// --- тот же генератор, что в прототипе ---
let seed = 20261130;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const DIST = [
  [["lipa", 12], ["kashtan", 12], ["klen", 14], ["karagach", 14], ["el", 12], ["yablonya", 10], ["abrikos", 8], ["akaciya", 8], ["topol", 10]],
  [["karagach", 26], ["topol", 18], ["klen", 14], ["yasen", 10], ["akaciya", 8], ["lipa", 8], ["kashtan", 6], ["bereza", 4], ["sofora", 3], ["abrikos", 3]],
  [["dub", 14], ["el", 14], ["sosna", 8], ["bereza", 10], ["klen", 12], ["yasen", 10], ["lipa", 10], ["kashtan", 6], ["topol", 8], ["yablonya", 4], ["iva", 4]],
];
const pick = (d) => {
  const t = d.reduce((s, x) => s + x[1], 0);
  let r = rnd() * t;
  for (const [k, w] of d) if ((r -= w) < 0) return k;
  return d[0][0];
};
const inPoly = (x, y, f) => {
  let c = false;
  const n = f.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = f[2 * i], yi = f[2 * i + 1], xj = f[2 * j], yj = f[2 * j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

const trees = D.trees.map(([x, y, c], i) => ({ id: i, x, y, ctx: c, s: pick(DIST[c]) }));
const carPts = D.car.map(([x, y, n], i) => ({ x, y, n, f: 20400 + i }));
const panoPts = D.pano.map(([x, y, n], i) => ({ x, y, n, f: 5100 + i }));
const park = D.parks.slice().sort((a, b) => b.a - a.a).find((p) => /панфилов/i.test(p.n)) || D.parks[0];
const DR = { x: Math.max(0, park.cx - 260), y: Math.max(0, park.cy - 200), w: 520, h: 400 };
const near = (pts, step) => {
  const g = new Map();
  pts.forEach((p) => {
    const k = Math.floor(p.x / step) + ":" + Math.floor(p.y / step);
    (g.get(k) || g.set(k, []).get(k)).push(p);
  });
  return (x, y, r) => {
    const cx = Math.floor(x / step), cy = Math.floor(y / step);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = g.get(cx + a + ":" + (cy + b));
        if (l) for (const p of l) if (Math.hypot(p.x - x, p.y - y) < r) return p;
      }
    return null;
  };
};
const nearCar = near(carPts, 30), nearPano = near(panoPts, 30);
const inDR = (t) => t.x >= DR.x && t.x <= DR.x + DR.w && t.y >= DR.y && t.y <= DR.y + DR.h;
// источники: 1 дрон, 2 машина, 4 панорама, 8 житель
trees.forEach((t) => {
  t.src = 0;
  t.street = -1;
  if (inDR(t)) t.src |= 1;
  const c = nearCar(t.x, t.y, 22);
  if (c) { t.src |= 2; t.street = c.n; }
  const p = nearPano(t.x, t.y, 22);
  if (p) { t.src |= 4; if (t.street < 0) t.street = p.n; }
  if (rnd() < 0.05) t.src |= 8;
  if (!t.src) t.src = 4;
  t.conf = Math.round(72 + rnd() * 26);
  t.park = -1;
  for (let i = 0; i < D.parks.length; i++) {
    const pk = D.parks[i];
    if (inPoly(t.x, t.y, pk.poly) && (t.park < 0 || pk.a < D.parks[t.park].a)) t.park = i;
  }
});
const gviAt = (x, y) => {
  let c = 0;
  for (const t of trees) if (Math.abs(t.x - x) < 35 && Math.abs(t.y - y) < 35) c++;
  return Math.min(86, Math.round(5 + c * 4 + rnd() * 6));
};
carPts.forEach((p) => (p.g = gviAt(p.x, p.y)));
panoPts.forEach((p) => (p.g = gviAt(p.x, p.y)));

// --- запись слоёв ---
mkdirSync(OUT, { recursive: true });
const fc = (features) => ({ type: "FeatureCollection", features });
const pt = (x, y, properties, id) => ({ type: "Feature", ...(id != null ? { id } : {}), geometry: { type: "Point", coordinates: toLL(x, y) }, properties });
const sizes = [];
const write = (name, obj) => {
  const s = JSON.stringify(obj);
  writeFileSync(`${OUT}/${name}`, s);
  sizes.push([name, s.length, gzipSync(s).length]);
};

write("trees.geojson", fc(trees.map((t) =>
  pt(t.x, t.y, { s: t.s, c: t.ctx, src: t.src, cf: t.conf, st: t.street, pk: t.park }, t.id))));

const cols = Math.ceil(D.W / D.CS);
const rows = D.cells.length / cols;
write("cells.geojson", fc(D.cells.map(([road, ni, pi, wet], i) => {
  const x = (i % cols) * D.CS, y = Math.floor(i / cols) * D.CS;
  return {
    type: "Feature", id: i,
    geometry: { type: "Polygon", coordinates: [ring([x, y, x + D.CS, y, x + D.CS, y + D.CS, x, y + D.CS])] },
    properties: { i, r: road, n: ni, p: pi, w: wet },
  };
})));

write("car.geojson", fc(carPts.map((p, i) => pt(p.x, p.y, { n: p.n, g: p.g, f: p.f }, i))));
write("pano.geojson", fc(panoPts.map((p, i) => pt(p.x, p.y, { n: p.n, g: p.g, f: p.f }, i))));
write("parks.geojson", fc(D.parks.map((p, i) => ({
  type: "Feature", id: i,
  geometry: { type: "Polygon", coordinates: [ring(p.poly)] },
  properties: { i, n: p.n, a: p.a * D.scale * D.scale },
}))));

write("meta.json", {
  source: "OpenStreetMap contributors, ODbL; виды деревьев и точки съёмки смоделированы (seed 20261130)",
  bbox: [toLL(0, D.H)[0], toLL(0, D.H)[1], toLL(D.W, 0)[0], toLL(D.W, 0)[1]], // [minLng, minLat, maxLng, maxLat]
  origin: [LON0, LAT0],
  mPerDeg: [M_PER_DEG_LNG, M_PER_DEG_LAT],
  sizeM: [D.W * D.scale, D.H * D.scale],
  cellM: D.CS * D.scale,
  cols, rows,
  names: D.names,
  parks: D.parks.map((p) => ({ n: p.n, c: toLL(p.cx, p.cy), a: p.a * D.scale * D.scale })),
  drone: { park: park.n, poly: ring([DR.x, DR.y, DR.x + DR.w, DR.y, DR.x + DR.w, DR.y + DR.h, DR.x, DR.y + DR.h]) },
  streetLabels: D.streetLabels.map((s) => ({ n: s.n, c: toLL(s.x, s.y), a: s.a })),
});

console.table(sizes.map(([n, raw, gz]) => ({ file: n, kb: +(raw / 1024).toFixed(1), gzipKb: +(gz / 1024).toFixed(1) })));
console.log(`деревьев ${trees.length}, ячеек ${D.cells.length} (${cols}×${rows}), кадров машины ${carPts.length}, панорам ${panoPts.length}`);
