"use client";

// Демо-кошелёк жителя: хранится в браузере (localStorage), на сервер не уходит.
// На сайте он честно подписан как демо-счёт.
import { useSyncExternalStore } from "react";

export interface Wallet {
  points: number;
  history: { t: string; v: number; at: number }[];
  photos: number;
  codes: { item: string; code: string; at: number }[];
}

const KEY = "pc-wallet-v2";
const START: Wallet = { points: 120, history: [{ t: "Стартовый бонус (демо)", v: 120, at: 0 }], photos: 0, codes: [] };
let cache: Wallet | null = null;
const subs = new Set<() => void>();

const isCount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const isStr = (v: unknown): v is string => typeof v === "string";

/** Данные из localStorage могли повредиться или быть изменены руками: принимаем только корректные. */
function parse(raw: string): Wallet {
  const w = JSON.parse(raw) as Partial<Record<keyof Wallet, unknown>> | null;
  if (!w || typeof w !== "object" || !isCount(w.points) || !isCount(w.photos)) return START;
  const history = Array.isArray(w.history)
    ? w.history.filter((h): h is Wallet["history"][number] => !!h && isStr(h.t) && Number.isSafeInteger(h.v) && Number.isFinite(h.at)).slice(-50)
    : [];
  const codes = Array.isArray(w.codes)
    ? w.codes.filter((c): c is Wallet["codes"][number] => !!c && isStr(c.item) && isStr(c.code) && Number.isFinite(c.at))
    : [];
  return { points: w.points, photos: w.photos, history: history.length ? history : START.history, codes };
}

function read(): Wallet {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? parse(raw) : START;
  } catch { cache = START; }
  return cache;
}
function write(w: Wallet) {
  cache = w;
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch {}
  subs.forEach((f) => f());
}

export function useWallet(): Wallet {
  return useSyncExternalStore(
    (f) => { subs.add(f); const on = (e: StorageEvent) => { if (e.key === KEY) { cache = null; f(); } }; window.addEventListener("storage", on); return () => { subs.delete(f); window.removeEventListener("storage", on); }; },
    read,
    () => START,
  );
}

export function earn(t: string, v: number, photo = false) {
  if (!Number.isSafeInteger(v) || v <= 0) return;
  const w = read();
  write({ ...w, points: w.points + v, photos: w.photos + (photo ? 1 : 0), history: [...w.history, { t, v, at: Date.now() }].slice(-50) });
}

export function spend(item: string, cost: number): string | null {
  const w = read();
  if (!Number.isSafeInteger(cost) || cost <= 0 || w.points < cost) return null;
  const code = "PC-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  write({ ...w, points: w.points - cost, history: [...w.history, { t: `${item} · код ${code}`, v: -cost, at: Date.now() }].slice(-50), codes: [...w.codes, { item, code, at: Date.now() }] });
  return code;
}

export function resetWallet() { write(START); }

/** Монета летит от кнопки к кошельку. Только transform и opacity, без layout. */
export function flyCoin(from: Element | null, to: Element | null, value: number): Promise<void> {
  return new Promise((done) => {
    if (!from || !to || matchMedia("(prefers-reduced-motion: reduce)").matches || !document.body.animate) { done(); return; }
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const c = document.createElement("div");
    c.textContent = `+${value}`;
    c.setAttribute("aria-hidden", "true");
    Object.assign(c.style, {
      position: "fixed", left: `${a.left + a.width / 2 - 18}px`, top: `${a.top + a.height / 2 - 18}px`, width: "36px", height: "36px",
      borderRadius: "50%", background: "radial-gradient(circle at 35% 30%, #FFE58A, #E0A512 60%, #A87400)", color: "#4A3300",
      font: "700 11px/36px var(--font-jetbrains), monospace", textAlign: "center", zIndex: "60", pointerEvents: "none",
      boxShadow: "0 4px 12px rgb(0 0 0 / .25)", willChange: "transform, opacity",
    });
    document.body.appendChild(c);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const an = c.animate([
      { transform: "translate(0,0) scale(.4)", opacity: 0 },
      { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 110}px) scale(1.25)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 1 },
    ], { duration: 1050, easing: "cubic-bezier(.45,0,.55,1)" });
    an.onfinish = () => {
      c.remove();
      to.animate([{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 360 });
      done();
    };
  });
}

/** Конфетти на canvas, 2 секунды, только при покупке бонуса. */
export function confetti(from: Element) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas");
  Object.assign(cv.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", zIndex: "60", pointerEvents: "none" });
  cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const ctx = cv.getContext("2d")!;
  ctx.scale(dpr, dpr);
  const r = from.getBoundingClientRect(), ox = r.left + r.width / 2, oy = r.top + r.height / 2;
  const css = getComputedStyle(document.documentElement);
  const cols = ["--pollen", "--violet", "--fed", "--hungry", "--t2"].map((n) => css.getPropertyValue(n).trim());
  const ps = Array.from({ length: 140 }, () => ({ x: ox, y: oy, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 12 - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.35, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, c: cols[Math.floor(Math.random() * cols.length)] }));
  const t0 = performance.now();
  let last = t0;
  const f = (t: number) => {
    const dt = Math.min(40, t - last) / 16; last = t;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.32 * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (t - t0 < 2000) requestAnimationFrame(f); else cv.remove();
  };
  requestAnimationFrame(f);
}
