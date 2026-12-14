// Camera with smooth follow, world clamping and trauma-based shake.
export class Camera {
  constructor(viewW, viewH, worldW, worldH) {
    this.x = 0; this.y = 0; this.vw = viewW; this.vh = viewH;
    this.ww = worldW; this.wh = worldH; this.trauma = 0; this.zoom = 1;
  }
  resize(vw, vh) { this.vw = vw; this.vh = vh; }
  setWorld(w, h) { this.ww = w; this.wh = h; }
  follow(tx, ty, dt) {
    const k = 1 - Math.pow(0.0001, dt);
    this.x += (tx - this.vw / 2 - this.x) * k;
    this.y += (ty - this.vh / 2 - this.y) * k;
    this.clamp();
  }
  snap(tx, ty) { this.x = tx - this.vw / 2; this.y = ty - this.vh / 2; this.clamp(); }
  clamp() {
    this.x = Math.max(0, Math.min(this.x, Math.max(0, this.ww - this.vw)));
    this.y = Math.max(0, Math.min(this.y, Math.max(0, this.wh - this.vh)));
  }
  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }
  offset() {
    if (this.trauma <= 0) return { x: 0, y: 0 };
    const t = this.trauma * this.trauma;
    return { x: (Math.random() * 2 - 1) * 8 * t, y: (Math.random() * 2 - 1) * 8 * t };
  }
  update(dt) { this.trauma = Math.max(0, this.trauma - dt * 1.6); }
}
