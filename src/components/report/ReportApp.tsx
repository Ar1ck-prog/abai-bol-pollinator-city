"use client";

import { useState } from "react";
import { MonthStrip } from "../MonthStrip";
import { IconDownload, IconSpark } from "../icons";
import { btn } from "../ui";
import { PLACE_LABEL } from "@/lib/plan";
import { planTotals, type ReportDoc } from "@/lib/report";
import { KIND_LABEL, PLANT_BY_ID, monthsText, plural } from "@/lib/species";

type Zone = { index: number; short: string; closed: number[]; plants: string[] };

export function ReportApp({ initial, zones }: { initial: ReportDoc; zones: Zone[] }) {
  const [doc, setDoc] = useState<ReportDoc>(initial);
  const [pick, setPick] = useState<Set<number>>(() => new Set(zones.map((z) => z.index)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [stale, setStale] = useState(false);

  const toggle = (i: number) => { setPick((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; }); setStale(true); };

  const generate = async () => {
    if (!pick.size) { setErr("Выберите хотя бы одну зону."); return; }
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ zones: [...pick] }) });
      const j = (await r.json()) as ReportDoc & { error?: string; fallback?: string };
      if (!r.ok || j.error) throw new Error(j.error || "Не удалось подготовить отчёт.");
      setDoc(j); setStale(false);
      if (j.mode === "template" && j.fallback) setErr("ИИ сейчас перегружен: отчёт собран по шаблону на тех же данных. Можно попробовать ещё раз.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Не удалось подготовить отчёт.");
    } finally { setBusy(false); }
  };

  const date = new Date(doc.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="report-grid grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-10">
      <aside className="no-print h-fit space-y-4 lg:sticky lg:top-24">
        <fieldset className="rounded-xl border border-line bg-surface p-4">
          <legend className="sr-only">Зоны в отчёте</legend>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Зоны в отчёте</p>
            <button type="button" className="text-xs text-muted underline underline-offset-4 hover:text-ink"
              onClick={() => { setPick(pick.size === zones.length ? new Set() : new Set(zones.map((z) => z.index))); setStale(true); }}>
              {pick.size === zones.length ? "Снять все" : "Выбрать все"}
            </button>
          </div>
          <div className="space-y-1">
            {zones.map((z) => (
              <label key={z.index} className="flex min-h-10 cursor-pointer items-start gap-2.5 rounded-md p-1.5 text-sm hover:bg-sunken">
                <input type="checkbox" checked={pick.has(z.index)} onChange={() => toggle(z.index)} className="mt-1 size-4 shrink-0 accent-[var(--pollen)]" />
                <span><b className="font-mono text-violet">{z.index}.</b> {z.short}<span className="block text-xs text-muted">закрывает {monthsText(z.closed)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="button" onClick={generate} disabled={busy} className={btn("violet", "md", "w-full")}>
          <IconSpark size={18} />{busy ? "ИИ пишет отчёт…" : stale ? "Пересобрать с ИИ" : "Сформировать с ИИ"}
        </button>
        <button type="button" onClick={() => window.print()} className={btn("ink", "md", "w-full")}><IconDownload size={18} />Скачать PDF</button>
        <p className="text-xs text-muted">«Скачать PDF» открывает печать: выберите «Сохранить как PDF». Отчёт свёрстан под А4.</p>
        <div aria-live="polite">
          {stale && !busy && <p className="text-sm text-pollen-ink">Выбор зон изменился: нажмите «Пересобрать», чтобы обновить цифры.</p>}
          {err && <p role="alert" className="text-sm text-hungry-ink">{err}</p>}
        </div>
      </aside>

      <article aria-labelledby="doc-h" className={`report-doc rounded-xl border border-line bg-surface p-6 sm:p-10 ${busy ? "opacity-60" : ""}`}>
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="font-mono text-xs text-muted">Hungry Bee · для акимата Алмалинского и Медеуского районов</p>
            <h2 id="doc-h" className="mt-2 text-2xl font-bold sm:text-3xl">{doc.title}</h2>
            <p className="mt-1 text-sm text-muted">{date}</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 font-mono text-xs ${doc.mode === "ai" ? "bg-violet-soft text-violet" : "bg-pollen-soft text-pollen-ink"}`}>
            {doc.mode === "ai" ? `текст: ИИ (${doc.model})` : "текст: шаблон"} · цифры: расчёт по данным
          </span>
        </header>

        <p className="mt-6 text-lg leading-relaxed">{doc.summary}</p>

        <h3 className="mt-8 font-sans text-base font-bold">Ключевые цифры</h3>
        <dl className="mt-3 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
          {doc.facts.map((f) => (
            <div key={f.label} className="flex items-baseline justify-between gap-3 bg-surface px-4 py-2.5 text-sm"><dt className="text-muted">{f.label}</dt><dd className="m-0 whitespace-nowrap font-semibold tabular">{f.value}</dd></div>
          ))}
        </dl>

        <h3 className="mt-8 font-sans text-base font-bold">Приоритетные посадки</h3>
        <ol className="mt-3 space-y-4">
          {doc.zones.map((z) => (
            <li key={z.index} className="report-zone rounded-lg border border-line p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold"><span className="font-mono text-violet">№{z.index}</span> Посадка {z.place}</p>
                <a href={`/map?zone=${z.index}`} className="no-print text-sm text-muted underline underline-offset-4 hover:text-ink">на карте</a>
              </div>
              <p className="mt-1 text-sm"><b>{PLACE_LABEL[z.placeType]}:</b> {z.items.map((it) => `${PLANT_BY_ID[it.plantId]?.name.toLowerCase()} ≈ ${it.amount} ${it.unit} (${it.spot})`).join("; ")}.</p>
              <div className="mt-2 max-w-md"><MonthStrip on={z.closed} gaps={z.gaps} label={`Точка ${z.index}: закрываемые месяцы`} /></div>
              <p className="mt-2 text-sm text-muted">{z.why}</p>
            </li>
          ))}
        </ol>

        <h3 className="mt-8 font-sans text-base font-bold">Сводный план посадок</h3>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs text-muted"><tr><th className="py-1.5 pr-3 font-normal">Растение</th><th className="py-1.5 pr-3 font-normal">Вид посадки</th><th className="py-1.5 pr-3 font-normal">Цветёт</th><th className="py-1.5 pr-3 text-right font-normal">Всего ≈</th><th className="py-1.5 font-normal">Точки</th></tr></thead>
          <tbody>
            {planTotals(doc.zones).map((row) => {
              const p = PLANT_BY_ID[row.plantId];
              return (
                <tr key={row.plantId} className="border-t border-line align-top">
                  <td className="py-1.5 pr-3 font-semibold">{p?.name}</td>
                  <td className="py-1.5 pr-3">{p ? KIND_LABEL[p.kind] : ""}</td>
                  <td className="py-1.5 pr-3">{p ? monthsText(p.bloom) : ""}</td>
                  <td className="whitespace-nowrap py-1.5 pr-3 text-right tabular">{row.amount} {row.unit}</td>
                  <td className="py-1.5 font-mono text-xs">{row.points.map((i) => `№${i}`).join(", ")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">Объёмы примерные: деревья в штуках, клумбы и газоны в м², по типу места (полоса вдоль дороги, поляна в парке, клумба во дворе).</p>
        {doc.route && doc.route.order.length > 1 && (
          <>
            <h3 className="mt-8 font-sans text-base font-bold">Ароматный маршрут</h3>
            <p className="mt-2">
              Точки соединены по порядку {doc.route.order.map((i) => `№${i}`).join(" → ")}, длина ≈ {(doc.route.length / 1000).toFixed(1).replace(".", ",")} км, ароматных точек {doc.route.scented}. Корм на маршруте: {monthsText(doc.route.months)}.
              {doc.route.gaps > 0
                ? ` Пчела летает за кормом на 300 м, поэтому между точками нужно ${doc.route.bridgesNeeded} ${plural(doc.route.bridgesNeeded, ["маячок-мостик", "маячка-мостика", "маячков-мостиков"])}: клумба чабреца или иссопа 2–3 м². С ними шаг маршрута не больше 300 м.`
                : " Все отрезки не длиннее 300 м: пчела долетает от точки к точке."}
              {" "}Аромат дают сами цветы, без искусственных приманок.
            </p>
          </>
        )}

        <h3 className="mt-8 font-sans text-base font-bold">Ожидаемый эффект</h3>
        <p className="mt-2">{doc.effect}</p>

        <h3 className="mt-8 font-sans text-base font-bold">Первые шаги на весну</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5">{doc.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>

        <p className="mt-8 border-t border-line pt-4 text-xs text-muted">{doc.caveat}</p>
      </article>
    </div>
  );
}
