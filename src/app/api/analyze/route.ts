import { headers } from "next/headers";
import { CITY, inBox } from "@/lib/area";
import { getUser } from "@/lib/auth";
import { getDistrict } from "@/lib/data.server";
import { GeminiError, generateJSON, hasGeminiKey, rateLimited } from "@/lib/gemini.server";
import { ingestPhoto, sniffImage } from "@/lib/ingest";
import { toXY } from "@/lib/model";
import { invalidateObserved } from "@/lib/observations";
import { getPlant } from "@/lib/plants";
import { pointsFor } from "@/lib/points";
import { DEMO_RESULT, NO_POINTS, normalizeScan, type AnalyzeResponse, type ScanObject, type ScanResult } from "@/lib/scan";
import { PLANTS, TREE_SPECIES } from "@/lib/species";
import { getAdmin } from "@/lib/supabase";
import type { RawDetection } from "@/lib/vision";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 6 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const SYSTEM = `Ты модуль компьютерного зрения проекта Pollinator City (Алматы, Казахстан: резко-континентальный климат, предгорья).
На фото городская территория: улица, двор, сквер или вид с дрона. Найди видимые деревья, кусты и цветники, определи вид и состояние, оцени место для пчёл и других опылителей.
Виды из нашей базы (используй ключ в поле species, если уверен; иначе "other"):
деревья: ${Object.entries(TREE_SPECIES).filter(([, v]) => !v.unknown).map(([k, v]) => `${k} (${v.name})`).join(", ")};
медоносы: ${PLANTS.map((p) => `${p.id} (${p.name})`).join(", ")}.
Правила:
- box: рамка объекта в процентах ширины и высоты кадра [x, y, w, h], x и y это левый верхний угол, 0–100. Не больше 8 самых заметных объектов.
- pollinator_value: 0 нет пользы (тополь, карагач, ясень, хвойные, стриженый газон), 1 низкая, 2 средняя, 3 высокая (липа, акация, софора, шалфей).
- state одно из: здоров, цветёт, сухие ветки, повреждён, молодое.
- empty_months: месяцы с 3 по 10 (числа), когда здесь ничего не цветёт для пчёл.
- recommend.plants: 2–3 ключа ТОЛЬКО из списка медоносов выше, которые закроют пустые месяцы; recommend.text: 1–2 предложения, почему.
- Если растений не видно, objects пустой массив. Не придумывай то, чего нет на фото. Пиши по-русски.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    scene: { type: "STRING", description: "короткое описание места" },
    green_share: { type: "INTEGER", description: "доля кадра под растительностью, 0-100" },
    objects: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          label: { type: "STRING" },
          species: { type: "STRING" },
          kind: { type: "STRING", enum: ["tree", "shrub", "flowers", "grass"] },
          state: { type: "STRING" },
          blooming: { type: "BOOLEAN" },
          pollinator_value: { type: "INTEGER" },
          bloom_months: { type: "ARRAY", items: { type: "INTEGER" } },
          box: { type: "ARRAY", items: { type: "NUMBER" } },
          confidence: { type: "NUMBER" },
        },
        required: ["label", "species", "kind", "state", "pollinator_value", "box"],
      },
    },
    empty_months: { type: "ARRAY", items: { type: "INTEGER" } },
    verdict: { type: "STRING" },
    recommend: { type: "OBJECT", properties: { plants: { type: "ARRAY", items: { type: "STRING" } }, text: { type: "STRING" } }, required: ["plants", "text"] },
  },
  required: ["scene", "green_share", "objects", "empty_months", "verdict", "recommend"],
};

/** Координата из формы: пустое поле — это «нет координат», а не 0. */
function coord(v: FormDataEntryValue | null, min: number, max: number): number | undefined {
  if (typeof v !== "string" || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

function locate(lat: number, lng: number) {
  const { meta, stats } = getDistrict();
  const [x, y] = toXY(meta, lng, lat);
  // строго меньше: точка на внешней границе уже за сеткой
  const inDistrict = x >= 0 && y >= 0 && x < meta.sizeM[0] && y < meta.sizeM[1];
  if (!inDistrict) return { lat, lng, inDistrict, white: false };
  const col = Math.floor(x / meta.cellM), row = Math.floor(y / meta.cellM);
  if (col < 0 || col >= meta.cols || row < 0 || row >= meta.rows) return { lat, lng, inDistrict: false, white: false };
  const cell = row * meta.cols + col;
  // «белое пятно»: в ячейке почти нет известных нам растений, фото оттуда ценнее всего
  return { lat, lng, inDistrict, cell, white: (stats[cell]?.green ?? 0) < 5 };
}

const json = (body: AnalyzeResponse | { error: string }, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Растения скана, которые есть в базе plants.json, в формате распознавания для БД и баллов. */
const toDetections = (objects: ScanObject[]): RawDetection[] => objects.flatMap((o) => {
  const pl = getPlant(o.species);
  return pl && o.confidence >= 0.5 ? [{ plantId: pl.id, kind: pl.kind, blooming: o.blooming, confidence: o.confidence }] : [];
});

/** Сохраняем скан в базу наблюдений: фото, распознавания и (для вошедших жителей) баллы. */
async function save(bytes: Buffer, lat: number, lng: number, plants: RawDetection[], req: Request) {
  if (!getAdmin()) return null; // Supabase не настроен — карта наблюдений недоступна
  const user = await getUser(req);
  const res = await ingestPhoto({ bytes, lat, lng, source: "citizen", userId: user?.id, vision: { isPlantPhoto: true, plants } });
  invalidateObserved();
  return { res, plants, signedIn: Boolean(user) };
}

export async function POST(req: Request) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip, 8)) return json({ error: "Слишком много фото подряд. Подождите минуту." }, 429);

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: "Не удалось прочитать фото. Выберите его ещё раз." }, 400); }

  // сначала проверяем сам файл — и в демо-режиме тоже
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Фото не пришло. Выберите его ещё раз." }, 400);
  if (file.size === 0 || file.size > MAX_BYTES) return json({ error: "Фото пустое или больше 6 МБ. Сделайте снимок заново." }, 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const sniffed = sniffImage(bytes); // тип по содержимому, а не по тому, что прислал браузер
  if (!sniffed || !TYPES.includes(sniffed.mime)) return json({ error: "Нужно фото в формате JPEG, PNG или WebP." }, 415);

  const lat = coord(form.get("lat"), -90, 90), lng = coord(form.get("lng"), -180, 180);
  const loc = lat != null && lng != null ? locate(lat, lng) : undefined;
  const location = loc ? { lat: loc.lat, lng: loc.lng, inDistrict: loc.inDistrict, cell: "cell" in loc ? loc.cell : undefined } : undefined;
  const publish = form.get("publish") === "1";

  // без ключа: честный пример сканирования вместо ошибки, баллов за пример нет
  if (!hasGeminiKey()) return json({ mode: "demo", reason: "no-key", result: DEMO_RESULT, points: NO_POINTS, location });

  let result: ScanResult, model: string;
  try {
    const out = await generateJSON<unknown>({
      system: SYSTEM,
      schema: SCHEMA,
      parts: [{ inline_data: { mime_type: sniffed.mime, data: bytes.toString("base64") } }, { text: "Проанализируй фото по правилам. Ответ строго JSON по схеме." }],
    });
    result = normalizeScan(out.data);
    model = out.model;
  } catch (e) {
    return aiError(e);
  }

  // баллы — по общим правилам сервера (lib/points.ts)
  const detected = toDetections(result.objects);
  let points = pointsFor(detected, Boolean(loc?.white));
  let saved = false;
  let duplicate: AnalyzeResponse["duplicate"];
  // в базу наблюдений — только с согласия жителя и только с координатами в Алматы
  if (publish && lat != null && lng != null && inBox(lat, lng, CITY)) {
    try {
      const s = await save(bytes, lat, lng, detected, req);
      if (s) {
        saved = true;
        duplicate = s.res.duplicate;
        if (s.signedIn || duplicate === "same_file") points = { points: s.res.pointsEarned, reason: duplicate ? "без баллов: повтор" : points.reason };
      }
    } catch (e) {
      console.error("[analyze/save]", e instanceof Error ? e.message : e); // скан всё равно показываем
    }
  }
  return json({ mode: "ai", model, result, points: { total: points.points, reason: points.reason }, saved, duplicate, location });
}

function aiError(e: unknown) {
  const msg = e instanceof GeminiError && e.status === 422
    ? "ИИ не стал анализировать это фото. Попробуйте другое."
    : e instanceof GeminiError && e.status === 504
      ? "ИИ отвечает слишком долго. Попробуйте ещё раз через минуту."
      : "ИИ сейчас перегружен. Попробуйте ещё раз через минуту или посмотрите пример сканирования.";
  console.error("[analyze]", e instanceof Error ? e.message : e);
  return json({ error: msg }, 503);
}
