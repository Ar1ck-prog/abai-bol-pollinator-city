"use client";

// Полёт пчелы по Алматы: видео (горы → улица) перематывается прокруткой.
// Кадр слегка «закладывает виражи» (наклон и сдвиг по синусоиде), чтобы пчела не летела по прямой.
// Видео: public/media/bee/bee-flight.mp4, сгенерировано ИИ (Kling), каждый кадр ключевой для плавной перемотки.
import { useEffect, useRef } from "react";
import { IconMap, IconScan } from "@/components/icons";
import { ButtonLink } from "@/components/ui";

const CAPTIONS: { from: number; to: number; eyebrow: string; title: string; text: string }[] = [
  { from: -1, to: 0.3, eyebrow: "Алматы · утро", title: "Город глазами пчелы", text: "Пролетите вместе с ней от гор Алатау до улиц центра." },
  { from: 0.38, to: 0.68, eyebrow: "Центр · июль", title: "Зелено, но есть нечего", text: "Тополя и карагачи дают тень, но не корм. К августу цветов почти не остаётся." },
  { from: 0.76, to: 2, eyebrow: "Pollinator City", title: "Находим голодные улицы и подсказываем, что сажать", text: "По фото улиц и снимкам сверху ИИ отмечает деревья, а карта показывает, где пчёлам не хватает цветов." },
];

export function BeeFlight() {
  const rootRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const capRefs = useRef<(HTMLDivElement | null)[]>([]);
  const barRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current!, frame = frameRef.current!, video = videoRef.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, target = 0, shown = 0, alive = true, visible = true;

    if (reduced) {
      video.loop = true;
      video.play().catch(() => {});
    } else {
      video.pause();
    }

    const progress = () => {
      const r = root.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      return total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    };

    const paint = (p: number) => {
      // виражи: пчела «закладывает» повороты, сильнее на улице (вторая половина)
      const street = Math.max(0, (p - 0.42) / 0.58);
      const amp = reduced ? 0 : 0.6 + street * 1.6;
      const roll = Math.sin(p * Math.PI * 5) * amp;
      const sway = Math.sin(p * Math.PI * 5 - 0.6) * amp * 1.4;
      const lift = Math.cos(p * Math.PI * 3) * amp * 0.8;
      frame.style.transform = `translate3d(${sway}%, ${lift}%, 0) rotate(${roll}deg) scale(${1.12 + street * 0.04})`;

      capRefs.current.forEach((el, i) => {
        if (!el) return;
        const c = CAPTIONS[i];
        const k = Math.min(1, Math.max(0, Math.min((p - c.from) / 0.05, (c.to - p) / 0.05)));
        el.style.opacity = String(k);
        el.style.transform = `translate3d(0, ${(1 - k) * 14}px, 0)`;
        el.style.pointerEvents = k > 0.5 ? "auto" : "none";
        el.setAttribute("aria-hidden", k > 0.5 ? "false" : "true");
      });
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
      if (hintRef.current) hintRef.current.style.opacity = String(Math.max(0, 1 - p * 12));
    };

    const tick = () => {
      if (!alive) return;
      target = progress();
      shown += (target - shown) * 0.12;
      if (Math.abs(target - shown) < 0.0005) shown = target;
      if (!reduced && video.duration && visible) {
        const t = shown * (video.duration - 0.05);
        if (Math.abs(video.currentTime - t) > 0.02) video.currentTime = t;
      }
      paint(shown);
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: "100px" });
    io.observe(root);
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); io.disconnect(); };
  }, []);

  return (
    <section ref={rootRef} aria-label="Полёт пчелы над Алматы" className="relative h-[420vh] bg-[#0b0d0c]">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div ref={frameRef} className="absolute inset-0 will-change-transform" style={{ transform: "scale(1.12)" }}>
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            src="/media/bee/bee-flight.mp4"
            poster="/media/bee/bee-flight-poster.jpg"
            muted
            playsInline
            preload="auto"
            aria-hidden
          />
        </div>

        {/* затемнение для читаемости текста */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/35" />

        {CAPTIONS.map((c, i) => (
          <div
            key={c.title}
            ref={(el) => { capRefs.current[i] = el; }}
            className="absolute inset-x-0 bottom-0 px-4 pb-24 sm:px-8 sm:pb-28 lg:px-12"
            style={{ opacity: i === 0 ? 1 : 0 }}
          >
            <div className="mx-auto max-w-[1200px]">
              <div className="max-w-[34rem] rounded-2xl border border-white/10 bg-black/45 p-5 text-white backdrop-blur-md sm:p-6">
                <p className="text-[13px] text-white/70">{c.eyebrow}</p>
                <h2 className="mt-1 text-[26px] font-semibold leading-[1.12] tracking-[-0.02em] [text-wrap:balance] sm:text-[34px]">{c.title}</h2>
                <p className="mt-3 text-[16px] leading-relaxed text-white/80">{c.text}</p>
                {i === CAPTIONS.length - 1 && (
                  <div className="mt-5 flex flex-wrap gap-3">
                    <ButtonLink href="/map" variant="pollen" size="lg"><IconMap size={20} />Открыть карту</ButtonLink>
                    <ButtonLink href="/scan" variant="secondary" size="lg"><IconScan size={20} />Отправить фото</ButtonLink>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        <div ref={hintRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center text-[13px] text-white/75">
          Прокрутите, чтобы лететь
        </div>

        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
          <div ref={barRef} className="h-full origin-left bg-pollen" style={{ transform: "scaleX(0)" }} />
        </div>
        <p className="absolute right-3 top-20 text-[11px] text-white/55">видео создано ИИ (Kling)</p>
      </div>
    </section>
  );
}
