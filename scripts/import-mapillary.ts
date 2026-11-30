// Импорт готовых уличных фото Mapillary по району Алматы и прогон через распознавание.
//
//   npm run import:mapillary                -- район из lib/area.ts, до 200 фото
//   npm run import:mapillary -- --limit 50 --step 40 --dry
//
// Нужны в .env.local: MAPILLARY_TOKEN, GEMINI_API_KEY, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// Фото Mapillary под лицензией CC BY-SA 4.0: в Photo.source = "mapillary", ссылка на оригинал — по external_id.
import { config } from "dotenv";
config({ path: ".env.local" });

import { AREA, distM } from "../src/lib/area";
import { ingestPhoto } from "../src/lib/ingest";
import { requireAdmin } from "../src/lib/supabase";

const arg = (name: string, def: number) => {
  const i = process.argv.indexOf("--" + name);
  return i > 0 ? Number(process.argv[i + 1]) : def;
};
const LIMIT = arg("limit", 200);
const STEP_M = arg("step", 40); // не больше одного фото на столько метров — соседние кадры почти одинаковые
const DRY = process.argv.includes("--dry");
const TILE = 0.005; // Mapillary отвечает только на небольшие bbox

interface MlyImage { id: string; thumb_1024_url?: string; captured_at?: number; computed_geometry?: { coordinates: [number, number] }; geometry?: { coordinates: [number, number] } }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function listTile(token: string, b: [number, number, number, number]): Promise<MlyImage[]> {
  const u = new URL("https://graph.mapillary.com/images");
  u.searchParams.set("fields", "id,thumb_1024_url,captured_at,computed_geometry,geometry");
  u.searchParams.set("bbox", b.join(","));
  u.searchParams.set("limit", "500");
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(u, { headers: { Authorization: `OAuth ${token}` } });
    if (r.status === 429 || r.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
    if (!r.ok) throw new Error(`Mapillary ${r.status}: ${await r.text()}`);
    return ((await r.json()) as { data: MlyImage[] }).data ?? [];
  }
  throw new Error("Mapillary: слишком много повторов");
}

async function main() {
  const token = process.env.MAPILLARY_TOKEN;
  if (!token) throw new Error("Задайте MAPILLARY_TOKEN в .env.local (https://www.mapillary.com/dashboard/developers)");

  // 1. Собираем кадры плитками
  const all: (MlyImage & { lat: number; lng: number })[] = [];
  for (let x = AREA.minLng; x < AREA.maxLng; x += TILE)
    for (let y = AREA.minLat; y < AREA.maxLat; y += TILE) {
      const imgs = await listTile(token, [x, y, Math.min(x + TILE, AREA.maxLng), Math.min(y + TILE, AREA.maxLat)]);
      for (const im of imgs) {
        const c = (im.computed_geometry ?? im.geometry)?.coordinates;
        if (c && im.thumb_1024_url) all.push({ ...im, lng: c[0], lat: c[1] });
      }
    }
  // свежие кадры важнее: сортируем по дате съёмки
  all.sort((a, b) => (b.captured_at ?? 0) - (a.captured_at ?? 0));

  // 2. Прореживаем: не ближе STEP_M друг к другу (простая сетка-хеш)
  const cell = STEP_M / 111000;
  const taken = new Map<string, { lat: number; lng: number }[]>();
  const picked = all.filter((p) => {
    const kx = Math.floor(p.lng / cell), ky = Math.floor(p.lat / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      if ((taken.get(`${kx + dx}:${ky + dy}`) ?? []).some((q) => distM(p.lat, p.lng, q.lat, q.lng) < STEP_M)) return false;
    const k = `${kx}:${ky}`;
    (taken.get(k) ?? taken.set(k, []).get(k)!).push(p);
    return true;
  }).slice(0, LIMIT);
  console.log(`кадров в районе: ${all.length}, после прореживания (${STEP_M} м): ${picked.length}`);
  if (DRY) return;

  // 3. Скачиваем и распознаём (уже импортированные кадры пропускаем без скачивания)
  const { data: known } = await requireAdmin().from("photos").select("external_id").eq("source", "mapillary").in("external_id", picked.map((p) => p.id));
  const seen = new Set((known ?? []).map((k) => k.external_id));
  let ok = 0, dup = 0, fail = 0, plants = 0;
  for (const [i, p] of picked.entries()) {
    if (seen.has(p.id)) { dup++; continue; }
    try {
      const r = await fetch(p.thumb_1024_url!);
      if (!r.ok) throw new Error("download " + r.status);
      const res = await ingestPhoto({
        bytes: Buffer.from(await r.arrayBuffer()),
        lat: p.lat, lng: p.lng,
        takenAt: p.captured_at ? new Date(p.captured_at) : undefined,
        source: "mapillary",
        externalId: p.id,
      });
      if (res.duplicate) dup++; else { ok++; plants += res.photo.detections.length; }
      console.log(`[${i + 1}/${picked.length}] ${p.id}: ${res.duplicate ?? (res.photo.detections.map((d) => d.species).join(", ") || "растений нет")}`);
    } catch (e) {
      fail++;
      console.log(`[${i + 1}/${picked.length}] ${p.id}: ошибка — ${(e as Error).message}`);
    }
    await sleep(500); // бережём лимиты Gemini
  }
  console.log(`готово: новых ${ok}, дублей ${dup}, ошибок ${fail}, растений найдено ${plants}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
