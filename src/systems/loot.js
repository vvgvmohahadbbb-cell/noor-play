import { ITEMS } from '../data/items.js';
import { createDrop } from '../entities/factory.js';

export function rollLoot(world, monster, def) {
  for (const d of (def.drop || [])) {
    if (Math.random() < d.p) createDrop(world, d.id, monster.x + (Math.random() - 0.5) * 18, monster.y + (Math.random() - 0.5) * 18, 1);
  }
  if (Math.random() < 0.12) createDrop(world, 'herb', monster.x + 8, monster.y, 1);
}

export function updateDrops(world, player, dt, onPickup) {
  for (const d of world.query('drop')) {
    d.t += dt;
    const dist = Math.hypot(player.x - d.x, player.y - d.y);
    if (dist < 34) {
      const k = 220 * dt;
      d.x += (player.x - d.x) / (dist || 1) * k;
      d.y += (player.y - d.y) / (dist || 1) * k;
    }
    if (dist < 14) {
      // a scroll is not inventory: picking it up teaches the ability it holds
      const added = d.itemId.startsWith('ability_') ? true : addItem(player, d.itemId, d.n);
      if (added) {
        world.emit('pickup', { itemId: d.itemId, n: d.n });
        world.emit('sfx', { name: 'pickup' });
        onPickup && onPickup(d.itemId, d.n);
        world.destroy(d);
      }
    }
  }
}

export function addItem(player, id, n = 1) {
  const def = ITEMS[id];
  if (!def) return false;
  const stackable = def.kind === 'material' || def.kind === 'potion' || def.kind === 'food';
  const stack = stackable ? player.inventory.find((s) => s.id === id) : null;
  if (stack) { stack.n += n; return true; }
  if (player.inventory.length >= 24) return false;
  player.inventory.push({ id, n });
  return true;
}

export function removeItem(player, id, n = 1) {
  const i = player.inventory.findIndex((s) => s.id === id);
  if (i < 0 || player.inventory[i].n < n) return false;
  player.inventory[i].n -= n;
  if (player.inventory[i].n <= 0) player.inventory.splice(i, 1);
  return true;
}

export function countItem(player, id) {
  return player.inventory.filter((s) => s.id === id).reduce((a, s) => a + s.n, 0);
}
