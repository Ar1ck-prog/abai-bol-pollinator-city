// Пчела, летящая над живым видео города. Рисуется на canvas поверх <video>:
// тело заранее в спрайте (пушок, полоски, корзинки с пыльцой), крылья — каждый кадр
// с «размытием движения». Траектория задаётся прокруткой, плюс живое зависание.

type Pt = [number, number];

function catmull(pts: Pt[], t: number): Pt {
  const n = pts.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(f), u = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  const c = (a: number, b: number, cc: number, d: number) =>
    0.5 * (2 * b + (-a + cc) * u + (2 * a - 5 * b + 4 * cc - d) * u * u + (-a + 3 * b - 3 * cc + d) * u * u * u);
  return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
}

/** Спрайт тела пчелы, смотрит вправо (+x). Размер S×S, центр — грудь. */
function makeBody(S: number) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!;
  const u = S / 100; // единица: 100 = ширина спрайта
  g.translate(S / 2, S / 2);
  g.lineCap = "round";

  // лапки (под телом)
  g.strokeStyle = "#1c130b";
  g.lineWidth = 1.6 * u;
  for (const [x, a, l] of [[-4, 0.9, 16], [2, 1.25, 15], [8, 1.7, 14], [-4, -0.9, 16], [2, -1.25, 15], [8, -1.7, 14]] as const) {
    g.beginPath();
    g.moveTo(x * u, 0);
    const kx = x * u + Math.cos(Math.PI / 2 + a * 0.4) * l * 0.55 * u, ky = Math.sign(a) * l * 0.6 * u;
    g.quadraticCurveTo(kx - 6 * u, ky, kx - 10 * u, ky * 1.35);
    g.stroke();
  }
  // корзинки с пыльцой на задних лапках
  for (const s of [1, -1]) {
    const grd = g.createRadialGradient(-14 * u, s * 16 * u, 0, -14 * u, s * 16 * u, 5 * u);
    grd.addColorStop(0, "#ffe27a"); grd.addColorStop(0.7, "#f0a91b"); grd.addColorStop(1, "#b86b00");
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(-14 * u, s * 16 * u, 5 * u, 3.6 * u, 0.3 * s, 0, Math.PI * 2); g.fill();
  }

  // брюшко
  g.save();
  g.beginPath();
  g.ellipse(-20 * u, 0, 24 * u, 15 * u, 0, 0, Math.PI * 2);
  const ab = g.createRadialGradient(-16 * u, -6 * u, 2 * u, -20 * u, 0, 26 * u);
  ab.addColorStop(0, "#ffd65c"); ab.addColorStop(0.55, "#e09a12"); ab.addColorStop(1, "#7a4300");
  g.fillStyle = ab;
  g.fill();
  g.clip();
  g.fillStyle = "rgba(24,14,6,.92)";
  for (const x of [-38, -28, -18]) { g.beginPath(); g.ellipse(x * u, 0, 3.6 * u, 17 * u, 0, 0, Math.PI * 2); g.fill(); }
  // блик
  const hl = g.createLinearGradient(0, -15 * u, 0, 15 * u);
  hl.addColorStop(0, "rgba(255,255,255,.35)"); hl.addColorStop(0.35, "rgba(255,255,255,0)"); hl.addColorStop(1, "rgba(0,0,0,.25)");
  g.fillStyle = hl;
  g.fillRect(-46 * u, -16 * u, 54 * u, 32 * u);
  g.restore();
  // жало
  g.fillStyle = "#24170c";
  g.beginPath(); g.moveTo(-44 * u, -1.5 * u); g.lineTo(-50 * u, 0); g.lineTo(-44 * u, 1.5 * u); g.fill();

  // грудь — пушистая
  const th = g.createRadialGradient(2 * u, -3 * u, 1 * u, 2 * u, 0, 13 * u);
  th.addColorStop(0, "#c98a2e"); th.addColorStop(0.6, "#7d4f1a"); th.addColorStop(1, "#3a230c");
  g.fillStyle = th;
  g.beginPath(); g.arc(2 * u, 0, 12 * u, 0, Math.PI * 2); g.fill();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.lineWidth = 0.7 * u;
  for (let i = 0; i < 220; i++) {
    const a = rnd() * Math.PI * 2, r = (9 + rnd() * 5) * u;
    const x = 2 * u + Math.cos(a) * r * 0.85, y = Math.sin(a) * r * 0.85;
    g.strokeStyle = rnd() < 0.5 ? "rgba(240,190,90,.75)" : "rgba(120,72,20,.8)";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 3 * u, y + Math.sin(a) * 3 * u); g.stroke();
  }
  // пушок по краю брюшка
  for (let i = 0; i < 140; i++) {
    const a = rnd() * Math.PI * 2;
    const x = -20 * u + Math.cos(a) * 24 * u, y = Math.sin(a) * 15 * u;
    g.strokeStyle = "rgba(255,214,120,.35)";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 2.2 * u, y + Math.sin(a) * 2.2 * u); g.stroke();
  }

  // голова
  const hd = g.createRadialGradient(17 * u, -2 * u, 1 * u, 18 * u, 0, 9 * u);
  hd.addColorStop(0, "#4a3418"); hd.addColorStop(1, "#140c05");
  g.fillStyle = hd;
  g.beginPath(); g.ellipse(18 * u, 0, 8 * u, 9 * u, 0, 0, Math.PI * 2); g.fill();
  // глаза
  for (const s of [1, -1]) {
    g.fillStyle = "#0b0704";
    g.beginPath(); g.ellipse(19 * u, s * 5.5 * u, 4.5 * u, 3.4 * u, 0.4 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,.55)";
    g.beginPath(); g.arc(20 * u, s * 6 * u - 1.2 * u, 1.1 * u, 0, Math.PI * 2); g.fill();
  }
  // усики
  g.strokeStyle = "#1a1108"; g.lineWidth = 1.3 * u;
  for (const s of [1, -1]) {
    g.beginPath(); g.moveTo(24 * u, s * 3 * u);
    g.quadraticCurveTo(32 * u, s * 6 * u, 36 * u, s * 15 * u); g.stroke();
  }
  return cv;
}

export class BeeFlight {
  private g: CanvasRenderingContext2D;
  private body: HTMLCanvasElement | null = null;
  private W = 0; private H = 0; private dpr = 1;
  private raf = 0; private last = 0; private t = 0;
  private alive = true; private running = false;
  private p = 0;
  private x = -200; private y = 0; private vx = 0; private vy = 0; private ang = 0;
  private trail: { x: number; y: number; life: number; r: number }[] = [];
  private far: { x: number; y: number; ph: number; s: number }[] = [];
  private reduced: boolean;

  constructor(private cv: HTMLCanvasElement, private paths: { wide: Pt[]; narrow: Pt[] }) {
    this.g = cv.getContext("2d")!;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (let i = 0; i < 14; i++) this.far.push({ x: Math.random(), y: 0.15 + Math.random() * 0.6, ph: Math.random() * 10, s: 0.6 + Math.random() * 0.8 });
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    const size = this.size();
    this.body = makeBody(Math.round(size * 1.3 * this.dpr));
    this.draw();
  }

  private size() { return Math.max(70, Math.min(150, Math.min(this.W, this.H) * 0.2)); }

  setProgress(p: number) { this.p = p; if (!this.running) this.draw(); }

  start() { if (this.running || !this.alive) return; this.running = true; this.last = performance.now(); this.loop(); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.raf = 0; }
  dispose() { this.alive = false; this.stop(); }

  private loop = () => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.t += dt;
    this.step(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private target(): Pt {
    const pts = this.W < 700 ? this.paths.narrow : this.paths.wide;
    const [nx, ny] = catmull(pts, this.p);
    const t = this.t;
    // живое зависание: медленная «восьмёрка» + мелкая дрожь
    const hx = Math.sin(t * 1.3) * 18 + Math.sin(t * 7.1) * 2.5;
    const hy = Math.sin(t * 2.1) * 12 + Math.cos(t * 9.3) * 2;
    return [nx * this.W + hx, ny * this.H + hy];
  }

  private step(dt: number) {
    const [tx, ty] = this.target();
    if (this.x < -150) { this.x = tx; this.y = ty; }
    const k = 7, d = 4.2;
    this.vx += ((tx - this.x) * k - this.vx * d) * dt;
    this.vy += ((ty - this.y) * k - this.vy * d) * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const sp = Math.hypot(this.vx, this.vy);
    // нос по направлению полёта, но при зависании — почти горизонтально
    const want = sp > 25 ? Math.atan2(this.vy, this.vx) : (this.vx >= 0 ? 0 : Math.PI);
    let da = want - this.ang;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    this.ang += da * Math.min(1, dt * 5);
    // шлейф пыльцы
    if (!this.reduced && Math.random() < 0.6) {
      const back = this.size() * 0.38;
      this.trail.push({ x: this.x - Math.cos(this.ang) * back + (Math.random() - 0.5) * 8, y: this.y - Math.sin(this.ang) * back + (Math.random() - 0.5) * 8, life: 1, r: 1 + Math.random() * 2.2 });
    }
    for (const q of this.trail) { q.life -= dt * 0.7; q.y += dt * 10; }
    this.trail = this.trail.filter((q) => q.life > 0);
  }

  private draw() {
    const { g, W, H, dpr, t } = this;
    if (!W || !this.body) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (this.x < -150) { const [tx, ty] = this.target(); this.x = tx; this.y = ty; }

    // далёкие пчёлы над городом — точки с мерцающими крыльями
    for (const f of this.far) {
      const fx = ((f.x + t * 0.01 * f.s + Math.sin(t * 0.7 + f.ph) * 0.02) % 1.1) * W;
      const fy = (f.y + Math.sin(t * 1.1 + f.ph) * 0.02) * H;
      g.fillStyle = "rgba(30,20,8,.75)";
      g.beginPath(); g.ellipse(fx, fy, 2.4 * f.s, 1.6 * f.s, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,.45)";
      const w = Math.abs(Math.sin(t * 60 + f.ph)) * 2.4 * f.s;
      g.beginPath(); g.ellipse(fx, fy - 1.5 * f.s, 2 * f.s, w, 0, 0, Math.PI * 2); g.fill();
    }

    // пыльца
    for (const q of this.trail) {
      g.fillStyle = `rgba(255,214,107,${q.life * 0.8})`;
      g.shadowColor = "rgba(255,190,60,.9)"; g.shadowBlur = 8;
      g.beginPath(); g.arc(q.x, q.y, q.r * q.life + 0.4, 0, Math.PI * 2); g.fill();
    }
    g.shadowBlur = 0;

    const S = this.size();
    // мягкая тень на «земле»
    g.fillStyle = "rgba(0,0,0,.22)";
    g.beginPath(); g.ellipse(this.x - 10, this.y + S * 0.75, S * 0.35, S * 0.07, 0, 0, Math.PI * 2); g.fill();

    g.save();
    g.translate(this.x, this.y);
    const flip = Math.cos(this.ang) < 0;
    g.rotate(flip ? this.ang - Math.PI : this.ang);
    if (flip) g.scale(-1, 1);
    // крен по вертикальной скорости
    g.rotate(Math.max(-0.35, Math.min(0.35, this.vy * 0.0015)) * (flip ? -1 : 1) * 0);

    const B = S * 1.3;
    // дальнее крыло (за телом)
    this.wings(g, S, t, -1);
    g.drawImage(this.body, -B / 2, -B / 2, B, B);
    // ближнее крыло (над телом)
    this.wings(g, S, t, 1);
    g.restore();
  }

  /** Крылья с размытием: несколько полупрозрачных копий в разных фазах взмаха. */
  private wings(g: CanvasRenderingContext2D, S: number, t: number, side: 1 | -1) {
    const u = S / 100 * 1.3;
    const base = this.reduced ? 0.6 : t * 38;
    const ghosts = this.reduced ? 1 : 4;
    for (let k = 0; k < ghosts; k++) {
      const ph = Math.sin(base + k * 0.45);
      const a = -0.9 + ph * 0.75; // угол взмаха
      g.save();
      g.translate(4 * u, side * 2 * u);
      g.scale(1, side);
      g.rotate(a);
      const alpha = (side > 0 ? 0.34 : 0.22) * (k === 0 ? 1 : 0.55);
      const grd = g.createLinearGradient(0, 0, 0, -34 * u);
      grd.addColorStop(0, `rgba(255,255,255,${alpha + 0.15})`);
      grd.addColorStop(0.6, `rgba(200,230,255,${alpha})`);
      grd.addColorStop(1, `rgba(255,220,240,${alpha * 0.6})`);
      g.fillStyle = grd;
      g.beginPath(); g.ellipse(-4 * u, -18 * u, 9 * u, 19 * u, -0.25, 0, Math.PI * 2); g.fill();
      if (k === 0) {
        g.strokeStyle = `rgba(40,30,20,${alpha * 0.9})`; g.lineWidth = 0.6 * u;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-4 * u, -18 * u, -6 * u, -34 * u); g.stroke();
      }
      g.fillStyle = `rgba(255,255,255,${alpha * 0.8})`;
      g.beginPath(); g.ellipse(-10 * u, -9 * u, 5 * u, 10 * u, -0.6, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
}
