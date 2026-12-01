"use client";

import { useEffect, useRef, type ReactNode } from "react";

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
