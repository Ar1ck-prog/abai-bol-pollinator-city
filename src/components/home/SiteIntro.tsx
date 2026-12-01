"use client";

// Интро главной: живое видео по кругу, одна фраза и кнопка «Войти». «Войти» включает гул пчёл
// (его рисует и озвучивает сцена CityIntro ниже, событие pc-sound) и впускает на сайт.
// Показывается один раз за сессию; повторный заход сразу открывает сайт.
import { useCallback, useEffect, useRef, useState } from "react";

const PHRASE = ["В", "Алматы", "пчёлам", "не", "хватает", "цветов."];
const KEY = "pc-intro";

export function SiteIntro() {
  const [phase, setPhase] = useState<"show" | "leaving" | "gone">("show");
  const enterRef = useRef<HTMLButtonElement>(null);

  // уже заходили в этой сессии — интро не показываем
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(KEY) === "1"; } catch {}
    if (seen) {
      // до этого момента интро уже скрыто CSS (data-intro-seen), просто убираем его из DOM
      const t = setTimeout(() => setPhase("gone"), 0);
      return () => clearTimeout(t);
    }
    document.documentElement.dataset.introOpen = "1";
    const t = setTimeout(() => enterRef.current?.focus({ preventScroll: true }), 2600);
    return () => { clearTimeout(t); delete document.documentElement.dataset.introOpen; };
  }, []);

  const enter = useCallback((withSound: boolean) => {
    try { sessionStorage.setItem(KEY, "1"); } catch {}
    if (withSound) dispatchEvent(new Event("pc-sound"));
    scrollTo(0, 0);
    setPhase("leaving");
    delete document.documentElement.dataset.introOpen;
    setTimeout(() => setPhase("gone"), 1100);
  }, []);

  useEffect(() => {
    if (phase !== "show") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") enter(false); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [phase, enter]);

  if (phase === "gone") return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="intro-phrase"
      className={`site-intro fixed inset-0 z-[60] overflow-hidden bg-[#0b0d0c] text-white ${phase === "leaving" ? "site-intro-out" : ""}`}>
      <video className="intro-video absolute inset-0 h-full w-full object-cover" src="/video/bee-macro.mp4"
        autoPlay muted loop playsInline preload="auto" aria-hidden />
      {/* виньетка: текст читается на любом кадре */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,rgba(11,13,12,.25)_0%,rgba(11,13,12,.7)_70%,rgba(11,13,12,.92)_100%)]" />

      <div className="relative flex h-full flex-col items-center justify-center px-5 text-center">
        <p className="intro-fade font-mono text-[12px] uppercase tracking-[0.22em] text-white/70" style={{ animationDelay: "0.3s" }}>
          Pollinator City · Алматы
        </p>
        <h1 id="intro-phrase" className="mt-5 max-w-[16ch] text-[2.5rem] font-bold leading-[1.05] tracking-[-0.02em] [text-wrap:balance] sm:text-[4.25rem] lg:text-[5.5rem]">
          {PHRASE.map((w, i) => (
            <span key={i} className="intro-word">
              <span style={{ animationDelay: `${0.7 + i * 0.12}s` }}>{w}</span>{" "}
            </span>
          ))}
        </h1>
        <div className="intro-fade mt-10 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "1.9s" }}>
          <button ref={enterRef} type="button" onClick={() => enter(true)}
            className="inline-flex min-h-14 items-center gap-2.5 rounded-full bg-[#F2C14E] px-7 text-[17px] font-semibold text-[#1E1500] shadow-[0_10px_40px_-10px_rgba(242,193,78,.7)] transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            <SoundIcon /> Войти
          </button>
          <button type="button" onClick={() => enter(false)}
            className="inline-flex min-h-12 items-center rounded-full px-5 text-[15px] font-medium text-white/75 underline-offset-4 hover:text-white hover:underline">
            без звука
          </button>
        </div>
      </div>
      <p className="intro-fade absolute inset-x-0 bottom-6 px-16 text-center text-[12px] text-white/55" style={{ animationDelay: "2.4s" }}>
        Наденьте наушники — услышите город так, как слышит его пчела
      </p>
    </div>
  );
}

function SoundIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}
