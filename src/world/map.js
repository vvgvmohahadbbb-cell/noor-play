import { TILE, MAP_W, MAP_H } from '../data/config.js';
import { RNG } from '../core/rng.js';

export const T = { GRASS: 0, GRASS2: 1, DIRT: 2, STONE: 3, SAND: 4, WATER: 5, TREE: 6, ROCK: 7, FLOOR: 8, WALL: 9, BUSH: 10, FLOWER: 11, CROP: 12, DOOR: 13, PLANK: 14, GRAVE: 15, SAND2: 16, CAVE: 17 };
const SOLID = new Set([T.WATER, T.TREE, T.ROCK, T.WALL]);

function noise2(seed) {
  const r = new RNG(seed);
  const g = new Float32Array(64 * 64);
  for (let i = 0; i < g.length; i++) g[i] = r.next();
  const at = (x, y) => g[((y & 63) * 64) + (x & 63)];
  const smooth = (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
  return (x, y) => smooth(x * 0.09, y * 0.09) * 0.6 + smooth(x * 0.23, y * 0.23) * 0.3 + smooth(x * 0.5, y * 0.5) * 0.1;
}

// Deterministic world: village in the middle, forest west, desert east, caves north, old graves south.
export function generateMap(seed = 20261214) {
  const w = MAP_W, h = MAP_H;
  const tiles = new Uint8Array(w * h);
  const solid = new Uint8Array(w * h);
  const n1 = noise2(seed), n2 = noise2(seed + 991), n3 = noise2(seed + 7717);
  const r = new RNG(seed + 5);
  const cx = 48, cy = 48;
  const dist = (x, y) => Math.hypot(x - cx, y - cy);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = n1(x, y), b = n2(x, y), d = dist(x, y);
      let t = T.GRASS;
      if (b > 0.62 && x > 60) t = T.SAND;
      if (b > 0.68 && x > 74) t = T.SAND2;
      if (a < 0.34 && x < 34) t = T.GRASS2;
      if (y < 16 || (x > 24 && x < 40 && y < 30)) { if (n3(x, y) > 0.45) t = T.CAVE; }
      if (y > 80) { if (n3(x, y) > 0.6) t = T.GRASS2; }
      const riverX = 30 + Math.sin(y * 0.12) * 4;
      if (Math.abs(x - riverX) < 2.2 && y > 26 && y < 74) t = T.WATER;
      if (Math.hypot(x - 40, y - 70) < 6.5) t = T.WATER;
      if (d < 12) t = T.DIRT;
      if (d < 6) t = T.PLANK;
      tiles[i] = t;
    }
  }

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (tiles[i] !== T.GRASS && tiles[i] !== T.GRASS2) continue;
      const d = dist(x, y);
      const density = x < 28 ? 0.18 : 0.03;
      if (d > 15 && r.chance(density)) tiles[i] = T.TREE;
      else if (d > 15 && r.chance(0.03)) tiles[i] = T.BUSH;
      else if (d > 15 && r.chance(0.02)) tiles[i] = T.FLOWER;
    }
  }
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (y < 20 && tiles[i] === T.CAVE && r.chance(0.09)) tiles[i] = T.ROCK;
      if (y > 80 && (tiles[i] === T.GRASS || tiles[i] === T.GRASS2) && r.chance(0.05)) tiles[i] = T.GRAVE;
    }
  }
  for (let y = cy - 16; y < cy - 9; y++) for (let x = cx - 16; x < cx - 10; x++) {
    const i = y * w + x;
    if (tiles[i] === T.GRASS || tiles[i] === T.GRASS2 || tiles[i] === T.DIRT) tiles[i] = T.CROP;
  }

  const buildings = [
    { x: cx - 9, y: cy - 9, w: 6, h: 5, name: 'shop' },
    { x: cx + 4, y: cy - 9, w: 6, h: 5, name: 'charity' },
    { x: cx - 9, y: cy + 5, w: 6, h: 5, name: 'healer' },
    { x: cx + 4, y: cy + 5, w: 6, h: 5, name: 'guild' }
  ];
  for (const b of buildings) {
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = y * w + x;
        const edge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
        tiles[i] = edge ? T.WALL : T.FLOOR;
      }
    }
    const dx = b.x + Math.floor(b.w / 2), dy = b.y + b.h - 1;
    tiles[dy * w + dx] = T.DOOR;
    b.door = { x: dx, y: dy };
  }

  for (let i = 0; i < tiles.length; i++) solid[i] = SOLID.has(tiles[i]) ? 1 : 0;
  for (const b of buildings) solid[b.door.y * w + b.door.x] = 0;

  // ---- the old graves: a road south, one door, three rooms, a warden at the end ----------------
  const dx0 = cx - 14, dx1 = cx + 14, dy0 = cy + 24, dy1 = cy + 42;
  const setT = (x, y, t) => { if (x > 1 && y > 1 && x < w - 2 && y < h - 2) tiles[y * w + x] = t; };
  // a dirt road from the village south road down to the door, so the place is findable
  for (let y = cy + 12; y <= dy0; y++) { setT(cx, y, T.DIRT); setT(cx - 1, y, T.DIRT); }
  for (let y = dy0; y <= dy1; y++) for (let x = dx0; x <= dx1; x++) {
    const edge = x === dx0 || x === dx1 || y === dy0 || y === dy1;
    setT(x, y, edge ? T.WALL : T.FLOOR);
  }
  for (let x = dx0; x <= dx1; x++) { setT(x, dy0 - 1, T.DIRT); setT(x, dy1 + 1, T.DIRT); }
  setT(cx, dy0, T.DOOR);
  const inner0 = dx0 + 1, inner1 = dx1 - 1;
  for (const wy of [dy0 + 6, dy0 + 12]) {
    for (let x = inner0; x <= inner1; x++) setT(x, wy, T.WALL);
  }
  setT(cx - 8, dy0 + 6, T.DOOR);
  setT(cx + 8, dy0 + 12, T.DOOR);
  // graves to walk around, never blocking the way in
  const gr = new RNG(4242);
  for (let i = 0; i < 26; i++) {
    const x = inner0 + 1 + gr.int(inner1 - inner0 - 1);
    const y = dy0 + 1 + gr.int(dy1 - dy0 - 1);
    if (tiles[y * w + x] !== T.FLOOR) continue;
    if (Math.abs(x - cx) < 2 || Math.abs(x - (cx - 8)) < 2 || Math.abs(x - (cx + 8)) < 2) continue;
    tiles[y * w + x] = T.GRAVE;
  }
  for (let i = 0; i < tiles.length; i++) solid[i] = SOLID.has(tiles[i]) ? 1 : 0;
  const dungeon = {
    x0: dx0, y0: dy0, x1: dx1, y1: dy1,
    rooms: 3,
    door: { x: cx, y: dy0 },
    boss: { x: cx, y: dy0 + 16 }
  };

  const npcs = [
    { id: 'npc_shop', ar: 'التاجر سليم', en: 'Salim the Trader', x: (cx - 6) * TILE, y: (cy - 12) * TILE, sheet: 'npc_trader', role: 'shop' },
    { id: 'npc_charity', ar: 'خادم دار الصدقة', en: 'Charity House Keeper', x: (cx + 7) * TILE, y: (cy - 12) * TILE, sheet: 'npc_keeper', role: 'charity' },
    { id: 'npc_healer', ar: 'الطبيب حكيم', en: 'Hakim the Healer', x: (cx - 6) * TILE, y: (cy + 12) * TILE, sheet: 'npc_healer', role: 'healer' },
    { id: 'npc_guide', ar: 'المرشد', en: 'The Guide', x: (cx + 2) * TILE, y: (cy + 3) * TILE, sheet: 'npc_guide', role: 'quests' }
  ];

  // Signposts: a wooden board beside each door, so nobody has to guess what a building is.
  const signFor = {
    shop: { ar: 'المتجر', en: 'Shop' },
    charity: { ar: 'دار الصدقة', en: 'Charity House' },
    healer: { ar: 'بيت الطبيب', en: 'Healer' },
    guild: { ar: 'دار الورشة', en: 'Workshop' }
  };
  const signs = [];
  for (const b of buildings) {
    const t = signFor[b.name];
    if (!t) continue;
    const sx = b.door.x + 1.2, sy = b.door.y + 0.7;
    signs.push({ x: sx * TILE, y: sy * TILE, ar: t.ar, en: t.en });
  }
  signs.push({ x: (cx + 9) * TILE, y: (cy + 1) * TILE, ar: 'البراري ←', en: 'The wilds ←' });
  signs.push({ x: (cx - 9) * TILE, y: (cy + 1) * TILE, ar: 'الحقول ←', en: 'The fields ←' });
  signs.push({ x: (cx + 1.6) * TILE, y: (cy + 26) * TILE, ar: 'المقابر القديمة', en: 'The Old Graves' });

  // The village is the safe place a player returns to. This circle is the no-spawn zone: monsters
  // are never placed inside it, and a spawn that would land in it is pushed out past the edge. It
  // covers the square, every building and both signposts, so a frame of the village is calm.
  const noSpawn = { x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE, r: 16 * TILE };

  return { w, h, tiles, solid, buildings, npcs, signs, dungeon, noSpawn, spawn: { x: (cx + 0.5) * TILE, y: (cy + 1.5) * TILE } };
}

export function tileAt(map, wx, wy) {
  const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return T.WALL;
  return map.tiles[ty * map.w + tx];
}
export function isSolidAt(map, wx, wy) {
  const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
  return map.solid[ty * map.w + tx] === 1;
}
