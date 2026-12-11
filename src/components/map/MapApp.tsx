"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconCompare, IconCube, IconExpand, IconLayers, IconMinus, IconPlus, Logo } from "../icons";
import { loadDistrict, type DistrictData } from "@/lib/district.client";
import type { MapBoot } from "@/lib/boot";
import {
  computeCells, computeCorridors, computeDistrict, forageCoverage, plantingsForRec, recsFromBoot, toXY,
  type Corridors, type District, type Planting,
} from "@/lib/model";
import { PLANT_BY_ID, SEASON, monthsText } from "@/lib/species";
import type { LayerKey, MapController, Selection } from "./controller";
import { Compare } from "./Compare";
import { DetailView, DistrictView, SimView } from "./PanelViews";
import { Search, type SearchHit } from "./Search";
import { SeasonBar } from "./SeasonBar";

type Tab = "district" | "point" | "sim";
type Snap = "peek" | "half" | "full";

const LAYER_LIST: { key: LayerKey; label: string }[] = [
  { key: "heat", label: "Корм по сезону" },
  { key: "trees", label: "Деревья (OSM)" },
  { key: "recs", label: "Точки посадки и ароматный маршрут" },
  { key: "corridors", label: "Пчелиные коридоры" },
  { key: "citizen", label: "Подтверждённые виды" },
];

export default function MapApp({ boot }: { boot: MapBoot }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<MapController | null>(null);
  const [data, setData] = useState<DistrictData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [month, setMonth] = useState(8);
  // фиолетовые коридоры по умолчанию скрыты: связь точек показывает янтарный ароматный маршрут
  const [layers, setLayers] = useState<Set<LayerKey>>(() => new Set(["heat", "trees", "citizen", "recs"]));
  const [sel, setSel] = useState<Selection>(null);
  const [tab, setTab] = useState<Tab>("district");
  const [snap, setSnap] = useState<Snap>("peek");
  const [plantings, setPlantings] = useState<Planting[]>([]);
  const [plantId, setPlantId] = useState("lipa");
  const [placing, setPlacing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [mode3d, setMode3d] = useState(false);
  const [busy3d, setBusy3d] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [compare, setCompare] = useState(false);
  const [mainCtrl, setMainCtrl] = useState<MapController | null>(null);
  const [monthB, setMonthB] = useState(6);
  const [toast, setToast] = useState<string | null>(null);
  const toastT = useRef<number>(0);

  const say = useCallback((t: string, ms = 2600) => {
    setToast(t);
    window.clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const recs = useMemo(() => recsFromBoot(boot.recs), [boot]);
  const meta = boot.meta;

  // Полная модель (4 тыс. деревьев на главном потоке) нужна только симулятору, 3D и деталям ячейки.
  // Грузим её в фоне после первой отрисовки карты или сразу, если пользователь её попросил.
  const modelP = useRef<Promise<DistrictData> | null>(null);
  const ensureModel = useCallback(() => {
    modelP.current ??= loadDistrict().then((d) => { setData(d); ctrlRef.current?.attachModel(d); return d; });
    modelP.current.catch(() => { modelP.current = null; });
    return modelP.current;
  }, []);
  useEffect(() => {
    if (!ready) return;
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1200));
    const id = ric(() => { void ensureModel().catch(() => {}); }, { timeout: 4000 });
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id as number);
  }, [ready, ensureModel]);

  // базовые цифры района посчитаны при сборке; при посадках пересчитываем на лету
  const baseDistrict = useMemo<District>(() => ({
    trees: boot.trees, identified: boot.identified, usefulShare: boot.usefulShare, bloomByMonth: boot.bloomByMonth, gapMonths: boot.gapMonths,
    hungryShare: boot.hungryShare, greenCells: 0, hungryCells: 0, plantings: 0,
  }), [boot]);
  const corrMonth = SEASON.includes(month as never) ? month : boot.hungryMonth;
  const calc = useMemo(() => {
    const corrBase = { month: corrMonth, reach: boot.reach[corrMonth], networks: boot.networks[corrMonth], forageCells: 0, links: [] as Corridors["links"] };
    // цифры района считают только посадки внутри центра; посадки по городу пересчитывает карта (сетка 200 м)
    const [W, H] = meta.sizeM;
    const inner = plantings.filter((p) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H);
    if (!data || !inner.length) {
      return { stats: data?.base ?? null, district: baseDistrict, base: baseDistrict, corr: corrBase, corrBase, coverage: boot.coverage, coverageBase: boot.coverage, added: new Array(13).fill(0), monthShare: boot.monthShare[month], sim: false };
    }
    const stats = computeCells(data.cells, data.trees, inner);
    const district = computeDistrict(data.cells, stats, data.trees, inner);
    const corr = computeCorridors(data.cells, stats, inner, corrMonth, data.base);
    const coverage = forageCoverage(data.cells, stats);
    const added = new Array(13).fill(0);
    for (let m = 1; m <= 12; m++) added[m] = district.bloomByMonth[m] - baseDistrict.bloomByMonth[m];
    let fed = 0, all = 0;
    stats.forEach((st, i) => { if (data.cells[i].wet) return; all++; if (st.f[month] > 0) fed++; });
    return { stats, district, base: baseDistrict, corr, corrBase, coverage, coverageBase: boot.coverage, added, monthShare: all ? Math.round((fed / all) * 100) : 0, sim: true };
  }, [data, plantings, month, corrMonth, boot, baseDistrict, meta]);

  const grownRecs = useMemo(() => new Set(plantings.filter((p) => p.recIndex).map((p) => p.recIndex!)), [plantings]);

  const select = useCallback((s: Selection) => {
    setSel(s);
    if (s) { setTab("point"); setSnap((v) => (v === "peek" ? "half" : v)); }
    if (s?.kind === "rec") window.history.replaceState(null, "", `/map?zone=${s.id}`);
    if (s?.kind === "cell") void ensureModel().catch(() => {});
  }, [ensureModel]);

  const addPlantingAt = useCallback((lngLat: [number, number]) => {
    const [x, y] = toXY(meta, lngLat[0], lngLat[1]);
    const [W, H] = meta.sizeM;
    const inside = !(x < 0 || y < 0 || x > W || y > H);
    // вне центра сажать можно везде в городе: корм пересчитывается по сетке 200 м
    if (!inside && (ctrlRef.current?.cityCellAt(lngLat[0], lngLat[1]) ?? -1) < 0) { say("Это за границей Алматы."); return; }
    const p: Planting = { id: `u${Date.now().toString(36)}${Math.round(x)}`, plantId, x, y, source: "user" };
    if (inside) void ensureModel().catch(() => say("Не удалось загрузить данные для пересчёта. Проверьте интернет."));
    setPlantings((list) => [...list, p]);
    const pl = PLANT_BY_ID[plantId];
    say(inside ? `${pl.name} посажена. Цифры пересчитаны.` : `${pl.name} посажена: корм рядом в ${monthsText(pl.bloom)}.`);
  }, [meta, plantId, say, ensureModel]);

  // карта создаётся сразу: стартовые данные уже в HTML
  const handlers = useRef({ select, addPlantingAt, say });
  useEffect(() => { handlers.current = { select, addPlantingAt, say }; }, [select, addPlantingAt, say]);
  const initMonth = useRef(month);
  useEffect(() => {
    if (!boxRef.current) return;
    let ctrl: MapController | null = null, dead = false;
    // Код карты начинаем качать сразу, параллельно со шрифтами; ждём шрифты не дольше 300 мс,
    // чтобы панель успела отрисоваться, но карта не простаивала.
    const code = import("./controller");
    const fonts = Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 300))]);
    Promise.all([code, fonts]).then(([mod]) => mod).then(({ MapController }) => {
      if (dead || !boxRef.current) return;
      ctrl = new MapController(boxRef.current, boot, {
        month: initMonth.current,
        onSelect: (s) => {
          handlers.current.select(s);
          if (s?.kind === "rec") { const r = recs.find((x) => x.index === s.id); if (r) ctrl?.flyToXY(r.x, r.y, 16.4); }
        },
        onMapClick: (ll) => handlers.current.addPlantingAt(ll),
        onWheelHint: () => handlers.current.say("Масштаб колесом: зажмите Ctrl (⌘) или сначала кликните по карте", 2200),
        onError: (m) => handlers.current.say(m, 5000),
        onReady: () => !dead && setReady(true),
      });
      ctrlRef.current = ctrl;
      setMainCtrl(ctrl);
      ctrl.setRecs(recs);
    }).catch(() => setError("Карта не загрузилась. Обновите страницу."));
    return () => { dead = true; ctrl?.destroy(); ctrlRef.current = null; setMainCtrl(null); };
  }, [boot, recs]);

  // синхронизация состояния с картой
  useEffect(() => { ctrlRef.current?.setMonth(month); }, [month, ready]);
  useEffect(() => { ctrlRef.current?.setStats(calc.sim ? calc.stats : null); }, [calc, ready]);
  useEffect(() => { ctrlRef.current?.setCorridors(calc.corr.links); }, [calc, ready]);
  useEffect(() => { ctrlRef.current?.setLayers(layers); }, [layers, ready]);
  useEffect(() => {
    ctrlRef.current?.setPlantings(plantings);
    // открытая ячейка города показывает корм уже с новой посадкой
    setSel((s) => (s?.kind === "city" ? (() => { const info = ctrlRef.current?.cityCellInfo(s.id); return info ? { ...s, info } : s; })() : s));
  }, [plantings, ready]);
  useEffect(() => { ctrlRef.current?.setSelection(sel); }, [sel, ready]);
  useEffect(() => { ctrlRef.current?.setPlacing(placing); }, [placing, ready]);

  // ссылка на зону: /map?zone=3
  const zoneDone = useRef(false);
  useEffect(() => {
    if (!ready || zoneDone.current) return;
    zoneDone.current = true;
    // параметры читаем после монтирования: так страница целиком статическая и панель есть в HTML
    const params = new URLSearchParams(window.location.search);
    const pm = Number(params.get("m"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- однократно применяем ?m= из ссылки после загрузки карты
    if (pm >= 1 && pm <= 12) setMonth(pm);
    const z = Number(params.get("zone"));
    const r = recs.find((x) => x.index === z);
    if (r) {
      select({ kind: "rec", id: r.index });
      ctrlRef.current?.flyToXY(r.x, r.y, 16.4);
    }
  }, [ready, recs, select]);

  // проигрывание года
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setMonth((m) => (m % 12) + 1), 1500);
    return () => window.clearInterval(t);
  }, [playing]);

  const openRec = (i: number) => {
    const r = recs.find((x) => x.index === i);
    if (!r) return;
    select({ kind: "rec", id: i });
    ctrlRef.current?.flyToXY(r.x, r.y, 16.4);
  };
  const grow = (i: number) => {
    const r = recs.find((x) => x.index === i);
    if (!r) return;
    void ensureModel().catch(() => say("Не удалось загрузить данные для пересчёта. Проверьте интернет."));
    if (mode3d) { void ctrlRef.current?.set3D(false); setMode3d(false); }
    ctrlRef.current?.flyToXY(r.x, r.y, 16.6);
    setPlantings((list) => (list.some((p) => p.recIndex === i) ? list : [...list, ...plantingsForRec(r)]));
    // показываем самый голодный месяц, который закрывает посадка
    const m = [9, 10, 8, 7, 3].find((x) => r.closed.includes(x as never)) ?? r.closed[0];
    if (m) setMonth(m);
    say(`Точка ${i}: +${r.closed.length} мес. корма. Карта пересчитана.`);
  };
  const share = async (i: number) => {
    const url = `${window.location.origin}/zone/${i}`;
    try {
      if (navigator.share) { await navigator.share({ title: `Hungry Bee: зона ${i}`, url }); return; }
      await navigator.clipboard.writeText(url);
      say("Ссылка на зону скопирована");
    } catch { say(url, 5000); }
  };
  const toggle3D = async () => {
    const c = ctrlRef.current;
    if (!c) return;
    setBusy3d(true);
    try {
      if (!mode3d) await ensureModel();
      const ok = await c.set3D(!mode3d);
      if (ok) setMode3d(!mode3d);
    } catch { say("3D не запустилось: не загрузились данные района.", 4000); }
    setBusy3d(false);
  };
  const onSearch = (h: SearchHit) => {
    if (h.rec) return openRec(h.rec);
    ctrlRef.current?.flyTo(h.lngLat, 16.3);
    const cell = ctrlRef.current?.cellAt(h.lngLat[0], h.lngLat[1]) ?? -1;
    if (cell >= 0) select({ kind: "cell", id: cell });
    else ctrlRef.current?.selectCity(h.lngLat[0], h.lngLat[1]);
  };
  const toggleLayer = (k: LayerKey) => setLayers((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  const season = (
    <SeasonBar month={month} onMonth={(m) => { setPlaying(false); setMonth(m); }} bloom={calc.base.bloomByMonth} added={calc.added}
      gaps={calc.base.gapMonths} playing={playing} onPlay={() => setPlaying((p) => !p)} />
  );

  const tabs: [Tab, string][] = [["district", "Район"], ["point", "Точка"], ["sim", "Симулятор"]];
  const sheetY = snap === "full" ? "0px" : snap === "half" ? "calc(var(--sheet-h) - 52dvh)" : "calc(var(--sheet-h) - 176px - env(safe-area-inset-bottom))";

  // перетаскивание шторки
  const drag = useRef<{ y: number; start: number; snap: Snap } | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const onDragStart = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, start: sheetRef.current?.getBoundingClientRect().top ?? 0, snap };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onDragMove = (e: React.PointerEvent) => {
    const d = drag.current, el = sheetRef.current;
    if (!d || !el) return;
    const dy = e.clientY - d.y;
    el.style.transition = "none";
    el.style.transform = `translateY(max(0px, calc(${sheetY} + ${dy}px)))`;
  };
  const onDragEnd = (e: React.PointerEvent) => {
    const d = drag.current, el = sheetRef.current;
    drag.current = null;
    if (!d || !el) return;
    el.style.transition = "";
    el.style.transform = "";
    const dy = e.clientY - d.y;
    if (Math.abs(dy) < 6) { setSnap(d.snap === "peek" ? "half" : d.snap === "half" ? "full" : "peek"); return; }
    const order: Snap[] = ["full", "half", "peek"];
    const i = order.indexOf(d.snap) + (dy > 60 ? 1 : dy < -60 ? -1 : 0);
    setSnap(order[Math.max(0, Math.min(2, i))]);
  };

  return (
    <div id="map-root" className="fixed inset-0 overflow-hidden bg-sunken" style={{ ["--sheet-h" as string]: "88dvh" }}>
      {!ready && !error && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <p className="rounded-full bg-surface px-4 py-2 text-sm text-muted shadow-float" role="status">Загружаю карту района…</p>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 z-30 grid place-items-center p-6">
          <div className="max-w-sm rounded-lg border border-line bg-surface p-5 text-center shadow-float" role="alert">
            <p>{error}</p>
            <button type="button" className="mt-3 rounded-md bg-ink px-4 py-2 font-semibold text-bg" onClick={() => window.location.reload()}>Обновить страницу</button>
          </div>
        </div>
      )}

      {/* верхняя панель */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start gap-2 p-3 pt-[max(12px,env(safe-area-inset-top))] lg:right-[404px]">
        <Link href="/" className="pointer-events-auto grid size-11 shrink-0 place-items-center rounded-md border border-line bg-surface shadow-float" aria-label="На главную Hungry Bee"><Logo size={24} /></Link>
        <div className="pointer-events-auto min-w-0 flex-1 sm:max-w-sm"><Search meta={meta} recs={recs} streets={data?.streets ?? null} onPick={onSearch} /></div>
        <div className="pointer-events-auto relative">
          <button type="button" onClick={() => setLayersOpen((o) => !o)} aria-expanded={layersOpen} aria-controls="layers-pop" aria-label="Слои карты"
            className="flex h-11 items-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-semibold shadow-float hover:border-ink">
            <IconLayers size={18} /><span className="hidden sm:inline">Слои</span>
          </button>
          {layersOpen && (
            <fieldset id="layers-pop" className="absolute right-0 top-12 z-30 w-64 rounded-lg border border-line bg-surface p-3 shadow-float">
              <legend className="sr-only">Слои карты</legend>
              <div className="grid gap-1">
                {LAYER_LIST.map((l) => (
                  <label key={l.key} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm hover:bg-sunken has-[:checked]:font-semibold">
                    <input type="checkbox" className="size-4 accent-[var(--pollen)]" checked={layers.has(l.key)} onChange={() => toggleLayer(l.key)} />
                    {l.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        <button type="button" onClick={toggle3D} disabled={!ready || busy3d} aria-pressed={mode3d}
          className={`pointer-events-auto flex h-11 items-center gap-2 rounded-md border px-3 text-sm font-semibold shadow-float ${mode3d ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-ink"}`}>
          <IconCube size={18} />{busy3d ? "…" : "3D"}
        </button>
        <button type="button" onClick={() => { if (!compare) { setMonthB(month === boot.hungryMonth ? 6 : boot.hungryMonth); if (mode3d) { void ctrlRef.current?.set3D(false); setMode3d(false); } } setCompare(!compare); }}
          disabled={!ready} aria-pressed={compare} aria-label="Сравнить два месяца шторкой"
          className={`pointer-events-auto flex h-11 items-center gap-2 rounded-md border px-3 text-sm font-semibold shadow-float ${compare ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-ink"}`}>
          <IconCompare size={18} /><span className="hidden md:inline">Сравнить</span>
        </button>
      </div>
      {compare && ready && mainCtrl && (
        <Compare main={mainCtrl} boot={boot} monthA={month} monthB={monthB} setMonthB={setMonthB}
          stats={calc.sim ? calc.stats : null} onClose={() => setCompare(false)} />
      )}

      {/* масштаб (для мыши и клавиатуры; на телефоне есть щипок) */}
      <div className="absolute right-3 top-[76px] z-10 hidden flex-col gap-1 sm:flex lg:right-[404px]">
        <button type="button" onClick={() => ctrlRef.current?.zoomBy(0.8)} aria-label="Приблизить" className="grid size-11 place-items-center rounded-md border border-line bg-surface shadow-float hover:border-ink"><IconPlus size={18} /></button>
        <button type="button" onClick={() => ctrlRef.current?.zoomBy(-0.8)} aria-label="Отдалить" className="grid size-11 place-items-center rounded-md border border-line bg-surface shadow-float hover:border-ink"><IconMinus size={18} /></button>
        <button type="button" onClick={() => ctrlRef.current?.fitDistrict()} aria-label="Показать весь район" className="grid size-11 place-items-center rounded-md border border-line bg-surface shadow-float hover:border-ink"><IconExpand size={18} /></button>
      </div>

      {ready && !error && !compare && !sel && <Coach onStart={() => openRec(recs[0]?.index ?? 1)} />}

      {/* подсказки и тосты */}
      <p className="pointer-events-none absolute bottom-[132px] left-3 z-10 hidden rounded-md bg-surface/95 px-2 py-1 text-xs text-muted lg:block">
        {placing ? "Нажмите на карту, чтобы посадить · Esc отменяет" : "Перетаскивание: сдвиг · Ctrl (⌘) + колесо или клик по карте: масштаб"}
      </p>
      <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[72px] z-30 flex justify-center px-3">
        {toast && <p className="max-w-md rounded-full bg-ink px-4 py-2 text-center text-sm font-medium text-bg shadow-float">{toast}</p>}
      </div>

      {/* шкала сезона на десктопе */}
      <div className="absolute bottom-3 left-3 right-[404px] z-10 hidden rounded-lg border border-line bg-surface p-3 shadow-float lg:block">
        {season}
      </div>

      {/* панель: справа на десктопе, шторка снизу на телефоне */}
      <section ref={sheetRef} aria-label="Анализ района"
        className="absolute inset-x-0 bottom-0 z-20 flex h-[var(--sheet-h)] flex-col rounded-t-xl border-t border-line bg-surface shadow-float transition-transform duration-300 ease-out-soft max-lg:[transform:translateY(var(--y))] lg:inset-x-auto lg:bottom-3 lg:right-3 lg:top-3 lg:h-auto lg:w-[380px] lg:rounded-xl lg:border"
        style={{ ["--y" as string]: sheetY }}>
        <div className="lg:hidden">
          <button type="button" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}
            aria-label={snap === "full" ? "Свернуть панель" : "Развернуть панель"} aria-expanded={snap !== "peek"}
            className="flex h-6 w-full touch-none items-center justify-center">
            <span className="h-1.5 w-10 rounded-full bg-line" aria-hidden />
          </button>
          <div className="px-3 pb-2">{season}</div>
        </div>
        <div role="tablist" aria-label="Разделы панели" className="flex shrink-0 gap-1 border-b border-line px-3 lg:pt-3">
          {tabs.map(([k, l]) => (
            <button key={k} role="tab" type="button" id={`tab-${k}`} aria-selected={tab === k} aria-controls={tab === k ? `panel-${k}` : undefined} tabIndex={tab === k ? 0 : -1}
              onKeyDown={(e) => {
                const i = tabs.findIndex(([t]) => t === k), d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const n = tabs[(i + d + tabs.length) % tabs.length][0];
                setTab(n);
                document.getElementById(`tab-${n}`)?.focus();
              }}
              onClick={() => { setTab(k); if (snap === "peek") setSnap("half"); }}
              className={`-mb-px min-h-11 border-b-2 px-3 text-sm font-semibold ${tab === k ? "border-pollen text-ink" : "border-transparent text-muted hover:text-ink"}`}>
              {l}{k === "sim" && plantings.length ? <span className="ml-1.5 rounded-full bg-violet px-1.5 font-mono text-[0.6875rem] text-on-violet">{plantings.length}</span> : null}
            </button>
          ))}
        </div>
        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {tab === "district" ? (
            <DistrictView district={calc.district} base={calc.base} month={month} recs={recs} onRec={openRec} coverage={calc.monthShare} grownRecs={grownRecs} />
          ) : tab === "point" ? (
            <DetailView sel={sel} meta={meta} recs={recs} model={data} stats={calc.stats} plantings={plantings} month={month} grown={grownRecs}
              onGrow={grow} onShare={share}
              onRemove={(id) => { setPlantings((l) => l.filter((p) => p.id !== id)); setSel(null); }}
              onPlantHere={(cell) => {
                const cx = ((cell % meta.cols) + 0.5) * meta.cellM, cy = (Math.floor(cell / meta.cols) + 0.5) * meta.cellM;
                setTab("sim");
                setPlantings((l) => [...l, { id: `u${Date.now().toString(36)}`, plantId, x: cx, y: cy, source: "user" }]);
                say(`${PLANT_BY_ID[plantId].name} посажена в центре ячейки`);
              }}
              onPlantAt={(ll) => { setTab("sim"); addPlantingAt(ll); }} />
          ) : (
            <SimView plantId={plantId} setPlantId={setPlantId} placing={placing} setPlacing={setPlacing} plantings={plantings}
              corrBase={calc.corrBase} corr={calc.corr} coverageBase={calc.coverageBase} coverage={calc.coverage}
              district={calc.district} base={calc.base} corrMonth={corrMonth}
              onAllRecs={() => {
                void ensureModel().catch(() => {});
                setPlantings((l) => [...l.filter((p) => !p.recIndex), ...recs.flatMap(plantingsForRec)]);
                if (!SEASON.includes(month as never) || month < 8) setMonth(boot.hungryMonth);
                ctrlRef.current?.fitDistrict();
              }}
              onReset={() => { setPlantings([]); setSel(null); }} />
          )}
        </div>
      </section>
      {/* сама карта в DOM последней: Tab сначала проходит поиск, инструменты и панель */}
      <div className="absolute inset-0 z-0" role="region" aria-label="Карта центра Алматы: корм для пчёл по ячейкам, деревья и рекомендации" id="map-canvas-region">
        <div ref={boxRef} className="h-full w-full" />
      </div>
      <KeyEsc onEsc={() => { setPlacing(false); setLayersOpen(false); }} />
    </div>
  );
}

/** Подсказка при первом открытии: как читать карту за 10 секунд. Закрывается навсегда. */
function Coach({ onStart }: { onStart: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem("hb-coach") === "1"; } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- показываем один раз после загрузки карты
    if (!seen) setOpen(true);
  }, []);
  if (!open) return null;
  const close = () => { setOpen(false); try { localStorage.setItem("hb-coach", "1"); } catch {} };
  const steps: [string, string][] = [
    ["Месяц", "Внизу выбран август. Красная штриховка — улицы, где пчёлам в этот месяц нечего есть."],
    ["Точка", "Нажмите на номер: что, сколько и где посадить, какие месяцы это закроет."],
    ["Маршрут", "Янтарная тропа — ароматный маршрут: по запаху цветов пчела летит от точки к точке."],
  ];
  return (
    <div role="dialog" aria-label="Как читать карту" className="coach absolute left-3 right-3 top-[72px] z-20 max-w-sm rounded-xl border border-pollen/40 bg-surface/95 p-4 shadow-float backdrop-blur sm:right-auto">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-pollen">Как читать карту</p>
      <ol className="mt-3 grid gap-2.5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-3 text-sm">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-pollen font-mono text-xs font-bold text-[#1a1408]">{i + 1}</span>
            <span><b>{t}.</b> <span className="text-muted">{d}</span></span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => { close(); onStart(); }} className="btn-honey !min-h-10 !px-4 !text-sm">Показать точку №1</button>
        <button type="button" onClick={close} className="min-h-10 rounded-full px-4 text-sm font-semibold text-muted hover:text-ink">Понятно</button>
      </div>
    </div>
  );
}

function KeyEsc({ onEsc }: { onEsc: () => void }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") onEsc(); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onEsc]);
  return null;
}
