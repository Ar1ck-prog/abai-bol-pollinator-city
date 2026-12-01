"use client";

// Глава 1. Настоящий Алматы с высоты. По мере прокрутки город теряет цвет,
// а поверх появляются три факта — от «деревьев много» к «корма нет».
import { useCallback, useEffect, useRef } from "react";
import { BeeFlight } from "./beeFlight";
import { ease, seg, useInViewPlayback, useScrollProgress } from "./useScrollProgress";

type Props = { trees: number; uselessShare: number; gapText: string };

export function CityChapter({ trees, uselessShare, gapText }: Props) {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const hex = useRef<HTMLDivElement>(null);
  const beats = useRef<(HTMLDivElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const beeCv = useRef<HTMLCanvasElement>(null);
  const bee = useRef<BeeFlight | null>(null);
  useInViewPlayback(video);

  useEffect(() => {
    const cv = beeCv.current!;
    // прилетает справа, ищет корм над городом, к концу главы улетает
    const b = new BeeFlight(cv, {
      wide: [[1.15, 0.3], [0.8, 0.38], [0.66, 0.62], [0.84, 0.7], [0.74, 0.42], [0.6, 0.3], [0.78, 0.55], [0.9, 0.25], [1.2, 0.02]],
      narrow: [[1.2, 0.12], [0.75, 0.16], [0.4, 0.22], [0.7, 0.3], [0.5, 0.14], [0.8, 0.24], [1.25, 0.02]],
    });
    bee.current = b;
    b.resize();
    const ro = new ResizeObserver(() => b.resize());
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? b.start() : b.stop()));
    io.observe(cv);
    return () => { ro.disconnect(); io.disconnect(); b.dispose(); };
  }, []);

  const ranges: [number, number][] = [[0.0, 0.36], [0.33, 0.69], [0.66, 1.05]];

  useScrollProgress(root, useCallback((p: number) => {
    const fade = ease(seg(p, 0.12, 0.85));
    if (video.current) {
      video.current.style.filter = `saturate(${1.15 - fade * 1.05}) brightness(${1 - fade * 0.35}) contrast(${1 + fade * 0.1})`;
      video.current.style.transform = `scale(${1.04 + p * 0.12})`;
    }
    if (shade.current) shade.current.style.opacity = String(0.2 + fade * 0.55);
    if (hex.current) hex.current.style.opacity = String(seg(p, 0.6, 0.95) * 0.9);
    if (bar.current) bar.current.style.transform = `scaleY(${p})`;
    bee.current?.setProgress(p);
    beats.current.forEach((el, i) => {
      if (!el) return;
      const [a, b] = ranges[i];
      const inn = seg(p, a, a + 0.08), out = 1 - seg(p, b - 0.08, b);
      const o = Math.min(inn, out);
      el.style.opacity = String(o);
      el.style.transform = `translate3d(0, ${(1 - inn) * 40 - (1 - out) * 40}px, 0)`;
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- ranges постоянны
  }, []));

  const fmt = (n: number) => n.toLocaleString("ru-RU");
  const items = [
    { n: fmt(trees), l: "деревьев растёт в центре Алматы", s: "Мы нанесли каждое из открытых данных OpenStreetMap и спутника Sentinel‑2." },
    { n: `${uselessShare}%`, l: "из них ничем не кормят пчёл", s: "Тополь, карагач, берёза, хвоя: тень дают, нектара нет. Их опыляет ветер." },
    { n: gapText, l: "пчёлам в центре нечего есть", s: "Липы и акации отцветают к июлю. Дальше город зелёный, но для пчелы пустой." },
  ];

  return (
    <section id="city" ref={root} aria-labelledby="city-h" className="relative h-[320svh] bg-[#07090a] text-white">
      <div className="stage overflow-hidden">
        <video ref={video} className="absolute inset-0 h-full w-full object-cover will-change-transform" src="/video/almaty-sunny.mp4" muted loop playsInline preload="none" aria-hidden />
        <div ref={shade} className="absolute inset-0 bg-gradient-to-r from-[#07090a] via-[#07090a]/70 to-[#07090a]/10" style={{ opacity: 0.2 }} />
        <div ref={hex} className="hexgrid absolute inset-0 opacity-0 [mask-image:radial-gradient(70%_70%_at_70%_50%,#000_20%,transparent_80%)]" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#07090a] to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#07090a] to-transparent" />
        <canvas ref={beeCv} aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full" />

        <div className="wrap-page relative flex h-full flex-col justify-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#f0be3e]">Глава 1 · Город</p>
          <h2 id="city-h" className="mt-3 max-w-[18ch] font-display text-[clamp(1.6rem,3.6vw,2.75rem)] font-bold leading-tight">Алматы — зелёный город. Для пчёл — пустыня.</h2>
          <div className="relative mt-8 h-[15rem] sm:mt-12 sm:h-[17rem]">
            {items.map((it, i) => (
              <div key={i} ref={(el) => { beats.current[i] = el; }} className="absolute inset-x-0 top-0 will-change-transform" style={{ opacity: 0, visibility: "hidden" }}>
                <p className={`font-display font-bold leading-[0.9] tracking-[-0.04em] ${i === 0 ? "text-white" : "text-gild"} ${it.n.length > 6 ? "text-[clamp(2.75rem,8vw,6.5rem)]" : "text-[clamp(4rem,13vw,10rem)]"}`}>{it.n}</p>
                <p className="mt-3 text-xl font-semibold sm:text-2xl">{it.l}</p>
                <p className="mt-2 max-w-[46ch] text-white/65">{it.s}</p>
              </div>
            ))}
          </div>
        </div>

        {/* шкала главы */}
        <div className="absolute right-5 top-1/2 hidden h-48 w-px -translate-y-1/2 bg-white/15 sm:block lg:right-10" aria-hidden>
          <div ref={bar} className="absolute inset-0 origin-top bg-[#f0be3e]" style={{ transform: "scaleY(0)" }} />
          {[0, 0.5, 1].map((t) => <span key={t} className="absolute -left-[3px] size-[7px] rounded-full border border-white/40 bg-[#07090a]" style={{ top: `calc(${t * 100}% - 3px)` }} />)}
        </div>
        <p className="absolute bottom-6 right-5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40 sm:right-10">Алматы с высоты · видео Pexels</p>
      </div>
    </section>
  );
}
