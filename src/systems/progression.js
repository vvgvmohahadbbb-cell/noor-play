import { XP_TABLE } from '../data/abilities.js';

export function addXP(world, player, amount) {
  const boost = player.sadaqah.boostUntil > world.time ? 1.15 : 1;
  const gain = Math.round(amount * boost);
  player.xp += gain;
  world.emit('xp', { amount: gain, x: player.x, y: player.y });
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level++;
    player.xpNext = XP_TABLE(player.level);
    player.maxHp = Math.round(player.maxHp * 1.07) + 6;
    player.maxEnergy = Math.round(player.maxEnergy * 1.04) + 3;
    player.hp = player.maxHp;
    player.energy = player.maxEnergy;
    player.stats.atk += 2;
    player.stats.def += 1;
    world.emit('levelup', { level: player.level, x: player.x, y: player.y });
  }
}

export function addPathXP(world, player, path, amount) {
  const p = player.paths[path];
  if (!p) return;
  p.xp += amount;
  const need = 60 * Math.pow(p.lvl, 1.4);
  if (p.xp >= need) { p.xp -= need; p.lvl++; world.emit('pathup', { path, lvl: p.lvl }); }
}

export function recomputeBonus(player, ITEMS) {
  let atk = 0, def = 0;
  const up = player.upgrades || {};
  for (const slot of ['weapon', 'armor']) {
    const id = player.equipment[slot];
    const it = id && ITEMS[id];
    if (it) {
      // upgrades are part of the item: fixed cost, guaranteed gain, no randomness
      const lvl = up[slot] || 0;
      atk += (it.atk || 0) + (slot === 'weapon' ? lvl * 2 : 0);
      def += (it.def || 0) + (slot === 'armor' ? lvl * 2 : 0);
    }
  }
  player.__bonus = { atk, def };
  return player.__bonus;
}
