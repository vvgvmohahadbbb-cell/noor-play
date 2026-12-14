// Fixed-timestep game loop with accumulator, clamped frame delta and interpolated rendering.
export class Loop {
  constructor({ update, render, step = 1 / 60, maxSteps = 5 }) {
    this.update = update; this.render = render;
    this.step = step; this.maxSteps = maxSteps;
    this.acc = 0; this.last = 0; this.running = false;
    this.fps = 0; this._frames = 0; this._fpsTime = 0;
    this._tick = this._tick.bind(this);
  }
  start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame(this._tick); }
  stop() { this.running = false; }
  _tick(now) {
    if (!this.running) return;
    let delta = (now - this.last) / 1000;
    this.last = now;
    if (delta > 0.25) delta = 0.25; // tab was hidden or a long GC pause: never simulate a jump
    this.acc += delta;
    let steps = 0;
    while (this.acc >= this.step && steps < this.maxSteps) {
      this.update(this.step);
      this.acc -= this.step;
      steps++;
    }
    if (steps === this.maxSteps) this.acc = 0; // drop the backlog instead of spiralling
    this.render(this.acc / this.step);
    this._frames++;
    this._fpsTime += delta;
    if (this._fpsTime >= 0.5) { this.fps = Math.round(this._frames / this._fpsTime); this._frames = 0; this._fpsTime = 0; }
    requestAnimationFrame(this._tick);
  }
}
