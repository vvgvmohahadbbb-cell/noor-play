import { moveWithCollision, dirFromVector, advanceAnim } from './movement.js';

// Monsters wander near home, notice the player inside their aggro radius, chase, attack, then leash back.
export function updateAI(world, map, dt, player) {
  const monsters = world.query('monster');
  for (const m of monsters) {
    if (m.dead) continue;
    m.atkCd = Math.max(0, m.atkCd - dt);
    m.hurtT = Math.max(0, m.hurtT - dt);
    const dx = player.x - m.x, dy = player.y - m.y;
    const dist = Math.hypot(dx, dy);
    const homeDist = Math.hypot(m.x - m.home.x, m.y - m.home.y);
    const aggro = m.boss ? 999 : 160;

    if (m.state === 'idle') {
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 1.5 + Math.random() * 3.5;
        const a = Math.random() * Math.PI * 2;
        m.wander = Math.random() < 0.55 ? { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 } : { x: 0, y: 0 };
      }
      if (dist < aggro && !player.dead && homeDist < 420) { m.state = 'chase'; }
    } else if (m.state === 'chase') {
      if (dist > aggro * 1.6 || player.dead || homeDist > 480) { m.state = 'return'; }
      else if (dist <= (m.boss ? 46 : 30)) { m.state = 'attack'; }
    } else if (m.state === 'return') {
      if (homeDist < 8) { m.state = 'idle'; m.wander = { x: 0, y: 0 }; }
    }

    let mx = 0, my = 0;
    if (m.state === 'chase' || m.state === 'attack') {
      if (dist > (m.radius + 12)) { mx = dx / dist; my = dy / dist; }
      if (m.state === 'attack' && m.atkCd <= 0) {
        m.atkCd = 1.1;
        m.anim.state = 'attack'; m.anim.t = 0; m.anim.frame = 0;
        world.emit('monsterAttack', { monster: m, player });
      }
      if (m.state === 'attack' && dist > 40) m.state = 'chase';
    } else if (m.state === 'return') {
      const hx = m.home.x - m.x, hy = m.home.y - m.y;
      const hd = Math.hypot(hx, hy) || 1;
      mx = hx / hd; my = hy / hd;
    } else {
      mx = m.wander.x; my = m.wander.y;
    }

    const moving = Math.abs(mx) + Math.abs(my) > 0.01;
    if (moving) {
      if (m.state !== 'attack') m.dir = dirFromVector(mx, my);
      moveWithCollision(map, m, mx * m.speed * dt, my * m.speed * dt);
      if (m.anim.state !== 'attack') m.anim.state = 'walk';
    } else if (m.anim.state === 'walk') m.anim.state = 'idle';
    advanceAnim(m, dt);
  }
}
