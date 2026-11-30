// Стартовые данные для оценки зон: деревья из OpenStreetMap (prototype/almaty.json) в lat/lng.
// OSM почти никогда не указывает породу, поэтому породу назначаем по типичному составу
// озеленения Алматы для каждого контекста (улица / аллея / парк). Это оценка, а не наблюдение:
// фото жителей и Mapillary со временем заменяют её реальными распознаваниями.
//
// node scripts/build-seed.mjs  ->  data/seed-trees.json
import fs from "node:fs";

const D = JSON.parse(fs.readFileSync("prototype/almaty.json", "utf8"));
const [, LON0, LAT0] = D.bbox; // bbox = [minLat, minLon, maxLat, maxLon]
const toLL = (x, y) => [+(LON0 + (x * D.scale) / 81068).toFixed(6), +(LAT0 - (y * D.scale) / 111132).toFixed(6)];

// Те же веса, что в прототипе: 0 отдельное дерево, 1 аллея вдоль улицы, 2 зелёный массив
const DIST = [
  [["lipa", 12], ["kashtan", 12], ["klen", 14], ["karagach", 14], ["el", 12], ["yablonya", 10], ["abrikos", 8], ["akaciya", 8], ["topol", 10]],
  [["karagach", 26], ["topol", 18], ["klen", 14], ["yasen", 10], ["akaciya", 8], ["lipa", 8], ["kashtan", 6], ["bereza", 4], ["sofora", 3], ["abrikos", 3]],
  [["dub", 14], ["el", 14], ["sosna", 8], ["bereza", 10], ["klen", 12], ["yasen", 10], ["lipa", 10], ["kashtan", 6], ["topol", 8], ["yablonya", 4], ["iva", 4]],
];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (d) => { let r = rnd() * d.reduce((s, x) => s + x[1], 0); for (const [k, w] of d) if ((r -= w) < 0) return k; return d[0][0]; };

const plants = JSON.parse(fs.readFileSync("data/plants.json", "utf8")).map((p) => p.id);
const trees = D.trees.map(([x, y, c]) => [...toLL(x, y), plants.indexOf(pick(DIST[c])), c]);
if (trees.some((t) => t[2] < 0)) throw new Error("species missing in plants.json");

const out = {
  about: "Деревья OSM (© OpenStreetMap contributors, ODbL). Порода оценена по контексту, не наблюдалась. Формат: [lng, lat, plantIndex, context]",
  plants,
  trees,
};
fs.writeFileSync("data/seed-trees.json", JSON.stringify(out));
console.log("trees:", trees.length, "bytes:", fs.statSync("data/seed-trees.json").size);
