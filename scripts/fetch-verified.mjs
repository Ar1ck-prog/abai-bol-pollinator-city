// Подтверждённые виды деревьев в границах района: наблюдения GBIF (iNaturalist и др.)
// с координатами и открытой лицензией. Только то, что кто-то реально видел и определил.
//
// node scripts/fetch-verified.mjs  ->  data/verified-trees.json
import fs from "node:fs";

const meta = JSON.parse(fs.readFileSync("public/data/meta.json", "utf8"));
const [minLng, minLat, maxLng, maxLat] = meta.bbox;

// род (или вид) GBIF -> ключ вида на сайте
const GENUS = {
  Tilia: "lipa", Ulmus: "karagach", Populus: "topol", Acer: "klen", Fraxinus: "yasen", Picea: "el", Pinus: "sosna",
  Betula: "bereza", Quercus: "dub", Aesculus: "kashtan", Robinia: "akaciya", Malus: "yablonya", Salix: "iva",
  Styphnolobium: "sofora", Sophora: "sofora",
};
const SPECIES = { "Prunus armeniaca": "abrikos" };
// CC0, CC BY и CC BY-NC (некоммерческий проект, автор указан у каждой точки)
const OPEN = /creativecommons\.org\/(publicdomain|licenses\/by\/|licenses\/by-nc\/)/;
const LIC = (u) => (u.includes("publicdomain") ? "CC0" : u.includes("by-nc") ? "CC BY-NC" : "CC BY");

const out = [];
let offset = 0, total = 0;
do {
  const url = `https://api.gbif.org/v1/occurrence/search?decimalLatitude=${minLat},${maxLat}&decimalLongitude=${minLng},${maxLng}`
    + `&kingdomKey=6&hasCoordinate=true&hasGeospatialIssue=false&occurrenceStatus=PRESENT&limit=300&offset=${offset}`;
  const r = await fetch(url, { headers: { "user-agent": "pollinator-city-data/1.0" } });
  if (!r.ok) throw new Error(`GBIF ${r.status}`);
  const j = await r.json();
  total = j.count;
  for (const o of j.results) {
    const s = SPECIES[o.species] ?? GENUS[o.genus];
    if (!s || !OPEN.test(o.license ?? "")) continue;
    if ((o.coordinateUncertaintyInMeters ?? 0) > 60) continue; // слишком неточно, к дереву не привязать
    out.push({
      lng: +o.decimalLongitude.toFixed(6), lat: +o.decimalLatitude.toFixed(6), s,
      name: o.species ?? o.genus, date: (o.eventDate ?? "").slice(0, 10),
      by: o.recordedBy ?? o.rightsHolder ?? "", lic: LIC(o.license),
      acc: o.coordinateUncertaintyInMeters ?? null, ref: `https://www.gbif.org/occurrence/${o.key}`,
    });
  }
  offset += 300;
} while (offset < total);

fs.writeFileSync("data/verified-trees.json", JSON.stringify({
  about: "Подтверждённые наблюдения деревьев (GBIF.org, CC0/CC BY). Формат: точка, ключ вида, автор, лицензия, ссылка.",
  fetched: new Date().toISOString().slice(0, 10),
  trees: out,
}, null, 1));
console.log(`наблюдений растений в районе: ${total}, деревьев с открытой лицензией и точной точкой: ${out.length}`);
const by = {}; for (const t of out) by[t.s] = (by[t.s] ?? 0) + 1; console.log(by);
