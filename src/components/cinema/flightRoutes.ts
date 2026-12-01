// Слой «маршруты пчёл» поверх живого видео города: точки корма (деревья, клумбы),
// пчёлы летают между ними, где-то находят нектар, где-то пусто. Время от времени
// один маршрут подсвечивается: откуда, куда и сколько метров. Цикл бесконечный.

type Node = { x: number; y: number; name: string; food: boolean; pulse: number; hit: 0 | 1 | -1 };
type Bee = { from: number; to: number; t: number; speed: number; bend: number; wait: number; trail: number[] };

const SPOTS: [number, number, string, boolean][] = [
  [0.56, 0.28, "липа", true], [0.7, 0.2, "тополь", false], [0.84, 0.3, "акация", true],
  [0.62, 0.5, "карагач", false], [0.78, 0.46, "клумба", true], [0.92, 0.55, "берёза", false],
  [0.55, 0.72, "сирень", true], [0.7, 0.68, "ель", false], [0.86, 0.76, "яблоня", true],
  [0.66, 0.85, "газон", false], [0.95, 0.38, "каштан", true], [0.5, 0.45, "сосна", false],
];
const SPOTS_NARROW: [number, number][] = [
  [0.15, 0.12], [0.45, 0.08], [0.8, 0.14], [0.3, 0.25], [0.65, 0.24], [0.9, 0.3],
  [0.12, 0.36], [0.45, 0.38], [0.75, 0.42], [0.25, 0.5], [0.92, 0.06], [0.55, 0.16],
];
const METERS_PER_W = 2600;

export class FlightRoutes {
  private g: CanvasRenderingContext2D;
  private W = 0; private H = 0; private dpr = 1;
  private nodes: Node[] = [];
  private bees: Bee[] = [];
  private raf = 0; private last = 0; private t = 0; private running = false;
  private hl = -1; private hlT = 0; private nextHl = 1.5;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  onStats?: (s: { found: number; empty: number }) => void;
  private found = 0; private empty = 0;

  constructor(private cv: HTMLCanvasElement) { this.g = cv.getContext("2d")!; }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.W = r.width; this.H = r.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    const narrow = this.W < 760;
    this.nodes = SPOTS.map(([x, y, name, food], i) => {
      const [nx, ny] = narrow ? SPOTS_NARROW[i] : [x, y];
      return { x: nx * this.W, y: ny * this.H, name, food, pulse: 0, hit: 0 };
    });
    if (!this.bees.length) {
      const n = this.reduced ? 4 : narrow ? 10 : 16;
      for (let i = 0; i < n; i++) this.bees.push(this.newBee(Math.floor(Math.random() * SPOTS.length), Math.random()));
    }
    this.draw();
  }

  private newBee(from: number, t = 0): Bee {
    let to = from;
    while (to === from) to = Math.floor(Math.random() * this.nodesLen());
    return { from, to, t, speed: 0.18 + Math.random() * 0.22, bend: (Math.random() - 0.5) * 0.6, wait: 0, trail: [] };
  }
  private nodesLen() { return SPOTS.length; }

  start() { if (this.running) return; this.running = true; this.last = performance.now(); this.loop(); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }

  private loop = () => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    this.t += dt;
    this.step(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private pos(b: Bee, t: number): [number, number] {
    const a = this.nodes[b.from], c = this.nodes[b.to];
    const mx = (a.x + c.x) / 2 - (c.y - a.y) * b.bend, my = (a.y + c.y) / 2 + (c.x - a.x) * b.bend - 30;
    const u = 1 - t;
    return [u * u * a.x + 2 * u * t * mx + t * t * c.x, u * u * a.y + 2 * u * t * my + t * t * c.y];
  }

  private step(dt: number) {
    for (const n of this.nodes) n.pulse = Math.max(0, n.pulse - dt * 0.8);
    this.bees.forEach((b, i) => {
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) Object.assign(b, this.newBee(b.from)); return; }
      const len = Math.hypot(this.nodes[b.to].x - this.nodes[b.from].x, this.nodes[b.to].y - this.nodes[b.from].y) + 1;
      b.t += (b.speed * 260 / len) * dt;
      const [x, y] = this.pos(b, Math.min(1, b.t));
      b.trail.unshift(x, y); if (b.trail.length > 24) b.trail.length = 24;
      if (b.t >= 1) {
        const n = this.nodes[b.to];
        n.pulse = 1; n.hit = n.food ? 1 : -1;
        if (n.food) this.found++; else this.empty++;
        this.onStats?.({ found: this.found, empty: this.empty });
        b.from = b.to; b.t = 0; b.trail = [];
        b.wait = n.food ? 1 + Math.random() * 1.6 : 0.15; // нашла — пьёт нектар; пусто — сразу дальше
        if (i === this.hl) { this.hl = -1; this.nextHl = 2 + Math.random() * 2; }
      }
    });
    // подсветка маршрута раз в несколько секунд
    if (this.hl < 0) {
      this.nextHl -= dt;
      if (this.nextHl <= 0) {
        const cand = this.bees.map((b, i) => [b, i] as const).filter(([b]) => b.wait <= 0 && b.t < 0.25);
        if (cand.length) { this.hl = cand[Math.floor(Math.random() * cand.length)][1]; this.hlT = 0; }
      }
    } else this.hlT += dt;
  }

  private draw() {
    const { g, W, H, dpr, t } = this;
    if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.font = "600 11px ui-monospace, 'JetBrains Mono', Consolas, monospace";

    // подсвеченный маршрут: пунктир, бегущий от начала к концу
    if (this.hl >= 0) {
      const b = this.bees[this.hl];
      const a = this.nodes[b.from], c = this.nodes[b.to];
      const grow = Math.min(1, this.hlT / 0.8);
      g.save();
      g.setLineDash([6, 7]); g.lineDashOffset = -t * 30;
      g.strokeStyle = "rgba(255,214,107,.9)"; g.lineWidth = 2;
      g.shadowColor = "rgba(255,190,60,.8)"; g.shadowBlur = 10;
      g.beginPath();
      for (let k = 0; k <= 40 * grow; k++) { const [x, y] = this.pos(b, k / 40); if (k) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      g.restore();
      const m = Math.round(Math.hypot(c.x - a.x, c.y - a.y) / W * METERS_PER_W / 10) * 10;
      const [lx, ly] = this.pos(b, 0.5);
      const label = `${a.name} → ${c.name} · ${m} м`;
      const tw = g.measureText(label).width;
      g.globalAlpha = Math.min(1, this.hlT * 2);
      g.fillStyle = "rgba(10,12,14,.78)";
      roundRect(g, lx - tw / 2 - 10, ly - 34, tw + 20, 24, 12); g.fill();
      g.strokeStyle = "rgba(255,214,107,.5)"; g.lineWidth = 1; g.stroke();
      g.fillStyle = "#ffe08a"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(label, lx, ly - 22);
      g.globalAlpha = 1;
    }

    // точки корма
    for (const n of this.nodes) {
      const col = n.food ? "94,214,172" : "244,162,113";
      if (n.pulse > 0) {
        g.strokeStyle = `rgba(${n.hit > 0 ? "94,214,172" : "244,120,80"},${n.pulse})`; g.lineWidth = 2;
        g.beginPath(); g.arc(n.x, n.y, 8 + (1 - n.pulse) * 26, 0, Math.PI * 2); g.stroke();
        g.fillStyle = `rgba(255,255,255,${n.pulse})`; g.textAlign = "center"; g.textBaseline = "bottom";
        g.fillText(n.hit > 0 ? "+ нектар" : "пусто", n.x, n.y - 14 - (1 - n.pulse) * 12);
      }
      g.fillStyle = `rgba(${col},.25)`;
      g.beginPath(); g.arc(n.x, n.y, 9 + Math.sin(t * 2 + n.x) * 1.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgb(${col})`;
      g.beginPath(); g.arc(n.x, n.y, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,.75)"; g.textAlign = "left"; g.textBaseline = "middle";
      g.fillText(n.name, n.x + 12, n.y + 1);
    }

    // пчёлы: светящаяся точка со шлейфом и мерцающими крыльями
    for (const b of this.bees) {
      if (b.wait > 0) {
        const n = this.nodes[b.from];
        const a = t * 3 + b.bend * 20;
        this.bee(n.x + Math.cos(a) * 10, n.y + Math.sin(a) * 6 - 4, t + b.bend);
        continue;
      }
      const tr = b.trail;
      for (let k = 2; k < tr.length; k += 2) {
        g.strokeStyle = `rgba(255,214,107,${0.5 * (1 - k / tr.length)})`; g.lineWidth = 2;
        g.beginPath(); g.moveTo(tr[k - 2], tr[k - 1]); g.lineTo(tr[k], tr[k + 1]); g.stroke();
      }
      if (tr.length) this.bee(tr[0], tr[1], t + b.bend);
    }
  }

  private bee(x: number, y: number, t: number) {
    const g = this.g;
    g.fillStyle = "rgba(255,200,70,.35)";
    g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffc93c";
    g.beginPath(); g.ellipse(x, y, 3.6, 2.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#1a1206"; g.fillRect(x - 0.6, y - 2.4, 1.2, 4.8);
    const w = 2 + Math.abs(Math.sin(t * 70)) * 2.5;
    g.fillStyle = "rgba(255,255,255,.7)";
    g.beginPath(); g.ellipse(x - 1, y - 3, 2.2, w, -0.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(x + 1, y - 3, 2.2, w, 0.5, 0, Math.PI * 2); g.fill();
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
