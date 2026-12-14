// Reusable array-backed pool: particles and projectiles never allocate during play.
export class Pool {
  constructor(factory, reset, size = 0) {
    this.factory = factory; this.reset = reset;
    this.free = []; this.active = [];
    for (let i = 0; i < size; i++) this.free.push(factory());
  }
  spawn() {
    const o = this.free.pop() || this.factory();
    this.reset(o);
    this.active.push(o);
    return o;
  }
  release(o) { const i = this.active.indexOf(o); if (i >= 0) this.active.splice(i, 1); this.free.push(o); }
  sweep(isDead) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      if (isDead(o)) { this.active.splice(i, 1); this.free.push(o); }
    }
  }
  clear() { while (this.active.length) this.free.push(this.active.pop()); }
}
