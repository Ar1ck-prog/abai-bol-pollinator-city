// Воркер MapLibre 6 грузится отдельным файлом: кладём его в public/vendor с версией в имени,
// чтобы его можно было кешировать навсегда.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
const v = JSON.parse(readFileSync("node_modules/maplibre-gl/package.json", "utf8")).version;
mkdirSync("public/vendor", { recursive: true });
for (const f of readdirSync("public/vendor")) if (f.startsWith("maplibre-gl-worker")) rmSync(`public/vendor/${f}`);
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", `public/vendor/maplibre-gl-worker-${v}.mjs`);
console.log(`maplibre worker ${v} → public/vendor`);
