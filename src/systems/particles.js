import { Pool } from '../core/pool.js';

export function createParticles(max = 260) {
  const pool = new Pool(
    () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', gravity: 0, kind: 'dot' }),
    (p) => { p.x = 0; p.y = 0; p.vx = 0; p.vy = 0; p.life = 0; p.maxLife = 1; p.size = 2; p.color = '#fff'; p.gravity = 0; p.kind = 'dot'; },
    max
  );
  const floats = [];
  const slashes = [];
  return {
    pool, floats, slashes,
    burst(x, y, n, color, opts = {}) {
      for (let i = 0; i < n; i++) {
        const p = pool.spawn();
        const a = Math.random() * Math.PI * 2;
        const sp = (opts.speed || 60) * (0.4 + Math.random());
        p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 20;
        p.life = p.maxLife = (opts.life || 0.5) * (0.6 + Math.random() * 0.7);
        p.size = (opts.size || 3) * (0.6 + Math.random());
        p.color = color; p.gravity = opts.gravity === undefined ? 140 : opts.gravity;
        p.kind = opts.kind || 'dot';
      }
    },
    float(x, y, text, color, crit) {
      floats.push({ x, y, text, color, crit, life: 0.9, maxLife: 0.9, vy: -34 });
      if (floats.length > 40) floats.shift();
    },
    slash(x, y, dir, range, aoe) {
      slashes.push({ x, y, dir, range, aoe, life: 0.18, maxLife: 0.18 });
    },
    update(dt) {
      for (const p of pool.active) {
        p.life -= dt;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      pool.sweep((p) => p.life <= 0);
      for (let i = floats.length - 1; i >= 0; i--) {
        const f = floats[i];
        f.life -= dt; f.y += f.vy * dt; f.vy *= 0.94;
        if (f.life <= 0) floats.splice(i, 1);
      }
      for (let i = slashes.length - 1; i >= 0; i--) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
    }
  };
}
