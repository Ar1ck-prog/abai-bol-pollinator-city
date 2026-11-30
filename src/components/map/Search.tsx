"use client";

import { useId, useMemo, useRef, useState } from "react";
import { IconSearch } from "../icons";
import { toLL, type Meta, type Recommendation } from "@/lib/model";

export interface SearchHit { label: string; hint: string; lngLat: [number, number]; rec?: number }

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/(улица|проспект|ул\.|пр\.|парк|сквер|имени)/g, "").replace(/[^a-zа-я0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/** Поиск по улицам, паркам и точкам рекомендаций района; адреса с домом через Nominatim (OSM). */
export function Search({ meta, recs, streets, onPick }: { meta: Meta; recs: Recommendation[]; streets: Map<number, [number, number]> | null; onPick: (h: SearchHit) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<SearchHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const index = useMemo<SearchHit[]>(() => {
    const out: SearchHit[] = [];
    streets?.forEach((ll, k) => { const n = meta.names[k]; if (n) out.push({ label: n, hint: "улица", lngLat: ll }); });
    meta.streetLabels.forEach((s) => { if (!out.some((o) => o.label === s.n)) out.push({ label: s.n, hint: "улица", lngLat: s.c }); });
    meta.parks.forEach((p) => out.push({ label: p.n, hint: "парк", lngLat: p.c }));
    recs.forEach((r) => out.push({ label: `Точка ${r.index}: ${r.short}`, hint: "рекомендация", lngLat: toLL(meta, r.x, r.y), rec: r.index }));
    return out;
  }, [meta, recs, streets]);

  const local = useMemo(() => {
    const n = norm(q);
    if (n.length < 2) return [];
    return index.filter((h) => norm(h.label).includes(n)).slice(0, 7);
  }, [q, index]);
  const hits = local.length ? local : remote ?? [];

  const pick = (h: SearchHit) => { onPick(h); setQ(h.label); setOpen(false); inputRef.current?.blur(); };

  const geocode = async () => {
    if (q.trim().length < 3) return;
    const [w, s, e, n] = meta.bbox;
    setBusy(true); setMsg("");
    try {
      const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=ru&bounded=1&viewbox=${w},${n},${e},${s}&q=${encodeURIComponent(q + ", Алматы")}`;
      const r = await fetch(u, { headers: { Accept: "application/json" } });
      const j = (await r.json()) as { display_name: string; lat: string; lon: string }[];
      const res = j.map((x) => ({ label: x.display_name.split(",").slice(0, 2).join(","), hint: "адрес", lngLat: [Number(x.lon), Number(x.lat)] as [number, number] }));
      setRemote(res); setOpen(true); setActive(0);
      if (!res.length) setMsg("В центре Алматы такого адреса нет. Попробуйте название улицы.");
    } catch {
      setMsg("Поиск адресов недоступен. Улицы и парки ищутся без интернета.");
    } finally { setBusy(false); }
  };

  return (
    <div className="relative min-w-0 flex-1">
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (hits[active]) pick(hits[active]); else void geocode(); }}>
        <label htmlFor={`${id}-q`} className="sr-only">Найти улицу, парк или адрес</label>
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"><IconSearch size={18} /></span>
        <input
          ref={inputRef} id={`${id}-q`} value={q} autoComplete="off" spellCheck={false}
          placeholder="Улица, парк или адрес"
          role="combobox" aria-expanded={open && hits.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={open && hits[active] ? `${id}-o${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setRemote(null); setMsg(""); setOpen(true); setActive(0); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            if (e.key === "Escape") setOpen(false);
          }}
          className="h-11 w-full rounded-md border border-line bg-surface pl-9 pr-3 text-[0.9375rem] shadow-float placeholder:text-muted focus:border-violet focus:outline-none"
        />
      </form>
      {open && (hits.length > 0 || msg || busy || (q.trim().length >= 3 && !local.length)) && (
        <div className="absolute inset-x-0 top-12 z-30 overflow-hidden rounded-lg border border-line bg-surface shadow-float">
          {hits.length > 0 && (
            <ul id={`${id}-list`} role="listbox" aria-label="Найдено">
              {hits.map((h, i) => (
                <li key={h.label + i} id={`${id}-o${i}`} role="option" aria-selected={i === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(h); }} onMouseEnter={() => setActive(i)}
                  className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2.5 text-sm ${i === active ? "bg-sunken" : ""}`}>
                  <span className="truncate">{h.label}</span><span className="shrink-0 text-xs text-muted">{h.hint}</span>
                </li>
              ))}
            </ul>
          )}
          {!hits.length && !busy && !msg && q.trim().length >= 3 && (
            <button type="button" onMouseDown={(e) => { e.preventDefault(); void geocode(); }} className="w-full px-3 py-2.5 text-left text-sm hover:bg-sunken">
              Искать адрес «{q.trim()}» в OpenStreetMap
            </button>
          )}
          {busy && <p className="px-3 py-2.5 text-sm text-muted">Ищу адрес…</p>}
          {msg && <p className="px-3 py-2.5 text-sm text-muted">{msg}</p>}
        </div>
      )}
    </div>
  );
}
