"use client";

// Число «досчитывается» от 0, когда его слайд становится активным.
// В HTML сразу лежит итоговое значение: без JS и для поисковиков число правильное.
import { useEffect, useRef } from "react";

export function CountUp({ to, suffix = "", className }: { to: number; suffix?: string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const text = (v: number) => v.toLocaleString("ru-RU") + suffix;

  useEffect(() => {
    const span = el.current!;
    const wrap = span.closest("[data-slide-wrap]");
    if (!wrap || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      const t0 = performance.now(), dur = 1400;
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        span.textContent = text(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (wrap.hasAttribute("data-on")) run();
    const mo = new MutationObserver(() => { if (wrap.hasAttribute("data-on")) run(); else span.textContent = text(to); });
    mo.observe(wrap, { attributes: true, attributeFilter: ["data-on"] });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- text зависит только от to и suffix
  }, [to, suffix]);

  return <span ref={el} className={className}>{text(to)}</span>;
}
