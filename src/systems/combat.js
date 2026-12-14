import { ABILITIES } from '../data/abilities.js';
import { createProjectile } from '../entities/factory.js';
import { addXP, addPathXP, recomputeBonus } from './progression.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';

export function attackPower(player, path) {
  const bonus = recomputeBonus(player, ITEMS);
  const pathLvl = player.paths[path] ? player.paths[path].lvl : 1;
  return (player.stats.atk + bonus.atk) * (1 + pathLvl * 0.07);
}

export function damageTo(target, raw) {
  const def = target.monster ? (MONSTERS[target.type].tier * 1.6) : (target.stats.def + recomputeBonus(target, ITEMS).def);
  return Math.max(1, Math.round(raw * (100 / (100 + def * 4))));
}

export function useAbility(world, player, abilityId) {
  const ab = ABILITIES[abilityId];
  if (!ab) return false;
  // an ability the player has not found yet cannot be used at all
  if (!player.known || !player.known[abilityId]) { world.emit('refused', { reason: 'unknown', ability: abilityId }); return false; }
  const cd = player.cooldowns[abilityId] || 0;
  if (cd > 0) { world.emit('refused', { reason: 'cooldown', ability: abilityId, left: cd }); return false; }
  if (ab.cost > player.energy) { world.emit('refused', { reason: 'energy', ability: abilityId, need: ab.cost }); return false; }
  player.energy -= ab.cost;
  player.cooldowns[abilityId] = ab.cd;
  player.anim.state = 'attack'; player.anim.t = 0; player.anim.frame = 0;

  const path = ab.path;
  const power = attackPower(player, path) * ab.dmg;
  const dir = player.facing;

  if (ab.heal) {
    const heal = Math.round(player.maxHp * ab.heal + player.level * 2);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    world.emit('heal', { x: player.x, y: player.y, amount: heal });
    world.emit('sfx', { name: 'heal' });
    return true;
  }
  if (ab.shield) {
    player.shield = Math.round(player.maxHp * ab.shield);
    world.emit('shield', { x: player.x, y: player.y });
    world.emit('sfx', { name: 'shield' });
    return true;
  }
  if (ab.proj) {
    const n = ab.spread || 1;
    const base = Math.atan2(dir.y, dir.x);
    for (let i = 0; i < n; i++) {
      const spread = n === 1 ? 0 : (i - (n - 1) / 2) * 0.18;
      const a = base + spread;
      createProjectile(world, {
        x: player.x, y: player.y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340,
        dmg: power, owner: player, pierce: !!ab.pierce, kind: ab.proj,
        life: ab.range / 340 + 0.1
      });
    }
    world.emit('sfx', { name: ab.proj === 'bolt' ? 'bolt' : 'bow' });
    return true;
  }
  const hit = monstersInArc(world, player, ab.range, ab.aoe ? Math.PI : Math.PI * 0.55);
  for (const m of hit) damageMonster(world, player, m, power);
  world.emit('sfx', { name: ab.aoe ? 'whirl' : 'sword' });
  world.emit('slash', { x: player.x, y: player.y, dir, range: ab.range, aoe: !!ab.aoe });
  return true;
}

export function monstersInArc(world, player, range, arc) {
  const out = [];
  const fx = player.facing.x, fy = player.facing.y;
  const flen = Math.hypot(fx, fy) || 1;
  for (const m of world.query('monster')) {
    if (m.dead) continue;
    const dx = m.x - player.x, dy = m.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > range + m.radius) continue;
    if (d < 16) { out.push(m); continue; }
    if (arc >= Math.PI) { out.push(m); continue; }
    const dot = (dx / (d || 1)) * (fx / flen) + (dy / (d || 1)) * (fy / flen);
    if (dot > Math.cos(arc / 2)) out.push(m);
  }
  return out;
}

export function damageMonster(world, player, m, raw) {
  const crit = Math.random() < 0.08;
  const dmg = damageTo(m, raw) * (crit ? 1.8 : 1);
  m.hp -= dmg;
  m.hurtT = 0.18;
  m.anim.state = 'hit'; m.anim.t = 0;
  if (m.state === 'idle') m.state = 'chase';
  world.emit('damage', { x: m.x, y: m.y - 16, amount: Math.round(dmg), crit });
  world.emit('hitSpark', { x: m.x, y: m.y - 8 });
  world.emit('hitstop', { t: crit ? 0.075 : 0.045 });
  if (player.activePath) addPathXP(world, player, player.activePath, Math.round(dmg * 0.4));
  if (m.hp <= 0) killMonster(world, player, m);
}

export function killMonster(world, player, m) {
  m.dead = true;
  m.anim.state = 'death'; m.anim.t = 0; m.deathT = 0.6;
  const def = MONSTERS[m.type];
  addXP(world, player, Math.round(def.xp * (m.xpMult || 1)));
  player.kills[m.type] = (player.kills[m.type] || 0) + 1;
  const gold = (def.gold[0] + Math.floor(Math.random() * (def.gold[1] - def.gold[0] + 1))) * (m.goldMult || 1);
  player.gold += gold;
  world.emit('gold', { amount: gold });
  world.emit('lootRoll', { monster: m, def });
  if (m.rare) world.emit('rareDrop', { x: m.x, y: m.y });
  world.emit('sfx', { name: 'kill' });
  world.emit('questKill', { monster: m.type });
}

export function updateProjectiles(world, map, dt) {
  const projs = world.query('proj');
  for (const p of projs) {
    p.t += dt;
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.life <= 0) { world.destroy(p); continue; }
    for (const m of world.query('monster')) {
      if (m.dead || p.hits.includes(m.id)) continue;
      if (Math.hypot(m.x - p.x, m.y - p.y) < m.radius + p.radius) {
        damageMonster(world, p.owner, m, p.dmg);
        p.hits.push(m.id);
        if (!p.pierce) { world.destroy(p); break; }
      }
    }
  }
}

export function monsterHitPlayer(world, m, player) {
  if (player.dead || player.invuln > 0) return;
  const raw = m.dmg;
  const def = player.stats.def + recomputeBonus(player, ITEMS).def;
  let dmg = Math.max(1, Math.round(raw * (100 / (100 + def * 4))));
  if (player.shield > 0) {
    const absorbed = Math.min(player.shield, dmg);
    player.shield -= absorbed; dmg -= absorbed;
    world.emit('shieldHit', { x: player.x, y: player.y });
  }
  player.hp -= dmg;
  player.invuln = 0.35;
  player.anim.state = 'hit'; player.anim.t = 0;
  world.emit('damage', { x: player.x, y: player.y - 22, amount: dmg, onPlayer: true });
  world.emit('shake', { amount: 0.25 });
  world.emit('hitstop', { t: 0.07 });
  world.emit('sfx', { name: 'hurt' });
  if (player.hp <= 0) {
    player.hp = 0; player.dead = true;
    world.emit('playerDied', {});
    world.emit('sfx', { name: 'down' });
  }
}
