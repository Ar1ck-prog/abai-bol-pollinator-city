"use client";

// Кинематографичная сцена главной: рассвет над Алатау → камера опускается на настоящий центр Алматы
// (OSM) → деревья по пользе для пчёл → соты корма, время идёт с марта по октябрь, пчёлы улетают.
// Всё рисуется в canvas по прокрутке, без видеофайлов. Данные: /data/intro.json.
import { useEffect, useRef, useState } from "react";
import type { IntroData } from "@/lib/intro.server";
import { IconMap, IconScan } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { Hum } from "./hum";
import {
  cameraAt, clamp, drawBees, drawCity, drawSky, makeBees, prepare, project, readPalette, seg, smooth, stepBees,
  type Bee, type Palette, type Prepared,
} from "./scene";

const MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const MONTH_NOTE: Record<number, string> = {
  3: "Зацветают урюк и ива — первый корм после зимы.",
  4: "Цветут яблони, урюк и клёны.",
  5: "Каштаны и белая акация: время изобилия.",
  6: "Акация отцветает, начинается липа.",
  7: "Липа и софора — последняя большая волна.",
  8: "Липа отцвела. Корма почти не осталось.",
  9: "Полезного для пчёл не цветёт ничего. Пчёлы улетают.",
  10: "Голод перед зимовкой: улей уходит в зиму слабым.",
};
// границы этапов по прогрессу прокрутки
const STEPS: [number, number][] = [[-1, 0.12], [0.19, 0.38], [0.44, 0.6], [0.67, 1.2]];

let dataPromise: Promise<IntroData> | null = null;
export const loadIntro = () => (dataPromise ??= fetch("/data/intro.json").then((r) => r.json() as Promise<IntroData>));

export function CityIntro() {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<HTMLCanvasElement>(null);
  const beeRef = useRef<HTMLCanvasElement>(null);
  const capRefs = useRef<(HTMLDivElement | null)[]>([]);
  const monthRef = useRef<HTMLSpanElement>(null);
  const hungryRef = useRef<HTMLSpanElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const humRef = useRef<Hum | null>(null);
  const [stats, setStats] = useState<{ b: number; t: number; wind: number; z: number } | null>(null);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    const root = rootRef.current!, stage = stageRef.current!, cc = cityRef.current!, bc = beeRef.current!;
    const g = cc.getContext("2d")!, gb = bc.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pal: Palette = readPalette();
    let d: Prepared | null = null;
    let W = 0, H = 0, dpr = 1;
    let bees: Bee[] = [];
    let pS = 0, drawnP = -1, dirty = true;
    let visible = true, raf = 0, last = performance.now(), t = 0;
    let pointer: [number, number] | null = null;
    let alive = true;

    const resize = () => {
      const r = stage.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 1.5 : 2);
      for (const c of [cc, bc]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      if (!bees.length) bees = makeBees(reduced ? 24 : W < 700 ? 70 : 150, W, H);
      dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    loadIntro().then((raw) => {
      if (!alive) return;
      d = prepare(raw);
      const wind = raw.t.filter((v, i) => i % 3 === 2 && v === 0).length;
      setStats({ b: raw.b.length, t: raw.t.length / 3, wind: Math.round((wind / (raw.t.length / 3)) * 100), z: raw.z.length });
      dirty = true;
    }).catch(() => { /* сцена останется небом с горами */ });

    const themeObs = new MutationObserver(() => { pal = readPalette(); dirty = true; });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => { pal = readPalette(); dirty = true; };
    mq.addEventListener("change", onScheme);

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }, { rootMargin: "100px" });
    io.observe(root);
    const onVis = () => { if (!document.hidden) loop(); };
    document.addEventListener("visibilitychange", onVis);

    const onMove = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); pointer = [e.clientX - r.left, e.clientY - r.top]; };
    const onLeave = () => { pointer = null; };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);

    const progress = () => {
      const r = root.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - innerHeight));
    };

    const cap = (i: number, p: number) => {
      const [a, b] = STEPS[i];
      return smooth(seg(p, a - 0.04, a)) * (1 - smooth(seg(p, b, b + 0.04)));
    };

    let lastMonth = -1, lastHungry = -1;
    const frame = (now: number) => {
      raf = 0;
      if (!alive || !visible || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; t += dt;
      const target = progress();
      pS = reduced ? target : pS + (target - pS) * Math.min(1, dt * 7);
      const p = pS;

      // фазы
      const cityA = smooth(seg(p, 0.13, 0.3));
      const extrude = smooth(seg(p, 0.24, 0.44));
      const treesA = smooth(seg(p, 0.44, 0.54));
      const zonesA = smooth(seg(p, 0.62, 0.7));
      const month = 3 + seg(p, 0.7, 0.97) * 7;
      const cam = d ? cameraAt(p, d, W, H) : null;

      if (dirty || Math.abs(p - drawnP) > 0.0004) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawSky(g, W, H, p, pal);
        if (d && cam) {
          // перед городом небо уходит в цвет земли района
          if (cityA > 0) { g.fillStyle = `rgba(${pal.dark ? "15,21,18" : "245,242,234"},${cityA})`; g.fillRect(0, 0, W, H); }
          drawCity(g, d, cam, { cityA, extrude, treesA, zonesA, month }, pal, W, H);
        }
        drawnP = p; dirty = false;
      }

      // подписи
      capRefs.current.forEach((el, i) => {
        if (!el) return;
        const o = cap(i, p);
        el.style.opacity = String(o);
        el.style.transform = `translateY(${(1 - o) * 16}px)`;
        el.style.visibility = o < 0.01 ? "hidden" : "visible";
      });
      if (hintRef.current) hintRef.current.style.opacity = String(1 - smooth(seg(p, 0.02, 0.08)));

      // месяц и голодные соты
      let fed = 1;
      if (d) {
        const mi = Math.round(month);
        const hungry = d.zones.filter((z) => z.f[mi - 1] === 0).length;
        if (zonesA > 0.5) fed = 1 - hungry / d.totalZones;
        if (mi !== lastMonth) {
          lastMonth = mi;
          if (monthRef.current) monthRef.current.textContent = MONTHS[mi - 1];
          if (noteRef.current) noteRef.current.textContent = MONTH_NOTE[mi] ?? "";
          stripRef.current?.querySelectorAll("li").forEach((li) => li.toggleAttribute("data-on", Number(li.dataset.m) === mi));
        }
        if (hungry !== lastHungry && hungryRef.current) { lastHungry = hungry; hungryRef.current.textContent = String(hungry); }
      }

      // пчёлы
      gb.setTransform(dpr, 0, 0, dpr, 0, 0);
      gb.clearRect(0, 0, W, H);
      const narrow = W < 700;
      if (!reduced || t < 0.1) {
        stepBees(bees, {
          city: d && cam ? smooth(seg(p, 0.4, 0.5)) : 0,
          fed: Math.max(0.04, fed),
          focus: narrow ? [W * 0.5, H * 0.3] : [W * 0.7, H * 0.4],
          pointer: p < 0.14 ? pointer : null,
          treeXY: (i, out) => (d && cam ? project(cam, d.trees[i * 3], d.trees[i * 3 + 1], 6 * extrude, out) : ((out[0] = W / 2), (out[1] = H / 2), out)),
          useful: d ? d.useful : [],
        }, reduced ? 0.016 : dt, t, W, H);
      }
      drawBees(gb, bees, t, pal, narrow ? 1.05 : 1.3);
      const inView = bees.filter((b) => b.y > -20).length / bees.length;
      humRef.current?.level(inView * (1 - smooth(seg(p, 0.98, 1))));

      if (!reduced || dirty) loop();
    };
    const loop = () => { if (!raf && alive) raf = requestAnimationFrame(frame); };
    const onScroll = () => loop();
    addEventListener("scroll", onScroll, { passive: true });
    loop();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); themeObs.disconnect();
      mq.removeEventListener("change", onScheme);
      document.removeEventListener("visibilitychange", onVis);
      removeEventListener("scroll", onScroll);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      humRef.current?.dispose();
      humRef.current = null;
    };
  }, []);

  // «Войти» в интро главной включает гул (событие pc-sound, в том же клике — браузер разрешает звук)
  useEffect(() => {
    const on = () => {
      humRef.current ??= new Hum();
      humRef.current.start();
      humRef.current.level(1);
      setSound(true);
    };
    addEventListener("pc-sound", on);
    return () => removeEventListener("pc-sound", on);
  }, []);

  const toggleSound = () => {
    humRef.current ??= new Hum();
    if (sound) humRef.current.stop(); else humRef.current.start();
    setSound(!sound);
  };

  const fmt = (n: number) => n.toLocaleString("ru-RU");
  const capBase = "absolute will-change-transform transition-none";

  return (
    <section ref={rootRef} aria-label="Сезон глазами пчелы: центр Алматы с марта по октябрь" className="relative h-[420vh] sm:h-[460vh]">
      <div ref={stageRef} className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#0a1226]">
        <canvas ref={cityRef} aria-hidden className="absolute inset-0 h-full w-full" />
        <canvas ref={beeRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />

        {/* 0. Заголовок над рассветом */}
        <div ref={(el) => { capRefs.current[0] = el; }} className={`${capBase} inset-x-0 top-0 pt-36 sm:pt-28`}>
          <div className="wrap-page">
            <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#f3d07a]">Abai Bol Hackathon 2026 · кейс 3 · Алматы</p>
            <h1 className="mt-4 max-w-[13ch] text-[clamp(2.5rem,7.4vw,5.25rem)] font-bold leading-[1.0] text-white [text-shadow:0_2px_24px_rgba(5,10,30,.55)]">
              Город цветёт. <span className="text-[#f0be3e]">Пчёлам нечего&nbsp;есть.</span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg text-white/85 [text-shadow:0_1px_10px_rgba(5,10,30,.9)]">
              В центре Алматы тысячи деревьев, но с августа для пчёл здесь пусто. Пролетите над городом и посмотрите сезон их глазами.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Открыть карту района</ButtonLink>
              <ButtonLink href="/scan" size="lg" className="!border-white/30 !bg-white/10 !text-white hover:!border-white"><IconScan size={20} />Проверить фото улицы</ButtonLink>
            </div>
          </div>
        </div>
        <div ref={hintRef} className="absolute inset-x-0 bottom-24 flex flex-col items-center gap-2 text-white/80 lg:bottom-10" aria-hidden>
          <span className="font-mono text-xs uppercase tracking-[0.12em]">листайте</span>
          <span className="block h-9 w-[2px] animate-pulse rounded-full bg-white/70" />
        </div>

        {/* 1. Настоящий город */}
        <Caption refFn={(el) => { capRefs.current[1] = el; }} eyebrow="OpenStreetMap · 2,6 × 1,9 км">
          <h2 className="text-2xl font-bold sm:text-[2rem] sm:leading-tight">Это настоящий центр Алматы</h2>
          <p className="mt-3 text-muted">
            {stats ? <><b className="text-ink">{fmt(stats.b)}</b> зданий с этажностью и <b className="text-ink">{fmt(stats.t)}</b> деревьев</> : "Здания с этажностью и деревья"} — из открытых данных OpenStreetMap. Ни одного нарисованного дома.
          </p>
        </Caption>

        {/* 2. Деревья по пользе */}
        <Caption refFn={(el) => { capRefs.current[2] = el; }} eyebrow="Деревья по пользе для пчёл">
          <h2 className="text-2xl font-bold sm:text-[2rem] sm:leading-tight">Деревьев много. Корма мало.</h2>
          <p className="mt-3 text-muted">
            <b className="text-hungry-ink">{stats ? `${stats.wind}%` : "Больше половины"}</b> деревьев — тополь, карагач, берёза и хвоя. Их опыляет ветер: тень есть, нектара нет. Пчёлы летают только к жёлтым и оранжевым кронам.
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {[["t0", "нет пользы"], ["t1", "низкая"], ["t2", "средняя"], ["t3", "медонос"]].map(([k, l]) => (
              <li key={k} className="flex items-center gap-2"><span className="inline-block size-3 rounded-full" style={{ background: `var(--${k})` }} />{l}</li>
            ))}
          </ul>
        </Caption>

        {/* 3. Сезон */}
        <Caption refFn={(el) => { capRefs.current[3] = el; }} eyebrow="Соты корма · ячейки ~66 м">
          <p className="font-display text-[2.25rem] font-bold leading-none sm:text-5xl"><span ref={monthRef}>Март</span></p>
          <p ref={noteRef} className="mt-3 min-h-[3.25rem] text-muted">{MONTH_NOTE[3]}</p>
          <p className="mt-3 text-lg">
            Голодных сот: <b className="font-display text-hungry-ink tabular"><span ref={hungryRef}>—</span></b>
            <span className="text-muted"> из {stats?.z ?? 273}</span>
          </p>
          <ol ref={stripRef} className="mt-4 grid grid-cols-8 gap-1 font-mono text-[11px]" aria-label="Месяцы сезона">
            {[3, 4, 5, 6, 7, 8, 9, 10].map((m) => (
              <li key={m} data-m={m} className="rounded-sm bg-sunken py-1 text-center text-muted data-[on]:bg-pollen data-[on]:font-semibold data-[on]:text-on-pollen">
                {MONTHS[m - 1].slice(0, 3).toLowerCase()}
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1.5"><i className="inline-block size-3 rounded-sm" style={{ background: "var(--heat-0)", backgroundImage: "repeating-linear-gradient(45deg,transparent 0 2px,rgba(255,255,255,.6) 2px 3px)" }} />пусто</span>
            <span className="flex items-center gap-1.5"><i className="inline-block size-3 rounded-sm" style={{ background: "var(--heat-1)" }} />мало</span>
            <span className="flex items-center gap-1.5"><i className="inline-block size-3 rounded-sm" style={{ background: "var(--heat-2)" }} />есть</span>
            <span className="flex items-center gap-1.5"><i className="inline-block size-3 rounded-sm" style={{ background: "var(--heat-3)" }} />много</span>
          </div>
        </Caption>

        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          className="absolute right-4 top-20 z-10 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-black/35 px-4 text-sm font-semibold text-white hover:border-white sm:right-6 sm:top-24"
        >
          <span aria-hidden className="flex h-3 items-end gap-[2px]">
            {[0, 1, 2].map((i) => <i key={i} className={`block w-[3px] rounded-full bg-current ${sound ? "animate-pulse" : ""}`} style={{ height: sound ? `${6 + i * 3}px` : "3px", animationDelay: `${i * 0.15}s` }} />)}
          </span>
          {sound ? "Гул пчёл: вкл" : "Включить гул пчёл"}
        </button>
      </div>
    </section>
  );
}

function Caption({ refFn, eyebrow, children }: { refFn: (el: HTMLDivElement | null) => void; eyebrow: string; children: React.ReactNode }) {
  return (
    <div
      ref={refFn}
      style={{ opacity: 0, visibility: "hidden" }}
      className="pointer-events-none absolute inset-x-3 bottom-[84px] will-change-transform sm:inset-x-6 lg:inset-x-auto lg:inset-y-0 lg:left-[max(32px,calc((100vw-1200px)/2+32px))] lg:flex lg:w-[400px] lg:items-center"
    >
      <div className="pointer-events-auto w-full rounded-lg border border-line bg-surface p-5 shadow-[var(--shadow-float)] sm:p-6">
        <p className="eyebrow mb-2 uppercase tracking-[0.12em]">{eyebrow}</p>
        {children}
      </div>
    </div>
  );
}
