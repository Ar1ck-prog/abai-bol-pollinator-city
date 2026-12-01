"use client";

import { useEffect, type RefObject } from "react";

/**
 * Прогресс прокрутки высокого блока со sticky-сценой: 0 — верх блока у верха экрана,
 * 1 — низ блока у низа экрана. Колбэк вызывается в rAF и не трогает state React,
 * чтобы сцена не перерисовывала дерево на каждый кадр.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress: (p: number) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : r.top < 0 ? 1 : 0;
      onProgress(p);
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener("scroll", req, { passive: true });
    window.addEventListener("resize", req);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", req); window.removeEventListener("resize", req); };
  }, [ref, onProgress]);
}

/** Видео играет только на экране (экономит батарею и трафик) и не играет при reduced motion. */
export function useInViewPlayback(ref: RefObject<HTMLVideoElement | null>, margin = "200px") {
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (v.preload === "none") v.preload = "auto";
        if (!reduced) v.play().catch(() => {});
      } else v.pause();
    }, { rootMargin: margin });
    io.observe(v);
    return () => io.disconnect();
  }, [ref, margin]);
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** доля прохождения отрезка [a, b] */
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const ease = (t: number) => 1 - Math.pow(1 - t, 3);
