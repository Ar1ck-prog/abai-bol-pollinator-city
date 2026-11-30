import { headers } from "next/headers";
import { getDistrict } from "@/lib/data.server";
import { GeminiError, generateJSON, hasGeminiKey, rateLimited } from "@/lib/gemini.server";
import { toXY } from "@/lib/model";
import { DEMO_RESULT, normalizeScan, scorePoints, type AnalyzeResponse } from "@/lib/scan";
import { PLANTS, TREE_SPECIES } from "@/lib/species";

export const maxDuration = 60;

const MAX_BYTES = 6 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

const SYSTEM = `Ты модуль компьютерного зрения проекта Pollinator City (Алматы, Казахстан: резко-континентальный климат, предгорья).
На фото городская территория: улица, двор, сквер или вид с дрона. Найди видимые деревья, кусты и цветники, определи вид и состояние, оцени место для пчёл и других опылителей.
Виды из нашей базы (используй ключ в поле species, если уверен; иначе "other"):
деревья: ${Object.entries(TREE_SPECIES).map(([k, v]) => `${k} (${v.name})`).join(", ")};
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

function locate(lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  const { meta, stats } = getDistrict();
  const [x, y] = toXY(meta, lng, lat);
  const inDistrict = x >= 0 && y >= 0 && x <= meta.sizeM[0] && y <= meta.sizeM[1];
  if (!inDistrict) return { lat, lng, inDistrict, white: false };
  const cell = Math.floor(y / meta.cellM) * meta.cols + Math.floor(x / meta.cellM);
  // «белое пятно»: в ячейке почти нет известных нам растений, фото оттуда ценнее всего
  return { lat, lng, inDistrict, cell, white: (stats[cell]?.green ?? 0) < 5 };
}

const json = (body: AnalyzeResponse | { error: string }, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip, 8)) return json({ error: "Слишком много фото подряд. Подождите минуту." }, 429);

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: "Не удалось прочитать фото. Выберите его ещё раз." }, 400); }
  const file = form.get("file");
  const loc = locate(Number(form.get("lat")), Number(form.get("lng")));
  const location = loc ? { lat: loc.lat, lng: loc.lng, inDistrict: loc.inDistrict, cell: "cell" in loc ? loc.cell : undefined } : undefined;

  // без ключа: честный пример сканирования вместо ошибки
  if (!hasGeminiKey()) {
    return json({ mode: "demo", reason: "no-key", result: DEMO_RESULT, points: scorePoints(DEMO_RESULT.objects, false), location });
  }
  if (!(file instanceof File)) return json({ error: "Фото не пришло. Выберите его ещё раз." }, 400);
  if (!TYPES.includes(file.type)) return json({ error: "Нужно фото в формате JPEG, PNG или WebP." }, 415);
  if (file.size > MAX_BYTES) return json({ error: "Фото больше 6 МБ. Сожмите его или сделайте снимок заново." }, 413);

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  try {
    const { data: raw, model } = await generateJSON<unknown>({
      system: SYSTEM,
      schema: SCHEMA,
      parts: [{ inline_data: { mime_type: file.type, data } }, { text: "Проанализируй фото по правилам. Ответ строго JSON по схеме." }],
    });
    const result = normalizeScan(raw);
    return json({ mode: "ai", model, result, points: scorePoints(result.objects, Boolean(loc?.white)), location });
  } catch (e) {
    const msg = e instanceof GeminiError && e.status === 422
      ? "ИИ не стал анализировать это фото. Попробуйте другое."
      : e instanceof GeminiError && e.status === 504
        ? "ИИ отвечает слишком долго. Попробуйте ещё раз через минуту."
        : "ИИ сейчас перегружен. Попробуйте ещё раз через минуту или посмотрите пример сканирования.";
    console.error("[analyze]", e instanceof Error ? e.message : e);
    return json({ error: msg }, 503);
  }
}
