"use client";

// Первый экран: пчела в полёте (видео из CinemaBackdrop, клипы сменяются по кругу).
import { useCallback, useRef } from "react";
import { IconArrow, IconMap, IconScan } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { seg, useScrollProgress } from "./useScrollProgress";

export function VideoHero() {
  const root = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);

  useScrollProgress(root, useCallback((p: number) => {
    if (!copy.current) return;
    copy.current.style.transform = `translate3d(0, ${-p * 140}px, 0)`;
    copy.current.style.opacity = String(1 - seg(p, 0.2, 0.8));
  }, []));

  const words = (s: string, base: number, cls = "") =>
    s.split(" ").map((w, i) => (
      <span key={i} className="word"><span className={cls} style={{ animationDelay: `${base + i * 0.09}s` }}>{w}&nbsp;</span></span>
    ));

  return (
    <section ref={root} data-scene="hero" aria-label="Pollinator City" className="relative h-[150svh]">
      <div className="stage overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div ref={copy} className="relative flex h-full flex-col justify-end pb-14 will-change-transform sm:pb-20">
          <div className="wrap-page">
            <p className="fade-up inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[.06] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80 backdrop-blur-md" style={{ animationDelay: ".1s" }}>
              <span className="relative flex size-2"><span className="absolute inset-0 rounded-full bg-[#f0be3e]" style={{ animation: "ping-soft 1.8s ease-out infinite" }} /><span className="relative size-2 rounded-full bg-[#f0be3e]" /></span>
              Abai Bol Hackathon 2026 · Алматы
            </p>
            <h1 className="mt-6 max-w-[16ch] font-display text-[clamp(2.6rem,8.2vw,7rem)] font-bold leading-[0.95] tracking-[-0.03em] text-white [text-shadow:0_4px_40px_rgba(0,0,0,.35)]">
              {words("Город цветёт.", 0.2)}
              <br />
              {words("Пчёлам нечего есть.", 0.45, "text-gild")}
            </h1>
            <div className="mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
              <p className="fade-up max-w-[44ch] text-lg leading-relaxed text-white/80 sm:text-xl" style={{ animationDelay: ".9s" }}>
                Мы находим, где в центре Алматы пчёлам не хватает корма, и подбираем, что посадить — по фото улиц и спутнику.
              </p>
              <div className="fade-up flex flex-wrap gap-3" style={{ animationDelay: "1.05s" }}>
                <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Карта корма</ButtonLink>
                <ButtonLink href="/scan" size="lg" className="!border-white/25 !bg-white/10 !text-white backdrop-blur-md hover:!border-white"><IconScan size={20} />Проверить фото улицы</ButtonLink>
              </div>
            </div>
          </div>
        </div>
        <a href="#city" className="absolute right-5 top-6 hidden items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white/70 hover:text-white sm:right-8 sm:flex">
          летим в город <IconArrow size={14} className="rotate-90" />
        </a>
      </div>
    </section>
  );
}
