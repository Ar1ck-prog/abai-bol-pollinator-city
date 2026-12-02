// Растения с распознанных фото в границах района — добавляются к OSM при оценке зон.
import { latLngToCell } from "h3-js";
import { AREA } from "./area";
import { getAdmin } from "./supabase";
import type { PlantPoint } from "./zones";

let cache: { at: number; points: PlantPoint[] } | null = null;
const TTL_MS = 60_000;

export async function observedPlants(): Promise<PlantPoint[]> {
  const db = getAdmin();
  if (!db) return [];
  if (cache && Date.now() - cache.at < TTL_MS) return cache.points;
  const { data, error } = await db
    .from("detections")
    .select("photo_id,plant_id,lat,lng")
    .gte("lat", AREA.minLat).lte("lat", AREA.maxLat)
    .gte("lng", AREA.minLng).lte("lng", AREA.maxLng)
    .limit(20000);
  if (error) { console.error("observedPlants", error.message); return cache?.points ?? []; }
  const points = dedupe((data ?? []).filter((d) => d.lat != null));
  cache = { at: Date.now(), points };
  return points;
}

/**
 * Десять жителей сфотографировали одну липу — это одна липа, а не десять.
 * Координаты у нас — место съёмки, а не самого дерева, поэтому точного совпадения нет.
 * Считаем так: в одной ячейке H3 (≈ 25 м, разрешение 11) вид растения учитывается столько раз,
 * сколько его было на ОДНОМ самом «богатом» фото этой ячейки, а не суммой по всем фото.
 */
export function dedupe(rows: { photo_id: string; plant_id: string; lat: number; lng: number }[]): PlantPoint[] {
  const perPhoto = new Map<string, { n: number; lat: number; lng: number }>(); // ячейка|вид|фото -> сколько
  for (const d of rows) {
    const k = `${latLngToCell(d.lat, d.lng, 11)}|${d.plant_id}|${d.photo_id}`;
    const v = perPhoto.get(k);
    if (v) v.n++; else perPhoto.set(k, { n: 1, lat: d.lat, lng: d.lng });
  }
  const best = new Map<string, { n: number; lat: number; lng: number; plantId: string }>(); // ячейка|вид -> максимум по фото
  for (const [k, v] of perPhoto) {
    const [cell, plantId] = k.split("|");
    const key = `${cell}|${plantId}`;
    if ((best.get(key)?.n ?? 0) < v.n) best.set(key, { ...v, plantId });
  }
  const out: PlantPoint[] = [];
  for (const b of best.values()) for (let i = 0; i < b.n; i++) out.push({ lat: b.lat, lng: b.lng, plantId: b.plantId, source: "photo" });
  return out;
}

export function invalidateObserved() { cache = null; }
