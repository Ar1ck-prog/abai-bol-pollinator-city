// Вся Алматы: сетка 200 × 200 м на весь город из тех же открытых источников, что и центр.
//  - граница города, районы, деревья, ряды деревьев, парки, скверы, газоны, леса — OpenStreetMap (ODbL), Overpass API;
//  - вид дерева — только подтверждённые наблюдения GBIF (как в центре); дерево без вида в корм не идёт.
//
// node scripts/build-city.mjs  ->  public/data/city.json
// Сырые ответы кэшируются в data/raw/city-*.json: повторный запуск не ходит в сеть.
import fs from "node:fs";

const RAW = "data/raw";
const OUT = "public/data/city.json";
const CELL = 200; // м
const K = (CELL / 500) ** 2; // пороги «зелёной» ячейки подобраны для 500 м и масштабируются по площади
const MLNG = 81068, MLAT = 111132; // метров в градусе на широте ~43.26°
const UA = { "user-agent": "pollinator-city-data/1.0" };

// ---------- сеть с кэшем ----------
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
async function overpass(name, q) {
  const f = `${RAW}/city-${name}.json`;
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  for (let k = 0; k < 6; k++) {
    const url = OVERPASS[k % OVERPASS.length];
    try {
      const r = await fetch(url, { method: "POST", headers: { ...UA, "content-type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q) });
      if (!r.ok) throw new Error(`${r.status}`);
      const j = await r.json();
      fs.writeFileSync(f, JSON.stringify(j));
      console.log(`overpass ${name}: ${j.elements.length} объектов`);
      return j;
    } catch (e) {
      console.log(`overpass ${name}: ${url} ${e.message}, ещё раз через 20 с`);
      await new Promise((r) => setTimeout(r, 20000));
    }
  }
  throw new Error(`Overpass не ответил: ${name}`);
}

const AREA = `area["name"="Алматы"]["admin_level"="4"]["boundary"="administrative"]->.a;`;

// ---------- граница города и районы ----------
const bnd = await overpass("boundary", `[out:json][timeout:180];rel["name"="Алматы"]["admin_level"="4"]["boundary"="administrative"];out geom;`);
const dst = await overpass("districts", `[out:json][timeout:180];${AREA}rel(area.a)["boundary"="administrative"]["admin_level"~"^(5|6|7|8|9)$"];out geom;`);

// внешние кольца отношения: склеиваем отрезки outer в замкнутые кольца
function rings(rel) {
  const segs = rel.members.filter((m) => m.type === "way" && m.role !== "inner" && m.geometry).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  const out = [];
  while (segs.length) {
    let ring = segs.shift();
    for (let guard = 0; guard < 5000; guard++) {
      const end = ring[ring.length - 1];
      if (Math.abs(end[0] - ring[0][0]) < 1e-9 && Math.abs(end[1] - ring[0][1]) < 1e-9) break;
      const i = segs.findIndex((s) => (s[0][0] === end[0] && s[0][1] === end[1]) || (s[s.length - 1][0] === end[0] && s[s.length - 1][1] === end[1]));
      if (i < 0) break;
      const s = segs.splice(i, 1)[0];
      ring = ring.concat(s[0][0] === end[0] && s[0][1] === end[1] ? s.slice(1) : s.reverse().slice(1));
    }
    if (ring.length > 3) out.push(ring);
  }
  return out;
}
const inRing = (x, y, r) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const inAny = (x, y, rs) => rs.some((r) => inRing(x, y, r));

const cityRel = bnd.elements.find((e) => e.type === "relation");
if (!cityRel) throw new Error("нет границы города");
const city = rings(cityRel);
let [minLng, minLat, maxLng, maxLat] = [180, 90, -180, -90];
for (const r of city) for (const [x, y] of r) { minLng = Math.min(minLng, x); maxLng = Math.max(maxLng, x); minLat = Math.min(minLat, y); maxLat = Math.max(maxLat, y); }

// районы: оставляем верхний уровень (их 8), если в ответе есть несколько уровней
const dRels = dst.elements.filter((e) => e.type === "relation" && /район|аудан/i.test(`${e.tags?.name ?? ""} ${e.tags?.["name:ru"] ?? ""}`));
console.log("уровни районов:", [...new Set(dst.elements.map((e) => `${e.tags?.admin_level}:${e.tags?.name}`))].slice(0, 30).join(", "));
const lvl = Math.min(...dRels.map((e) => +e.tags.admin_level));
const districts = dRels.filter((e) => +e.tags.admin_level === lvl).map((e) => ({ name: (e.tags["name:ru"] ?? e.tags.name).replace(/\s+(район|ауданы)$/i, ""), rings: rings(e) })).filter((d) => d.rings.length);
console.log(`граница: ${city.length} колец; районов: ${districts.length}`);

// ---------- сетка ----------
const lng0 = minLng, lat0 = maxLat; // верхний левый угол
const W = (maxLng - minLng) * MLNG, H = (maxLat - minLat) * MLAT;
const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
const toXY = (lng, lat) => [(lng - lng0) * MLNG, (lat0 - lat) * MLAT];
const toLL = (x, y) => [+(lng0 + x / MLNG).toFixed(5), +(lat0 - y / MLAT).toFixed(5)];
const cellOf = (lng, lat) => {
  const [x, y] = toXY(lng, lat);
  const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
  return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
};
const N = cols * rows;
const inside = new Uint8Array(N), dIdx = new Int16Array(N).fill(-1);
for (let i = 0; i < N; i++) {
  const [lng, lat] = toLL(((i % cols) + 0.5) * CELL, (Math.floor(i / cols) + 0.5) * CELL);
  if (!inAny(lng, lat, city)) continue;
  inside[i] = 1;
  dIdx[i] = districts.findIndex((d) => inAny(lng, lat, d.rings));
}
console.log(`сетка ${cols}×${rows}, в черте города ${inside.reduce((a, b) => a + b, 0)} ячеек`);

// ---------- деревья и зелень из OSM ----------
const trees = await overpass("trees", `[out:json][timeout:300];${AREA}node(area.a)["natural"="tree"];out skel qt;`);
const rowsW = await overpass("treerows", `[out:json][timeout:300];${AREA}way(area.a)["natural"="tree_row"];out geom qt;`);
const green = await overpass("green", `[out:json][timeout:600];${AREA}(
  way(area.a)["leisure"~"^(park|garden)$"];rel(area.a)["leisure"~"^(park|garden)$"];
  way(area.a)["landuse"~"^(grass|forest|meadow|recreation_ground|orchard|village_green)$"];
  way(area.a)["natural"~"^(wood|scrub)$"];rel(area.a)["natural"="wood"];rel(area.a)["landuse"="forest"];
);out geom qt;`);

const t = new Int32Array(N), g = new Float64Array(N);
// точки деревьев для карты: [lng, lat, где, вид?]; где: 0 — отдельное дерево OSM, 1 — ряд деревьев, 2 — наблюдение GBIF (тогда есть ключ вида)
const pts = [];
const r5 = (v) => Math.round(v * 1e5) / 1e5;
for (const e of trees.elements) { const i = cellOf(e.lon, e.lat); if (i >= 0) { t[i]++; pts.push([r5(e.lon), r5(e.lat), 0]); } }
// ряд деревьев: одно дерево на 8 м длины, как в прототипе центра
let rowTrees = 0;
for (const e of rowsW.elements) {
  const p = e.geometry ?? [];
  for (let k = 1; k < p.length; k++) {
    const [x1, y1] = toXY(p[k - 1].lon, p[k - 1].lat), [x2, y2] = toXY(p[k].lon, p[k].lat);
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 8));
    for (let s = 0; s < n; s++) {
      const f = (s + 0.5) / n;
      const lon = p[k - 1].lon + (p[k].lon - p[k - 1].lon) * f, lat = p[k - 1].lat + (p[k].lat - p[k - 1].lat) * f;
      const i = cellOf(lon, lat);
      if (i >= 0) { t[i]++; rowTrees++; pts.push([r5(lon), r5(lat), 1]); }
    }
  }
}
// площадь зелени: точки через 25 м внутри каждого полигона
const STEP = 25;
const greenNames = [];
let woodTrees = 0, seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // повторяемый случайный разброс
for (const e of green.elements) {
  const rs = e.type === "relation" ? rings(e) : e.geometry ? [e.geometry.map((p) => [p.lon, p.lat])] : [];
  for (const r of rs) {
    let a = [180, 90, -180, -90];
    for (const [x, y] of r) a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)];
    const [x0, y0] = toXY(a[0], a[3]), [x1, y1] = toXY(a[2], a[1]);
    let hits = 0;
    for (let y = y0 + STEP / 2; y < y1; y += STEP) for (let x = x0 + STEP / 2; x < x1; x += STEP) {
      const [lng, lat] = toLL(x, y);
      if (!inRing(lng, lat, r)) continue;
      const i = cellOf(lng, lat);
      if (i >= 0) { g[i] += STEP * STEP; hits++; }
    }
    // маленький сквер мельче шага сетки: считаем его по центру
    if (!hits) { const i = cellOf((a[0] + a[2]) / 2, (a[1] + a[3]) / 2); if (i >= 0) g[i] += STEP * STEP; }
    // деревья массива — по правилу прототипа центра: одно на 600 м², не больше 400 на полигон (где: 3 — зелёный массив / парк)
    const isWood = /^(wood|scrub)$/.test(e.tags?.natural ?? "") || /^(forest|orchard)$/.test(e.tags?.landuse ?? "") || /^(park|garden)$/.test(e.tags?.leisure ?? "");
    if (isWood && hits) {
      const want = Math.min(400, Math.round((hits * STEP * STEP) / 600));
      for (let k = 0, tries = 0; k < want && tries < want * 6; tries++) {
        const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
        const [lng, lat] = toLL(x, y);
        if (!inRing(lng, lat, r) || cellOf(lng, lat) < 0) continue;
        pts.push([r5(lng), r5(lat), 3]); woodTrees++; k++;
      }
    }
    if (e.tags?.name && e.tags?.leisure === "park" && hits * STEP * STEP > 30000) greenNames.push({ n: e.tags["name:ru"] ?? e.tags.name, ll: toLL(((x0 + x1) / 2), ((y0 + y1) / 2)), ha: Math.round((hits * STEP * STEP) / 1e4) });
  }
}

// ---------- подтверждённые виды: GBIF по всему городу ----------
const GENUS = {
  Tilia: "lipa", Ulmus: "karagach", Populus: "topol", Acer: "klen", Fraxinus: "yasen", Picea: "el", Pinus: "sosna",
  Betula: "bereza", Quercus: "dub", Aesculus: "kashtan", Robinia: "akaciya", Malus: "yablonya", Salix: "iva",
  Styphnolobium: "sofora", Sophora: "sofora",
};
const SPECIES = { "Prunus armeniaca": "abrikos" };
// вид -> месяцы цветения и польза пчёлам (то же, что TREE_SPECIES в src/lib/species.ts)
const SP = {
  topol: [0, [4]], karagach: [0, [3, 4]], bereza: [0, [4, 5]], el: [0, []], sosna: [0, []], yasen: [0, [4]],
  dub: [1, [5]], klen: [1, [4, 5]], iva: [2, [3, 4]], abrikos: [2, [3, 4]], yablonya: [2, [4, 5]], kashtan: [2, [5]],
  akaciya: [3, [5, 6]], lipa: [3, [6, 7]], sofora: [3, [7, 8]],
};
let TAXA = "";
async function gbif() {
  const f = `${RAW}/city-gbif.json`;
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  // ключи родов в таксономии GBIF (backbone)
  const keys = [];
  for (const name of [...Object.keys(GENUS), "Prunus"]) {
    const r = await fetch(`https://api.gbif.org/v1/species/match?name=${name}&rank=GENUS&kingdom=Plantae`, { headers: UA, signal: AbortSignal.timeout(30000) });
    const j = await r.json();
    if (j.usageKey && j.rank === "GENUS") keys.push(j.usageKey);
  }
  TAXA = keys.map((k) => `taxonKey=${k}`).join("&");
  console.log(`GBIF: родов ${keys.length}`);
  const out = [];
  let offset = 0, total = 0;
  do {
    // только нужные роды деревьев: GBIF фильтрует сам, ответов в разы меньше
    const url = `https://api.gbif.org/v1/occurrence/search?decimalLatitude=${minLat},${maxLat}&decimalLongitude=${minLng},${maxLng}`
      + `&${TAXA}&hasCoordinate=true&hasGeospatialIssue=false&occurrenceStatus=PRESENT&limit=300&offset=${offset}`;
    let j = null;
    for (let k = 0; k < 5 && !j; k++) {
      try {
        const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
        if (!r.ok) throw new Error(`GBIF ${r.status}`);
        j = await r.json();
      } catch (e) { console.log(`GBIF ${offset}: ${e.message}, ещё раз`); await new Promise((r) => setTimeout(r, 3000)); }
    }
    if (!j) throw new Error("GBIF не ответил");
    total = Math.min(j.count, 99000);
    for (const o of j.results) {
      const s = SPECIES[o.species] ?? GENUS[o.genus];
      if (!s || (o.coordinateUncertaintyInMeters ?? 0) > 250) continue;
      out.push([+o.decimalLongitude.toFixed(5), +o.decimalLatitude.toFixed(5), s]);
    }
    offset += 300;
    if (offset % 3000 === 0) console.log(`GBIF ${offset} / ${total}`);
  } while (offset < total);
  fs.writeFileSync(f, JSON.stringify(out));
  console.log(`GBIF: растений в рамке ${total}, деревьев нужных родов ${out.length}`);
  return out;
}
const obs = await gbif();

// маска месяцев с кормом: бит m-1, если в ячейке подтверждено полезное дерево, цветущее в месяц m
const food = new Uint16Array(N), vcount = new Int32Array(N);
let obsIn = 0;
for (const [lng, lat, s] of obs) {
  if (!inAny(lng, lat, city)) continue;
  const i = cellOf(lng, lat);
  if (i < 0) continue;
  obsIn++;
  vcount[i]++;
  const [v, bloom] = SP[s];
  pts.push([r5(lng), r5(lat), 2, s]); // вид подтверждён наблюдением GBIF
  if (v >= 1) for (const m of bloom) food[i] |= 1 << (m - 1);
}

// ---------- итоги ----------
const isG = (trees, ha) => trees >= 20 * K || ha >= 1 * K; // для 500 м: 20 деревьев или 1 га зелени
const cells = [];
let totTrees = 0, totGreen = 0, greenCells = 0;
const fedByMonth = Array(12).fill(0);
for (let i = 0; i < N; i++) {
  if (!inside[i]) continue;
  const gh = Math.round(g[i] / 100) / 100; // га, с сотыми
  totTrees += t[i]; totGreen += g[i];
  const isGreen = isG(t[i], g[i] / 1e4); // есть где искать корм: деревья, газоны, парки
  if (isGreen) greenCells++;
  for (let m = 0; m < 12; m++) if (isGreen && food[i] & (1 << m)) fedByMonth[m]++;
  cells.push([i, t[i], gh, food[i], vcount[i], dIdx[i], isGreen ? 1 : 0]);
}
const peak = Math.max(...fedByMonth);
const gapMonths = [5, 6, 7, 8, 9, 10].filter((m) => fedByMonth[m - 1] <= peak * 0.12).map((m) => m); // как в центре: меньше 12 % от пика
const months = gapMonths.length ? gapMonths : [8, 9, 10];
const hungryMask = months.reduce((a, m) => a | (1 << (m - 1)), 0);

// районы
const dStats = districts.map((d, k) => {
  const cs = cells.filter((c) => c[5] === k);
  const gr = cs.filter((c) => c[6]);
  return {
    name: d.name,
    trees: cs.reduce((a, c) => a + c[1], 0),
    greenHa: Math.round(cs.reduce((a, c) => a + c[2], 0)),
    greenCells: gr.length,
    verified: cs.reduce((a, c) => a + c[4], 0),
    fedAug: gr.filter((c) => c[3] & (1 << 7)).length,
    hungry: gr.filter((c) => !(c[3] & hungryMask)).length,
  };
}).sort((a, b) => b.hungry - a.hungry);

// где сажать в первую очередь: самые зелёные ячейки без корма в голодные месяцы, не ближе 1,5 км друг к другу
// городская зелень: уличные деревья важнее гектаров горного леса (сажают во дворах, скверах и вдоль улиц)
const cand = cells.filter((c) => c[1] >= 40 * K && !(c[3] & hungryMask))
  .map((c) => ({ i: c[0], score: c[1] + Math.min(c[2], 8 * K) * 25, d: c[5] })).sort((a, b) => b.score - a.score);
const picks = [];
for (const c of cand) {
  const [x, y] = [((c.i % cols) + 0.5) * CELL, (Math.floor(c.i / cols) + 0.5) * CELL];
  if (picks.some((p) => Math.hypot(p.x - x, p.y - y) < 1500)) continue;
  if (picks.filter((p) => p.d === c.d).length >= 2) continue; // по городу, а не все в одном районе
  picks.push({ x, y, ll: toLL(x, y), d: c.d });
  if (picks.length === 12) break;
}
const nearestPark = (ll) => {
  let best = null, bd = 700;
  for (const p of greenNames) { const d = Math.hypot((p.ll[0] - ll[0]) * MLNG, (p.ll[1] - ll[1]) * MLAT); if (d < bd) { bd = d; best = p.n; } }
  return best;
};

const out = {
  about: "Вся Алматы, сетка 200 × 200 м. Деревья и зелень — OpenStreetMap (ODbL); виды — подтверждённые наблюдения GBIF.org. Дерево без подтверждённого вида в корм не идёт.",
  built: new Date().toISOString().slice(0, 10),
  origin: [lng0, lat0], mPerDeg: [MLNG, MLAT], cellM: CELL, cols, rows,
  bbox: [+minLng.toFixed(5), +minLat.toFixed(5), +maxLng.toFixed(5), +maxLat.toFixed(5)],
  // ячейка: [индекс, деревьев в OSM, га зелени, маска месяцев с кормом, подтверждённых наблюдений, район, зелёная]
  cells,
  districts: dStats.map(({ name, ...r }) => ({ name, ...r })),
  districtOrder: districts.map((d) => d.name),
  summary: {
    areaKm2: Math.round(cells.length * CELL * CELL / 1e6),
    trees: totTrees, osmTrees: trees.elements.length, rowTrees, woodTrees,
    greenHa: Math.round(totGreen / 1e4),
    greenCells, verified: obsIn,
    fedByMonth, gapMonths: months,
    hungryCells: cells.filter((c) => c[6] && !(c[3] & hungryMask)).length,
  },
  picks: picks.map((p, k) => ({ n: k + 1, ll: p.ll, district: districts[p.d]?.name ?? null, park: nearestPark(p.ll) })),
};
// деревья — бинарный файл, 6 байт на точку: uint16 долгота, uint16 широта (шаг 1e-5° от угла рамки),
// uint8 где (0 отдельное, 1 ряд, 2 GBIF, 3 массив), uint8 вид (0 — неизвестен, иначе индекс в treeSpecies + 1)
const SPK = Object.keys(SP);
const [bw, bs] = [out.bbox[0] - 0.001, out.bbox[1] - 0.001];
const buf = Buffer.alloc(pts.length * 6);
pts.forEach(([lng, lat, k, s], j) => {
  buf.writeUInt16LE(Math.round((lng - bw) * 1e5), j * 6);
  buf.writeUInt16LE(Math.round((lat - bs) * 1e5), j * 6 + 2);
  buf.writeUInt8(k, j * 6 + 4);
  buf.writeUInt8(s ? SPK.indexOf(s) + 1 : 0, j * 6 + 5);
});
out.trees = { origin: [bw, bs], step: 1e-5, species: SPK, count: pts.length };
fs.writeFileSync(OUT, JSON.stringify(out));
fs.writeFileSync("public/data/city-trees.bin", buf);
if (fs.existsSync("public/data/city-trees.json")) fs.unlinkSync("public/data/city-trees.json");
console.log(`public/data/city-trees.bin: ${pts.length} точек, ${(buf.length / 1024).toFixed(0)} КБ`);
console.log(JSON.stringify(out.summary));
console.log(out.districts);
console.log(`${OUT}: ${(fs.statSync(OUT).size / 1024).toFixed(0)} КБ`);
