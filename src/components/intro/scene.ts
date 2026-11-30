// Рисование сцены «Город пчёл»: небо и Алатау, город из OSM в 2.5D, деревья, соты корма, пчёлы.
// Чистый canvas 2D, без библиотек. Всё в одном модуле, чтобы компонент React остался тонким.
import type { IntroData } from "@/lib/intro.server";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- цвета из токенов темы

type RGB = [number, number, number];
const hex = (s: string): RGB => {
  const m = s.trim().replace("#", "");
  const v = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const n = parseInt(v.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [128, 128, 128];
};
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export interface Palette {
  dark: boolean;
  ground: RGB; surface: RGB; line: RGB; ink: RGB; muted: RGB;
  pollen: RGB; violet: RGB; hungry: RGB;
  heat: RGB[]; tree: RGB[];
}

export function readPalette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => hex(s.getPropertyValue(n) || "#888");
  const dark = s.colorScheme === "dark" || document.documentElement.dataset.theme === "dark" ||
    (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  return {
    dark,
    ground: v("--sunken"), surface: v("--surface"), line: v("--line"), ink: v("--ink"), muted: v("--muted"),
    pollen: v("--pollen"), violet: v("--violet"), hungry: v("--hungry"),
    heat: ["--heat-0", "--heat-1", "--heat-2", "--heat-3"].map(v),
    tree: ["--t0", "--t1", "--t2", "--t3"].map(v),
  };
}

// ---------- подготовка данных (один раз)

export interface Building { pts: Float32Array; cx: number; cy: number; z: number; ccw: boolean; r: number }
export interface Prepared {
  w: number; h: number;
  bld: Building[];
  trees: Float32Array; // x, y, value
  useful: number[]; // индексы деревьев с ценностью ≥ 2 — сюда летят пчёлы
  zones: { p: Float32Array; f: number[]; cx: number; cy: number; id: string }[];
  roads: { major: boolean; p: Float32Array }[];
  totalZones: number;
}

export function prepare(d: IntroData): Prepared {
  const bld: Building[] = d.b.map(([lv, ...xy]) => {
    let area = 0, cx = 0, cy = 0;
    const n = xy.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += xy[2 * i] * xy[2 * j + 1] - xy[2 * j] * xy[2 * i + 1];
      cx += xy[2 * i]; cy += xy[2 * i + 1];
    }
    const levels = Math.max(1, lv || 1);
    return { pts: new Float32Array(xy), cx: cx / n, cy: cy / n, z: levels * 1.5 * 1.7, ccw: area > 0, r: Math.sqrt(Math.abs(area) / 2) };
  });
  const trees = new Float32Array(d.t);
  const useful: number[] = [];
  for (let i = 0; i < trees.length / 3; i++) if (trees[i * 3 + 2] >= 2) useful.push(i);
  const zones = d.z.map((z) => {
    let cx = 0, cy = 0;
    for (let i = 0; i < z.p.length; i += 2) { cx += z.p[i]; cy += z.p[i + 1]; }
    return { p: new Float32Array(z.p), f: z.f, cx: cx / (z.p.length / 2), cy: cy / (z.p.length / 2), id: z.id };
  });
  const roads = d.r.map(([k, ...xy]) => ({ major: k === 1, p: new Float32Array(xy) }));
  return { w: d.w, h: d.h, bld, trees, useful, zones, roads, totalZones: zones.length };
}

// ---------- камера

export interface Cam { cx: number; cy: number; s: number; rot: number; tilt: number; ox: number; oy: number }

export function project(c: Cam, x: number, y: number, z: number, out: [number, number]) {
  const dx = x - c.cx, dy = y - c.cy;
  const cr = Math.cos(c.rot), sr = Math.sin(c.rot);
  const rx = dx * cr - dy * sr, ry = dx * sr + dy * cr;
  out[0] = c.ox + rx * c.s;
  out[1] = c.oy + ry * c.s * Math.cos(c.tilt) - z * c.s * Math.sin(c.tilt);
  return out;
}

/** Камера по прогрессу прокрутки p (0..1). */
export function cameraAt(p: number, d: Prepared, W: number, H: number): Cam {
  const fit = Math.min(W / d.w, H / d.h);
  const narrow = W < 700;
  const a = smooth(seg(p, 0.14, 0.46)); // спуск к городу
  const b = smooth(seg(p, 0.6, 0.74)); // отъезд к карте сот
  const s = lerp(fit * (narrow ? 0.9 : 0.75), fit * (narrow ? 2.3 : 1.75), a) * lerp(1, narrow ? 0.62 : 0.72, b);
  const tilt = lerp(0.05, 0.98, a) * lerp(1, 0.62, b);
  const rot = lerp(-0.32, 0.05, smooth(seg(p, 0.1, 1)));
  return { cx: d.w * 0.5, cy: d.h * 0.52, s, rot, tilt, ox: W * (narrow ? 0.5 : 0.6), oy: H * lerp(0.5, 0.56, a) };
}

// ---------- небо и горы

let ridges: Float32Array[] | null = null;
function ridgeLayers() {
  if (ridges) return ridges;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  ridges = [0.55, 0.75, 1].map((rough, layer) => {
    const N = 257;
    const h = new Float32Array(N);
    h[0] = rnd(); h[N - 1] = rnd();
    // смещение средней точки: зубчатый хребет
    for (let step = N - 1, amp = 0.9 * rough; step > 1; step >>= 1, amp *= 0.55)
      for (let i = step >> 1; i < N; i += step) h[i] = (h[i - (step >> 1)] + h[i + (step >> 1)]) / 2 + (rnd() - 0.5) * amp;
    let mn = Infinity, mx = -Infinity;
    h.forEach((v) => { mn = Math.min(mn, v); mx = Math.max(mx, v); });
    for (let i = 0; i < N; i++) h[i] = (h[i] - mn) / (mx - mn || 1);
    // дальние горы выше: Алатау встаёт стеной за городом
    for (let i = 0; i < N; i++) h[i] = 0.25 + h[i] * (layer === 0 ? 0.75 : layer === 1 ? 0.5 : 0.3);
    return h;
  });
  return ridges;
}

export function drawSky(g: CanvasRenderingContext2D, W: number, H: number, p: number, pal: Palette) {
  const day = smooth(seg(p, 0, 0.2)); // рассвет по мере прокрутки
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, css(mix([10, 18, 38], [52, 92, 150], day)));
  sky.addColorStop(0.55, css(mix([58, 44, 92], [150, 170, 200], day)));
  sky.addColorStop(0.78, css(mix([236, 150, 82], [246, 214, 150], day)));
  sky.addColorStop(1, css(mix([246, 196, 120], [250, 236, 200], day)));
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // солнце встаёт из-за гор
  const sunY = H * lerp(0.66, 0.36, smooth(seg(p, 0, 0.22)));
  const sunX = W * 0.68;
  const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.45);
  glow.addColorStop(0, css(pal.pollen, 0.55));
  glow.addColorStop(0.25, css(pal.pollen, 0.18));
  glow.addColorStop(1, css(pal.pollen, 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.fillStyle = css(mix(pal.pollen, [255, 245, 220], 0.4));
  g.beginPath(); g.arc(sunX, sunY, Math.max(18, H * 0.045), 0, Math.PI * 2); g.fill();

  // хребты Заилийского Алатау со снегом
  const rise = smooth(seg(p, 0.12, 0.4));
  const layers = ridgeLayers();
  const cols: RGB[][] = [
    [[96, 104, 150], [126, 136, 178]],
    [[60, 66, 108], [92, 104, 140]],
    [[30, 36, 62], [62, 78, 96]],
  ];
  layers.forEach((h, k) => {
    const base = H * (0.66 + k * 0.08) - rise * H * (1.05 + k * 0.25);
    const amp = H * (0.42 - k * 0.1);
    const c = mix(cols[k][0], cols[k][1], day);
    g.beginPath();
    g.moveTo(0, H * 2);
    for (let i = 0; i < h.length; i++) g.lineTo((i / (h.length - 1)) * W, base - h[i] * amp);
    g.lineTo(W, H * 2);
    g.closePath();
    g.fillStyle = css(c);
    g.fill();
    if (k === 0) {
      // снег на вершинах дальнего хребта
      g.save();
      g.clip();
      g.fillStyle = css([240, 244, 250], 0.85);
      g.beginPath();
      g.moveTo(0, base - amp);
      for (let i = 0; i < h.length; i++) g.lineTo((i / (h.length - 1)) * W, base - h[i] * amp + amp * 0.22 * (1 - h[i]) + amp * 0.08);
      g.lineTo(W, base - amp);
      g.closePath();
      g.globalAlpha = 0.85;
      g.fill();
      g.restore();
    }
  });
}

// ---------- город

let hatch: CanvasPattern | null = null;
let hatchKey = "";
function hatchPattern(g: CanvasRenderingContext2D, c: RGB) {
  const key = c.join(",");
  if (hatch && hatchKey === key) return hatch;
  const t = document.createElement("canvas");
  t.width = t.height = 8;
  const x = t.getContext("2d")!;
  x.strokeStyle = css(c, 0.9);
  x.lineWidth = 1.4;
  x.beginPath(); x.moveTo(-2, 10); x.lineTo(10, -2); x.moveTo(6, 10); x.lineTo(10, 6); x.moveTo(-2, 2); x.lineTo(2, -2); x.stroke();
  hatch = g.createPattern(t, "repeat");
  hatchKey = key;
  return hatch;
}

export const foodClass = (n: number) => (n <= 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : 3);

export interface CityState { cityA: number; extrude: number; treesA: number; zonesA: number; month: number; highlight?: string | null; planted?: Map<string, number[]> }

const tmp: [number, number] = [0, 0];

export function drawCity(g: CanvasRenderingContext2D, d: Prepared, cam: Cam, st: CityState, pal: Palette, W: number, H: number) {
  if (st.cityA <= 0.001) return;
  g.save();
  g.globalAlpha = st.cityA;

  // земля района
  const corners = [[0, 0], [d.w, 0], [d.w, d.h], [0, d.h]];
  g.beginPath();
  corners.forEach(([x, y], i) => { project(cam, x, y, 0, tmp); if (i) g.lineTo(tmp[0], tmp[1]); else g.moveTo(tmp[0], tmp[1]); });
  g.closePath();
  g.fillStyle = css(pal.ground);
  g.fill();
  g.strokeStyle = css(pal.line);
  g.lineWidth = 1;
  g.stroke();

  // соты корма за месяц (с плавным переходом между месяцами)
  if (st.zonesA > 0.001) {
    const m0 = Math.floor(st.month), fr = st.month - m0;
    const pass = (m: number, a: number) => {
      if (a <= 0.01) return;
      const mi = ((m - 1) % 12 + 12) % 12;
      for (const z of d.zones) {
        const extra = st.planted?.get(z.id);
        const n = z.f[mi] + (extra ? extra[mi] : 0);
        const k = foodClass(n);
        g.beginPath();
        for (let i = 0; i < z.p.length; i += 2) { project(cam, z.p[i], z.p[i + 1], 0, tmp); if (i) g.lineTo(tmp[0], tmp[1]); else g.moveTo(tmp[0], tmp[1]); }
        g.closePath();
        g.globalAlpha = st.cityA * st.zonesA * a * (k === 0 ? 0.6 : 0.5);
        g.fillStyle = css(pal.heat[k]);
        g.fill();
        if (k === 0) { g.fillStyle = hatchPattern(g, pal.dark ? [20, 10, 4] : [255, 255, 255])!; g.globalAlpha *= 0.5; g.fill(); }
        if (st.highlight === z.id) {
          g.globalAlpha = st.cityA;
          g.strokeStyle = css(pal.violet);
          g.lineWidth = 3;
          g.stroke();
        }
      }
    };
    pass(m0, 1 - fr);
    pass(m0 + 1, fr);
    g.globalAlpha = st.cityA;
  }

  // улицы
  for (const major of [false, true]) {
    g.beginPath();
    for (const r of d.roads) {
      if (r.major !== major) continue;
      for (let i = 0; i < r.p.length; i += 2) { project(cam, r.p[i], r.p[i + 1], 0, tmp); if (i) g.lineTo(tmp[0], tmp[1]); else g.moveTo(tmp[0], tmp[1]); }
    }
    g.strokeStyle = css(mix(pal.line, pal.muted, major ? 0.35 : 0.1), major ? 0.9 : 0.7);
    g.lineWidth = Math.max(0.6, cam.s * (major ? 7 : 3.5));
    g.lineCap = "round";
    g.lineJoin = "round";
    g.stroke();
  }

  // здания: сзади наперёд, стены и крыши
  const ex = st.extrude;
  const roof = mix(pal.surface, pal.line, pal.dark ? 0.55 : 0.18);
  const wallLit = mix(pal.line, pal.surface, pal.dark ? 0.1 : 0.35);
  const wallDark = mix(pal.line, pal.ink, pal.dark ? 0.08 : 0.28);
  const cr = Math.cos(cam.rot), sr = Math.sin(cam.rot);
  const order = d.bld.map((b, i) => [((b.cx - cam.cx) * sr + (b.cy - cam.cy) * cr), i] as [number, number]).sort((a, b) => a[0] - b[0]);
  const margin = 60;
  const a2: [number, number] = [0, 0], b2: [number, number] = [0, 0], c2: [number, number] = [0, 0], d2: [number, number] = [0, 0];
  for (const [, i] of order) {
    const b = d.bld[i];
    project(cam, b.cx, b.cy, 0, tmp);
    const rad = b.r * cam.s + b.z * cam.s;
    if (tmp[0] < -margin - rad || tmp[0] > W + margin + rad || tmp[1] < -margin - rad * 2 || tmp[1] > H + margin + rad) continue;
    const z = b.z * ex;
    const n = b.pts.length / 2;
    if (z > 0.3 && cam.tilt > 0.08) {
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        const x1 = b.pts[2 * k], y1 = b.pts[2 * k + 1], x2 = b.pts[2 * j], y2 = b.pts[2 * j + 1];
        // внешняя нормаль ребра
        let nx = y2 - y1, ny = -(x2 - x1);
        if (b.ccw) { nx = -nx; ny = -ny; }
        const nyr = nx * sr + ny * cr; // компонента «к зрителю»
        if (nyr <= 0) continue;
        const len = Math.hypot(nx, ny) || 1;
        const light = (nx * 0.6 - ny * 0.8) / len; // солнце с юго-востока
        project(cam, x1, y1, 0, a2); project(cam, x2, y2, 0, b2); project(cam, x2, y2, z, c2); project(cam, x1, y1, z, d2);
        g.beginPath(); g.moveTo(a2[0], a2[1]); g.lineTo(b2[0], b2[1]); g.lineTo(c2[0], c2[1]); g.lineTo(d2[0], d2[1]); g.closePath();
        g.fillStyle = css(mix(wallDark, wallLit, clamp(0.5 + light * 0.5)));
        g.fill();
      }
    }
    g.beginPath();
    for (let k = 0; k < n; k++) { project(cam, b.pts[2 * k], b.pts[2 * k + 1], z, tmp); if (k) g.lineTo(tmp[0], tmp[1]); else g.moveTo(tmp[0], tmp[1]); }
    g.closePath();
    g.fillStyle = css(mix(roof, pal.surface, clamp(b.z / 40) * 0.5));
    g.fill();
  }

  // деревья: кроны по ценности для пчёл
  if (st.treesA > 0.001) {
    const r = Math.max(1.1, cam.s * 2.6);
    for (let v = 0; v < 4; v++) {
      g.beginPath();
      for (let i = 0; i < d.trees.length; i += 3) {
        if (d.trees[i + 2] !== v) continue;
        project(cam, d.trees[i], d.trees[i + 1], 5 * ex, tmp);
        if (tmp[0] < -10 || tmp[0] > W + 10 || tmp[1] < -10 || tmp[1] > H + 10) continue;
        g.moveTo(tmp[0] + r, tmp[1]);
        g.arc(tmp[0], tmp[1], r * (v >= 2 ? 1.15 : 1), 0, Math.PI * 2);
      }
      g.globalAlpha = st.cityA * st.treesA * (v >= 2 ? 1 : 0.8);
      g.fillStyle = css(pal.tree[v]);
      g.fill();
    }
  }
  g.restore();
}

// ---------- пчёлы

export interface Bee { x: number; y: number; vx: number; vy: number; tx: number; ty: number; tree: number; wait: number; ph: number; leave: number; trail: Float32Array; th: number }

export function makeBees(n: number, W: number, H: number): Bee[] {
  return Array.from({ length: n }, (_, i) => ({
    x: Math.random() * W, y: H * (0.2 + Math.random() * 0.5), vx: 0, vy: 0, tx: W / 2, ty: H / 2,
    tree: -1, wait: 0, ph: Math.random() * 6.28, leave: i / n, trail: new Float32Array(12), th: 0,
  }));
}

export interface BeeMode {
  /** 0 — рой у заголовка, 1 — летают по деревьям */
  city: number;
  /** доля пчёл, которым есть что есть (остальные улетают вверх) */
  fed: number;
  focus: [number, number];
  pointer: [number, number] | null;
  treeXY: (i: number, out: [number, number]) => [number, number];
  useful: number[];
}

export function stepBees(bees: Bee[], m: BeeMode, dt: number, t: number, W: number, H: number) {
  for (const b of bees) {
    const leaving = m.city > 0.5 && b.leave > m.fed;
    if (leaving) {
      b.tx = b.x + Math.sin(b.ph + t) * 40; b.ty = -80;
    } else if (m.city < 0.5) {
      // рой: орбита вокруг точки фокуса, тянется к курсору
      const a = t * 0.9 + b.ph * 3, rad = 70 + 90 * ((b.ph * 7) % 1);
      const fx = m.pointer ? lerp(m.focus[0], m.pointer[0], 0.6) : m.focus[0];
      const fy = m.pointer ? lerp(m.focus[1], m.pointer[1], 0.6) : m.focus[1];
      b.tx = fx + Math.cos(a) * rad * 1.6; b.ty = fy + Math.sin(a * 1.3) * rad * 0.7;
    } else {
      // полёт к цветущему дереву → пауза «на цветке» → следующее дерево
      if (b.tree < 0 && m.useful.length) { b.tree = m.useful[(Math.random() * m.useful.length) | 0]; b.th = 0; }
      if (b.tree >= 0) {
        m.treeXY(b.tree, tmp); b.tx = tmp[0]; b.ty = tmp[1] - 3;
        if (b.th === 0 && Math.hypot(b.x - b.tx, b.y - b.ty) < 8) { b.th = 1; b.wait = 0.6 + Math.random() * 1.6; }
        if (b.th === 1) {
          b.tx += Math.cos(t * 9 + b.ph) * 4; b.ty += Math.sin(t * 11 + b.ph) * 3;
          b.wait -= dt;
          if (b.wait <= 0) b.tree = -1;
        }
      }
    }
    const k = leaving ? 2.2 : m.city < 0.5 ? 3.2 : 4.5;
    b.vx += ((b.tx - b.x) * k - b.vx * 2.4) * dt + Math.sin(t * 7 + b.ph * 5) * 26 * dt;
    b.vy += ((b.ty - b.y) * k - b.vy * 2.4) * dt + Math.cos(t * 6 + b.ph * 4) * 26 * dt;
    const sp = Math.hypot(b.vx, b.vy), max = 420;
    if (sp > max) { b.vx *= max / sp; b.vy *= max / sp; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    // короткий след
    b.trail.copyWithin(2, 0, 10); b.trail[0] = b.x; b.trail[1] = b.y;
    if (b.y < -60 && leaving) { b.y = -60; }
  }
}

export function drawBees(g: CanvasRenderingContext2D, bees: Bee[], t: number, pal: Palette, scale: number) {
  g.lineCap = "round";
  for (const b of bees) {
    if (b.y < -40) continue;
    g.strokeStyle = css(pal.pollen, 0.22);
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(b.trail[0], b.trail[1]);
    for (let i = 2; i < 12; i += 2) if (b.trail[i] || b.trail[i + 1]) g.lineTo(b.trail[i], b.trail[i + 1]);
    g.stroke();
    const ang = Math.atan2(b.vy, b.vx);
    g.save();
    g.translate(b.x, b.y);
    g.rotate(ang);
    g.scale(scale, scale);
    const flap = Math.sin(t * 60 + b.ph * 10);
    g.fillStyle = "rgba(255,255,255,.75)";
    g.beginPath(); g.ellipse(-0.5, -2.6, 2.4, 1.3 + flap * 0.5, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(-0.5, 2.6, 2.4, 1.3 - flap * 0.5, 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = css(pal.pollen);
    g.beginPath(); g.ellipse(0, 0, 3.6, 2.3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(25,20,10,.85)";
    g.fillRect(-1.2, -2.2, 1, 4.4); g.fillRect(1, -2.1, 0.9, 4.2);
    g.restore();
  }
}
