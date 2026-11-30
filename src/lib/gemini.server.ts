import "server-only";
import dns from "node:dns";

// Ключ читается только на сервере (без префикса NEXT_PUBLIC_), в клиентский бандл не попадает.
// Gemini часто отвечает 503 «high demand», поэтому: цепочка моделей, подстраховочный
// параллельный запрос, если первая модель молчит, и IPv4 в первую очередь
// (на сетях без маршрута IPv6 запрос иначе висит десятки секунд).
dns.setDefaultResultOrder("ipv4first");

const API = "https://generativelanguage.googleapis.com/v1beta/models";

interface ModelCfg { name: string; thinking?: "minimal" | "low" }
function chain(): ModelCfg[] {
  const list: ModelCfg[] = [
    { name: "gemini-3.8-flash", thinking: "low" },
    { name: "gemini-3.5-flash", thinking: "minimal" },
    { name: "gemini-3.1-flash-lite", thinking: "minimal" },
    { name: "gemini-flash-lite-latest" },
  ];
  const env = process.env.GEMINI_MODEL?.trim();
  if (env && !list.some((m) => m.name === env)) list.unshift({ name: env });
  else if (env) list.sort((a, b) => (a.name === env ? -1 : b.name === env ? 1 : 0));
  return list;
}

export const hasGeminiKey = () => Boolean(process.env.GEMINI_API_KEY?.trim());

export type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

export class GeminiError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

async function callModel(m: ModelCfg, parts: Part[], schema: object, system: string, signal: AbortSignal, temperature: number): Promise<unknown> {
  const body = (thinking: boolean) => JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature,
      ...(thinking && m.thinking ? { thinkingConfig: { thinkingLevel: m.thinking } } : {}),
    },
  });
  const send = (thinking: boolean) => fetch(`${API}/${m.name}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(), "Content-Type": "application/json" },
    body: body(thinking),
    signal,
    cache: "no-store",
  });
  let r = await send(true);
  if (r.status === 400) {
    const t = await r.text();
    if (/thinking/i.test(t)) r = await send(false);
    else throw new GeminiError(`${m.name}: 400`, 400);
  }
  if (!r.ok) throw new GeminiError(`${m.name}: ${r.status}`, r.status);
  const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
  if (j.promptFeedback?.blockReason) throw new GeminiError("refused", 422);
  const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new GeminiError(`${m.name}: empty (${j.candidates?.[0]?.finishReason ?? "?"})`);
  try { return JSON.parse(text); } catch { throw new GeminiError(`${m.name}: invalid json`); }
}

/**
 * JSON-ответ по схеме. Если модель не ответила за hedgeMs, параллельно стартует следующая;
 * быстрые отказы (503/429/404) сразу переключают на следующую модель.
 */
export async function generateJSON<T>({ parts, schema, system, timeoutMs = 45000, hedgeMs = 7000, temperature = 0.2 }: {
  parts: Part[]; schema: object; system: string; timeoutMs?: number; hedgeMs?: number; temperature?: number;
}): Promise<{ data: T; model: string }> {
  if (!hasGeminiKey()) throw new GeminiError("no key", 503);
  const models = chain();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const errors: string[] = [];
  try {
    return await new Promise((resolve, reject) => {
      let next = 0, running = 0, done = false;
      let hedge: ReturnType<typeof setTimeout> | null = null;
      const launch = () => {
        if (done || next >= models.length) { if (!running && !done) { done = true; reject(new GeminiError(errors.join("; ") || "all failed")); } return; }
        const m = models[next++];
        running++;
        if (hedge) clearTimeout(hedge);
        hedge = setTimeout(launch, hedgeMs);
        callModel(m, parts, schema, system, ctrl.signal, temperature)
          .then((data) => { if (!done) { done = true; resolve({ data: data as T, model: m.name }); } })
          .catch((e: unknown) => {
            errors.push(e instanceof Error ? e.message : String(e));
            if (e instanceof GeminiError && e.status === 422) { done = true; reject(e); return; }
            running--;
            launch();
          });
      };
      launch();
      ctrl.signal.addEventListener("abort", () => { if (!done) { done = true; reject(new GeminiError("timeout", 504)); } });
    });
  } finally {
    clearTimeout(timer);
    ctrl.abort();
  }
}

// Простейшее ограничение частоты на инстанс: защищает ключ от случайного спама.
const hits = new Map<string, number[]>();
export function rateLimited(ip: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > limit;
}
