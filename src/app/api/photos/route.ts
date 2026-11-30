import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { ingestPhoto, MAX_BYTES } from "@/lib/ingest";
import { invalidateObserved } from "@/lib/observations";
import { HttpError, PHOTO_SELECT, getAdmin, toPhoto, type PhotoRow } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60; // распознавание может занять 5–20 с

/** GET /api/photos?bbox=minLng,minLat,maxLng,maxLat -> Photo[] */
export const GET = handle(async (req: Request) => {
  const bbox = new URL(req.url).searchParams.get("bbox");
  const b = bbox?.split(",").map(Number);
  if (!b || b.length !== 4 || b.some((x) => !Number.isFinite(x)) || b[0] >= b[2] || b[1] >= b[3])
    throw new HttpError(400, "bbox=minLng,minLat,maxLng,maxLat");
  if ((b[2] - b[0]) * (b[3] - b[1]) > 0.05) throw new HttpError(400, "Слишком большая область, уменьшите bbox");
  const db = getAdmin();
  if (!db) return NextResponse.json([]);
  const { data, error } = await db.from("photos").select(PHOTO_SELECT)
    .gte("lng", b[0]).lte("lng", b[2]).gte("lat", b[1]).lte("lat", b[3])
    .order("taken_at", { ascending: false }).limit(500);
  if (error) throw error;
  return NextResponse.json((data as PhotoRow[]).map(toPhoto));
});

/** POST /api/photos (multipart: file, lat, lng[, takenAt]) -> UploadResult */
export const POST = handle(async (req: Request) => {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BYTES + 64 * 1024) throw new HttpError(413, "Фото больше 8 МБ");
  const user = await getUser(req); // без входа фото принимаем, но баллы не начисляем
  let form: FormData;
  try { form = await req.formData(); } catch { throw new HttpError(400, "Нужен multipart/form-data"); }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Поле file обязательно");
  const lat = Number(form.get("lat")), lng = Number(form.get("lng"));
  const takenAtRaw = form.get("takenAt");
  const result = await ingestPhoto({
    bytes: Buffer.from(await file.arrayBuffer()),
    lat, lng,
    takenAt: typeof takenAtRaw === "string" && takenAtRaw ? new Date(takenAtRaw) : undefined,
    source: "citizen",
    userId: user?.id,
  });
  invalidateObserved();
  return NextResponse.json(result, { status: result.duplicate === "same_file" ? 200 : 201 });
});
