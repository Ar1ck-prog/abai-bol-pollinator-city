"use client";

// Постоянный видеофон главной. Секции с data-scene="..." сообщают, какая сцена на экране;
// фон плавно переключается, а внутри сцены клипы идут по кругу — видео не надоедает.
import { useEffect, useRef, useState } from "react";

export const SCENES: Record<string, string[]> = {
  hero: ["/video/bumblebee-slowmo.mp4", "/video/bee-macro.mp4", "/video/bee-blossom.mp4"],
  city: ["/video/almaty-sunny.mp4", "/video/almaty-koktobe.mp4"],
  reel: ["/video/meadow.mp4", "/video/almaty-koktobe.mp4"],
  final: ["/video/bumblebee.mp4", "/video/meadow.mp4"],
};
const CLIP_SECONDS = 9;

function SceneVideo({ clips, active }: { clips: string[]; active: boolean }) {
  const [i, setI] = useState(0);
  const refs = useRef<(HTMLVideoElement | null)[]>([]);
  const reduced = useRef(false);

  useEffect(() => { reduced.current = matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);

  // играет только активная сцена; клипы меняются каждые CLIP_SECONDS
  useEffect(() => {
    refs.current.forEach((v, k) => {
      if (!v) return;
      if (active && k === i) { v.preload = "auto"; if (!reduced.current) v.play().catch(() => {}); }
      else v.pause();
    });
    // заранее подгружаем следующий
    const nx = refs.current[(i + 1) % clips.length];
    if (active && nx && nx.preload === "none") nx.preload = "auto";
    if (!active || clips.length < 2 || reduced.current) return;
    const id = setTimeout(() => setI((x) => (x + 1) % clips.length), CLIP_SECONDS * 1000);
    return () => clearTimeout(id);
  }, [active, i, clips.length]);

  return (
    <div className="absolute inset-0 transition-opacity duration-[1400ms] ease-out" style={{ opacity: active ? 1 : 0 }}>
      {clips.map((src, k) => (
        <video
          key={src + k}
          ref={(el) => { refs.current[k] = el; }}
          src={src}
          muted loop playsInline preload={k === 0 && active ? "auto" : "none"}
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1600ms] ease-out"
          style={{ opacity: k === i ? 1 : 0, transform: k === i ? "scale(1)" : "scale(1.06)" }}
        />
      ))}
    </div>
  );
}

export function CinemaBackdrop() {
  const [scene, setScene] = useState("hero");
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>("[data-scene]")];
    const seen = new Map<Element, number>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target, e.intersectionRatio);
      let best: HTMLElement | null = null, r = 0;
      for (const el of els) { const v = seen.get(el) ?? 0; if (v > r) { r = v; best = el; } }
      if (best && r > 0.15) setScene(best.dataset.scene!);
    }, { threshold: [0, 0.15, 0.3, 0.5, 0.7, 1] });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#07090a]">
      {Object.entries(SCENES).map(([k, clips]) => <SceneVideo key={k} clips={clips} active={scene === k} />)}
      <div className="absolute inset-0 bg-[radial-gradient(130%_100%_at_70%_40%,rgba(4,6,8,.05)_0%,rgba(4,6,8,.45)_60%,rgba(4,6,8,.85)_100%)]" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
