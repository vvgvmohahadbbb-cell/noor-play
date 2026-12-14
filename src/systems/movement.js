import { isSolidAt } from '../world/map.js';

// Circle vs tile collision, resolved per axis so sliding along walls feels right.
export function moveWithCollision(map, e, dx, dy) {
  const r = e.radius || 10;
  let nx = e.x + dx;
  if (!blocked(map, nx, e.y, r)) e.x = nx;
  let ny = e.y + dy;
  if (!blocked(map, e.x, ny, r)) e.y = ny;
}
function blocked(map, x, y, r) {
  return isSolidAt(map, x - r, y - r * 0.4) || isSolidAt(map, x + r, y - r * 0.4) ||
         isSolidAt(map, x - r, y + r * 0.5) || isSolidAt(map, x + r, y + r * 0.5);
}

export function dirFromVector(x, y) {
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

export function updatePlayerMovement(world, map, player, input, dt) {
  if (player.dead) return;
  const mv = input.readMove();
  const len = Math.hypot(mv.x, mv.y);
  if (len > 0.05) {
    player.vx = mv.x * player.speed;
    player.vy = mv.y * player.speed;
    player.dir = dirFromVector(mv.x, mv.y);
    player.facing = { x: mv.x, y: mv.y };
    player.anim.state = 'walk';
  } else {
    player.vx = 0; player.vy = 0;
    if (player.anim.state === 'walk') player.anim.state = 'idle';
  }
  moveWithCollision(map, player, player.vx * dt, player.vy * dt);
}

export function advanceAnim(e, dt, speed = 1) {
  const a = e.anim;
  a.t += dt * speed;
  const fps = a.state === 'walk' ? 9 : a.state === 'attack' ? 14 : a.state === 'hit' ? 10 : 2.5;
  const frames = a.state === 'walk' ? 4 : a.state === 'attack' ? 3 : a.state === 'hit' ? 1 : a.state === 'death' ? 1 : 2;
  const idx = Math.floor(a.t * fps);
  if (a.state === 'attack' || a.state === 'hit') {
    if (idx >= frames) { a.state = 'idle'; a.t = 0; a.frame = 0; a.done = true; }
    else a.frame = idx;
  } else {
    a.frame = idx % frames;
  }
}
