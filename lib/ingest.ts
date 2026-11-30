// Общий путь фото: проверка → дубли → ИИ → хранилище → БД → баллы.
// Используется и в POST /api/photos, и в импорте Mapillary.
import { createHash } from "node:crypto";
import { latLngToCell } from "h3-js";
import { CITY, H3_RES, inBox } from "./area";
import { getPlant } from "./plants";
import { checkDuplicate, pointsFor, type Duplicate } from "./points";
import { BUCKET, HttpError, PHOTO_SELECT, requireAdmin, toPhoto, type PhotoRow } from "./supabase";
import type { Source, UploadResult } from "./types";
import { recognize } from "./vision";

export const MAX_BYTES = 8 * 1024 * 1024;

export interface IngestInput {
  bytes: Buffer;
  lat: number;
  lng: number;
  takenAt?: Date;
  source: Source;
  userId?: string;
  externalId?: string;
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

  // 2. Накрутка: то же место за сутки или дневной лимит
  let duplicate: Duplicate | null = null;
  if (userId && source === "citizen") {
    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const { data: recent, error } = await db.from("photos").select("lat,lng,created_at,points").eq("user_id", userId).gte("created_at", since);
    if (error) throw error;
    duplicate = checkDuplicate(lat, lng, (recent ?? []).map((r) => ({ lat: r.lat, lng: r.lng, points: r.points, createdAt: new Date(r.created_at) })));
  }

  // 3. ИИ
  const vision = await recognize(bytes, type.mime, almatyMonth(takenAt));
  if (!vision.isPlantPhoto) throw new HttpError(422, "На фото не видно улицы с растениями");

  // 4. Хранилище
  const d = new Date();
  const path = `${source}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${sha256}.${type.ext}`;
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type.mime, upsert: false });
  if (up.error && !/exists/i.test(up.error.message)) throw up.error;
  const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  // 5. БД
  const h3 = latLngToCell(lat, lng, H3_RES);
  const { count } = await db.from("photos").select("id", { count: "exact", head: true }).eq("h3", h3);
  const isNewCell = (count ?? 0) === 0;

  const ins = await db.from("photos").insert({
    user_id: userId ?? null, url, storage_path: path, lat, lng, h3, taken_at: takenAt.toISOString(), source, sha256, external_id: inp.externalId ?? null,
  }).select("id").single();
  if (ins.error) {
    if (ins.error.code === "23505") { // гонка: тот же файл пришёл параллельно
      const again = await existing();
      if (again) return { photo: toPhoto(again), pointsEarned: 0, totalPoints: await totalOf(), duplicate: "same_file" };
    }
    throw ins.error;
  }
  const photoId = ins.data.id as string;

  if (vision.plants.length) {
    const rows = vision.plants.map((p) => {
      const pl = getPlant(p.plantId)!;
      return {
        photo_id: photoId, plant_id: pl.id, species: pl.name, species_latin: pl.latin, kind: pl.kind, blooming: p.blooming,
        bloom_months: pl.bloomMonths, pollinator_value: pl.pollinatorValue, confidence: p.confidence, lat, lng, h3,
      };
    });
    const det = await db.from("detections").insert(rows);
    if (det.error) throw det.error;
  }

  // 6. Баллы (только жителям и только один раз на фото — см. award_points)
  let pointsEarned = 0, totalPoints = await totalOf();
  if (userId && source === "citizen" && !duplicate) {
    const { points, reason } = pointsFor(vision.plants, isNewCell);
    const rpc = await db.rpc("award_points", { p_user: userId, p_photo: photoId, p_points: points, p_reason: reason });
    if (rpc.error) throw rpc.error;
    await db.from("photos").update({ points }).eq("id", photoId);
    pointsEarned = points;
    totalPoints = rpc.data as number;
  }

  const { data: row, error } = await db.from("photos").select(PHOTO_SELECT).eq("id", photoId).single<PhotoRow>();
  if (error) throw error;
  return { photo: toPhoto(row), pointsEarned, totalPoints, ...(duplicate ? { duplicate } : {}) };
}
