// Растения с распознанных фото в границах района — добавляются к OSM при оценке зон.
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
    .select("plant_id,lat,lng")
    .gte("lat", AREA.minLat).lte("lat", AREA.maxLat)
    .gte("lng", AREA.minLng).lte("lng", AREA.maxLng)
    .limit(20000);
  if (error) { console.error("observedPlants", error.message); return cache?.points ?? []; }
  const points = (data ?? []).filter((d) => d.lat != null).map((d) => ({ lat: d.lat, lng: d.lng, plantId: d.plant_id, source: "photo" as const }));
  cache = { at: Date.now(), points };
  return points;
}

export function invalidateObserved() { cache = null; }
