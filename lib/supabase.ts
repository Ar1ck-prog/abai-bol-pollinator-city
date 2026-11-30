// Серверный клиент Supabase (service role). Никогда не импортировать в клиентские компоненты.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Detection, Photo, Source } from "./types";

let admin: SupabaseClient | null | undefined;

/** null, если ключи не заданы: тогда API работает только на статичных данных (OSM + NDVI). */
export function getAdmin(): SupabaseClient | null {
  if (admin !== undefined) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  admin = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return admin;
}

/** Только для тестов: подменить клиент фейковой базой в памяти. */
export function setAdminForTests(c: unknown) { admin = c as SupabaseClient; }

export function requireAdmin(): SupabaseClient {
  const a = getAdmin();
  if (!a) throw new HttpError(503, "Supabase не настроен: задайте NEXT_PUBLIC_SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY");
  return a;
}

export const BUCKET = "photos";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// ---- строки БД -> типы контракта

export interface PhotoRow {
  id: string; user_id: string | null; url: string; lat: number; lng: number; taken_at: string; source: Source;
  detections?: DetectionRow[];
}
export interface DetectionRow {
  id: string; plant_id: string; species: string; species_latin: string | null; kind: Detection["kind"];
  blooming: boolean; bloom_months: number[]; pollinator_value: number; confidence: number;
}

export const PHOTO_SELECT = "id,user_id,url,lat,lng,taken_at,source,detections(id,plant_id,species,species_latin,kind,blooming,bloom_months,pollinator_value,confidence)";

export function toDetection(d: DetectionRow): Detection {
  return {
    id: d.id,
    plantId: d.plant_id,
    species: d.species,
    speciesLatin: d.species_latin ?? undefined,
    kind: d.kind,
    blooming: d.blooming,
    bloomMonths: d.bloom_months ?? [],
    pollinatorValue: Math.max(0, Math.min(3, d.pollinator_value)) as Detection["pollinatorValue"],
    confidence: d.confidence,
  };
}

export function toPhoto(r: PhotoRow): Photo {
  return {
    id: r.id,
    url: r.url,
    lat: r.lat,
    lng: r.lng,
    takenAt: r.taken_at,
    source: r.source,
    detections: (r.detections ?? []).map(toDetection),
    userId: r.user_id ?? undefined,
  };
}
