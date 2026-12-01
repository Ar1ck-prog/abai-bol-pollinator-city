"use client";

// Глава 2. Кто кормит город: три живых кадра. Видео грузятся и играют только на экране.
import { useRef } from "react";
import { useInViewPlayback } from "./useScrollProgress";

const CLIPS = [
  { src: "/video/bee-blossom.mp4", tag: "Медоносная пчела", latin: "Apis mellifera", text: "Работает в радиусе нескольких километров от улья. В городе перелетает от клумбы к клумбе — если они есть." },
  { src: "/video/bumblebee-slowmo.mp4", tag: "Шмель", latin: "Bombus", text: "Вылетает даже в прохладу, первым весной и последним осенью. Ему нужны цветы с марта по октябрь." },
  { src: "/video/bumblebee.mp4", tag: "Цветы", latin: "Медоносы", text: "Одно цветущее дерево или клумба кормит сотни насекомых. Важно, чтобы цветение шло весь сезон без пауз." },
];

function Clip({ c, i }: { c: (typeof CLIPS)[number]; i: number }) {
  const v = useRef<HTMLVideoElement>(null);
  useInViewPlayback(v);
  return (
    <figure className={`group relative aspect-[4/5] w-[78vw] shrink-0 snap-center overflow-hidden rounded-2xl bg-[#111] sm:w-auto ${i === 1 ? "lg:translate-y-14" : ""}`}>
      <video ref={v} src={c.src} muted loop playsInline preload="none" aria-hidden
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1.6s] ease-out group-hover:scale-[1.06]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
      <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/30 px-3 py-1 font-mono text-[11px] tracking-[0.12em] text-white/85 backdrop-blur-md">0{i + 1}</span>
      <figcaption className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
        <p className="font-display text-2xl font-bold text-white">{c.tag}</p>
        <p className="font-mono text-xs italic tracking-wide text-[#f0be3e]">{c.latin}</p>
        <p className="mt-3 text-[15px] leading-relaxed text-white/75">{c.text}</p>
      </figcaption>
    </figure>
  );
}

export function BeeReel() {
  return (
    <section data-scene="reel" aria-labelledby="reel-h" className="relative overflow-hidden bg-gradient-to-b from-black/60 via-black/40 to-black/70 pb-24 pt-24 text-white lg:pb-36">
      <div className="wrap-page">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#f0be3e]">Глава 2 · Опылители</p>
            <h2 id="reel-h" className="mt-3 max-w-[16ch] font-display text-[clamp(1.9rem,4.4vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.02em]">Они кормят город. Город их — нет.</h2>
          </div>
          <p className="max-w-[40ch] text-white/60">Без опылителей не завяжутся яблоки в садах Алатау и не будет семян у городских цветов. Им нужен корм каждый месяц сезона.</p>
        </div>
      </div>
      <div className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-auto sm:grid sm:max-w-[1200px] sm:grid-cols-3 sm:overflow-visible sm:px-8 lg:mt-14 lg:gap-6">
        {CLIPS.map((c, i) => <Clip key={c.src} c={c} i={i} />)}
      </div>
    </section>
  );
}
