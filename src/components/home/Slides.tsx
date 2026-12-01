"use client";

// Главная — слайды на весь экран. У каждого слайда живое видео или фото по кругу,
// справа навигация по слайдам. Видео грузится и играет, только когда слайд на экране.
import { useEffect, useRef, useState, type ReactNode } from "react";

export type SlideMeta = { id: string; label: string };

export function Slides({ items, children }: { items: SlideMeta[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = root.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slides = [...el.querySelectorAll<HTMLElement>("[data-slide]")];

    // видео: подгружаем и запускаем, только пока слайд виден
    const vio = new IntersectionObserver((es) => {
      for (const e of es) {
        const v = e.target.querySelector("video");
        if (!v) continue;
        if (e.isIntersecting && !reduced) {
          if (!v.src && v.dataset.src) { v.src = v.dataset.src; v.load(); }
          v.play().catch(() => {});
        } else v.pause();
      }
    }, { rootMargin: "20% 0px" });
    // активный слайд: тот, что занимает середину экрана
    const aio = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setActive(slides.indexOf(e.target as HTMLElement));
    }, { rootMargin: "-45% 0px -45% 0px" });
    slides.forEach((s) => { vio.observe(s); aio.observe(s); });
    return () => { vio.disconnect(); aio.disconnect(); };
  }, []);

  const go = (k: number) => {
    const s = root.current?.querySelectorAll<HTMLElement>("[data-slide]")[k];
    s?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div ref={root} className="slides">
      {children}
      <nav aria-label="Слайды" className="no-print fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 sm:block">
        <ol className="flex flex-col items-end gap-1">
          {items.map((it, k) => (
            <li key={it.id}>
              <button type="button" onClick={() => go(k)} aria-current={k === active ? "step" : undefined}
                aria-label={`${String(k + 1).padStart(2, "0")} — ${it.label}`}
                className="group flex min-h-9 items-center gap-3 py-1 pl-3">
                <span className={`hidden font-mono text-[11px] uppercase tracking-[0.14em] transition-opacity lg:inline ${k === active ? "text-honey opacity-100" : "text-white/70 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
                  {it.label}
                </span>
                <span className={`block h-px transition-all duration-300 ${k === active ? "w-10 bg-honey" : "w-5 bg-white/45 group-hover:w-7 group-hover:bg-white"}`} />
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

/** Один слайд: фон-видео (или фото) + затемнение + контент слева. */
export function Slide({ id, n, total, label, video, photo, children, align = "left" }: {
  id: string; n: number; total: number; label: string; video?: string; photo?: string; children: ReactNode; align?: "left" | "center";
}) {
  return (
    <section id={id} data-slide aria-label={label} className="slide relative isolate flex min-h-svh snap-start items-center overflow-hidden bg-[#0d0b07] text-white">
      {video ? (
        <video className="slide-media absolute inset-0 -z-20 h-full w-full object-cover" data-src={`/video/${video}.mp4`}
          poster={`/video/posters/${video}.jpg`} muted loop playsInline preload="none" aria-hidden />
      ) : photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- фон слайда, медленный наезд
        <img src={photo} alt="" loading="lazy" decoding="async" className="slide-media slide-kenburns absolute inset-0 -z-20 h-full w-full object-cover" />
      ) : null}
      {/* затемнение под текст: один тёплый тон для всех слайдов */}
      <div aria-hidden className={`absolute inset-0 -z-10 ${align === "center"
        ? "bg-[radial-gradient(110%_80%_at_50%_50%,rgba(13,11,7,.35)_0%,rgba(13,11,7,.78)_75%)]"
        : "bg-[linear-gradient(90deg,rgba(13,11,7,.9)_0%,rgba(13,11,7,.62)_42%,rgba(13,11,7,.15)_80%)] max-lg:bg-[linear-gradient(180deg,rgba(13,11,7,.45)_0%,rgba(13,11,7,.85)_60%)]"}`} />
      <div className={`wrap-page w-full py-24 sm:pr-24 ${align === "center" ? "text-center" : ""}`}>
        <p className="font-mono text-[12px] uppercase tracking-[0.2em] text-honey">
          <span className="tabular">{String(n).padStart(2, "0")}</span>
          <span className="text-white/45"> / {String(total).padStart(2, "0")}</span> · {label}
        </p>
        {children}
      </div>
    </section>
  );
}
