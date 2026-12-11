"use client";

import { useEffect, useState } from "react";
import { PLANT_BY_ID } from "@/lib/species";

export interface AdviceInput { district: string; place?: string; trees: number; ha: number; verified: number; food: number }
type Answer = { text: string; plants: string[]; mode: "ai" | "template" };

/** ИИ-советник: по кнопке объясняет, что посадить в этой ячейке. Без ключа или сети — честный шаблон. */
export function AiAdvice({ input, onPlant }: { input: AdviceInput; onPlant: (ids: string[]) => void }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [ans, setAns] = useState<Answer | null>(null);
  const key = `${input.district}|${input.place}|${input.food}|${input.trees}|${input.ha}`;
  // eslint-disable-next-line react-hooks/set-state-in-effect -- другая ячейка: сбрасываем ответ
  useEffect(() => { setState("idle"); setAns(null); }, [key]);

  const ask = async () => {
    setState("busy");
    try {
      const r = await fetch("/api/advise", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      if (!r.ok) throw new Error(String(r.status));
      setAns((await r.json()) as Answer);
      setState("done");
    } catch { setState("error"); }
  };

  if (state === "idle" || state === "error") return (
    <div className="space-y-1">
      <button type="button" onClick={ask} className="press flex w-full items-center gap-3 rounded-md border border-line bg-sunken p-2.5 text-left hover:border-violet">
        <span aria-hidden className="ai-orb grid size-9 shrink-0 place-items-center rounded-full text-sm text-white">✦</span>
        <span><b className="block text-sm">Спросить ИИ, что здесь посадить</b><span className="text-xs text-muted">ответит по данным этой ячейки</span></span>
      </button>
      {state === "error" && <p className="text-xs text-muted">Не удалось получить ответ. Проверьте интернет и попробуйте ещё раз.</p>}
    </div>
  );
  if (state === "busy") return (
    <div className="flex items-center gap-3 rounded-md border border-line bg-sunken p-2.5" aria-live="polite">
      <span aria-hidden className="ai-orb ai-busy grid size-9 shrink-0 place-items-center rounded-full text-sm text-white">✦</span>
      <span className="text-sm text-muted">ИИ смотрит на ячейку…</span>
    </div>
  );
  return (
    <div className="ai-answer space-y-2 rounded-md border border-violet/40 bg-violet-soft p-3" aria-live="polite">
      <p className="eyebrow text-violet">{ans?.mode === "ai" ? "Совет ИИ" : "Совет по данным"}</p>
      <p className="text-sm leading-relaxed">{ans?.text}</p>
      {!!ans?.plants.length && (
        <div className="flex flex-wrap gap-1.5">
          {ans.plants.map((id) => <span key={id} className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold">{PLANT_BY_ID[id]?.name}</span>)}
        </div>
      )}
      {!!ans?.plants.length && (
        <button type="button" onClick={() => onPlant(ans.plants)} className="press w-full rounded-md bg-violet px-3 py-2 text-sm font-semibold text-on-violet hover:opacity-90">
          Посадить этот подбор
        </button>
      )}
    </div>
  );
}
