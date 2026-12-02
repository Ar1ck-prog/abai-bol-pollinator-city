"use client";

// Главная — слайды на весь экран, как презентация: на экране всегда ровно один слайд.
// Позади всех слайдов одно фоновое видео по кругу, при смене слайда оно не прерывается.
// Листать: колесо, стрелки/PgUp/PgDn/пробел, свайп, навигация справа, ссылки #id.
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type SlideMeta = { id: string; label: string };

const LOCK_MS = 800;

export function Slides({ items, video, children }: { items: SlideMeta[]; video: string; children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const slides = Children.toArray(children);
  const total = slides.length;

  const go = useCallback((k: number) => {
    const n = Math.max(0, Math.min(total - 1, k));
    if (n === activeRef.current) return;
    activeRef.current = n;
    setActive(n);
    const wrap = stage.current?.querySelectorAll<HTMLElement>("[data-slide-wrap]")[n];
    if (wrap) wrap.scrollTop = 0;
    const id = items[n]?.id;
    history.replaceState(null, "", n === 0 ? location.pathname + location.search : `#${id}`);
  }, [items, total]);

  // открыли по ссылке с #id — сразу нужный слайд; #id внутри страницы тоже листает
  useEffect(() => {
    const fromHash = () => {
      const k = items.findIndex((it) => `#${it.id}` === location.hash);
      if (k >= 0) go(k);
    };
    const t = setTimeout(fromHash, 0);
    addEventListener("hashchange", fromHash);
    return () => { clearTimeout(t); removeEventListener("hashchange", fromHash); };
  }, [items, go]);

  // фоновое видео: при «меньше движения» стоит на первом кадре; скрытая вкладка — пауза
  useEffect(() => {
    const v = bg.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sync = () => { if (reduced || document.hidden) v.pause(); else v.play().catch(() => {}); };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const el = stage.current!;
    const wraps = () => el.querySelectorAll<HTMLElement>("[data-slide-wrap]");
    const cur = () => wraps()[activeRef.current];
    // можно ли ещё прокрутить сам слайд (длинный слайд на телефоне)
    const canScroll = (s: HTMLElement | undefined, dir: number) => !!s &&
      (dir > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 2);

    let lockUntil = 0, acc = 0;
    const step = (dir: number) => {
      const now = performance.now();
      if (now < lockUntil) return;
      lockUntil = now + LOCK_MS;
      go(activeRef.current + dir);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // жест масштаба
      const dir = Math.sign(e.deltaY);
      if (!dir || canScroll(cur(), dir)) return;
      e.preventDefault();
      const now = performance.now();
      // инерция тачпада после перелистывания не листает дальше: ждём паузы в событиях
      if (now < lockUntil) { lockUntil = Math.max(lockUntil, now + 180); acc = 0; return; }
      acc += e.deltaY;
      if (Math.abs(acc) >= 40) { acc = 0; step(dir); }
    };

    let y0 = 0, edgeDown = false, edgeUp = false;
    const onStart = (e: TouchEvent) => {
      y0 = e.touches[0].clientY;
      edgeDown = !canScroll(cur(), 1); edgeUp = !canScroll(cur(), -1);
    };
    const onEnd = (e: TouchEvent) => {
      const dy = y0 - e.changedTouches[0].clientY;
      if (Math.abs(dy) < 50) return;
      if (dy > 0 && edgeDown) step(1);
      if (dy < 0 && edgeUp) step(-1);
    };

    const onKey = (e: KeyboardEvent) => {
      if (document.documentElement.dataset.introOpen || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      const space = e.key === " " && !t.closest("button, a");
      let dir = 0;
      if (e.key === "ArrowDown" || e.key === "PageDown" || (space && !e.shiftKey)) dir = 1;
      else if (e.key === "ArrowUp" || e.key === "PageUp" || (space && e.shiftKey)) dir = -1;
      else if (e.key === "Home") { e.preventDefault(); go(0); return; }
      else if (e.key === "End") { e.preventDefault(); go(total - 1); return; }
      if (!dir) return;
      // стрелки сначала прокручивают длинный слайд, потом листают
      if (e.key.startsWith("Arrow") && canScroll(cur(), dir)) return;
      e.preventDefault();
      go(activeRef.current + dir);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchend", onEnd);
      removeEventListener("keydown", onKey);
    };
  }, [go, total]);

  const pad = (k: number) => String(k).padStart(2, "0");

  return (
    <div ref={stage} className="slides fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] top-[calc(65px+env(safe-area-inset-top))] z-10 overflow-hidden bg-[#0b130f] text-white lg:bottom-0">
      {/* одно видео на все слайды, по кругу */}
      <video ref={bg} className="absolute inset-0 h-full w-full object-cover" src={`/video/${video}.mp4`} poster={`/video/posters/${video}.jpg`}
        muted loop playsInline autoPlay preload="auto" aria-hidden />
      {/* атмосфера: затемнение под текст, снизу вверх к фону, виньетка по краям и лёгкое зерно */}
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,19,15,.86)_0%,rgba(11,19,15,.55)_45%,rgba(11,19,15,.12)_85%)] max-lg:bg-[linear-gradient(180deg,rgba(11,19,15,.5)_0%,rgba(11,19,15,.8)_55%,rgba(11,19,15,.92)_100%)]" />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,#0b130f_0%,rgba(11,19,15,0)_32%)]" />
      <div aria-hidden className="slides-vignette absolute inset-0" />
      <div aria-hidden className="slides-grain absolute inset-0" />
      {/* прогресс по слайдам */}
      <div aria-hidden className="absolute inset-x-0 top-0 z-20 h-[2px] bg-white/10">
        <div className="h-full origin-left bg-honey transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)]" style={{ transform: `scaleX(${(active + 1) / total})` }} />
      </div>

      {slides.map((child, k) => {
        const on = k === active;
        return (
          <div key={items[k]?.id ?? k} data-slide-wrap data-on={on ? "" : undefined} inert={!on} aria-hidden={!on}
            className={`absolute inset-0 overflow-y-auto overscroll-contain transition-[opacity,transform] duration-700 ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none ${on ? "is-on opacity-100" : k < active ? "pointer-events-none -translate-y-8 opacity-0" : "pointer-events-none translate-y-8 opacity-0"}`}>
            {child}
          </div>
        );
      })}

      <p className="sr-only" aria-live="polite">Слайд {active + 1} из {total}: {items[active]?.label}</p>

      {/* навигация справа (планшет и шире) */}
      <nav aria-label="Слайды" className="no-print absolute right-6 top-1/2 z-20 hidden -translate-y-1/2 sm:block">
        <ol className="flex flex-col items-end gap-1">
          {items.map((it, k) => (
            <li key={it.id}>
              <button type="button" onClick={() => go(k)} aria-current={k === active ? "step" : undefined}
                aria-label={`${pad(k + 1)} — ${it.label}`}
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

      {/* назад / дальше: счётчик внизу справа */}
      <div className="no-print absolute bottom-4 right-4 z-20 flex items-center gap-1 sm:bottom-6 sm:right-6">
        <span className="mr-2 font-mono text-[12px] text-white/60 tabular"><span className="text-honey">{pad(active + 1)}</span> / {pad(total)}</span>
        <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Предыдущий слайд"
          className="grid size-11 place-items-center rounded-full border border-white/25 bg-black/40 backdrop-blur-md transition-colors hover:border-honey disabled:opacity-30">
          <Chevron up />
        </button>
        <button type="button" onClick={() => go(active + 1)} disabled={active === total - 1} aria-label="Следующий слайд"
          className="grid size-11 place-items-center rounded-full border border-white/25 bg-black/40 backdrop-blur-md transition-colors hover:border-honey disabled:opacity-30">
          <Chevron />
        </button>
      </div>
    </div>
  );
}

/** Один слайд: подпись «01 / 09 · Название» и контент слева. Фон общий — у Slides. */
export function Slide({ id, n, total, label, children }: { id: string; n: number; total: number; label: string; children: ReactNode }) {
  return (
    <section id={id} data-slide aria-label={label} className="slide flex min-h-full items-center">
      <div className="slide-inner wrap-page w-full pb-20 pt-8 sm:py-14 sm:pr-28">
        <p className="font-mono text-[12px] uppercase tracking-[0.2em] text-honey">
          <span className="tabular">{String(n).padStart(2, "0")}</span>
          <span className="text-white/45"> / {String(total).padStart(2, "0")}</span> · {label}
        </p>
        {children}
      </div>
    </section>
  );
}

function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
      style={up ? { transform: "rotate(180deg)" } : undefined}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
