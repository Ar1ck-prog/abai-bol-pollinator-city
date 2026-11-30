// Слой «вид сверху»: средний NDVI по каждой ячейке H3 из летнего снимка Sentinel-2 L2A.
// Снимки берём из открытого каталога Earth Search (AWS Open Data), ключи не нужны.
//
// node scripts/ndvi.mjs [год]  ->  public/data/greenness.geojson
import fs from "node:fs";
import { fromUrl } from "geotiff";
import proj4 from "proj4";
import { polygonToCells, latLngToCell, cellToBoundary } from "h3-js";

const AREA = { minLng: 76.935, minLat: 43.25, maxLng: 76.967, maxLat: 43.267 }; // как в lib/area.ts
const RES = 10; // как H3_RES в lib/area.ts
const YEAR = process.argv[2] || String(new Date().getFullYear() - 1);
const STAC = "https://earth-search.aws.element84.com/v1/search";

const body = {
  collections: ["sentinel-2-l2a"],
  bbox: [AREA.minLng, AREA.minLat, AREA.maxLng, AREA.maxLat],
  datetime: `${YEAR}-06-01T00:00:00Z/${YEAR}-08-31T23:59:59Z`,
  query: { "eo:cloud_cover": { lt: 5 } },
  sortby: [{ field: "properties.eo:cloud_cover", direction: "asc" }],
  limit: 5,
};
const res = await fetch(STAC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
if (!res.ok) throw new Error("STAC " + res.status + " " + (await res.text()));
const items = (await res.json()).features;
if (!items.length) throw new Error("нет безоблачных снимков за лето " + YEAR);
const item = items[0];
const p = item.properties;
const epsg = p["proj:epsg"] || Number(String(p["proj:code"] || "").replace("EPSG:", ""));
console.log("снимок:", item.id, p.datetime, "облачность", p["eo:cloud_cover"] + "%", "EPSG", epsg);

const zone = epsg - 32600; // 326xx = UTM северного полушария
proj4.defs("UTM", `+proj=utm +zone=${zone} +datum=WGS84 +units=m +no_defs`);
const fwd = proj4("EPSG:4326", "UTM");

async function band(href) {
  const tiff = await fromUrl(href);
  const img = await tiff.getImage();
  const [ox, oy] = img.getOrigin();
  const [rx, ry] = img.getResolution();
  const corners = [[AREA.minLng, AREA.minLat], [AREA.maxLng, AREA.maxLat], [AREA.minLng, AREA.maxLat], [AREA.maxLng, AREA.minLat]].map((c) => fwd.forward(c));
  const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
  const x0 = Math.floor((Math.min(...xs) - ox) / rx), x1 = Math.ceil((Math.max(...xs) - ox) / rx);
  const y0 = Math.floor((Math.max(...ys) - oy) / ry), y1 = Math.ceil((Math.min(...ys) - oy) / ry);
  const [data] = await img.readRasters({ window: [x0, y0, x1, y1] });
  return { data, x0, y0, w: x1 - x0, h: y1 - y0, ox, oy, rx, ry };
}
const [red, nir] = await Promise.all([band(item.assets.red.href), band(item.assets.nir.href)]);
// С 2022 года в L2A к значениям прибавлен сдвиг 1000; Earth Search иногда уже его вычел
const off = p["earthsearch:boa_offset_applied"] ? 0 : (p["s2:processing_baseline"] >= "04.00" ? 1000 : 0);

const inv = proj4("UTM", "EPSG:4326");
const sum = new Map(), cnt = new Map();
for (let j = 0; j < red.h; j++) for (let i = 0; i < red.w; i++) {
  const k = j * red.w + i;
  const r = red.data[k] - off, n = nir.data[k] - off;
  if (r <= 0 && n <= 0) continue;
  const ndvi = (n - r) / (n + r);
  if (!Number.isFinite(ndvi)) continue;
  const [lng, lat] = inv.forward([red.ox + (red.x0 + i + 0.5) * red.rx, red.oy + (red.y0 + j + 0.5) * red.ry]);
  const cell = latLngToCell(lat, lng, RES);
  sum.set(cell, (sum.get(cell) || 0) + ndvi);
  cnt.set(cell, (cnt.get(cell) || 0) + 1);
}

const ring = [[AREA.minLat, AREA.minLng], [AREA.minLat, AREA.maxLng], [AREA.maxLat, AREA.maxLng], [AREA.maxLat, AREA.minLng]];
const cells = polygonToCells(ring, RES);
const features = cells.map((id) => {
  const v = cnt.get(id) ? sum.get(id) / cnt.get(id) : 0;
  const poly = cellToBoundary(id, true); // [lng, lat], кольцо уже замкнуто
  return {
    type: "Feature",
    properties: { id, ndvi: +v.toFixed(3), greenness: +Math.max(0, Math.min(1, (v - 0.1) / 0.6)).toFixed(3) },
    geometry: { type: "Polygon", coordinates: [poly.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)])] },
  };
});
const meta = { source: "Sentinel-2 L2A, Copernicus / Earth Search", scene: item.id, date: p.datetime, res: RES, greenness: "(NDVI − 0.1) / 0.6, обрезано до 0..1" };
fs.mkdirSync("public/data", { recursive: true });
fs.writeFileSync("public/data/greenness.geojson", JSON.stringify({ type: "FeatureCollection", meta, features }));
// Компактная копия для сервера (папка public не попадает в серверные функции Vercel)
fs.writeFileSync("data/cells.json", JSON.stringify({ meta, res: RES, cells: features.map((f) => [f.properties.id, f.properties.greenness, f.properties.ndvi]) }));
const g = features.map((f) => f.properties.greenness);
console.log("ячеек:", features.length, "средняя озеленённость:", (g.reduce((a, b) => a + b, 0) / g.length).toFixed(2));
