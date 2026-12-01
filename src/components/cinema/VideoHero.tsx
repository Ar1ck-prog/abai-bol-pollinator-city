"use client";

// Первый экран: макросъёмка пчелы на весь экран. При прокрутке кадр «отъезжает»
// в скруглённое окно, заголовок уходит вверх — переход к главе про город.
import { useCallback, useRef } from "react";
import { IconArrow, IconMap, IconScan } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { ease, seg, useInViewPlayback, useScrollProgress } from "./useScrollProgress";

type Props = { trees: number; uselessShare: number; gapText: string; zones: number };

export function VideoHero({ trees, uselessShare, gapText, zones }: Props) {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  useInViewPlayback(video, "0px");

  useScrollProgress(root, useCallback((p: number) => {
    const k = ease(seg(p, 0, 1));
    if (frame.current) {
      const inset = k * 7;
      frame.current.style.clipPath = `inset(${inset}% ${inset}% ${inset}% ${inset}% round ${k * 36}px)`;
      frame.current.style.transform = `scale(${1.06 - 0.06 * k})`;
    }
    if (copy.current) {
      copy.current.style.transform = `translate3d(0, ${-k * 120}px, 0)`;
      copy.current.style.opacity = String(1 - seg(p, 0.15, 0.75));
    }
  }, []));

  const fmt = (n: number) => n.toLocaleString("ru-RU");
  const ticker = [
    `${fmt(trees)} деревьев в центре Алматы`,
    `${uselessShare}% не дают пчёлам ни нектара, ни пыльцы`,
    `${gapText} — голодные месяцы`,
    `${zones} сот по 66 м на карте корма`,
    "ИИ узнаёт дерево по фото улицы",
    "подбор медоносов под каждый пустой месяц",
  ];
  const words = (s: string, base: number, cls = "") =>
    s.split(" ").map((w, i) => (
      <span key={i} className="word"><span className={cls} style={{ animationDelay: `${base + i * 0.09}s` }}>{w}&nbsp;</span></span>
    ));

  return (
    <section ref={root} aria-label="Pollinator City" className="relative h-[170svh] bg-[#07090a]">
      <div className="stage overflow-hidden">
        <div ref={frame} className="grain absolute inset-0 overflow-hidden will-change-transform" style={{ transform: "scale(1.06)" }}>
          <video
            ref={video}
            className="absolute inset-0 h-full w-full object-cover"
            src="/video/bee-macro.mp4"
            muted loop playsInline autoPlay preload="auto"
            aria-hidden
          />
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_75%_40%,transparent_0%,rgba(4,6,8,.35)_55%,rgba(4,6,8,.88)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#07090a] via-[#07090a]/60 to-transparent" />
        </div>

        <div ref={copy} className="relative flex h-full flex-col justify-end pb-28 will-change-transform sm:pb-32">
          <div className="wrap-page">
            <p className="fade-up inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[.06] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80 backdrop-blur-md" style={{ animationDelay: ".1s" }}>
              <span className="relative flex size-2"><span className="absolute inset-0 rounded-full bg-[#f0be3e]" style={{ animation: "ping-soft 1.8s ease-out infinite" }} /><span className="relative size-2 rounded-full bg-[#f0be3e]" /></span>
              Abai Bol Hackathon 2026 · Алматы
            </p>
            <h1 className="mt-6 max-w-[16ch] font-display text-[clamp(2.6rem,8.2vw,7rem)] font-bold leading-[0.95] tracking-[-0.03em] text-white">
              {words("Город цветёт.", 0.2)}
              <br />
              {words("Пчёлам нечего есть.", 0.45, "text-gild")}
            </h1>
            <div className="mt-7 flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
              <p className="fade-up max-w-[44ch] text-lg leading-relaxed text-white/75 sm:text-xl" style={{ animationDelay: ".9s" }}>
                Мы считаем, где в центре Алматы пчёлам не хватает корма, и подбираем, что посадить — по фото улиц и спутнику.
              </p>
              <div className="fade-up flex flex-wrap gap-3" style={{ animationDelay: "1.05s" }}>
                <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Карта корма</ButtonLink>
                <ButtonLink href="/scan" size="lg" className="!border-white/25 !bg-white/10 !text-white backdrop-blur-md hover:!border-white"><IconScan size={20} />Проверить фото улицы</ButtonLink>
              </div>
            </div>
          </div>
        </div>

        {/* бегущая строка с цифрами */}
        <div className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-black/30 backdrop-blur-md" aria-hidden>
          <div className="marquee flex w-max gap-10 py-3.5 font-mono text-xs uppercase tracking-[0.14em] text-white/70">
            {[...ticker, ...ticker].map((t, i) => (
              <span key={i} className="flex items-center gap-10 whitespace-nowrap">{t}<svg width="10" height="11" viewBox="0 0 10 11"><path d="M5 0l5 2.75v5.5L5 11 0 8.25v-5.5z" fill="#f0be3e" /></svg></span>
            ))}
          </div>
        </div>

        <a href="#city" className="absolute bottom-16 right-5 hidden items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white/60 hover:text-white sm:right-8 sm:flex">
          листайте
          <span className="relative h-10 w-px overflow-hidden bg-white/20"><span className="absolute inset-x-0 top-0 h-1/2 bg-white" style={{ animation: "cue 1.8s ease-in-out infinite" }} /></span>
          <IconArrow size={14} className="rotate-90" />
        </a>
      </div>
    </section>
  );
}
