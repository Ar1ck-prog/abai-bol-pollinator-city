"use client";

import { useEffect } from "react";

/**
 * Микро-анимации наведения на всём сайте (только мышь, без prefers-reduced-motion):
 *  - магнитные кнопки: [data-magnetic] и главные кнопки .hb-btn--honey слегка тянутся за курсором;
 *  - световое пятно: у карточек .hb-card и [data-spotlight] за курсором идёт мягкий свет (--mx/--my в CSS).
 * Один обработчик на документ, без перерисовки React.
 */
export function HoverFx() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let mag: HTMLElement | null = null;
    let raf = 0;
    const release = () => { if (mag) { mag.style.translate = ""; mag = null; } };
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const t = e.target as Element | null;
        const spot = t?.closest?.<HTMLElement>(".hb-card, [data-spotlight]");
        if (spot) {
          const r = spot.getBoundingClientRect();
          spot.style.setProperty("--mx", `${e.clientX - r.left}px`);
          spot.style.setProperty("--my", `${e.clientY - r.top}px`);
        }
        const m = t?.closest?.<HTMLElement>("[data-magnetic], .hb-btn--honey");
        if (m !== mag) release();
        if (m) {
          const r = m.getBoundingClientRect();
          const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
          m.style.translate = `${(dx * 8).toFixed(1)}px ${(dy * 6).toFixed(1)}px`;
          mag = m;
        }
      });
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", release);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", release); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
