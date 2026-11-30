"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MonthStrip } from "../MonthStrip";
import { PlantPhoto } from "../PlantPhoto";
import { DROUGHT_LABEL, KIND_LABEL, MONTH_FULL, PLANTS, SEASON, type Drought, type PlantKind } from "@/lib/species";

const KINDS: (PlantKind | "all")[] = ["all", "tree", "bed", "lawn"];
const chip = (on: boolean) =>
  `min-h-10 rounded-full border px-3.5 text-sm font-semibold transition-colors ${on ? "border-violet bg-violet-soft text-ink" : "border-line bg-surface text-muted hover:border-muted hover:text-ink"}`;

/** Каталог медоносов с фильтрами. gaps: пустые месяцы района, их закрывают посадки. */
export function Catalog({ gaps }: { gaps: number[] }) {
  const [kind, setKind] = useState<PlantKind | "all">("all");
  const [month, setMonth] = useState<number | null>(null);
  const [dry, setDry] = useState(false);
  const list = useMemo(() => PLANTS.filter((p) =>
    (kind === "all" || p.kind === kind) && (month == null || p.bloom.includes(month as never)) && (!dry || p.drought === "high")), [kind, month, dry]);
  const reset = () => { setKind("all"); setMonth(null); setDry(false); };

  return (
    <div>
      <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5" role="group" aria-label="Фильтры каталога">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="mb-2 w-full text-sm font-semibold sm:mb-0 sm:mr-2 sm:w-auto">Тип посадки</legend>
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
              {k === "all" ? "Все" : KIND_LABEL[k][0].toUpperCase() + KIND_LABEL[k].slice(1)}
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Цветёт в месяце</legend>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {SEASON.map((m) => (
              <button key={m} type="button" aria-pressed={month === m} onClick={() => setMonth(month === m ? null : m)}
                className={`min-h-10 rounded-md border font-mono text-sm ${month === m ? "border-violet bg-violet-soft text-ink" : gaps.includes(m) ? "border-hungry-soft bg-hungry-soft text-hungry-ink" : "border-line text-muted hover:text-ink"}`}>
                <span className="sr-only">{MONTH_FULL[m]}</span><span aria-hidden>{MONTH_FULL[m].slice(0, 3)}</span>{gaps.includes(m) && <span className="sr-only"> (кормовой разрыв)</span>}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-semibold">
            <input type="checkbox" checked={dry} onChange={(e) => setDry(e.target.checked)} className="size-4 accent-[var(--violet)]" />
            Только засухоустойчивые
          </label>
          <p className="text-sm text-muted" aria-live="polite">Найдено: {list.length} из {PLANTS.length}</p>
        </div>
      </div>

      {list.length ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p, i) => {
            const fills = p.bloom.filter((m) => gaps.includes(m)).length;
            return (
              <li key={p.id} className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-[border-color] hover:border-ink">
                <div className="relative">
                  <PlantPhoto id={p.id} alt={p.name} sizes="(min-width:1024px) 380px, (min-width:640px) 50vw, 100vw" className="aspect-[4/3]" priority={i < 2} />
                  {fills > 0 && <span className="absolute left-2 top-2 rounded-full bg-violet px-2.5 py-1 font-mono text-[0.6875rem] font-semibold text-on-violet">закрывает {fills} пуст. мес.</span>}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <p className="font-mono text-xs text-pollen-ink">{p.form} · засухоустойчивость {DROUGHT_LABEL[p.drought as Drought]}</p>
                  <h2 className="font-sans text-lg font-bold">
                    <Link href={`/plants/${p.id}`} className="after:absolute after:inset-0 after:content-['']">{p.name}</Link>
                  </h2>
                  <p className="flex-1 text-sm text-muted">{p.short}</p>
                  <MonthStrip on={p.bloom} gaps={gaps} label={`${p.name} цветёт`} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center">
          <p>Под такие фильтры ничего не подходит.</p>
          <button type="button" onClick={reset} className="mt-3 font-semibold underline underline-offset-4">Сбросить фильтры</button>
        </div>
      )}
    </div>
  );
}
