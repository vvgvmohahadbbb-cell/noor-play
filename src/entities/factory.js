import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { XP_TABLE } from '../data/abilities.js';

export function baseAnim(state = 'idle') { return { state, t: 0, frame: 0, done: false }; }

export function createPlayer(world, x, y, save) {
  const p = world.create({
    player: true, x, y, vx: 0, vy: 0, radius: 11, speed: 92,
    dir: 'down', anim: baseAnim(), facing: { x: 0, y: 1 },
    hp: 100, maxHp: 100, energy: 60, maxEnergy: 60, shield: 0,
    level: 1, xp: 0, xpNext: XP_TABLE(1), gold: 60, gems: 3,
    stats: { atk: 5, def: 1 },
    paths: { melee: { lvl: 1, xp: 0 }, ranged: { lvl: 1, xp: 0 }, energy: { lvl: 1, xp: 0 } },
    activePath: 'melee',
    cooldowns: {},
    known: { strike: true },          // one basic attack; everything else is earned in the world
    upgrades: { weapon: 0, armor: 0 },
    inventory: [{ id: 'potion_hp', n: 2 }, { id: 'bread', n: 3 }],
    equipment: { weapon: 'sword_wood', armor: 'robe_linen' },
    quests: {}, kills: {}, sadaqah: { total: 0, boostUntil: 0 },
    invuln: 0, regenT: 0, dead: false, sheet: 'player'
  });
  if (save) applySave(p, save);
  return p;
}

// Another person, as the room describes them. The local player predicts only its own motion;
// everyone else is drawn where the server last said they were.
export function createPeer(world, netId, name, x, y) {
  return world.create({
    peer: true, netId, name: String(name || 'لاعب'), label: String(name || 'لاعب'),
    x, y, tx: x, ty: y, radius: 11, dir: 'down', anim: baseAnim(),
    hp: 100, maxHp: 100, level: 1, sheet: 'player'
  });
}

export function applySave(p, s) {
  const keys = ['x', 'y', 'hp', 'maxHp', 'energy', 'maxEnergy', 'level', 'xp', 'xpNext', 'gold', 'gems', 'stats', 'paths', 'activePath', 'inventory', 'equipment', 'quests', 'kills', 'sadaqah', 'known', 'upgrades'];
  for (const k of keys) if (s[k] !== undefined) p[k] = s[k];
  return p;
}

export function serializePlayer(p) {
  return {
    x: p.x, y: p.y, hp: p.hp, maxHp: p.maxHp, energy: p.energy, maxEnergy: p.maxEnergy,
    level: p.level, xp: p.xp, xpNext: p.xpNext, gold: p.gold, gems: p.gems,
    stats: { ...p.stats }, paths: JSON.parse(JSON.stringify(p.paths)), activePath: p.activePath,
    inventory: JSON.parse(JSON.stringify(p.inventory)), equipment: { ...p.equipment },
    known: { ...p.known }, upgrades: { ...p.upgrades },
    quests: JSON.parse(JSON.stringify(p.quests)), kills: { ...p.kills }, sadaqah: { ...p.sadaqah }
  };
}

export function createMonster(world, type, x, y) {
  const d = MONSTERS[type];
  if (!d) return null;
  return world.create({
    monster: true, type, sheet: d.sheet, x, y, vx: 0, vy: 0,
    hp: d.hp, maxHp: d.hp, dmg: d.dmg, speed: d.speed, radius: d.radius,
    dir: 'down', anim: baseAnim(), facing: { x: 0, y: 1 },
    state: 'idle', target: null, atkCd: 0, home: { x, y }, wanderT: 1 + Math.random() * 3,
    wander: { x: 0, y: 0 }, hurtT: 0, dead: false, boss: !!d.boss, tier: d.tier
  });
}

export function createNPC(world, def) {
  return world.create({
    npc: true, npcId: def.id, x: def.x, y: def.y, role: def.role, sheet: def.sheet,
    ar: def.ar, en: def.en, dir: 'down', anim: baseAnim(), radius: 12, speed: 0
  });
}

export function createDrop(world, itemId, x, y, n = 1) {
  return world.create({ drop: true, itemId, n, x, y, t: 0, radius: 6, bob: Math.random() * 6 });
}

export function createProjectile(world, opts) {
  return world.create(Object.assign({
    proj: true, x: 0, y: 0, vx: 0, vy: 0, dmg: 1, life: 1.2, owner: null,
    pierce: false, hits: [], radius: 5, sheet: 'fx', kind: 'arrow', t: 0
  }, opts));
}

export function itemDef(id) { return ITEMS[id]; }
