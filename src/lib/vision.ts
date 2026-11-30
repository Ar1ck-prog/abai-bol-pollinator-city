// Распознавание растений на фото через Gemini Vision. Ответ строго по JSON-схеме,
// вид выбирается только из data/plants.json.
import { z } from "zod";
import { GeminiError, generateJSON, hasGeminiKey } from "./gemini.server";
import { HttpError } from "./supabase";
import { MONTHS_RU, PLANTS, getPlant } from "./plants";
import type { PlantKind } from "./types";

export interface RawDetection { plantId: string; kind: PlantKind; blooming: boolean; confidence: number }
export interface VisionResult { isPlantPhoto: boolean; plants: RawDetection[] }

const MIN_CONFIDENCE = 0.5;
const MAX_PLANTS = 12;
const KINDS = ["tree", "shrub", "flowers", "grass"] as const;
const IDS = PLANTS.map((p) => p.id);

// Формат responseSchema Gemini (OpenAPI-подмножество), как в src/app/api/analyze
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    isPlantPhoto: { type: "BOOLEAN", description: "false if the photo is not an outdoor scene with plants (selfie, screenshot, indoor, document)" },
    plants: {
      type: "ARRAY",
      maxItems: MAX_PLANTS,
      items: {
        type: "OBJECT",
        properties: {
          plantId: { type: "STRING", enum: [...IDS, "unknown"] },
          kind: { type: "STRING", enum: [...KINDS] },
          blooming: { type: "BOOLEAN" },
          confidence: { type: "NUMBER", minimum: 0, maximum: 1 },
        },
        required: ["plantId", "kind", "blooming", "confidence"],
      },
    },
  },
  required: ["isPlantPhoto", "plants"],
};

const Answer = z.object({
  isPlantPhoto: z.boolean(),
  plants: z.array(z.object({
    plantId: z.string(),
    kind: z.enum(KINDS),
    blooming: z.boolean(),
    confidence: z.number().min(0).max(1),
  })).max(MAX_PLANTS * 2),
});

function prompt(month: number) {
  const list = PLANTS.map((p) => `- ${p.id}: ${p.name} (${p.latin}), ${p.kind}, blooms in months ${p.bloomMonths.join(",") || "never (no flowers)"}`).join("\n");
  return `You are a botanist analysing a street photo from Almaty, Kazakhstan, taken in ${MONTHS_RU[month - 1]} (month ${month}).
List every distinct plant you can see (each visible tree separately, a flower bed or lawn as one item), at most ${MAX_PLANTS}.
For each one choose plantId ONLY from this list; if it is not on the list or you are not sure, use "unknown":
${list}
blooming = true only if open flowers are actually visible on that plant in the photo.
confidence = how sure you are about plantId, 0..1. Be honest: leaves seen from far away rarely justify more than 0.6.
Answer with JSON only, matching the schema.`;
}

export async function recognize(image: Buffer, mime: string, month: number): Promise<VisionResult> {
  if (process.env.VISION_MOCK === "1") return mockRecognize(image, month);
  if (!hasGeminiKey()) throw new HttpError(503, "На сервере не задан GEMINI_API_KEY (для разработки: VISION_MOCK=1)");
  try {
    // общая обёртка Арлана: цепочка моделей, подстраховка при 503 и таймаут
    const { data } = await generateJSON<unknown>({
      system: "You are a careful botanist. Answer strictly with JSON matching the schema.",
      schema: RESPONSE_SCHEMA,
      parts: [{ inline_data: { mime_type: mime, data: image.toString("base64") } }, { text: prompt(month) }],
      temperature: 0,
    });
    const parsed = Answer.safeParse(data);
    if (!parsed.success) throw new HttpError(502, "ИИ ответил не по схеме, попробуйте ещё раз");
    return clean(parsed.data);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (e instanceof GeminiError) {
      console.error("[vision]", e.message);
      throw new HttpError(e.status === 422 ? 422 : 503, e.status === 422 ? "ИИ не стал анализировать это фото" : "ИИ сейчас перегружен, попробуйте через минуту");
    }
    throw e;
  }
}

/** Отбрасываем неизвестные виды и неуверенные ответы; тип (дерево/куст/…) берём из базы. */
export function clean(a: z.infer<typeof Answer>): VisionResult {
  if (!a.isPlantPhoto) return { isPlantPhoto: false, plants: [] };
  const plants = a.plants
    .filter((p) => p.plantId !== "unknown" && getPlant(p.plantId) && p.confidence >= MIN_CONFIDENCE)
    .slice(0, MAX_PLANTS)
    .map((p) => ({ ...p, kind: getPlant(p.plantId)!.kind }));
  return { isPlantPhoto: true, plants };
}

/** Детерминированный ответ без API — только для разработки фронта (VISION_MOCK=1). */
function mockRecognize(image: Buffer, month: number): VisionResult {
  let h = 0;
  for (let i = 0; i < image.length; i += 997) h = (h * 31 + image[i]) >>> 0;
  const pool = ["karagach", "topol", "lipa", "akaciya", "klen", "gazon", "shalfey"];
  const n = 1 + (h % 3);
  const plants = Array.from({ length: n }, (_, i) => {
    const p = getPlant(pool[(h >>> (i * 3)) % pool.length])!;
    return { plantId: p.id, kind: p.kind, blooming: p.bloomMonths.includes(month), confidence: 0.7 };
  });
  return { isPlantPhoto: true, plants };
}
