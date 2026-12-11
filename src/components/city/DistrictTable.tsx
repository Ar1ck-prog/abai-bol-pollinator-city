"use client";

import { useLayoutEffect, useRef, useState } from "react";

export interface DistrictRow { name: string; trees: number; greenHa: number; greenCells: number; verified: number; hungry: number }
type Key = keyof DistrictRow;

const COLS: [Key, string][] = [
  ["name", "Район"], ["trees", "Деревьев в OSM"], ["greenHa", "Зелени, га"],
  ["greenCells", "Зелёных ячеек"], ["hungry", "Без корма"], ["verified", "Видов подтверждено"],
];
const nf = (n: number) => n.toLocaleString("ru-RU");

/** Таблица районов: сортировка по клику на заголовок, строки плавно переезжают на новые места (FLIP). */
export function DistrictTable({ rows }: { rows: DistrictRow[] }) {
  const [key, setKey] = useState<Key>("hungry");
  const [desc, setDesc] = useState(true);
  const body = useRef<HTMLTableSectionElement>(null);
  const prev = useRef(new Map<string, number>());

  const sorted = [...rows].sort((a, b) => {
    const x = a[key], y = b[key];
    const d = typeof x === "string" ? x.localeCompare(y as string, "ru") : (x as number) - (y as number);
    return desc ? -d : d;
  });

  useLayoutEffect(() => {
    const trs = [...(body.current?.querySelectorAll<HTMLTableRowElement>("tr[data-k]") ?? [])];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const tr of trs) {
      const k = tr.dataset.k!, top = tr.getBoundingClientRect().top, was = prev.current.get(k);
      prev.current.set(k, top);
      if (was === undefined || reduce || was === top) continue;
      tr.animate([{ transform: `translateY(${was - top}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" });
    }
  }, [key, desc]);

  const sortBy = (k: Key) => {
    if (k === key) setDesc(!desc);
    else { setKey(k); setDesc(k !== "name"); }
  };

  return (
    <table className="w-full text-left text-sm" style={{ fontVariantNumeric: "tabular-nums", borderCollapse: "collapse" }}>
      <thead className="text-muted">
        <tr>
          {COLS.map(([k, h]) => (
            <th key={k} className="border-b border-line py-1 pr-2 font-medium" aria-sort={key === k ? (desc ? "descending" : "ascending") : "none"}>
              <button type="button" onClick={() => sortBy(k)} className={`press -mx-2 rounded-md px-2 py-2 text-left hover:text-ink ${key === k ? "text-ink" : ""}`}>
                {h}<span aria-hidden className="ml-1 inline-block transition-transform duration-300" style={{ opacity: key === k ? 1 : 0.25, transform: key === k && !desc ? "rotate(180deg)" : "none" }}>↓</span>
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody ref={body}>
        {sorted.map((d) => (
          <tr key={d.name} data-k={d.name}>
            <td className="border-b border-line py-3 pr-4 font-medium">{d.name}</td>
            <td className="border-b border-line py-3 pr-4">{nf(d.trees)}</td>
            <td className="border-b border-line py-3 pr-4">{nf(d.greenHa)}</td>
            <td className="border-b border-line py-3 pr-4">{nf(d.greenCells)}</td>
            <td className="border-b border-line py-3 pr-4" style={{ color: "var(--hb-gapc)" }}>{nf(d.hungry)}</td>
            <td className="border-b border-line py-3 pr-4">{nf(d.verified)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
