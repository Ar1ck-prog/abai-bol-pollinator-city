// Спокойная фоновая музыка, синтезированная в браузере (WebAudio): никаких аудиофайлов.
// Мягкие тёплые аккорды сменяют друг друга раз в ~8 секунд, сверху тихо мерцают ноты,
// всё проходит через тёмный фильтр и «зал» (реверберацию). Никаких резких тонов.
// Имя класса оставлено прежним, чтобы не трогать места вызова.

// Fmaj9 → Am7 → Dm9 → B♭maj7 (частоты в Гц)
const CHORDS: number[][] = [
  [87.31, 174.61, 220.0, 261.63, 329.63, 392.0],
  [110.0, 164.81, 220.0, 261.63, 329.63, 392.0],
  [73.42, 146.83, 220.0, 261.63, 349.23, 329.63],
  [116.54, 174.61, 233.08, 293.66, 349.23, 440.0],
];
const STEP = 8; // секунд на аккорд
const SPARK = [523.25, 587.33, 659.25, 783.99, 880.0]; // пентатоника для мерцающих нот

export class Hum {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private timer = 0;
  private step = 0;
  on = false;

  start() {
    if (this.ctx) { void this.ctx.resume(); this.on = true; this.loop(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1800;
    lp.Q.value = 0.3;
    // реверберация: затухающий шум как импульс зала
    const rev = ctx.createConvolver();
    rev.buffer = impulse(ctx, 4.5);
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    const dry = ctx.createGain(); dry.gain.value = 0.6;
    const bus = ctx.createGain();
    bus.connect(lp);
    lp.connect(dry).connect(master);
    lp.connect(rev).connect(wet).connect(master);
    master.connect(ctx.destination);
    this.ctx = ctx; this.master = master; this.bus = bus; this.on = true;
    this.loop();
  }

  private loop() {
    window.clearTimeout(this.timer);
    if (!this.on || !this.ctx) return;
    this.playChord(this.step++ % CHORDS.length);
    this.timer = window.setTimeout(() => this.loop(), STEP * 1000);
  }

  private playChord(i: number) {
    const ctx = this.ctx!, bus = this.bus!, t = ctx.currentTime;
    const len = STEP + 3; // аккорды плавно перекрываются
    CHORDS[i].forEach((f, k) => {
      for (const det of [-4, 4]) {
        const o = ctx.createOscillator();
        o.type = k === 0 ? "sine" : "triangle";
        o.frequency.value = f;
        o.detune.value = det;
        const g = ctx.createGain();
        const peak = (k === 0 ? 0.09 : 0.035) / (1 + k * 0.15);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 2.5);
        g.gain.setValueAtTime(peak, t + len - 3.5);
        g.gain.linearRampToValueAtTime(0, t + len);
        o.connect(g).connect(bus);
        o.start(t); o.stop(t + len + 0.1);
      }
    });
    // 2–3 тихие «капли» поверх аккорда
    const n = 2 + Math.floor(Math.random() * 2);
    for (let j = 0; j < n; j++) {
      const at = t + 1 + Math.random() * (STEP - 2);
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = SPARK[Math.floor(Math.random() * SPARK.length)];
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.025, at + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 3);
      o.connect(g).connect(bus);
      o.start(at); o.stop(at + 3.1);
    }
  }

  stop() {
    this.on = false;
    window.clearTimeout(this.timer);
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    setTimeout(() => { if (!this.on) void this.ctx?.suspend(); }, 1800);
  }

  /** 0..1 — громкость */
  level(v: number) {
    if (!this.on || !this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(0.5 * Math.max(0, Math.min(1, v)), this.ctx.currentTime, 1.2);
  }

  dispose() { window.clearTimeout(this.timer); void this.ctx?.close(); this.ctx = null; this.master = null; this.bus = null; this.on = false; }
}

function impulse(ctx: AudioContext, sec: number) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}
