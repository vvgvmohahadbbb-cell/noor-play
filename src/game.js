import { World } from './core/ecs.js';
import { Camera } from './core/camera.js';
import { RNG } from './core/rng.js';
import { generateMap, isSolidAt, tileAt, T } from './world/map.js';
import { TILE } from './data/config.js';
import { createPlayer, createMonster, createNPC, createDrop, serializePlayer } from './entities/factory.js';
import { updatePlayerMovement, advanceAnim } from './systems/movement.js';
import { updateAI } from './systems/ai.js';
import { useAbility, updateProjectiles, monsterHitPlayer } from './systems/combat.js';
import { rollLoot, updateDrops, addItem, removeItem, countItem } from './systems/loot.js';
import { addXP } from './systems/progression.js';
import { createParticles } from './systems/particles.js';
import { SPAWNS, MONSTERS } from './data/monsters.js';
import { ABILITIES, UPGRADE } from './data/abilities.js';
import { QUESTS, STARTER } from './data/quests.js';
import { ITEMS, SHOP_STOCK, RECIPES, sellPriceOf } from './data/items.js';
import { Save } from './core/save.js';
import { createPeer } from './entities/factory.js';
import { clampMove } from './shared/rules.js';
import { moveMsg } from './shared/protocol.js';
import { SAVE_INTERVAL } from './data/config.js';

const FACILITIES = [
  { id: 'farm', ar: 'مزرعة', en: 'Farm', cost: 150, produces: 'herb', rate: 1, max: 10 },
  { id: 'workshop', ar: 'ورشة نجارة', en: 'Workshop', cost: 400, produces: 'ore', rate: 0.5, max: 8 },
  { id: 'tower', ar: 'برج مراقبة', en: 'Watchtower', cost: 900, produces: 'gem', rate: 0.05, max: 5 }
];

export class Game {
  constructor({ assets, audio, input, renderer, ui, net }) {
    this.assets = assets; this.audio = audio; this.input = input; this.ui = ui; this.net = net;
    this.map = generateMap(20261214);
    this.world = new World();
    this.renderer = renderer;
    this.camera = new Camera(renderer.w, renderer.h, this.map.w * TILE, this.map.h * TILE);
    this.particles = createParticles();
    this.hitstop = 0;
    this.peers = new Map();      // other people in the room, drawn from the server's snapshot
    this.netAcc = 0;             // how long since the last intent went out
    this.sentX = 0; this.sentY = 0;
    this.rng = new RNG(7);
    this.saveT = 0;
    this.spawnSlots = [];
    this.dayTime = 0.32;         // 0..1 across one day
    this.env = { darkness: 0, rain: false };
    this.paused = false;
    this.toasts = [];
    this.ambientT = 0;
    this.birdT = 12 + Math.random() * 14;
    this.nearWater = false;
    this._buildWorld();
  }

  _buildWorld() {
    const w = this.world;
    this.player = createPlayer(w, this.map.spawn.x, this.map.spawn.y, Save.read());
    this.sentX = this.player.x; this.sentY = this.player.y;
    this.player.label = '';
    for (const n of this.map.npcs) createNPC(w, n);
    for (const s of SPAWNS) {
      for (let i = 0; i < s.count; i++) {
        const slot = this._findSpot(s);
        if (!slot) continue;
        const m = createMonster(w, s.monster, slot.x, slot.y);
        if (m) {
          // a rare variant: bigger, tougher, worth three times as much, and visibly marked
          if (this.rng.chance(0.07)) {
            m.rare = true; m.hp = Math.round(m.hp * 2.2); m.maxHp = m.hp;
            m.dmg = Math.round(m.dmg * 1.4); m.radius += 3; m.xpMult = 3; m.goldMult = 3;
          }
          m.spawnDef = s; this.spawnSlots.push({ def: s, monster: m, respawnAt: 0 });
        }
      }
    }
    // the grave warden waits at the end of the third room, inside the dungeon it guards
    const dg = this.map.dungeon;
    if (dg) {
      const warden = createMonster(w, 'grave_warden', (dg.boss.x + 0.5) * TILE, (dg.boss.y + 0.5) * TILE);
      if (warden) {
        warden.home = { x: warden.x, y: warden.y };
        this.spawnSlots.push({ def: { monster: 'grave_warden', cx: dg.boss.x, cy: dg.boss.y, r: 1 }, monster: warden, respawnAt: 0 });
      }
    }
    // one world boss far south, visible only when the player is strong enough to matter
    const b = createMonster(w, 'boss_noor', 22 * TILE, 86 * TILE);
    if (b) { b.roamer = true; this.spawnSlots.push({ def: { monster: 'boss_noor', cx: 48, cy: 90, r: 4 }, monster: b, respawnAt: 0 }); }
    // hidden caches in odd places: behind the north rocks, in the old graves, far out in the desert.
    // Nothing points at them. Finding one is the reward for wandering.
    const caches = [
      { x: 27, y: 12, id: 'ability_pierce' }, { x: 33, y: 26, id: 'relic' }, { x: 88, y: 60, id: 'ability_volley' },
      { x: 52, y: 91, id: 'ability_ward' }, { x: 12, y: 44, id: 'potion_hp' }, { x: 70, y: 84, id: 'gem' }
    ];
    for (const c of caches) {
      const d = createDrop(w, c.id, (c.x + 0.5) * TILE, (c.y + 0.5) * TILE, 1);
      d.cache = true;
    }
    this.facilities = this.player.facilities || [
      { id: 'farm', lvl: 1, lastCollect: Date.now() },
      { id: 'workshop', lvl: 0, lastCollect: Date.now() },
      { id: 'tower', lvl: 0, lastCollect: Date.now() }
    ];
  }

  _findSpot(s) {
    const zone = this.map.noSpawn;
    for (let tries = 0; tries < 60; tries++) {
      const a = this.rng.next() * Math.PI * 2, r = this.rng.next() * s.r;
      let x = (s.cx + Math.cos(a) * r) * TILE, y = (s.cy + Math.sin(a) * r) * TILE;
      // the village and its square are a no-spawn zone: a candidate inside it is pushed out past the
      // edge along its own angle, so a spawn zone that overlaps the village still yields monsters
      // beyond the walls instead of in the market
      if (zone) {
        const dx = x - zone.x, dy = y - zone.y, d = Math.hypot(dx, dy);
        if (d < zone.r) {
          const ux = d > 0.001 ? dx / d : Math.cos(a), uy = d > 0.001 ? dy / d : Math.sin(a);
          const out = zone.r + (2 + this.rng.next() * 4) * TILE;
          x = zone.x + ux * out; y = zone.y + uy * out;
        }
      }
      if (!isSolidAt(this.map, x, y)) return { x, y };
    }
    return null;
  }

  start() {
    // Freedom first: nothing is accepted for the player and nothing is chained.
    // Every quest is offered, none is required, and the hint line simply suggests exploring.
    this.camera.snap(this.player.x, this.player.y);
    // The room's picture of the world is the truth about everyone else.
    if (this.net && this.net.on) {
      const sync = () => this._syncPeers(this.net.peers || []);
      for (const ev of ['snapshot', 'join', 'leave', 'welcome']) this.net.on(ev, sync);
      sync();
    }
    this.ui.refresh();
    this.ui.toast(this.ui.t('welcome'));
    this.audio.play('ui_open');
  }

  // ---------- main step ----------
  step(dt) {
    const { world, player, map } = this;
    // Hit-stop: a blow freezes the world for a few frames so it reads as landing, not as a number.
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.camera.update(dt * 0.25);
      return;
    }
    world.time += dt;
    this.dayTime = (this.dayTime + dt / 480) % 1;

    updatePlayerMovement(world, map, player, this.input, dt);
    this._updatePeers(dt);
    updateAI(world, map, dt, player);
    updateProjectiles(world, map, dt);
    updateDrops(world, player, dt, (id, n) => this._onPickup(id, n));
    advanceAnim(player, dt);
    this.particles.update(dt);
    this.camera.update(dt);

    this._sendIntent(dt);
    player.invuln = Math.max(0, player.invuln - dt);
    for (const k of Object.keys(player.cooldowns)) player.cooldowns[k] = Math.max(0, player.cooldowns[k] - dt);
    // natural recovery out of combat
    player.regenT += dt;
    if (player.regenT > 1) {
      player.regenT = 0;
      if (!player.dead) {
        if (player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + 1 + Math.round(player.level * 0.3));
        if (player.energy < player.maxEnergy) player.energy = Math.min(player.maxEnergy, player.energy + 2);
      }
    }

    for (const s of this.spawnSlots) {
      const m0 = s.monster;
      if (m0 && m0.roamer && !m0.dead) {
        // the world boss walks the whole map instead of standing in one corner
        m0.wanderT -= dt;
        if (m0.wanderT <= 0) {
          m0.wanderT = 14 + Math.random() * 12;
          const a = Math.random() * Math.PI * 2;
          m0.wander = { x: Math.cos(a), y: Math.sin(a) };
          m0.roamUntil = world.time + 10;
        }
        if (m0.state === 'idle' && m0.wander && world.time < (m0.roamUntil || 0)) {
          m0.state = 'chase';
          m0.target = null;
        }
      }
      if (s.monster.dead && s.respawnAt === 0) {
        s.respawnAt = world.time + (s.monster.boss ? 240 : 22);
      }
      if (s.monster.dead && s.respawnAt > 0 && world.time > s.respawnAt) {
        const spot = this._findSpot(s.def);
        if (spot) {
          world.destroy(s.monster);
          const m = createMonster(world, s.def.monster, spot.x, spot.y);
          m.spawnDef = s.def;
          s.monster = m; s.respawnAt = 0;
        }
      }
    }
    for (const m of world.query('monster')) {
      if (m.dead) { m.deathT = (m.deathT || 0) - dt; if (m.deathT <= 0) m.anim.state = 'death'; }
    }

    this._handleInput();
    this._handleEvents();
    this._updateEnv();
    this._updateAmbient(dt);

    this.camera.follow(player.x, player.y - 10, dt);
    this.saveT += dt;
    if (this.saveT > SAVE_INTERVAL) { this.saveT = 0; this.save(); }
    if (this.net && this.net.tick) this.net.tick(Date.now());
    this.ui.tick(dt, this);
  }

  _handleInput() {
    const q = this.input.consume();
    const player = this.player;
    for (const a of q) {
      if (a.type === 'attack') this.attack();
      else if (a.type === 'skill') this.useSkill(a.n);
      else if (a.type === 'interact') this.interact();
      else if (a.type === 'close') this.ui.closePanels();
    }
    if (this.input.attackHeld) this.attack();
  }

  attack() {
    const p = this.player;
    if (p.dead) return;
    const wanted = { melee: 'strike', ranged: 'shot', energy: 'bolt' }[p.activePath] || 'strike';
    // a path whose basic attack has not been learned falls back to the one attack everyone has
    const basic = p.known[wanted] ? wanted : 'strike';
    useAbility(this.world, p, basic);
  }

  // The skills the player has actually found, in a stable order. Unknown ones are not listed anywhere.
  knownSkills() {
    const p = this.player;
    return Object.values(ABILITIES).filter((a) => p.known[a.id] && !['strike', 'shot', 'bolt'].includes(a.id));
  }

  useSkill(n) {
    const p = this.player;
    const list = this.knownSkills().filter((a) => a.path === p.activePath);
    const ab = list[n - 1];
    if (ab) useAbility(this.world, p, ab.id);
  }

  nearestNPC() {
    let best = null, bd = 64;
    for (const n of this.world.query('npc')) {
      const d = Math.hypot(n.x - this.player.x, n.y - this.player.y);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  interact() {
    const npc = this.nearestNPC();
    if (!npc) { this.ui.toast(this.ui.t('empty')); return; }
    this.audio.play('ui_click');
    if (npc.role === 'shop') this.ui.openShop();
    else if (npc.role === 'charity') this.ui.openCharity();
    else if (npc.role === 'healer') this.ui.openHealer();
    else this.ui.openQuests();
  }

  // ---------- learning: abilities are found, never granted ----------
  learnAbility(id) {
    const ab = ABILITIES[id];
    if (!ab || this.player.known[id]) return false;
    this.player.known[id] = true;
    this.ui.toast('تعلّمت: ' + ab.ar);
    this.audio.play('levelup');
    this.ui.refresh();
    return true;
  }

  trainerOffers(npcId) {
    return Object.values(ABILITIES).filter((a) => a.source && a.source.type === 'trainer' && a.source.npc === npcId && !this.player.known[a.id]);
  }

  learnFromTrainer(npcId, abilityId) {
    const ab = ABILITIES[abilityId];
    if (!ab || !ab.source || ab.source.npc !== npcId) return false;
    const price = ab.source.price || 0;
    if (this.player.gold < price) { this.ui.toast(this.ui.t('not_enough')); return false; }
    this.player.gold -= price;
    return this.learnAbility(abilityId);
  }

  // Gems are earned by play (bosses, rare creatures, caches) and buy a scroll at a fixed price:
  // a guaranteed second route to an ability, never a random one.
  abilityScrollsForSale() {
    return Object.values(ABILITIES)
      .filter((a) => !a.innate && !this.player.known[a.id])
      .map((ability) => ({ ability, price: 3 }));
  }

  buyAbilityScroll(id) {
    const offer = this.abilityScrollsForSale().find((o) => o.ability.id === id);
    if (!offer) return false;
    if (this.player.gems < offer.price) { this.ui.toast('جواهر غير كافية'); return false; }
    this.player.gems -= offer.price;
    this.audio.play('coin');
    return this.learnAbility(id);
  }

  // ---------- upgrading: fixed cost, materials, guaranteed result ----------
  upgradeCost(slot) {
    const lvl = this.player.upgrades[slot] || 0;
    return { level: lvl, gold: UPGRADE.cost(lvl), materials: UPGRADE.materials(lvl), maxed: lvl >= UPGRADE.maxLevel };
  }

  upgradeEquipment(slot) {
    const p = this.player;
    const c = this.upgradeCost(slot);
    if (c.maxed) return false;
    if (p.gold < c.gold) { this.ui.toast(this.ui.t('not_enough')); return false; }
    for (const [id, n] of Object.entries(c.materials)) {
      if (countItem(p, id) < n) { this.ui.toast('تحتاج مواد: ' + (ITEMS[id] ? ITEMS[id].ar : id) + ' ×' + n); return false; }
    }
    p.gold -= c.gold;
    for (const [id, n] of Object.entries(c.materials)) removeItem(p, id, n);
    p.upgrades[slot] = c.level + 1;
    this.audio.play('build');
    this.ui.toast('تطوير ناجح: +' + p.upgrades[slot] + (slot === 'weapon' ? ' هجوم' : ' دفاع'));
    this.ui.refresh();
    return true;
  }

  // ---------- economy ----------
  buy(id) {
    const it = ITEMS[id];
    if (!it) return false;
    if (this.player.gold < it.price) { this.ui.toast(this.ui.t('not_enough')); return false; }
    if (!addItem(this.player, id, 1)) { this.ui.toast(this.ui.t('full_bag')); return false; }
    this.player.gold -= it.price;
    this.audio.play('coin');
    this.ui.refresh();
    return true;
  }

  sell(id) {
    const idx = this.player.inventory.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    const it = ITEMS[id];
    const price = sellPriceOf(it);   // one published price everywhere, never a second formula
    removeItem(this.player, id, 1);
    this.player.gold += price;
    this.audio.play('coin');
    this.ui.refresh();
    return true;
  }

  equip(id) {
    const it = ITEMS[id];
    if (!it) return false;
    const slot = it.kind === 'weapon' ? 'weapon' : it.kind === 'armor' ? 'armor' : null;
    if (!slot) return false;
    // gear is physical: it needs the strength to wear it. Knowledge (abilities) is different.
    if (it.reqLevel && this.player.level < it.reqLevel) {
      this.ui.toast('تحتاج المستوى ' + it.reqLevel + ' لتجهيز ' + it.ar + ' (أنت ' + this.player.level + ')');
      this.audio.play('deny', { vol: 0.5 });
      return false;
    }
    const owned = this.player.inventory.find((s) => s.id === id);
    if (!owned) return false;
    removeItem(this.player, id, 1);
    if (this.player.equipment[slot]) addItem(this.player, this.player.equipment[slot], 1);
    this.player.equipment[slot] = id;
    this.audio.play('ui_click');
    this.ui.refresh();
    return true;
  }

  consume(id) {
    const it = ITEMS[id];
    if (!it || (it.kind !== 'potion' && it.kind !== 'food')) return false;
    if (it.reqLevel && this.player.level < it.reqLevel) {
      this.ui.toast('تحتاج المستوى ' + it.reqLevel + ' لاستخدام ' + it.ar);
      return false;
    }
    if (!removeItem(this.player, id, 1)) return false;
    if (it.heal) this.player.hp = Math.min(this.player.maxHp, this.player.hp + it.heal);
    if (it.energy) this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + it.energy);
    this.audio.play('drink');
    this.ui.refresh();
    return true;
  }

  // What the tracker points at right now, or null.
  objective() {
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (!st || st.state !== 'active') continue;
      return { quest: q, state: st, target: this._objectiveTarget(q) };
    }
    return null;
  }

  _objectiveTarget(q) {
    const p = this.player;
    if (q.goal.type === 'donate') {
      const n = this.world.query('npc').find((n2) => n2.role === 'charity');
      return n ? { x: n.x, y: n.y, kind: 'npc' } : null;
    }
    if (q.goal.type === 'collect') {
      const d = this.world.query('drop')[0];
      if (d) return { x: d.x, y: d.y, kind: 'drop' };
    }
    let best = null, bd = 1e9;
    for (const m of this.world.query('monster')) {
      if (m.dead) continue;
      if (q.goal.type === 'kill' && m.type !== q.goal.monster) continue;
      const dd = Math.hypot(m.x - p.x, m.y - p.y);
      if (dd < bd) { bd = dd; best = m; }
    }
    return best ? { x: best.x, y: best.y, kind: 'monster' } : null;
  }

  donate(amount) {
    if (this.player.gold < amount) { this.ui.toast(this.ui.t('not_enough')); return false; }
    this.player.gold -= amount;
    this.player.sadaqah.total += amount;
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (st && st.state === 'active' && q.goal.type === 'donate') {
        st.progress = Math.min(q.goal.count, st.progress + amount);
        if (st.progress >= q.goal.count) { st.state = 'done'; this.ui.toast(this.ui.t('questdone')); this.audio.play('quest'); }
      }
    }
    this.player.sadaqah.boostUntil = this.world.time + 900;
    addXP(this.world, this.player, Math.round(amount * 0.5));
    this.audio.play('coin');
    this.ui.toast(this.ui.t('sadaqah_boost'));
    this.ui.refresh();
    return true;
  }

  buildFacility(id) {
    const def = FACILITIES.find((f) => f.id === id);
    const f = this.facilities.find((x) => x.id === id);
    if (!def || !f) return false;
    const cost = Math.round(def.cost * Math.pow(1.8, f.lvl));
    if (this.player.gold < cost) { this.ui.toast(this.ui.t('not_enough')); return false; }
    if (f.lvl >= def.max) return false;
    this.player.gold -= cost;
    f.lvl++;
    f.lastCollect = Date.now();
    this.audio.play('build');
    this.ui.refresh();
    return true;
  }

  collectFacility(id) {
    const def = FACILITIES.find((f) => f.id === id);
    const f = this.facilities.find((x) => x.id === id);
    if (!def || !f || f.lvl === 0) return false;
    const mins = (Date.now() - f.lastCollect) / 60000;
    const amount = Math.floor(mins * def.rate * f.lvl);
    if (amount <= 0) return false;
    const cap = 20 * f.lvl;
    const give = Math.min(amount, cap);
    if (!addItem(this.player, def.produces, give)) { this.ui.toast(this.ui.t('full_bag')); return false; }
    f.lastCollect = Date.now();
    this.audio.play('pickup');
    this.ui.refresh();
    return true;
  }

  // ---------- crafting: the second outlet for gathered materials ----------
  canCraft(recipe) {
    return Object.entries(recipe.inputs).every(([id, n]) => countItem(this.player, id) >= n);
  }

  craft(recipeId) {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r) return false;
    const f = this.facilities.find((x) => x.id === r.facility);
    if (f && f.lvl === 0) { this.ui.toast('ابنِ الورشة أولاً'); return false; }
    if (!this.canCraft(r)) { this.ui.toast('المواد غير كافية'); this.audio.play('deny', { vol: 0.4 }); return false; }
    for (const [id, n] of Object.entries(r.inputs)) removeItem(this.player, id, n);
    if (!addItem(this.player, r.output, r.qty)) { this.ui.toast(this.ui.t('full_bag')); return false; }
    this.audio.play('build');
    this.ui.toast('صُنع: ' + (ITEMS[r.output] ? ITEMS[r.output].ar : r.output));
    this.ui.refresh();
    return true;
  }

  // The merchant's published buyback price for anything in the bag, so nothing is sold blind.
  sellOffers() {
    return this.player.inventory.map((slot) => {
      const it = ITEMS[slot.id];
      if (!it) return null;
      return { id: slot.id, n: slot.n, price: sellPriceOf(it), base: it.price, name: it.ar };
    }).filter(Boolean);
  }

  // ---------- quests ----------
  acceptQuest(id) {
    if (this.player.quests[id]) return false;
    const q = QUESTS.find((x) => x.id === id);
    if (!q) return false;
    this.player.quests[id] = { state: 'active', progress: 0 };
    this.ui.toast(q.ar);
    this.ui.refresh();
    return true;
  }

  claimQuest(id) {
    const q = QUESTS.find((x) => x.id === id);
    const st = this.player.quests[id];
    if (!q || !st || st.state !== 'done') return false;
    st.state = 'claimed';
    this.player.gold += q.reward.gold;
    addXP(this.world, this.player, q.reward.xp);
    if (q.reward.item) addItem(this.player, q.reward.item, 1);
    if (q.reward.ability) this.learnAbility(q.reward.ability);
    this.audio.play('quest');
    this.ui.refresh();
    return true;
  }

  _onPickup(id, n) {
    if (id.startsWith('ability_')) { this.learnAbility(id.slice(8)); return; }
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (!st || st.state !== 'active') continue;
      if (q.goal.type === 'collect' && q.goal.item === id) {
        st.progress = Math.min(q.goal.count, st.progress + n);
        if (st.progress >= q.goal.count) { st.state = 'done'; this.ui.toast(this.ui.t('questdone')); this.audio.play('quest'); }
      }
    }
  }

  _handleEvents() {
    const events = this.world.drain();
    for (const ev of events) {
      switch (ev.type) {
        case 'sfx': this.audio.play(ev.data.name); break;
        case 'damage':
          this.particles.float(ev.data.x, ev.data.y, String(ev.data.amount), ev.data.onPlayer ? '#ff8a7a' : (ev.data.crit ? '#ffd166' : '#fff2d0'), ev.data.crit);
          break;
        case 'hitSpark': this.particles.burst(ev.data.x, ev.data.y, 7, '#ffd9a0', { speed: 90, life: 0.3, size: 2.5 }); break;
        case 'slash': this.particles.slash(ev.data.x, ev.data.y, ev.data.dir, ev.data.range, ev.data.aoe); break;
        case 'heal':
          this.particles.float(ev.data.x, ev.data.y - 24, '+' + ev.data.amount, '#8fd08f');
          this.particles.burst(ev.data.x, ev.data.y, 12, '#9be08f', { speed: 40, life: 0.7, gravity: -30 });
          break;
        case 'shield': this.particles.burst(ev.data.x, ev.data.y, 16, '#8fc8ff', { speed: 70, life: 0.6 }); break;
        case 'monsterAttack': monsterHitPlayer(this.world, ev.data.monster, ev.data.player); break;
        case 'levelup':
          this.ui.toast(this.ui.t('levelup') + ' ' + ev.data.level);
          this.particles.burst(this.player.x, this.player.y, 26, '#ffe9a8', { speed: 110, life: 0.9, gravity: -40 });
          this.audio.play('levelup');
          this.ui.refresh();
          break;
        case 'lootRoll': rollLoot(this.world, ev.data.monster, ev.data.def); break;
        case 'rareDrop': {
          const unknown = Object.values(ABILITIES).filter((a) => !a.innate && !this.player.known[a.id]);
          if (unknown.length && Math.random() < 0.35) {
            const pick = unknown[Math.floor(Math.random() * unknown.length)];
            createDrop(this.world, 'ability_' + pick.id, ev.data.x + 10, ev.data.y, 1);
          }
          break;
        }
        case 'gold': break;
        case 'shake': this.camera.shake(ev.data.amount); break;
        case 'hitstop': this.hitstop = Math.max(this.hitstop, ev.data.t); break;
        case 'warn': this.ui.toast(this.ui.t(ev.data.key)); break;
        case 'refused': this._onRefused(ev.data); break;
        case 'pickup': this.ui.refresh(); break;
        case 'playerDied': this._onPlayerDied(); break;
        case 'questKill': this._onKill(ev.data.monster); break;
        case 'pathup': this.ui.toast(this.ui.t('levelup')); break;
        default: break;
      }
    }
  }

  // Everyone else drifts toward the room's position instead of snapping, so a slow link looks like
  // walking rather than teleporting.
  _updatePeers(dt) {
    for (const e of this.peers.values()) {
      const k = Math.min(1, dt * 10);
      const dx = e.tx - e.x, dy = e.ty - e.y;
      if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
        e.x += dx * k; e.y += dy * k;
        e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        if (e.anim.state !== 'walk') { e.anim.state = 'walk'; e.anim.t = 0; }
        advanceAnim(e, dt);
      } else if (e.anim.state === 'walk') { e.anim.state = 'idle'; e.anim.t = 0; }
    }
  }

  // Our own motion goes to the room as intent, at the rate the server accepts. The server decides
  // what really happened; this is only a prediction until the next snapshot corrects it.
  _sendIntent(dt) {
    if (!this.net || !this.net.online) return;
    this.netAcc += dt;
    if (this.netAcc < 0.05) return;
    this.netAcc = 0;
    const dx = this.player.x - this.sentX, dy = this.player.y - this.sentY;
    if (!dx && !dy) return;
    const c = clampMove(dx, dy);
    this.sentX = this.player.x; this.sentY = this.player.y;
    this.net.send(moveMsg(c.dx, c.dy, this.player.dir));
  }

  _syncPeers(list) {
    const seen = new Set();
    for (const p of list || []) {
      if (!p || !p.id) continue;
      if (this.net && p.id === this.net.selfId) continue;
      seen.add(p.id);
      let e = this.peers.get(p.id);
      if (!e) {
        e = createPeer(this.world, p.id, p.name, p.x, p.y);
        this.peers.set(p.id, e);
      }
      e.tx = p.x; e.ty = p.y;
      if (typeof p.hp === 'number') e.hp = p.hp;
      if (typeof p.level === 'number') e.level = p.level;
      if (p.name) { e.name = p.name; e.label = p.name; }
    }
    for (const [id, e] of [...this.peers]) {
      if (seen.has(id)) continue;
      this.world.destroy(e);
      this.peers.delete(id);
    }
  }

  // A player must never be left wondering why a button did nothing.
  _onRefused(d) {
    if (d.reason === 'energy') this.ui.toast('الطاقة لا تكفي: تحتاج ' + d.need);
    else if (d.reason === 'cooldown') this.ui.toast('بعد ' + d.left.toFixed(1) + ' ثانية');
    this.audio.play('deny', { vol: 0.5, throttleMs: 120 });
  }

  _onKill(monsterType) {
    for (const q of QUESTS) {
      const st = this.player.quests[q.id];
      if (!st || st.state !== 'active') continue;
      if (q.goal.type === 'kill' && q.goal.monster === monsterType) {
        st.progress = Math.min(q.goal.count, st.progress + 1);
        if (st.progress >= q.goal.count) { st.state = 'done'; this.ui.toast(this.ui.t('questdone')); this.audio.play('quest'); }
      }
    }
  }

  _onPlayerDied() {
    this.player.dead = false;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;
    this.player.x = this.map.spawn.x; this.player.y = this.map.spawn.y;
    this.player.invuln = 2;
    this.camera.snap(this.player.x, this.player.y);
    this.ui.toast(this.ui.t('respawn'));
    this.ui.refresh();
  }

  _updateEnv() {
    // darkness ramps through the night part of the cycle
    const t = this.dayTime;
    let dark = 0;
    if (t < 0.2) dark = 0.55 * (1 - t / 0.2);
    else if (t > 0.78) dark = 0.55 * ((t - 0.78) / 0.22);
    this.env.darkness = dark;
    this.env.rain = (Math.floor(this.world.time / 120) % 5) === 3;
  }

  // Ambience is mixed from the environment: wind always, rain in the rain, water near water,
  // birds by day. Looping noise only, never music.
  _updateAmbient(dt) {
    if (!this.audio || !this.audio.ctx) return;
    this.ambientT += dt;
    if (this.ambientT > 0.4) {
      this.ambientT = 0;
      this.audio.setLoop('wind_loop', 0.10 + (this.env.rain ? 0.05 : 0));
      this.audio.setLoop('rain_loop', this.env.rain ? 0.20 : 0);
      let near = false;
      const p = this.player;
      for (let a = 0; a < 8 && !near; a++) {
        const ang = a / 8 * Math.PI * 2;
        for (const r of [40, 80, 130]) {
          if (tileAt(this.map, p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r) === T.WATER) { near = true; break; }
        }
      }
      this.nearWater = near;
      this.audio.setLoop('water_loop', near ? 0.16 : 0);
    }
    this.birdT -= dt;
    if (this.birdT <= 0) {
      this.birdT = 14 + Math.random() * 20;
      if (this.env.darkness < 0.2 && !this.env.rain) this.audio.play('birds', { vol: 0.10, rate: 0.9 + Math.random() * 0.3, throttleMs: 0 });
    }
  }

  save() {
    const st = serializePlayer(this.player);
    st.facilities = this.facilities;
    st.lang = this.ui.lang;
    Save.write(st);
    this.ui.flashSaved();
  }

  // The freedom metric the real player department reports every version:
  // how many distinct things could the player choose to do right now?
  freedom() {
    const p = this.player;
    const near = (e, r) => Math.hypot(e.x - p.x, e.y - p.y) < r;
    const monsterTypes = new Set();
    let fightable = 0;
    for (const m of this.world.query('monster')) {
      if (m.dead || !near(m, 900)) continue;
      monsterTypes.add(m.type);
      if (m.dmg < p.maxHp * 0.6) fightable++;
    }
    const npcs = this.world.query('npc').filter((n) => near(n, 400)).length;
    const drops = this.world.query('drop').length;
    const questsAvailable = QUESTS.filter((q) => !p.quests[q.id]).length + QUESTS.filter((q) => p.quests[q.id] && p.quests[q.id].state === 'active').length;
    const affordable = SHOP_STOCK.filter((id) => ITEMS[id] && ITEMS[id].price <= p.gold).length;
    const buildable = FACILITIES.filter((f) => {
      const st = this.facilities.find((x) => x.id === f.id);
      return st && st.lvl < f.max && Math.round(f.cost * Math.pow(1.8, st.lvl)) <= p.gold;
    }).length;
    const knownList = Object.values(ABILITIES).filter((a) => p.known[a.id]);
    const usable = knownList.filter((a) => a.path === p.activePath && a.cost <= p.energy).length;
    // discovery opportunities count too: the metric measures freedom, not just power
    const trainersInReach = this.world.query('npc').filter((n) => near(n, 400) && this.trainerOffers(n.npcId).length > 0).length;
    const cachesUnopened = this.world.query('drop').filter((d) => d.cache).length;
    const rareInRange = this.world.query('monster').filter((m) => !m.dead && m.rare && near(m, 900)).length;
    const abilities = usable;
    const biomes = new Set();
    for (let a = 0; a < 16; a++) {
      for (const r of [200, 500, 900, 1400]) {
        const x = p.x + Math.cos(a / 16 * Math.PI * 2) * r, y = p.y + Math.sin(a / 16 * Math.PI * 2) * r;
        if (x < 0 || y < 0 || x > this.map.w * TILE || y > this.map.h * TILE) continue;
        biomes.add(tileAt(this.map, x, y));
      }
    }
    const score = monsterTypes.size + npcs + Math.min(drops, 6) + questsAvailable + Math.min(affordable, 6)
      + buildable + abilities + Math.min(biomes.size, 8) + (fightable > 0 ? 2 : 0)
      + trainersInReach * 2 + Math.min(cachesUnopened, 6) + Math.min(rareInRange, 3);
    return {
      score,
      breakdown: {
        monsterTypesNearby: monsterTypes.size, fightable, npcsInReach: npcs, lootOnGround: drops,
        questsAvailable, shopAffordable: affordable, buildingsBuildable: buildable,
        abilitiesKnown: knownList.length, abilitiesUsable: abilities, terrainKindsInReach: biomes.size,
        trainersWithSomethingToTeach: trainersInReach, cachesUnopened, rareSpawnsInRange: rareInRange
      }
    };
  }

  get facilityDefs() { return FACILITIES; }
  get recipeDefs() { return RECIPES; }
  get shopStock() { return SHOP_STOCK; }
  get questDefs() { return QUESTS; }
  get monsterDefs() { return MONSTERS; }
}
