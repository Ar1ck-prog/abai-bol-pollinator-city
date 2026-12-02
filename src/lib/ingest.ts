// Общий путь фото: проверка → дубли → ИИ → хранилище → БД → баллы.
// Используется и в POST /api/photos, и в импорте Mapillary.
import { createHash } from "node:crypto";
import { latLngToCell } from "h3-js";
import { CITY, H3_RES, inBox } from "./area";
import { getPlant } from "./plants";
import { pointsFor, RULES } from "./points";
import { BUCKET, HttpError, PHOTO_SELECT, requireAdmin, toPhoto, type PhotoRow } from "./supabase";
import type { Source, UploadResult } from "./types";
import { recognize, type VisionResult } from "./vision";

export const MAX_BYTES = 8 * 1024 * 1024;

export interface IngestInput {
  bytes: Buffer;
  lat: number;
  lng: number;
  takenAt?: Date;
  source: Source;
  userId?: string;
  externalId?: string;
  /** Уже готовое распознавание (из /api/analyze), чтобы не платить за второй вызов ИИ. */
  vision?: VisionResult;
}

/** Тип файла по первым байтам, а не по тому, что прислал клиент. */
export function sniffImage(b: Buffer): { mime: string; ext: string } | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (b.toString("ascii", 4, 8) === "ftyp" && /hei[cx]|mif1|heis/.test(b.toString("ascii", 8, 12))) return { mime: "image/heic", ext: "heic" };
  return null;
}

/** Месяц съёмки по времени Алматы (UTC+5). */
export function almatyMonth(d: Date) {
  return new Date(d.getTime() + 5 * 3600e3).getUTCMonth() + 1;
}

export async function ingestPhoto(inp: IngestInput): Promise<UploadResult> {
  const { bytes, lat, lng, source, userId } = inp;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inBox(lat, lng, CITY)) throw new HttpError(400, "Координаты вне Алматы");
  if (bytes.length > MAX_BYTES) throw new HttpError(413, "Фото больше 8 МБ");
  const type = sniffImage(bytes);
  if (!type) throw new HttpError(415, "Нужен JPEG, PNG, WebP или HEIC");
  const takenAt = inp.takenAt && !isNaN(+inp.takenAt) && +inp.takenAt <= Date.now() + 3600e3 ? inp.takenAt : new Date();

  const db = requireAdmin();
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const totalOf = async () => {
    if (!userId) return 0;
    const { data } = await db.from("profiles").select("points").eq("id", userId).maybeSingle();
    return data?.points ?? 0;
  };
  const existing = async () => {
    const { data } = await db.from("photos").select(PHOTO_SELECT).eq("sha256", sha256).maybeSingle<PhotoRow>();
    return data;
  };

  // 1. Тот же файл уже загружали (кто угодно) — ИИ не вызываем, баллов нет
  const same = await existing();
  if (same) return { photo: toPhoto(same), pointsEarned: 0, totalPoints: await totalOf(), duplicate: "same_file" };

  // 2. Накрутку (то же место за сутки, дневной лимит) проверяет ingest_photo в БД под блокировкой:
  // проверка и начисление в одной транзакции, параллельными запросами лимит не обойти.

  // 3. ИИ (если /api/analyze уже распознал фото, второй раз модель не вызываем)
  const vision = inp.vision ?? await recognize(bytes, type.mime, almatyMonth(takenAt));
  if (!vision.isPlantPhoto) throw new HttpError(422, "На фото не видно улицы с растениями");

  // 4. Хранилище
  const d = new Date();
  const path = `${source}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${sha256}.${type.ext}`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type.mime, upsert: false });
  if (up.error && !/exists/i.test(up.error.message)) throw up.error;
  const uploadedNow = !up.error; // файл положили мы: если БД не сохранит запись, его надо убрать
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  // 5. БД: фото + распознавания + баллы одной транзакцией (supabase/schema.sql → ingest_photo)
  const h3 = latLngToCell(lat, lng, H3_RES);
  const detections = vision.plants.flatMap((p) => {
    const pl = getPlant(p.plantId);
    return pl ? [{
      plant_id: pl.id, species: pl.name, species_latin: pl.latin, kind: pl.kind, blooming: p.blooming,
      bloom_months: pl.bloomMonths, pollinator_value: pl.pollinatorValue, confidence: p.confidence,
    }] : [];
  });
  const { points, reason } = pointsFor(vision.plants, false); // бонус за новую зону сервер БД добавит сам
  const rpc = await db.rpc("ingest_photo", {
    p_user: userId ?? null, p_url: url, p_path: path, p_lat: lat, p_lng: lng, p_h3: h3,
    p_taken_at: takenAt.toISOString(), p_source: source, p_sha256: sha256, p_external_id: inp.externalId ?? null,
    p_detections: detections, p_points: points, p_reason: reason,
    p_cell_bonus: RULES.newCellBonus, p_cap: RULES.cap, p_daily_limit: RULES.dailyLimit, p_same_place_m: RULES.samePlaceM,
  });
  if (rpc.error) {
    if (uploadedNow) await db.storage.from(BUCKET).remove([path]).catch(() => {});
    if (rpc.error.code === "23505") { // гонка: тот же файл пришёл параллельно от другого жителя
      const again = await existing();
      if (again) return { photo: toPhoto(again), pointsEarned: 0, totalPoints: await totalOf(), duplicate: "same_file" };
    }
    throw rpc.error;
  }
  const out = rpc.data as { photo_id: string; points: number; total: number; duplicate: string | null };
  if (out.duplicate === "same_file" && uploadedNow) await db.storage.from(BUCKET).remove([path]).catch(() => {});
  const dup = (out.duplicate ?? undefined) as UploadResult["duplicate"];

  const { data: row, error } = await db.from("photos").select(PHOTO_SELECT).eq("id", out.photo_id).single<PhotoRow>();
  if (error) throw error;
  return { photo: toPhoto(row), pointsEarned: out.points, totalPoints: out.total, ...(dup ? { duplicate: dup } : {}) };
}
