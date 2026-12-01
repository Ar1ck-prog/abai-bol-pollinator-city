"use client";

// Глава 1. Живой Алматы на фоне (видео из CinemaBackdrop), поверх — маршруты пчёл:
// летают от дерева к дереву, где-то нектар, где-то пусто. Работает по кругу.
import { useEffect, useRef, useState } from "react";
import { FlightRoutes } from "./flightRoutes";

type Props = { trees: number; uselessShare: number };

export function CityChapter({ trees, uselessShare }: Props) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [st, setSt] = useState({ found: 0, empty: 0 });

  useEffect(() => {
    const el = cv.current!;
    const r = new FlightRoutes(el);
    let pending = false;
    r.onStats = (s) => { if (!pending) { pending = true; setTimeout(() => { pending = false; setSt({ ...s }); }, 250); } };
    r.resize();
    const ro = new ResizeObserver(() => r.resize());
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? r.start() : r.stop()));
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); r.stop(); };
  }, []);

  const fmt = (n: number) => n.toLocaleString("ru-RU");
  const total = st.found + st.empty;

  return (
    <section id="city" data-scene="city" aria-labelledby="city-h" className="relative h-[180svh] text-white">
      <div className="stage overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
        <canvas ref={cv} aria-hidden className="absolute inset-0 h-full w-full" />

        <div className="wrap-page relative flex h-full flex-col justify-end pb-10 sm:justify-center sm:pb-0">
          <div className="max-w-[30rem] rounded-2xl border border-white/10 bg-black/35 p-6 backdrop-blur-md sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#f0be3e]">Глава 1 · Полёт над городом</p>
            <h2 id="city-h" className="mt-3 font-display text-[clamp(1.8rem,4.4vw,3.6rem)] font-bold leading-[1.02] tracking-[-0.02em] [text-shadow:0_2px_30px_rgba(0,0,0,.5)]">
              Пчёлы ищут корм. Город отвечает «пусто».
            </h2>
            <p className="mt-4 text-white/80 [text-shadow:0_1px_12px_rgba(0,0,0,.7)]">
              Из {fmt(trees)} деревьев центра {uselessShare}% — тополь, карагач, берёза, хвоя. Тень есть, нектара нет. Смотрите, как пчёлы летают от дерева к дереву.
            </p>
            <dl className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-white/[.06] px-4 py-3 backdrop-blur-md">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">нашли нектар</dt>
                <dd className="font-display text-3xl font-bold text-[#5ed6ac] tabular">{st.found}</dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[.06] px-4 py-3 backdrop-blur-md">
                <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">прилетели впустую</dt>
                <dd className="font-display text-3xl font-bold text-[#f4a271] tabular">{st.empty}</dd>
              </div>
            </dl>
            {total > 8 && <p className="mt-3 text-sm text-white/60">{Math.round((st.empty / total) * 100)}% вылетов — зря. Каждый лишний полёт — силы, которые пчела не донесёт до улья.</p>}
          </div>
        </div>
        <p className="absolute bottom-4 right-5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40 sm:right-10">Алматы · съёмка с дрона, Pexels · маршруты — модель</p>
      </div>
    </section>
  );
}
