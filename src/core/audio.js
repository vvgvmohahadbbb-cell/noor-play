// Sound effects only. No music, no loops that sound like a melody.
// Every play is a short natural sound with a slight random pitch and gain so repeats do not sound mechanical.
export class AudioEngine {
  constructor() {
    this.ctx = null; this.buffers = new Map(); this.enabled = true;
    this.master = 0.7; this.lastPlay = new Map();
    this.loops = new Map();
  }
  init() {
    if (this.ctx) return this.ctx;
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = this.master;
    this.gain.connect(this.ctx.destination);
    return this.ctx;
  }
  async load(names, baseUrl) {
    if (!this.init()) return;
    await Promise.all(names.map(async (n) => {
      try {
        const r = await fetch(new URL(n + '.wav', baseUrl).href);
        const buf = await r.arrayBuffer();
        const audio = await this.ctx.decodeAudioData(buf);
        this.buffers.set(n, audio);
      } catch (e) { /* a missing clip must never break play */ }
    }));
  }
  play(name, { vol = 1, rate = 1, jitter = 0.06, throttleMs = 35 } = {}) {
    if (!this.enabled || !this.ctx) return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    const now = this.ctx.currentTime * 1000;
    const last = this.lastPlay.get(name) || 0;
    if (now - last < throttleMs) return;
    this.lastPlay.set(name, now);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    const g = this.ctx.createGain();
    g.gain.value = vol * (0.9 + Math.random() * 0.2);
    src.connect(g); g.connect(this.gain);
    src.start();
  }
  // Ambient beds are looping noise, mixed by environment, never a melody.
  loop(name) {
    if (!this.ctx || !this.buffers.has(name) || this.loops.has(name)) return this.loops.get(name) || null;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers.get(name);
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(g); g.connect(this.gain);
    src.start();
    const handle = { src, g };
    this.loops.set(name, handle);
    return handle;
  }
  setLoop(name, vol, fade = 0.5) {
    if (!this.enabled) { const h0 = this.loops.get(name); if (h0) h0.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); return; }
    let h = this.loops.get(name);
    if (!h && vol > 0.001) h = this.loop(name);
    if (!h) return;
    h.g.gain.setTargetAtTime(Math.max(0, Math.min(1, vol)), this.ctx.currentTime, fade);
  }
  stopLoops() {
    for (const [, h] of this.loops) { try { h.g.gain.value = 0; h.src.stop(); } catch (e) {} }
    this.loops.clear();
  }
  setMaster(v) { this.master = v; if (this.gain) this.gain.gain.value = v; }
  setEnabled(v) { this.enabled = v; }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
}
