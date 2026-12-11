import { headers } from "next/headers";
import { GeminiError, generateJSON, hasGeminiKey, rateLimited } from "@/lib/gemini.server";
import { KIND_LABEL, PLANTS, PLANT_BY_ID, SEASON, monthsText, smartPick } from "@/lib/species";

export const maxDuration = 30;

// ИИ-советник для любой ячейки карты: объясняет простыми словами, что здесь посадить и почему.
// Растения выбирает алгоритм (smartPick) — ИИ только объясняет и может предложить замену из того же списка.
const SYSTEM = `Ты советник проекта Hungry Bee: помогаешь жителям Алматы решить, что посадить, чтобы пчёлам хватало корма весь сезон.
Пиши по-русски, просто, как для школьника и жителя района: 2–4 коротких предложения, без Markdown и без списков.
Используй только данные из запроса, ничего не придумывай: ни цифр, ни адресов, ни видов, которых нет в списке растений.
Главная проблема города — с августа по октябрь пчёлам нечего есть.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    text: { type: "STRING", description: "2–4 предложения: что здесь с кормом и что посадить" },
    plants: { type: "ARRAY", items: { type: "STRING" }, description: "id растений из списка, 1–3 штуки" },
  },
  required: ["text", "plants"],
};

const has = (mask: number, m: number) => (mask >> (m - 1)) & 1;

export async function POST(req: Request) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip, 12)) return Response.json({ error: "Слишком много вопросов подряд. Подождите минуту." }, { status: 429 });

  const raw: unknown = await req.json().catch(() => null);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return Response.json({ error: "Некорректный запрос." }, { status: 400 });
  const b = raw as Record<string, unknown>;
  const num = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const food = num(b.food, 4095), trees = num(b.trees, 100000), verified = num(b.verified, 100000);
  const ha = Math.max(0, Math.min(10000, Number(b.ha) || 0));
  const clean = (v: unknown) => (typeof v === "string" ? v.slice(0, 60).replace(/[^\p{L}\p{N}\s.-]/gu, "").trim() : "");
  const district = clean(b.district), place = clean(b.place);

  const on = SEASON.filter((m) => has(food, m)), gaps = SEASON.filter((m) => !has(food, m));
  const pick = smartPick(food);
  const closes = (ids: string[]) => SEASON.filter((m) => !has(food, m) && ids.some((id) => PLANT_BY_ID[id]?.bloom.includes(m)));

  // ответ без ИИ: тот же подбор, честный шаблон
  const where = place || (district ? `${district} район` : "Эта часть города");
  const template = !pick.length
    ? `${where}: корм здесь уже есть с марта по октябрь. Лучше помочь соседним кварталам, где осенью пусто.`
    : `${where}: ${on.length ? `корм есть в ${monthsText(on)}, пусто — ${monthsText(gaps)}` : "подтверждённого корма для пчёл нет ни в одном месяце сезона"}. ` +
      `Что посадить: ${pick.map((p) => p.name.toLowerCase()).join(", ")} — это закроет ${monthsText(closes(pick.map((p) => p.id)))}.` +
      (!verified && trees ? " Виды деревьев здесь не подтверждены — сфотографируйте их, и совет станет точнее." : "");
  const base = { text: template, plants: pick.map((p) => p.id), mode: "template" as "template" | "ai" };

  if (!hasGeminiKey() || !pick.length) return Response.json(base);

  const data = {
    ...(place ? { место: `${place}, центр Алматы` } : { район: district || "не определён", деревьев_в_ячейке_200м: trees, зелени_га: ha, видов_подтверждено: verified }),
    корм_есть: on.length ? monthsText(on) : "нет", пустые_месяцы: monthsText(gaps),
    подбор_алгоритма: pick.map((p) => p.id),
    растения: PLANTS.map((p) => ({ id: p.id, имя: p.name, тип: KIND_LABEL[p.kind], цветёт: monthsText(p.bloom), засухоустойчивость: p.drought })),
  };
  try {
    const { data: ai, model } = await generateJSON<{ text: string; plants: string[] }>({
      system: SYSTEM, schema: SCHEMA, temperature: 0.5, timeoutMs: 15000, hedgeMs: 5000,
      parts: [{ text: `Данные ячейки:\n${JSON.stringify(data)}\n\nОбъясни, что здесь посадить. В plants верни id из списка растений (лучше подбор алгоритма).` }],
    });
    const ids = (Array.isArray(ai.plants) ? ai.plants : []).map(String).filter((id) => PLANT_BY_ID[id]).slice(0, 3);
    const plants = ids.length && closes(ids).length ? ids : base.plants;
    return Response.json({ text: String(ai.text || template).slice(0, 600), plants, mode: "ai", model });
  } catch (e) {
    if (e instanceof GeminiError && e.status === 422) return Response.json(base);
    return Response.json(base);
  }
}
