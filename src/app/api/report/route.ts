import { headers } from "next/headers";
import { getDistrict, getSummary } from "@/lib/data.server";
import { GeminiError, generateJSON, hasGeminiKey, rateLimited } from "@/lib/gemini.server";
import { computeCells, computeCorridors, forageCoverage, plantingsForRec } from "@/lib/model";
import { CAVEAT, factsList, templateReport, type ReportDoc, type ReportFacts, type ReportZone } from "@/lib/report";
import { PLANT_BY_ID, monthsText } from "@/lib/species";

export const maxDuration = 60;

const SYSTEM = `Ты аналитик проекта Pollinator City. Пишешь деловой отчёт для акимата Алмалинского и Медеуского районов Алматы.
Пиши по-русски, коротко, без канцелярита и без Markdown. Используй только цифры и адреса из данных, ничего не придумывай.
Учитывай, что виды деревьев в прототипе смоделированы (это будет отдельной оговоркой).`;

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

  const body = (await req.json().catch(() => ({}))) as { zones?: unknown };
  const s = getSummary();
  const want = Array.isArray(body.zones) ? new Set(body.zones.map(Number)) : null;
  const picked = s.recs.filter((r) => !want || want.size === 0 || want.has(r.index));
  if (!picked.length) return Response.json({ error: "Выберите хотя бы одну зону." }, { status: 400 });

  // эффект считаем на сервере по выбранным зонам, теми же функциями, что и симулятор
  const d = getDistrict();
  const plantings = d.recs.filter((r) => picked.some((p) => p.index === r.index)).flatMap(plantingsForRec);
  const after = computeCells(d.cells, d.trees, plantings);
  const facts: ReportFacts = {
    trees: s.trees, usefulShare: s.usefulShare, gapMonths: s.gapMonths, hungryShare: s.hungryShare, hungryMonth: s.hungryMonth,
    reachBefore: s.reachBefore,
    reachAfter: computeCorridors(d.cells, after, plantings, s.hungryMonth, d.stats).reach,
    coverage: s.coverage, coverageAfter: forageCoverage(d.cells, after),
  };
  const zones: ReportZone[] = picked.map((r) => ({
    index: r.index, place: r.place, plants: r.plants, gaps: r.gaps, closed: r.closed,
    hungry: r.hungry, replace: r.replace, green: r.green, useful: r.useful,
  }));
  const base = templateReport(facts, zones);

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
