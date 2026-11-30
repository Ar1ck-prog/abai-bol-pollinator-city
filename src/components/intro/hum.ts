// Гул пчёл, синтезированный в браузере (WebAudio): никаких аудиофайлов.
// Громкость следует за числом пчёл в кадре — осенью, когда они улетают, город затихает.
export class Hum {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  on = false;

  start() {
    if (this.ctx) { this.ctx.resume(); this.on = true; return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 420;
    filter.Q.value = 0.9;
    filter.connect(master);
    master.connect(ctx.destination);
    // несколько чуть расстроенных «крыльев»
    for (const [f, type, g] of [[196, "sawtooth", 0.35], [233, "sawtooth", 0.25], [117, "square", 0.12], [301, "triangle", 0.2]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5 + Math.random() * 6;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = f * 0.012;
      lfo.connect(lfoGain).connect(o.frequency);
      const amp = ctx.createGain();
      amp.gain.value = g;
      o.connect(amp).connect(filter);
      o.start(); lfo.start();
    }
    this.ctx = ctx;
    this.master = master;
    this.on = true;
  }

  stop() {
    this.on = false;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    setTimeout(() => { if (!this.on) this.ctx?.suspend(); }, 600);
  }

  /** 0..1 — сколько пчёл слышно */
  level(v: number) {
    if (!this.on || !this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(0.06 * Math.max(0, Math.min(1, v)), this.ctx.currentTime, 0.25);
  }

  dispose() { this.ctx?.close(); this.ctx = null; this.master = null; this.on = false; }
}
