"use client";

// «Посадите сами»: выберите голодную соту, получите подбор растений из /api/zones/:id/recommendations,
// посадите — соты перекрашиваются, прилетают пчёлы. Те же данные, что в сцене выше.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Recommendation } from "@/lib/types";
import { IconCheck, IconFlower, IconSpark } from "@/components/icons";
import { loadIntro } from "./CityIntro";
import { drawBees, drawCity, foodClass, makeBees, prepare, project, readPalette, type Bee, type Cam, type Palette, type Prepared } from "./scene";

const MONTHS_SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const SEASON = [3, 4, 5, 6, 7, 8, 9, 10];

export function PlantHere() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<{ d: Prepared | null; pal: Palette | null; cam: Cam | null; polys: Path2D[]; planted: Map<string, number[]>; sel: string | null; month: number; bees: Bee[]; homes: [number, number][] }>(
    { d: null, pal: null, cam: null, polys: [], planted: new Map(), sel: null, month: 8, bees: [], homes: [] },
  );
  const [month, setMonth] = useState(8);
  const [sel, setSel] = useState<string | null>(null);
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [planted, setPlanted] = useState<string[]>([]);
  const [hungry, setHungry] = useState<{ now: number; total: number; start: number } | null>(null);
  const [zoneNow, setZoneNow] = useState<number[] | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const redraw = useRef<() => void>(() => {});

  const refreshZone = useCallback(() => {
    const { d, sel: id, planted: pl } = state.current;
    const z = d?.zones.find((q) => q.id === id);
    if (!z) return setZoneNow(null);
    const extra = pl.get(z.id);
    setZoneNow(SEASON.map((m) => z.f[m - 1] + (extra?.[m - 1] ?? 0)));
  }, []);

  useEffect(() => {
    let off = false;
    fetch(`/api/zones?month=${month}`).then((r) => (r.ok ? r.json() : [])).then((zs: { id: string; score: number }[]) => {
      if (!off) setScores(Object.fromEntries(zs.map((z) => [z.id, z.score])));
    }).catch(() => {});
    return () => { off = true; };
  }, [month]);

  const countHungry = useCallback((m: number) => {
    const { d, planted: pl } = state.current;
    if (!d) return 0;
    return d.zones.filter((z) => z.f[m - 1] + (pl.get(z.id)?.[m - 1] ?? 0) === 0).length;
  }, []);

  const select = useCallback(async (id: string) => {
    state.current.sel = id;
    setSel(id); setRec(null); setErr(null); setLoading(true);
    refreshZone();
    redraw.current();
    try {
      const r = await fetch(`/api/zones/${id}/recommendations?month=${state.current.month}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "ошибка");
      if (state.current.sel === id) setRec(j as Recommendation);
    } catch (e) {
      if (state.current.sel === id) setErr(e instanceof Error ? e.message : "Не удалось получить подбор");
    } finally {
      if (state.current.sel === id) setLoading(false);
    }
  }, [refreshZone]);

  useEffect(() => {
    const cv = cvRef.current!, wrap = wrapRef.current!;
    const g = cv.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1, raf = 0, alive = true, visible = false, last = performance.now(), t = 0;
    const st = state.current;
    const city = document.createElement("canvas");
    const gc = city.getContext("2d")!;

    const drawStatic = () => {
      const { d } = st;
      if (!d || !W) return;
      st.pal = readPalette();
      const fit = Math.min(W / d.w, H / d.h) * 1.12;
      st.cam = { cx: d.w / 2, cy: d.h / 2, s: fit, rot: 0, tilt: 0.42, ox: W / 2, oy: H / 2 };
      gc.setTransform(dpr, 0, 0, dpr, 0, 0);
      gc.clearRect(0, 0, W, H);
      drawCity(gc, d, st.cam, { cityA: 1, extrude: 0.55, treesA: 0.9, zonesA: 1, month: st.month, highlight: st.sel, planted: st.planted }, st.pal, W, H);
      const tmp: [number, number] = [0, 0];
      st.polys = d.zones.map((z) => {
        const p = new Path2D();
        for (let i = 0; i < z.p.length; i += 2) { project(st.cam!, z.p[i], z.p[i + 1], 0, tmp); if (i) p.lineTo(tmp[0], tmp[1]); else p.moveTo(tmp[0], tmp[1]); }
        p.closePath();
        return p;
      });
      st.homes = [...st.planted.keys()].map((id) => {
        const z = d.zones.find((q) => q.id === id)!;
        return project(st.cam!, z.cx, z.cy, 0, [0, 0]);
      });
    };
    redraw.current = () => { drawStatic(); loop(); };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const c of [cv, city]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      drawStatic(); loop();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    loadIntro().then((raw) => {
      if (!alive) return;
      st.d = prepare(raw);
      st.bees = makeBees(reduced ? 0 : 60, W, H).map((b) => ({ ...b, y: -40 - Math.random() * 200 }));
      // стартовая сота: самая голодная ближе к центру
      const d = st.d;
      const start = d.zones
        .map((z) => ({ z, k: SEASON.filter((m) => z.f[m - 1] === 0).length * 1000 - Math.hypot(z.cx - d.w / 2, z.cy - d.h / 2) }))
        .sort((a, b) => b.k - a.k)[0].z.id;
      const h = countHungry(st.month);
      setHungry({ now: h, total: d.totalZones, start: h });
      drawStatic();
      select(start);
    });

    const onClick = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      // isPointInPath учитывает текущую матрицу (dpr), поэтому координаты — в пикселях холста
      const x = (e.clientX - r.left) * dpr, y = (e.clientY - r.top) * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const idx = st.polys.findIndex((p) => g.isPointInPath(p, x, y));
      if (idx >= 0 && st.d) select(st.d.zones[idx].id);
    };
    cv.addEventListener("click", onClick);

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); });
    io.observe(wrap);

    const frame = (now: number) => {
      raf = 0;
      if (!alive || !visible) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(city, 0, 0);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      // пчёлы кружат над посаженными сотами
      if (st.homes.length && st.pal) {
        st.bees.forEach((b, i) => {
          const home = st.homes[i % st.homes.length];
          const a = t * (1.2 + (i % 5) * 0.2) + b.ph * 6;
          b.tx = home[0] + Math.cos(a) * (14 + (i % 4) * 7); b.ty = home[1] + Math.sin(a * 1.3) * (9 + (i % 3) * 5) - 8;
          b.vx += ((b.tx - b.x) * 5 - b.vx * 2.6) * dt; b.vy += ((b.ty - b.y) * 5 - b.vy * 2.6) * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.trail.copyWithin(2, 0, 10); b.trail[0] = b.x; b.trail[1] = b.y;
        });
        drawBees(g, st.bees, t, st.pal, 1);
        loop();
      }
    };
    const loop = () => { if (!raf && alive) raf = requestAnimationFrame(frame); };

    const themeObs = new MutationObserver(() => { drawStatic(); loop(); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); themeObs.disconnect(); cv.removeEventListener("click", onClick); };
  }, [countHungry, select]);

  const changeMonth = (m: number) => {
    state.current.month = m;
    setMonth(m);
    const { d } = state.current;
    if (d) setHungry((h) => h && { ...h, now: countHungry(m), start: d.zones.filter((z) => z.f[m - 1] === 0).length });
    redraw.current();
    if (state.current.sel) select(state.current.sel);
  };

  const plant = () => {
    const st = state.current;
    if (!rec || !st.sel || !st.d) return;
    const add = new Array(12).fill(0);
    // как в src/lib/recommend.ts: одна посадка ≈ 2 растения
    for (const { plant: p } of rec.plants) for (const m of p.bloomMonths) add[m - 1] += 2;
    const prev = st.planted.get(st.sel);
    st.planted.set(st.sel, prev ? prev.map((v, i) => v + add[i]) : add);
    setPlanted([...st.planted.keys()]);
    setHungry((h) => h && { ...h, now: countHungry(st.month) });
    refreshZone();
    redraw.current();
  };

  const isPlanted = sel ? planted.includes(sel) : false;

  return (
    <section aria-labelledby="plant-h" className="border-b border-line bg-bg py-16 lg:py-24">
      <div className="wrap-page">
        <div className="max-w-[62ch]">
          <p className="eyebrow uppercase tracking-[0.12em]">Попробуйте сами</p>
          <h2 id="plant-h" className="mt-2 text-2xl font-bold sm:text-4xl">Посадите сад там, где голодно</h2>
          <p className="mt-3 text-lg text-muted">Нажмите на любую соту. ИИ-подбор возьмёт растения из базы местных медоносов так, чтобы закрыть именно пустые месяцы этой соты.</p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3" role="group" aria-label="Месяц">
              {SEASON.map((m) => (
                <button key={m} type="button" aria-pressed={month === m} onClick={() => changeMonth(m)}
                  className="min-h-9 rounded-full border border-line px-3 font-mono text-xs aria-pressed:border-violet aria-pressed:bg-violet-soft aria-pressed:font-semibold">
                  {MONTHS_SHORT[m - 1]}
                </button>
              ))}
              {hungry && (
                <p className="ml-auto text-sm text-muted">
                  голодных сот: <b className="font-display text-hungry-ink tabular">{hungry.now}</b>
                  {hungry.now < hungry.start && <> <span className="text-muted">было {hungry.start}</span></>}
                </p>
              )}
            </div>
            <div ref={wrapRef} className="relative aspect-[4/3] w-full cursor-pointer">
              <canvas ref={cvRef} className="absolute inset-0 h-full w-full" aria-label="Карта сот центра Алматы: нажмите на соту, чтобы получить подбор растений" role="img" />
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 sm:p-6" aria-live="polite">
            {!sel && <p className="text-muted">Загружаем карту…</p>}
            {sel && (
              <>
                <p className="font-mono text-xs text-muted">сота {sel}</p>
                {zoneNow && (
                  <ol className="mt-3 grid grid-cols-4 gap-1 sm:grid-cols-8 font-mono text-[11px]" aria-label="Корм по месяцам">
                    {SEASON.map((m, i) => {
                      const k = foodClass(zoneNow[i]);
                      return (
                        <li key={m} className={`rounded-sm py-1 text-center ${k === 0 ? "bg-hungry-soft text-hungry-ink" : k === 1 ? "bg-pollen-soft text-pollen-ink" : "bg-fed text-white"} ${m === month ? "outline outline-2 outline-violet" : ""}`}>
                          {MONTHS_SHORT[m - 1]}{k === 0 && <span aria-label=", пусто"> ·</span>}
                        </li>
                      );
                    })}
                  </ol>
                )}
                {loading && <p className="mt-5 flex items-center gap-2 text-violet"><IconSpark size={18} className="animate-spin" />Подбираем растения…</p>}
                {err && <p className="mt-5 text-hungry-ink">{err}</p>}
                {rec && !loading && (
                  <>
                    {rec.plants.length === 0 ? (
                      <p className="mt-5 text-lg">Здесь корма хватает весь сезон. Выберите оранжевую соту.</p>
                    ) : (
                      <>
                        <p className="mt-5 text-sm text-muted">Оценка соты для пчёл</p>
                        <p className="font-display text-4xl font-bold tabular">
                          <span className="text-hungry-ink">{scores[rec.zoneId] ?? "—"}</span>
                          <span className="mx-2 text-muted" aria-hidden>→</span><span className="sr-only">после посадки</span>
                          <span className="text-fed-ink">{rec.newScore}</span>
                        </p>
                        <ul className="mt-5 space-y-3">
                          {rec.plants.map(({ plant: p, reason }) => (
                            <li key={p.id} className="flex gap-3">
                              {p.image
                                ? <img src={p.image} alt="" width={56} height={56} loading="lazy" className="size-14 shrink-0 rounded-md object-cover" />
                                : <span className="flex size-14 shrink-0 items-center justify-center rounded-md bg-pollen-soft text-pollen-ink"><IconFlower size={26} /></span>}
                              <div className="min-w-0">
                                <p className="font-semibold">{p.name}{p.native && <span className="ml-2 rounded-full bg-fed/15 px-2 py-0.5 align-middle text-[11px] font-semibold text-fed-ink">местный</span>}</p>
                                <p className="text-sm text-muted">{reason}</p>
                              </div>
                            </li>
                          ))}
                        </ul>
                        <button type="button" onClick={plant} disabled={isPlanted}
                          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-violet px-5 font-semibold text-on-violet transition hover:brightness-110 disabled:opacity-60">
                          {isPlanted ? <><IconCheck size={20} />Посажено — пчёлы уже здесь</> : <><IconFlower size={20} />Посадить и позвать пчёл</>}
                        </button>
                        <p className="mt-3 text-xs text-muted">Прогноз по модели проекта: одна посадка ≈ два дерева или клумба 10 м². Расчёт — src/lib/recommend.ts.</p>
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
