// Распознавание растений на фото через Gemini Vision. Ответ строго по JSON-схеме,
// вид выбирается только из data/plants.json.
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { MONTHS_RU, PLANTS, getPlant } from "./plants";
import type { PlantKind } from "./types";

export interface RawDetection { plantId: string; kind: PlantKind; blooming: boolean; confidence: number }
export interface VisionResult { isPlantPhoto: boolean; plants: RawDetection[] }

const MIN_CONFIDENCE = 0.5;
const MAX_PLANTS = 12;
const KINDS = ["tree", "shrub", "flowers", "grass"] as const;
const IDS = PLANTS.map((p) => p.id);

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    isPlantPhoto: { type: "boolean", description: "false if the photo is not an outdoor scene with plants (selfie, screenshot, indoor, document)" },
    plants: {
      type: "array",
      maxItems: MAX_PLANTS,
      items: {
        type: "object",
        properties: {
          plantId: { type: "string", enum: [...IDS, "unknown"] },
          kind: { type: "string", enum: [...KINDS] },
          blooming: { type: "boolean" },
          confidence: { type: "number", minimum: 0, maximum: 1 },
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

let client: GoogleGenAI | null = null;

export async function recognize(image: Buffer, mime: string, month: number): Promise<VisionResult> {
  if (process.env.VISION_MOCK === "1") return mockRecognize(image, month);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY не задан (или включите VISION_MOCK=1 для разработки)");
  client ??= new GoogleGenAI({ apiKey });

  const res = await client.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: mime, data: image.toString("base64") } }, { text: prompt(month) }] }],
    config: { responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA, temperature: 0 },
  });
  const parsed = Answer.safeParse(JSON.parse(res.text ?? "{}"));
  if (!parsed.success) throw new Error("Gemini вернул ответ не по схеме: " + parsed.error.message);
  return clean(parsed.data);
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
