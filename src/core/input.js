// Keyboard + touch input: virtual stick on the left, action buttons on the right.
export class Input {
  constructor(el) {
    this.el = el;
    this.move = { x: 0, y: 0 };
    this.keys = new Set();
    this.tapMove = null;      // world-space point to walk toward
    this.attackHeld = false;
    this.queue = [];          // one-shot actions: {type:'skill', n:1}
    this._bindKeys();
    this._bindTouch();
  }
  _bindKeys() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === ' ') { this.queue.push({ type: 'attack' }); e.preventDefault(); }
      if (k === '1' || k === '2' || k === '3') this.queue.push({ type: 'skill', n: Number(k) });
      if (k === 'e') this.queue.push({ type: 'interact' });
      if (k === 'escape') this.queue.push({ type: 'close' });
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }
  _bindTouch() {
    const el = this.el;
    if (!el) return;
    const state = { stickId: null, ox: 0, oy: 0 };
    const R = 56;
    const toLocal = (t) => {
      const r = el.getBoundingClientRect();
      return { x: t.clientX - r.left, y: t.clientY - r.top };
    };
    el.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        const p = toLocal(t);
        if (p.x < el.clientWidth * 0.5 && state.stickId === null) {
          state.stickId = t.identifier; state.ox = p.x; state.oy = p.y;
          this.stickOrigin = { x: p.x, y: p.y };
        }
      }
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== state.stickId) continue;
        const p = toLocal(t);
        let dx = p.x - state.ox, dy = p.y - state.oy;
        const len = Math.hypot(dx, dy);
        if (len > R) { dx = dx / len * R; dy = dy / len * R; }
        this.move.x = dx / R; this.move.y = dy / R;
        this.tapMove = null;
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === state.stickId) { state.stickId = null; this.move.x = 0; this.move.y = 0; this.stickOrigin = null; }
      }
    };
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
  }
  press(action, n) { this.queue.push({ type: action, n }); }
  setAttackHeld(v) { this.attackHeld = v; }
  readMove() {
    let x = this.move.x, y = this.move.y;
    if (this.keys.has('arrowleft') || this.keys.has('a')) x -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) x += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) y -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }
  consume() { const q = this.queue; this.queue = []; return q; }
}
