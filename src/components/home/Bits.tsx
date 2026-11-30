"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { StreetScene } from "../StreetScene";

/**
 * Появление секции: чистый CSS (animation-timeline: view()), ноль JS на главной.
 * Где scroll-driven анимации не поддерживаются, секция просто видна сразу.
 */
export function Reveal({ children, className = "" }: { children: ReactNode; className?: string; delay?: number }) {
  return <div className={`reveal ${className}`}>{children}</div>;
}

/** Счётчик: досчитывает до значения, когда попадает в экран. Текст в DOM сразу финальный (SEO, без JS). */
export function Counter({ to, suffix = "", className = "" }: { to: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fmt = (v: number) => Math.round(v).toLocaleString("ru-RU") + suffix;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const f = (t: number) => {
        const k = Math.min(1, (t - t0) / 1100), ease = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(to * ease);
        if (k < 1) raf = requestAnimationFrame(f);
      };
      el.textContent = fmt(0);
      raf = requestAnimationFrame(f);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to, suffix]);
  return <span ref={ref} className={className}>{to.toLocaleString("ru-RU")}{suffix}</span>;
}

/** До/после: нативный range поверх двух сцен (работает с клавиатуры и экранным диктором). */
export function BeforeAfter() {
  const [pos, setPos] = useState(50);
  const boxRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  useEffect(() => {
    const el = boxRef.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const f = (t: number) => {
        if (touched.current) return;
        const k = Math.min(1, (t - t0) / 1800);
        setPos(Math.round(50 + 34 * Math.sin(k * 2 * Math.PI) * (k < 0.5 ? 1 : 1 - k)));
        if (k < 1) raf = requestAnimationFrame(f);
      };
      raf = requestAnimationFrame(f);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div ref={boxRef} className="relative aspect-video select-none overflow-hidden rounded-xl border border-line">
      <StreetScene uid="ba-before" className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        <StreetScene after uid="ba-after" className="h-full w-full" />
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/.2)]" style={{ left: `${pos}%` }} aria-hidden>
        <span className="absolute left-1/2 top-1/2 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white font-bold text-[#14231D] shadow-lg">⟷</span>
      </div>
      <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[rgb(20_35_29/.8)] px-2.5 py-1 font-mono text-xs font-semibold text-white">Сейчас</span>
      <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-[#0B7A57] px-2.5 py-1 font-mono text-xs font-semibold text-white">После посадок</span>
      <input type="range" min={0} max={100} value={pos} aria-label="Сравнить улицу сейчас и после посадок" aria-valuetext={`${pos}% сейчас, ${100 - pos}% после посадок`}
        onChange={(e) => { touched.current = true; setPos(Number(e.target.value)); }}
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 focus-visible:opacity-0" />
    </div>
  );
}
