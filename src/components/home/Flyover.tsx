"use client";

// Облёт дрона над парком 28 панфиловцев (canvas).
// Баг прототипа: маска облёта переписывалась через innerHTML каждый кадр, пчёлы двигались через setAttribute.
// Здесь: два заранее отрисованных слоя (подложка и слой анализа) в offscreen-canvas,
// каждый кадр только drawImage с обрезкой + пчёлы. Пауза вне экрана и на скрытой вкладке.
import { useEffect, useRef, useState } from "react";
import type { HeroData } from "@/lib/data.server";

const ROWS = 4, ROWT = 2100;
type Bee = { x: number; y: number; vx: number; vy: number; tx: number; ty: number; mode: "tree" | "probe" | "back"; ph: number; wait: number; ang: number; trail: [number, number][] };

function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return {
    ground: v("--sunken"), surface: v("--surface"), line: v("--line"), ink: v("--ink"), violet: v("--violet"), violetSoft: v("--violet-soft"),
    pollen: v("--pollen"), hungry: v("--hungry"), heat: [v("--heat-0"), v("--heat-1"), v("--heat-2"), v("--heat-3")], t: [v("--t0"), v("--t1"), v("--t2"), v("--t3")],
    dark: css.colorScheme === "dark" || document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches),
  };
}

export function Flyover({ park }: { park: string }) {
  const [data, setData] = useState<HeroData | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/data/hero.json").then((r) => r.json()).then((d: HeroData) => alive && setData(d)).catch(() => {});
    return () => { alive = false; };
  }, []);
  const ref = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!data) return;
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { w: W, h: H } = data;
    const RH = H / ROWS;
    let base: HTMLCanvasElement, layer: HTMLCanvasElement, dpr = 1, scale = 1;
    let T = tokens();

    const paths = { parks: new Path2D(data.parks), roads: new Path2D(data.roads), bld: new Path2D(data.bld) };
    const mk = () => { const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; const g = c.getContext("2d")!; g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); return [c, g] as const; };
    const paint = () => {
      T = tokens();
      const rect = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(rect.width * dpr);
      cv.height = Math.round(rect.height * dpr);
      scale = rect.width / W;
      // подложка: приглушённый город
      const [b, g] = mk();
      g.fillStyle = T.ground; g.fillRect(0, 0, W, H);
      g.fillStyle = T.line; g.fill(paths.parks);
      g.strokeStyle = T.surface; g.lineWidth = 6; g.lineCap = "round"; g.stroke(paths.roads);
      g.globalAlpha = 0.7; g.fillStyle = T.dark ? "#2b3933" : "#d3ccbd"; g.fill(paths.bld); g.globalAlpha = 1;
      base = b;
      // слой анализа: корм по ячейкам в августе, деревья по ценности, точки рекомендаций
      const [l, q] = mk();
      q.fillStyle = T.ground; q.fillRect(0, 0, W, H);
      q.fillStyle = T.dark ? "#1f3d2b" : "#c9dfb8"; q.fill(paths.parks);
      const alpha = [0.42, 0.4, 0.38, 0.5];
      for (const [x, y, k] of data.cells) { q.globalAlpha = alpha[k]; q.fillStyle = T.heat[k]; q.fillRect(x, y, data.cell, data.cell); }
      q.globalAlpha = 1;
      q.strokeStyle = T.surface; q.lineWidth = 6; q.stroke(paths.roads);
      q.fillStyle = T.dark ? "#2b3933" : "#d3ccbd"; q.fill(paths.bld);
      for (const [x, y, v] of data.trees) { q.fillStyle = T.t[v]; q.beginPath(); q.arc(x, y, v >= 2 ? 3.6 : 2.8, 0, 6.283); q.fill(); }
      for (const [x, y] of data.recs) { q.fillStyle = T.violetSoft; q.strokeStyle = T.violet; q.lineWidth = 2.5; q.beginPath(); q.arc(x, y, 13, 0, 6.283); q.fill(); q.stroke(); }
      layer = l;
    };
    paint();

    // пчёлы: летают между полезными деревьями, над голодными ячейками разворачиваются
    const rnd = rng(20261130);
    const flowers = data.trees.filter((t) => t[2] >= 2);
    const empties = data.cells.filter((c) => c[2] === 0 && c[0] > 0 && c[1] > 0 && c[0] < W && c[1] < H);
    const bees: Bee[] = flowers.length ? Array.from({ length: 5 }, () => {
      const f = flowers[Math.floor(rnd() * flowers.length)];
      return { x: f[0], y: f[1], vx: 0, vy: 0, tx: f[0], ty: f[1], mode: "tree", ph: rnd() * 6, wait: 0.3 + rnd() * 1.5, ang: 0, trail: [] };
    }) : [];
    const nearestFlower = (x: number, y: number) => { let b = flowers[0], bd = 1e9; for (const f of flowers) { const d = Math.hypot(f[0] - x, f[1] - y); if (d > 20 && d < bd) { bd = d; b = f; } } return b; };
    const pickNext = (b: Bee) => {
      if (empties.length && rnd() < 0.32) { const c = empties[Math.floor(rnd() * empties.length)]; b.mode = "probe"; b.tx = c[0] + data.cell / 2; b.ty = c[1] + data.cell / 2; return; }
      const near = flowers.filter((f) => { const d = Math.hypot(f[0] - b.x, f[1] - b.y); return d > 25 && d < 170; });
      const f = near.length ? near[Math.floor(rnd() * near.length)] : flowers[Math.floor(rnd() * flowers.length)];
      b.mode = "tree"; b.tx = f[0]; b.ty = f[1];
    };
    const stepBees = (dt: number) => {
      for (const b of bees) {
        if (b.wait > 0) { b.wait -= dt; b.ph += dt * 8; if (b.trail.length) b.trail.shift(); continue; }
        const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
        if (b.mode === "probe" && d < 46) { b.mode = "back"; const f = nearestFlower(b.x, b.y); b.tx = f[0]; b.ty = f[1]; }
        else if (d < 4) { if (b.mode !== "probe") b.wait = 0.6 + rnd() * 1.3; pickNext(b); }
        const sp = b.mode === "back" ? 90 : 58, ux = dx / (d || 1), uy = dy / (d || 1);
        b.ph += dt * 6;
        const wob = Math.sin(b.ph) * 0.6, k = Math.min(1, dt * 3);
        b.vx += ((ux - uy * wob) * sp - b.vx) * k; b.vy += ((uy + ux * wob) * sp - b.vy) * k;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (Math.hypot(b.vx, b.vy) > 1) b.ang = Math.atan2(b.vy, b.vx);
        b.trail.push([b.x, b.y]); if (b.trail.length > 24) b.trail.shift();
      }
    };
    const drawBee = (b: Bee, t: number) => {
      const wob = b.wait > 0 ? [Math.sin(b.ph) * 1.6, Math.cos(b.ph * 1.3) * 1.6] : [0, 0];
      ctx.save();
      ctx.translate(b.x + wob[0], b.y + wob[1]); ctx.rotate(b.ang);
      const flap = 0.3 + 0.7 * Math.abs(Math.sin(t / 40));
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath(); ctx.ellipse(-1, -4.6, 4.2, 2.7 * flap, 0, 0, 6.283); ctx.ellipse(-1, 4.6, 4.2, 2.7 * flap, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#F2C230"; ctx.strokeStyle = "#2A2A2A"; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.ellipse(0, 0, 5.8, 3.8, 0, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-1.7, -3.6); ctx.lineTo(-1.7, 3.6); ctx.moveTo(1.7, -3.6); ctx.lineTo(1.7, 3.6); ctx.stroke();
      ctx.fillStyle = "#2A2A2A"; ctx.beginPath(); ctx.arc(5.9, 0, 2.1, 0, 6.283); ctx.fill();
      ctx.restore();
    };
    const drawDrone = (x: number, y: number, t: number) => {
      ctx.save(); ctx.translate(x, y);
      ctx.globalAlpha = 0.13; ctx.fillStyle = T.violet; ctx.fillRect(-22, -RH / 2, 44, RH); ctx.globalAlpha = 1;
      ctx.setLineDash([5, 4]); ctx.strokeStyle = T.violet; ctx.lineWidth = 1.5; ctx.strokeRect(-22, -RH / 2, 44, RH); ctx.setLineDash([]);
      ctx.strokeStyle = T.ink; ctx.lineWidth = 3.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-15, -15); ctx.lineTo(15, 15); ctx.moveTo(15, -15); ctx.lineTo(-15, 15); ctx.stroke();
      for (const [a, b] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) {
        ctx.fillStyle = T.surface; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(a, b, 8.5, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(a, b); ctx.rotate(t / 40); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = T.pollen; ctx.strokeStyle = T.ink; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-8, -8, 16, 16, 4); ctx.fill(); ctx.stroke();
      ctx.restore();
    };

    const total = data.trees.length;
    const rows = Array.from({ length: ROWS }, (_, r) => data.trees.filter((q) => q[1] >= r * RH && q[1] < (r + 1) * RH));
    let lastHud = 0;
    const hud = (t: number, final: boolean) => {
      if (!hudRef.current || (!final && t - lastHud < 120)) return;
      lastHud = t;
      if (final) {
        const u = data.trees.filter((q) => q[2] >= 2).length;
        hudRef.current.textContent = `Облёт 100% · ${total} деревьев · полезных ${Math.round((u / Math.max(1, total)) * 100)}%`;
        return;
      }
      const row = Math.floor(t / ROWT), p = (t % ROWT) / ROWT, rev = row % 2 === 1, dx = rev ? W - p * W : p * W;
      let n = 0, u = 0;
      for (let r = 0; r < row; r++) { n += rows[r].length; u += rows[r].filter((q) => q[2] >= 2).length; }
      for (const q of rows[row] ?? []) if (rev ? q[0] >= dx : q[0] <= dx) { n++; if (q[2] >= 2) u++; }
      hudRef.current.textContent = `Облёт ${Math.round(((row + p) / ROWS) * 100)}% · ${n} деревьев · полезных ${n ? Math.round((u / n) * 100) : 0}%`;
    };

    const frame = (flight: number, now: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, 0, 0);
      const s = scale * dpr;
      const tot = ROWS * ROWT;
      if (flight >= tot) {
        ctx.drawImage(layer, 0, 0);
      } else {
        const row = Math.floor(flight / ROWT), p = (flight % ROWT) / ROWT, rev = row % 2 === 1;
        const dx = rev ? W - p * W : p * W;
        // открытая часть: готовые ряды + текущий ряд до дрона (обрезка через drawImage, без масок в DOM)
        if (row > 0) ctx.drawImage(layer, 0, 0, layer.width, row * RH * s, 0, 0, layer.width, row * RH * s);
        const sx = rev ? dx * s : 0, sw = rev ? (W - dx) * s : dx * s;
        if (sw > 0) ctx.drawImage(layer, sx, row * RH * s, sw, RH * s, sx, row * RH * s, sw, RH * s);
      }
      ctx.setTransform(s, 0, 0, s, 0, 0);
      // следы пчёл
      ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]); ctx.lineCap = "round";
      for (const b of bees) {
        if (b.trail.length < 2) continue;
        ctx.strokeStyle = b.mode === "back" ? T.hungry : T.pollen; ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.moveTo(b.trail[0][0], b.trail[0][1]); for (const [x, y] of b.trail) ctx.lineTo(x, y); ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      for (const b of bees) drawBee(b, now);
      if (flight < tot) {
        const row = Math.floor(flight / ROWT), p = (flight % ROWT) / ROWT, rev = row % 2 === 1;
        drawDrone(rev ? W - p * W : p * W, row * RH + RH / 2, now);
      }
    };

    if (reduce) {
      for (let i = 0; i < 200; i++) stepBees(0.03);
      frame(ROWS * ROWT, 0); hud(0, true);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- без анимации облёт сразу показан целиком
      setDone(true);
      return;
    }

    let raf = 0, visible = false, last = 0, flight = 0, finished = false;
    const loop = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!finished) {
        flight += dt * 1000;
        if (flight >= ROWS * ROWT) { finished = true; hud(now, true); setDone(true); } else hud(flight, false);
      }
      stepBees(dt);
      frame(flight, now);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0.05 });
    io.observe(cv);
    const onVis = () => start();
    document.addEventListener("visibilitychange", onVis);
    const ro = new ResizeObserver(() => { paint(); if (!raf) frame(flight, performance.now()); });
    ro.observe(cv);
    const onTheme = () => { paint(); if (!raf) frame(flight, performance.now()); };
    window.addEventListener("pc-theme", onTheme);
    frame(0, 0);
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pc-theme", onTheme); };
  }, [data, run]);

  return (
    <figure className="relative m-0 overflow-hidden rounded-xl border border-line bg-surface shadow-float">
      <canvas ref={ref} className="block aspect-[7/5] w-full" role="img" aria-label={`Дрон облетает ${park}: за ним проявляется слой анализа, пчёлы летают к полезным деревьям и разворачиваются над голодными зонами`} />
      <button type="button" disabled={!done} onClick={() => { setDone(false); setRun((r) => r + 1); }}
        className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink enabled:hover:border-ink disabled:cursor-default">
        <i className={`size-2 rounded-full ${done ? "bg-fed" : "animate-pulse bg-hungry"}`} aria-hidden />
        {done ? "Повторить облёт" : "Демо-облёт"}
      </button>
      <figcaption className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-muted">
        <span>{park}: корм для пчёл в августе</span>
        <span ref={hudRef} className="font-mono tabular" aria-hidden />
      </figcaption>
    </figure>
  );
}
