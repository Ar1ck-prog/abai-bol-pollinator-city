// Стартовые точки для оценки зон H3 (API /api/zones): только деревья с подтверждённым видом
// (наблюдения GBIF, data/verified-trees.json). Деревья без вида сюда не попадают —
// корм по ним неизвестен. Фото жителей добавляются к этим точкам из базы на лету.
//
// node scripts/build-seed.mjs  ->  data/seed-trees.json
import fs from "node:fs";

const plants = JSON.parse(fs.readFileSync("data/plants.json", "utf8")).map((p) => p.id);
const ver = JSON.parse(fs.readFileSync("data/verified-trees.json", "utf8")).trees;
const trees = ver.map((v) => [v.lng, v.lat, plants.indexOf(v.s), 0]);
if (trees.some((t) => t[2] < 0)) throw new Error("species missing in plants.json");

fs.writeFileSync("data/seed-trees.json", JSON.stringify({
  about: "Деревья с подтверждённым видом (GBIF.org, CC0/CC BY/CC BY-NC). Формат: [lng, lat, plantIndex, context]",
  plants,
  trees,
}));
console.log("trees:", trees.length, "bytes:", fs.statSync("data/seed-trees.json").size);
