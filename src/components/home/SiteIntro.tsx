"use client";

// Интро главной: живое видео по кругу, одна фраза и кнопка «Войти». «Войти» включает гул пчёл
// (синтезируется в браузере, аудиофайлов нет) и впускает на сайт. Потом звук выключается кнопкой
// в углу. Интро показывается один раз за сессию.
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Hum } from "@/components/intro/hum";

const TITLE = "Pollinator City";
const PHRASE = ["В", "Алматы", "пчёлам", "не", "хватает", "цветов."];
const KEY = "pc-intro";
const LEVEL = 0.8;

let hum: Hum | null = null;

export function SiteIntro() {
  const [phase, setPhase] = useState<"show" | "leaving" | "gone">("show");
  // сначала пчела подлетает к цветку (клип один раз), потом появляется фраза и «Войти»
  const [landed, setLanded] = useState(false);
  // между подлётом и названием: камера «взмывает» — крупный план уходит вниз, раскрывается город сверху
  const [rising, setRising] = useState(false);
  const [sound, setSound] = useState(false);
  const enterRef = useRef<HTMLButtonElement>(null);
  const loopRef = useRef<HTMLVideoElement>(null);
  const riseT = useRef<ReturnType<typeof setTimeout> | null>(null);

  const land = useCallback(() => {
    if (riseT.current) return;
    setRising(true);
    loopRef.current?.play().catch(() => {});
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    riseT.current = setTimeout(() => setLanded(true), reduced ? 0 : 1100);
  }, []);
  useEffect(() => () => { if (riseT.current) clearTimeout(riseT.current); }, []);

  // «меньше движения» — сразу экран входа; если клип не загрузился — не ждём дольше 9 с
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(land, reduced ? 0 : 9000);
    return () => clearTimeout(t);
  }, [land]);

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
    return () => { delete document.documentElement.dataset.introOpen; };
  }, []);

  useEffect(() => {
    if (!landed) return;
    const t = setTimeout(() => enterRef.current?.focus({ preventScroll: true }), 2600);
    return () => clearTimeout(t);
  }, [landed]);

  const soundOn = useCallback(() => { hum ??= new Hum(); hum.start(); hum.level(LEVEL); setSound(true); }, []);
  const soundOff = useCallback(() => { hum?.stop(); setSound(false); }, []);

  const enter = useCallback((withSound: boolean) => {
    try { sessionStorage.setItem(KEY, "1"); } catch {}
    if (withSound) soundOn();
    scrollTo(0, 0);
    setPhase("leaving");
    // сначала гаснет фраза, потом фон; первый слайд начинает появляться только после ухода интро
    const root = document.documentElement;
    delete root.dataset.introOpen;
    root.dataset.introLeaving = "1";
    // фон первого слайда «приближается из глубины», пока интро улетает вперёд
    root.dataset.introEnter = "1";
    setTimeout(() => { setPhase("gone"); delete root.dataset.introLeaving; }, 1100);
    setTimeout(() => { delete root.dataset.introEnter; }, 1800);
  }, [soundOn]);

  useEffect(() => {
    if (phase !== "show") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") enter(false); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [phase, enter]);

  // вкладка скрыта — тишина; вернулись — гул снова
  useEffect(() => {
    if (!sound) return;
    const onVis = () => { if (document.hidden) hum?.stop(); else { hum?.start(); hum?.level(LEVEL); } };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [sound]);

  // уход со страницы — звук выключаем
  useEffect(() => () => { hum?.stop(); }, []);

  return (
    <>
      {phase !== "gone" && (
        <div role="dialog" aria-modal="true" aria-labelledby="intro-phrase"
          className={`site-intro fixed inset-0 z-[60] overflow-hidden bg-[#0b130f] text-white ${rising ? "intro-rising" : ""} ${landed ? "intro-landed" : ""} ${phase === "leaving" ? "site-intro-out" : ""}`}>
          {/* под низом — город с высоты: раскрывается, когда камера «взмывает» */}
          <video ref={loopRef} className="intro-video absolute inset-0 h-full w-full object-cover" poster="/video/web/posters/aerial-city.jpg" muted loop playsInline preload="auto" aria-hidden>
            <source src="/video/web/aerial-city-m.mp4" media="(max-width: 767px)" type="video/mp4" />
            <source src="/video/web/aerial-city.mp4" type="video/mp4" />
          </video>
          {/* сверху — подлёт: пчела прилетает и садится, затем клип гаснет */}
          <video className="intro-approach absolute inset-0 h-full w-full object-cover" poster="/video/web/posters/intro-approach.jpg"
            autoPlay muted playsInline preload="auto" aria-hidden onEnded={land} onError={land}>
            <source src="/video/web/intro-approach-m.mp4" media="(max-width: 767px)" type="video/mp4" />
            <source src="/video/web/intro-approach.mp4" type="video/mp4" />
          </video>
          {/* виньетка: текст читается на любом кадре; темнеет, когда появляется фраза */}
          <div aria-hidden className="intro-shade absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,rgba(11,19,15,.25)_0%,rgba(11,19,15,.7)_70%,rgba(11,19,15,.92)_100%)]" />

          {!rising && (
            <button type="button" onClick={land} className="ctl-glass absolute right-4 top-[calc(16px+env(safe-area-inset-top))] z-10 inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium">
              Пропустить
            </button>
          )}

          <div className="intro-content relative flex h-full flex-col items-center justify-center px-5 text-center" inert={!landed}>
            <svg className="intro-hex text-honey" width="44" height="44" viewBox="0 0 24 24" aria-hidden style={{ animationDelay: "0.1s" }}>
              <path d="M12 2.5 20.2 7.25v9.5L12 21.5 3.8 16.75v-9.5z" fill="currentColor" fillOpacity=".18" stroke="currentColor" strokeWidth="1.4" />
              <path d="M12 8.2 15.3 10.1v3.8L12 15.8 8.7 13.9v-3.8z" fill="currentColor" />
            </svg>
            <h1 id="intro-phrase" aria-label={`${TITLE}. ${PHRASE.join(" ")}`} className="mt-5 whitespace-nowrap text-[2.5rem] font-semibold leading-none tracking-[-0.01em] sm:text-[5.5rem] lg:text-[7.5rem]">
              {TITLE.split("").map((ch, i) => (
                <span key={i} aria-hidden className={`intro-letter ${i >= 11 ? "italic text-honey" : ""}`} style={{ animationDelay: `${0.25 + i * 0.05}s` }}>{ch === " " ? " " : ch}</span>
              ))}
            </h1>
            <span aria-hidden className="intro-rule mt-6 block h-px w-40 bg-gradient-to-r from-transparent via-[#f2b632] to-transparent sm:w-64" style={{ animationDelay: "1s" }} />
            <p aria-hidden className="mt-6 max-w-[22ch] text-[1.35rem] font-medium leading-snug text-white/90 [text-wrap:balance] sm:text-[1.9rem]">
              {PHRASE.map((w, i) => (
                <Fragment key={i}>
                  <span className="intro-word">
                    <span className={i >= 4 ? "italic text-honey" : ""} style={{ animationDelay: `${1.15 + i * 0.08}s` }}>{w}</span>
                  </span>{i < PHRASE.length - 1 ? " " : ""}
                </Fragment>
              ))}
            </p>
            <div className="intro-fade mt-10 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "1.9s" }}>
              <button ref={enterRef} type="button" onClick={() => enter(true)}
                className="btn-honey min-h-14 px-8 text-[17px] shadow-[0_10px_40px_-10px_rgba(242,182,50,.7)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                <SoundIcon on /> Войти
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
      )}

      {phase === "gone" && (
        <button type="button" onClick={sound ? soundOff : soundOn} aria-pressed={sound} aria-label={sound ? "Выключить гул пчёл" : "Включить гул пчёл"}
          className="ctl-glass no-print fixed bottom-[calc(76px+env(safe-area-inset-bottom))] left-4 z-40 grid size-12 place-items-center rounded-full !text-honey lg:bottom-6 lg:left-6">
          <SoundIcon on={sound} />
        </button>
      )}
    </>
  );
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9H4z" />
      {on ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
  );
}
