import { headers } from "next/headers";
import { reportData } from "@/lib/data.server";
import { GeminiError, generateJSON, hasGeminiKey, rateLimited } from "@/lib/gemini.server";
import { CAVEAT, factsList, templateReport, type ReportDoc } from "@/lib/report";
import { PLANT_BY_ID, monthsText } from "@/lib/species";

export const maxDuration = 60;

const SYSTEM = `Ты аналитик проекта Hungry Bee. Пишешь деловой отчёт для акимата Алмалинского и Медеуского районов Алматы.
Пиши по-русски, коротко, без канцелярита и без Markdown. Используй только цифры и адреса из данных, ничего не придумывай.
Учитывай, что вид известен только у деревьев, подтверждённых наблюдениями; остальные в расчёт корма не входят (это будет отдельной оговоркой).`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING", description: "2–3 предложения: главная проблема и что предлагаем" },
    zones: { type: "ARRAY", items: { type: "OBJECT", properties: { index: { type: "INTEGER" }, why: { type: "STRING", description: "1–2 предложения: почему здесь и что даст посадка" } }, required: ["index", "why"] } },
    effect: { type: "STRING", description: "ожидаемый эффект в 1–2 предложениях, с цифрами из данных" },
    steps: { type: "ARRAY", items: { type: "STRING" }, description: "3–4 конкретных первых шага на весну" },
  },
  required: ["summary", "zones", "effect", "steps"],
};

export async function POST(req: Request) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip, 5)) return Response.json({ error: "Слишком много отчётов подряд. Подождите минуту." }, { status: 429 });

  // тело может быть null, массивом или строкой — это ошибка запроса, а не падение сервера
  const raw: unknown = await req.json().catch(() => ({}));
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return Response.json({ error: "Некорректный запрос." }, { status: 400 });
  const body = raw as { zones?: unknown };
  const want = Array.isArray(body.zones) ? body.zones.map(Number).filter(Number.isInteger) : null;
  const { facts, zones, route } = reportData(want);
  if (!zones.length) return Response.json({ error: "Выберите хотя бы одну зону." }, { status: 400 });
  const base = templateReport(facts, zones, route);

  if (!hasGeminiKey()) return Response.json(base);

  const data = {
    район: "центр Алматы, 2,6 × 1,9 км вокруг парка 28 гвардейцев-панфиловцев",
    факты: factsList(facts),
    зоны: zones.map((z) => ({
      номер: z.index, где: z.place, растения: z.plants.map((id) => PLANT_BY_ID[id]?.name),
      пустые_месяцы: monthsText(z.gaps), закрывает: monthsText(z.closed),
      голодная_зелёная_зона: z.hungry, рядом_растений: z.green, полезных: z.useful, заменить_тополя_и_карагачи: z.replace,
    })),
  };
  try {
    const { data: ai, model } = await generateJSON<{ summary: string; zones: { index: number; why: string }[]; effect: string; steps: string[] }>({
      system: SYSTEM, schema: SCHEMA, temperature: 0.4,
      parts: [{ text: `Данные анализа:\n${JSON.stringify(data)}\n\nНапиши отчёт по схеме. Для каждой зоны верни её номер и обоснование.` }],
    });
    const doc: ReportDoc = {
      ...base,
      mode: "ai", model,
      summary: String(ai.summary || base.summary).slice(0, 800),
      zones: base.zones.map((z) => ({ ...z, why: String(ai.zones?.find((x) => Number(x.index) === z.index)?.why || z.why).slice(0, 500) })),
      effect: String(ai.effect || base.effect).slice(0, 600),
      steps: (Array.isArray(ai.steps) && ai.steps.length ? ai.steps : base.steps).slice(0, 5).map((x) => String(x).slice(0, 300)),
      caveat: CAVEAT,
    };
    return Response.json(doc);
  } catch (e) {
    console.error("[report]", e instanceof Error ? e.message : e);
    // ИИ недоступен: отдаём отчёт по шаблону, честно помеченный
    return Response.json({ ...base, fallback: e instanceof GeminiError ? e.message : "error" });
  }
}
