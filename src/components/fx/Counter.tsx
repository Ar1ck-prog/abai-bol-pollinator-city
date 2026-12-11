"use client";

import { useEffect, useRef } from "react";

/** Число досчитывается от нуля, когда появляется на экране. В HTML сразу итоговое значение. */
export function Counter({ to, className }: { to: number; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const span = el.current;
    if (!span || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fmt = (v: number) => v.toLocaleString("ru-RU");
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now(), dur = 1300;
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        span.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(span);
    return () => { io.disconnect(); cancelAnimationFrame(raf); span.textContent = fmt(to); };
  }, [to]);
  return <span ref={el} className={className}>{to.toLocaleString("ru-RU")}</span>;
}
