import { t, name, setLang, getLang } from '../data/i18n.js';
import { ITEMS, RARITY, sellPriceOf } from '../data/items.js';
import { ABILITIES } from '../data/abilities.js';
import { QUESTS } from '../data/quests.js';
import { TILE } from '../data/config.js';
import { T } from '../world/map.js';
import { itemIcon, uiIcon } from '../data/icons.js';
import { applyIcon } from './icons.js';

const BAD_WORDS = ['كلب', 'حمار', 'غبي', 'خرا', 'زبالة', 'لعنة', 'shit', 'fuck', 'damn', 'bitch', 'idiot', 'stupid'];
export function filterChat(text) {
  let out = String(text).slice(0, 140);
  for (const w of BAD_WORDS) out = out.replace(new RegExp(w, 'gi'), '***');
  return out;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class UI {
  constructor(root, game, audio, input) {
    this.root = root; this.game = game; this.audio = audio; this.input = input;
    this.lang = 'ar';
    this.panel = null;
    this.toastEl = null;
    this.savedEl = null;
    this.chat = [{ sys: true, text: '— ' + t('offline') + ' —' }];
    this.minimapT = 0;
    this._build();
  }

  t(key) { return t(key); }

  _build() {
    const r = this.root;
    r.innerHTML = '';
    this.top = el('div', 'hud-top');
    // HUD: health and energy top-left with the level, alerts and menu top-right, coins bottom-right.
    const topLeft = el('div', 'hud-left');
    const bars = el('div', 'hud-plate bars');
    bars.setAttribute('data-hud', 'status');
    const lvlRow = el('div', 'lvl-row');
    this.lvlEl = el('div', 'lvl', '1');
    this.lvlEl.style.marginLeft = 'auto';
    const nameTag = el('div', 'lvl', t('level') || 'المستوى');
    lvlRow.append(nameTag, this.lvlEl);
    this.hpBar = el('div', 'bar hp'); this.hpFill = el('i'); this.hpBar.appendChild(this.hpFill);
    this.enBar = el('div', 'bar en'); this.enFill = el('i'); this.enBar.appendChild(this.enFill);
    this.xpBar = el('div', 'bar xp'); this.xpFill = el('i'); this.xpBar.appendChild(this.xpFill);
    bars.append(lvlRow, this.hpBar, this.enBar, this.xpBar);
    this.mini = el('div', 'minimap');
    this.mini.setAttribute('data-hud', 'minimap');
    this.miniCanvas = el('canvas'); this.miniCanvas.width = 74; this.miniCanvas.height = 74;
    this.mini.appendChild(this.miniCanvas);

    topLeft.append(bars, this.mini);

    const topRight = el('div', 'hud-right');
    const iconBtn = (icon, fn, hud) => {
      const b = el('button', 'icon-btn');
      if (hud) b.setAttribute('data-hud', hud);
      b.appendChild(this.iconSpan(uiIcon(icon), icon));
      b.addEventListener('click', fn);
      return b;
    };
    this.chatBtn = iconBtn('chat', () => this.openChat(), 'icon-chat');
    this.bellBtn = iconBtn('bell', () => this.openQuests(), 'icon-alerts');
    this.menuBtn = iconBtn('gear', () => this.openSettings(), 'icon-settings');
    const iconRow = el('div', 'hud-row');
    iconRow.append(this.chatBtn, this.bellBtn, this.menuBtn);
    topRight.append(iconRow);
    this.top.append(topRight, topLeft);

    // coins live at the bottom right, above the attack thumb
    this.coinChip = el('div', 'coin-chip');
    this.coinChip.setAttribute('data-hud', 'coins');
    this.goldEl = el('div', '');
    this.gemEl = el('div', '');
    this.coinChip.append(this.goldEl, this.gemEl);

    this.toasts = el('div', 'toasts');
    this.savedEl = el('div', 'saved', t('saved'));

    const controls = el('div', 'controls');
    controls.setAttribute('data-hud', 'actions');
    const skills = el('div', 'skills');
    this.skillBtns = [];
    for (let i = 0; i < 3; i++) {
      const b = el('button', 'btn-round', '\u00b7');
      b.setAttribute('data-hud', 'skill' + (i + 1));
      b.addEventListener('touchstart', (e) => { e.preventDefault(); this.input.press('skill', i + 1); });
      b.addEventListener('click', () => this.input.press('skill', i + 1));
      skills.appendChild(b); this.skillBtns.push(b);
    }
    const attack = el('button', 'btn-round main'); attack.appendChild(this.iconSpan(uiIcon('sword'), 'sword'));
    attack.setAttribute('data-hud', 'attack');
    attack.addEventListener('touchstart', (e) => { e.preventDefault(); this.input.setAttackHeld(true); });
    attack.addEventListener('touchend', () => this.input.setAttackHeld(false));
    attack.addEventListener('touchcancel', () => this.input.setAttackHeld(false));
    attack.addEventListener('click', () => this.input.press('attack'));
    const bottomRow = el('div', 'row');
    bottomRow.append(attack, this.coinChip);
    controls.append(skills, bottomRow);
    this.controls = controls;

    // the game menus sit in the top band beside the alerts, so the thumbs stay free
    const menuRow = el('div', 'hud-row');
    const mk = (icon, fn, hud) => {
      const b = el('button', 'icon-btn');
      b.setAttribute('data-hud', hud);
      b.appendChild(this.iconSpan(uiIcon(icon), icon));
      b.addEventListener('click', fn);
      menuRow.appendChild(b);
      return b;
    };
    this.dockBtns = {
      bag: mk('bag', () => this.openBag(), 'menu-bag'),
      skills: mk('spark', () => this.openSkills(), 'menu-skills'),
      quests: mk('scroll', () => this.openQuests(), 'menu-quests'),
      build: mk('hall', () => this.openFacilities(), 'menu-hall')
    };
    this.dockBtns.chat = this.chatBtn;
    this.dockBtns.settings = this.menuBtn;
    topRight.append(menuRow);

    // the left thumb keeps the potions and the interact button in one column, evenly spaced
    const leftControls = el('div', 'left-controls');
    leftControls.setAttribute('data-hud', 'left');
    const interact = el('button', 'btn-round'); interact.appendChild(this.iconSpan(uiIcon('hand'), 'hand'));
    interact.setAttribute('data-hud', 'interact');
    interact.addEventListener('click', () => this.input.press('interact'));
    this.interactBtn = interact;

    const quickBtn = (itemId, icon, hud) => {
      const b = el('button', 'btn-round');
      b.setAttribute('data-hud', hud);
      b.appendChild(this.iconSpan(uiIcon(icon), icon));
      b.addEventListener('click', () => { this.game.consume(itemId); this.refresh(); });
      return b;
    };
    this.healBtn = quickBtn('potion_hp', 'potion', 'potion-heal');
    this.energyBtn = quickBtn('potion_en', 'gem', 'potion-energy');
    leftControls.append(interact, this.healBtn, this.energyBtn);
    this.leftControls = leftControls;

    this.hint = el('div', 'hint', t('hint_move'));
    this.hint.setAttribute('data-hud', 'hint');
    this.tracker = el('div', 'tracker');
    this.tracker.setAttribute('data-hud', 'tracker');
    this.trackerDismissed = false;
    this.tracker.addEventListener('click', () => { this.trackerDismissed = true; this.tracker.style.display = 'none'; });

    // one row owns the bottom of the screen: the actions, the hint, and the left cluster. A flex row
    // cannot overlap itself, so the hint can never run under a button at any screen width.
    const bottomBar = el('div', 'bottom');
    bottomBar.setAttribute('data-hud', 'bottom');
    bottomBar.append(controls, this.hint, leftControls);
    this.bottomBar = bottomBar;
    // the top band is one flow: the plate and icons, the toasts, then the objective line. Its measured
    // bottom is where the world labels may start, so no label is ever covered by the top furniture.
    const hudWrap = el('div', 'hud-wrap');
    hudWrap.setAttribute('data-hud', 'topband');
    hudWrap.append(this.top, this.toasts, this.tracker);
    this.hudWrap = hudWrap;
    r.append(hudWrap, this.savedEl, bottomBar);
    // the hint stays until the player dismisses it: no message should vanish before it is read
    this.hint.addEventListener('click', () => { this.hint.style.display = 'none'; });
    setTimeout(() => { this.hint.style.opacity = '0.75'; }, 12000);
  }

  // The band the world labels may use: below the top cluster, above the bottom controls. Measured
  // from the live DOM so it is right at every screen size, and cached until the next resize.
  safeBand() {
    const h = window.innerHeight;
    const top = this.hudWrap ? this.hudWrap.getBoundingClientRect().bottom : 0;
    const bottom = this.bottomBar ? h - this.bottomBar.getBoundingClientRect().top : 0;
    return { top: Math.round(top), bottom: Math.round(bottom) };
  }

  toast(msg) {
    const n = el('div', 'toast', msg);
    this.toasts.appendChild(n);
    setTimeout(() => { n.style.opacity = '0'; n.style.transition = 'opacity .4s'; }, 1700);
    setTimeout(() => n.remove(), 2200);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  flashSaved() {
    this.savedEl.style.opacity = '1';
    setTimeout(() => { this.savedEl.style.opacity = '0'; }, 900);
  }

  setLangAndRebuild(l) {
    setLang(l); this.lang = l; getLang();
    if (this.game && this.game.renderer) this.game.renderer.lang = l;
    document.documentElement.lang = l === 'ar' ? 'ar' : 'en';
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
    this.closePanels();
    this._build();
    this.refresh();
  }

  refresh() {
    const p = this.game.player;
    if (!p) return;
    const hpPct = Math.max(0, p.hp / p.maxHp) * 100;
    this.hpFill.style.width = hpPct + '%';
    this.enFill.style.width = Math.max(0, p.energy / p.maxEnergy) * 100 + '%';
    this.xpFill.style.width = Math.min(100, (p.xp / p.xpNext) * 100) + '%';
    this.lvlEl.textContent = t('level') + ' ' + p.level;
    this.goldEl.textContent = '';
    this.goldEl.appendChild(this.iconSpan(uiIcon('coin'), 'coin'));
    this.goldEl.appendChild(el('span', 'num', ' ' + p.gold));
    this.gemEl.textContent = '';
    this.gemEl.appendChild(this.iconSpan(uiIcon('gem'), 'gem'));
    this.gemEl.appendChild(el('span', 'num', ' ' + p.gems));
    const list = this.game.knownSkills().filter((a) => a.path === p.activePath);
    this.skillBtns.forEach((b, i) => {
      const ab = list[i];
      if (!ab) { b.textContent = '·'; b.style.visibility = 'hidden'; return; }
      b.style.visibility = 'visible';
      b.textContent = name(ab);
      b.classList.toggle('cool', (p.cooldowns[ab.id] || 0) > 0 || p.energy < ab.cost);
    });
  }

  tick(dt, game) {
    this.refresh();
    this.refreshTracker(game);
    this.minimapT += dt;
    if (this.minimapT > 0.2) { this.minimapT = 0; this.drawMinimap(game); }
  }

  // The one line a new player needs: what to do now, and how far along they are.
  refreshTracker(game) {
    if (this.trackerDismissed) { this.tracker.style.display = 'none'; return; }
    this.tracker.style.display = 'block';
    const o = game.objective && game.objective();
    let text;
    if (o) {
      const q = o.quest;
      const prog = q.goal.type === 'kill' || q.goal.type === 'collect' || q.goal.type === 'donate'
        ? ' ' + o.state.progress + '/' + q.goal.count : '';
      text = (o.state.state === 'done' ? t('claim') + ': ' : '') + name(q) + prog;
    } else {
      text = 'استكشف كما تشاء — المهام تلميحات فقط';
    }
    if (this.tracker.textContent !== text) this.tracker.textContent = text;
  }

  drawMinimap(game) {
    const c = this.miniCanvas, g = c.getContext('2d');
    const m = game.map, p = game.player;
    const span = 26;
    const px = Math.floor(p.x / TILE), py = Math.floor(p.y / TILE);
    g.fillStyle = '#0a0f17'; g.fillRect(0, 0, c.width, c.height);
    const cell = c.width / (span * 2);
    for (let y = -span; y < span; y++) {
      for (let x = -span; x < span; x++) {
        const tx = px + x, ty = py + y;
        if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) continue;
        const tt = m.tiles[ty * m.w + tx];
        let col = '#3f6b4a';
        if (tt === T.WATER) col = '#2c5c7a';
        else if (tt === T.SAND || tt === T.SAND2) col = '#c2a877';
        else if (tt === T.TREE) col = '#2f5a3c';
        else if (tt === T.WALL) col = '#6c7379';
        else if (tt === T.DIRT || tt === T.PLANK) col = '#6b563c';
        else if (tt === T.CAVE || tt === T.ROCK) col = '#4a5157';
        g.fillStyle = col;
        g.fillRect((x + span) * cell, (y + span) * cell, cell + 0.5, cell + 0.5);
      }
    }
    g.fillStyle = '#d8b25a';
    for (const n of game.world.query('npc')) {
      const nx = Math.floor(n.x / TILE) - px, ny = Math.floor(n.y / TILE) - py;
      if (Math.abs(nx) < span && Math.abs(ny) < span) g.fillRect((nx + span) * cell, (ny + span) * cell, cell, cell);
    }
    g.fillStyle = '#c0483f';
    for (const mo of game.world.query('monster')) {
      if (mo.dead) continue;
      const nx = Math.floor(mo.x / TILE) - px, ny = Math.floor(mo.y / TILE) - py;
      if (Math.abs(nx) < span && Math.abs(ny) < span) g.fillRect((nx + span) * cell, (ny + span) * cell, cell, cell);
    }
    // where the current objective is, so the player always knows which way to walk
    const o = game.objective && game.objective();
    if (o && o.target) {
      const ox = Math.floor(o.target.x / TILE) - px, oy = Math.floor(o.target.y / TILE) - py;
      if (Math.abs(ox) < span && Math.abs(oy) < span) {
        g.fillStyle = '#8fbf5a';
        g.fillRect((ox + span) * cell - 1, (oy + span) * cell - 1, cell + 2, cell + 2);
      }
    }
    g.fillStyle = '#fff';
    g.fillRect(span * cell - 1, span * cell - 1, cell + 2, cell + 2);
  }

  closePanels() { if (this.panel) { this.panel.remove(); this.panel = null; } }

  _panel(title, buildBody, tabs) {
    this.closePanels();
    const sheet = el('div', 'sheet');
    const panel = el('div', 'panel');
    const head = el('header');
    head.appendChild(el('h3', '', title));
    const close = el('button', '', '✕');
    close.addEventListener('click', () => this.closePanels());
    head.appendChild(close);
    panel.appendChild(head);
    if (tabs) panel.appendChild(tabs);
    const body = el('div', 'body');
    panel.appendChild(body);
    buildBody(body);
    sheet.appendChild(panel);
    sheet.addEventListener('click', (e) => { if (e.target === sheet) this.closePanels(); });
    this.root.appendChild(sheet);
    this.panel = sheet;
    return body;
  }

  // one span, one icon, resolved from the icon sheets at draw time; falls back to the old sheet class
  // if a frame is missing so a screen never breaks while the real sheets are on their way
  iconSpan(spec, fallbackClass) {
    const span = el('span', 'ic' + (fallbackClass ? ' ic-' + fallbackClass : ''), '');
    const assets = this.assets || (this.game && this.game.assets) || null;
    if (!applyIcon(span, assets, spec) && fallbackClass) span.className = 'ic ic-' + fallbackClass;
    return span;
  }

  _row(parent, { nm, sub, chip, buttons, icon }) {
    const row = el('div', 'row');
    if (icon) {
      const ic = this.iconSpan(icon, null);
      ic.classList.add('row-ic');
      row.appendChild(ic);
    }
    const grow = el('div', 'grow');
    grow.appendChild(el('div', 'nm', nm));
    if (sub) grow.appendChild(el('div', 'sub', sub));
    row.appendChild(grow);
    if (chip) row.appendChild(el('span', 'chip', chip));
    for (const b of buttons || []) {
      const btn = el('button', b.primary ? 'primary' : '', b.label);
      if (b.disabled) btn.disabled = true;
      btn.addEventListener('click', () => { b.onClick(); });
      row.appendChild(btn);
    }
    parent.appendChild(row);
    return row;
  }

  openBag() {
    const p = this.game.player;
    this.audio.play('ui_open');
    this._panel(t('inventory'), (body) => {
      const eq = el('div', 'note');
      const w = p.equipment.weapon && ITEMS[p.equipment.weapon];
      const a = p.equipment.armor && ITEMS[p.equipment.armor];
      eq.textContent = 'سلاح: ' + (w ? name(w) : '—') + '   درع: ' + (a ? name(a) : '—');
      body.appendChild(eq);
      // what the gear in hand actually adds, so a swap can be judged without opening another panel
      body.appendChild(el('div', 'note', 'هجوم ' + (p.stats.atk + (p.__bonus ? p.__bonus.atk : 0)) + ' · دفاع ' + (p.stats.def + (p.__bonus ? p.__bonus.def : 0)) + ' · ذهب ' + p.gold));
      if (!p.inventory.length) body.appendChild(el('div', 'note', t('empty')));
      for (const stack of p.inventory) {
        const it = ITEMS[stack.id];
        if (!it) continue;
        const req = it.reqLevel || 1;
        const meets = p.level >= req;
        const reqText = it.reqLevel ? (meets ? ' · يحتاج مستوى ' + req : ' · يحتاج مستوى ' + req + ' (أنت ' + p.level + ')') : '';
        const buttons = [];
        if (it.kind === 'weapon' || it.kind === 'armor') {
          buttons.push({ label: meets ? t('equip') : 'مستوى ' + req, primary: meets, disabled: !meets, onClick: () => { this.game.equip(stack.id); this.openBag(); } });
        } else if (it.kind === 'potion' || it.kind === 'food') {
          buttons.push({ label: meets ? t('use') : 'مستوى ' + req, primary: meets, disabled: !meets, onClick: () => { this.game.consume(stack.id); this.openBag(); } });
        }
        buttons.push({ label: 'بيع بـ' + sellPriceOf(it) + ' ذهب', onClick: () => { this.game.sell(stack.id); this.openBag(); } });
        this._row(body, { nm: name(it) + (stack.n > 1 ? ' ×' + stack.n : ''), sub: (RARITY[it.rarity] ? name(RARITY[it.rarity]) : '') + reqText, chip: it.price + ' ذهب', buttons, icon: itemIcon(it.id) });
      }
    });
  }

  openSkills() {
    const p = this.game.player;
    this.audio.play('ui_open');
    this._panel(t('skills'), (body) => {
      const tabs = el('div', 'tabs');
      const paths = [['melee', t('melee')], ['ranged', t('ranged')], ['energy', t('energy_path')]];
      for (const [id, label] of paths) {
        const b = el('button', p.activePath === id ? 'on' : '', label);
        b.addEventListener('click', () => { p.activePath = id; this.audio.play('ui_click'); this.openSkills(); this.refresh(); });
        tabs.appendChild(b);
      }
      body.parentNode.insertBefore(tabs, body);
      const path = p.activePath;
      const pl = p.paths[path];
      body.appendChild(el('div', 'note', t('level') + ' ' + pl.lvl + ' · ' + Math.round(pl.xp) + '/' + Math.round(60 * Math.pow(pl.lvl, 1.4))));
      // Every ability is available from the first minute. The only costs are energy and time,
      // never a level requirement: freedom first.
      const known = Object.values(ABILITIES).filter((a) => p.known[a.id] && a.path === path);
      if (!known.length) body.appendChild(el('div', 'note', 'لم تكتشف قدرات لهذا المسار بعد. تعلّمها من مدرّب أو من مخبأ أو من مكافأة مهمة.'));
      for (const ab of known) {
        const desc = ab.heal ? '+' + Math.round(ab.heal * 100) + '% ' + t('hp')
          : ab.shield ? t('hp') + ' ' + Math.round(ab.shield * 100) + '%'
          : ab.dmg ? '×' + ab.dmg + ' ' + (ab.cost ? '· ' + ab.cost + '⚡' : '') : '';
        this._row(body, {
          nm: name(ab), sub: desc, chip: ab.cost ? ab.cost + '⚡' : '—',
          buttons: [{ label: t('use'), primary: true, onClick: () => { this.input.press('skill', this.game.knownSkills().filter((x) => x.path === path).indexOf(ab) + 1); this.closePanels(); } }]
        });
      }
    });
  }

  openQuests() {
    this.audio.play('ui_open');
    const p = this.game.player;
    this._panel(t('quests'), (body) => {
      for (const ab of this.game.trainerOffers('npc_guide')) {
        this._row(body, {
          nm: 'تعلّم: ' + name(ab), sub: ab.source.ar, chip: (ab.source.price || 0) + ' ذهب',
          buttons: [{ label: 'تعلّم', primary: true, onClick: () => { this.game.learnFromTrainer('npc_guide', ab.id); this.openQuests(); } }]
        });
      }
      for (const q of QUESTS) {
        const st = p.quests[q.id];
        const state = !st ? 'new' : st.state;
        const label = !st ? t('accept') : st.state === 'done' ? t('claim') : st.state === 'claimed' ? 'تم' : t('questprogress') + ' ' + st.progress + '/' + q.goal.count;
        const disabled = st && (st.state === 'claimed' || st.state === 'active');
        this._row(body, {
          nm: name(q), sub: name({ ar: q.desc_ar, en: q.desc_en }), chip: label,
          buttons: [{ label: !st ? t('accept') : t('claim'), primary: true, disabled, onClick: () => {
            if (!st) this.game.acceptQuest(q.id); else this.game.claimQuest(q.id);
            this.openQuests(); this.refresh();
          } }]
        });
      }
      body.appendChild(el('div', 'note', '💰 ' + t('reward') + ': ' + t('gold') + ' + ' + t('xp')));
    });
  }

  openShop() {
    this.audio.play('ui_open');
    const p = this.game.player;      // the shop reads the player's level and gems; without this it threw
    this._panel(t('shop'), (body) => {
      for (const id of this.game.shopStock) {
        const it = ITEMS[id];
        const meets = p.level >= (it.reqLevel || 1);
        this._row(body, {
          nm: name(it), sub: (RARITY[it.rarity] ? name(RARITY[it.rarity]) : '') + (it.atk ? ' · هجوم ' + it.atk : '') + (it.def ? ' · دفاع ' + it.def : '') + (it.reqLevel ? ' · يحتاج مستوى ' + it.reqLevel + (meets ? '' : ' (أنت ' + p.level + ')') : ''),
          chip: it.price + ' ذهب', icon: itemIcon(id),
          buttons: [{ label: t('buy'), primary: true, onClick: () => { this.game.buy(id); this.openShop(); } }]
        });
      }
      body.appendChild(el('div', 'note', 'الأسعار ثابتة وواضحة. لا شراء بمال حقيقي ولا إعلانات.'));
      const scrolls = this.game.abilityScrollsForSale();
      if (scrolls.length) {
        body.appendChild(el('div', 'note', '— لفائف قدرات بجواهر (سعر ثابت) —'));
        for (const s2 of scrolls) {
          this._row(body, {
            nm: name(s2.ability), sub: 'تعلّمها الآن · ' + s2.ability.source.ar, chip: s2.price + ' جواهر',
            buttons: [{ label: 'اشتر', primary: true, disabled: p.gems < s2.price, onClick: () => { this.game.buyAbilityScroll(s2.ability.id); this.openShop(); } }]
          });
        }
      }
      body.appendChild(el('div', 'note', '— يشتري منك —'));
      const offers = this.game.sellOffers();
      if (!offers.length) body.appendChild(el('div', 'note', 'لا شيء في الحقيبة للبيع.'));
      for (const o of offers) {
        this._row(body, {
          nm: o.name + (o.n > 1 ? ' ×' + o.n : ''), sub: 'يشتري بـ ' + o.price + ' ذهب (السعر الأساسي ' + o.base + ')',
          chip: o.price + ' ذهب', icon: itemIcon(o.id),
          buttons: [{ label: 'بِع', primary: true, onClick: () => { this.game.sell(o.id); this.openShop(); } }]
        });
      }
    });
  }

  openCharity() {
    this.audio.play('ui_open');
    const p = this.game.player;
    this._panel(t('charity'), (body) => {
      body.appendChild(el('div', 'note', t('sadaqah_desc')));
      const boost = p.sadaqah.boostUntil > this.game.world.time;
      body.appendChild(el('div', 'note', (boost ? t('sadaqah_boost') : '') + '  ·  ' + t('gold') + ': ' + p.gold));
      for (const amount of [10, 50, 200]) {
        this._row(body, { nm: t('donate') + ' ' + amount + ' ذهب', sub: '+ ' + Math.round(amount * 0.5) + ' ' + t('xp'), buttons: [{ label: t('donate'), primary: true, onClick: () => { this.game.donate(amount); this.openCharity(); } }] });
      }
      body.appendChild(el('div', 'note', 'إجمالي ما تصدّقت به: ' + p.sadaqah.total + ' ذهب'));
    });
  }

  openHealer() {
    this.audio.play('ui_open');
    const p = this.game.player;
    this._panel(t('stats'), (body) => {
      const cost = Math.round(8 + p.level * 3);
      this._row(body, { nm: 'شفاء كامل', sub: cost + ' ذهب', buttons: [{ label: t('use'), primary: true, onClick: () => {
        if (p.gold >= cost) { p.gold -= cost; p.hp = p.maxHp; p.energy = p.maxEnergy; this.audio.play('heal'); this.refresh(); this.openHealer(); }
        else this.toast(t('not_enough'));
      } }] });
      body.appendChild(el('div', 'note', t('hp') + ' ' + Math.round(p.hp) + '/' + p.maxHp + ' · ' + t('energy') + ' ' + Math.round(p.energy) + '/' + p.maxEnergy));
      body.appendChild(el('div', 'note', 'هجوم ' + (p.stats.atk + (p.__bonus ? p.__bonus.atk : 0)) + ' · دفاع ' + (p.stats.def + (p.__bonus ? p.__bonus.def : 0))));
      for (const ab of this.game.trainerOffers('npc_healer')) {
        this._row(body, {
          nm: 'تعلّم: ' + name(ab), sub: ab.source.ar, chip: (ab.source.price || 0) + ' ذهب',
          buttons: [{ label: 'تعلّم', primary: true, onClick: () => { this.game.learnFromTrainer('npc_healer', ab.id); this.openHealer(); } }]
        });
      }
    });
  }

  openFacilities() {
    this.audio.play('ui_open');
    const p = this.game.player;
    this._panel(t('build'), (body) => {
      for (const def of this.game.facilityDefs) {
        const f = this.game.facilities.find((x) => x.id === def.id);
        const cost = Math.round(def.cost * Math.pow(1.8, f.lvl));
        const card = el('div', 'fac');
        card.appendChild(el('h4', '', name(def) + ' — ' + t('level') + ' ' + f.lvl));
        const prod = el('div', 'note', 'ينتج: ' + name(ITEMS[def.produces] || { ar: def.produces, en: def.produces }) + ' · ' + def.rate + '/دقيقة لكل مستوى');
        card.appendChild(prod);
        const btns = el('div', 'row');
        const b1 = el('button', 'primary', f.lvl >= def.max ? '—' : (f.lvl === 0 ? 'بناء ' : 'تطوير ') + cost + ' ذهب');
        b1.disabled = f.lvl >= def.max;
        b1.addEventListener('click', () => { this.game.buildFacility(def.id); this.openFacilities(); });
        const b2 = el('button', '', '🧺 حصاد');
        b2.addEventListener('click', () => { this.game.collectFacility(def.id); this.openFacilities(); });
        btns.append(b1, b2);
        card.appendChild(btns);
        body.appendChild(card);
      }
      body.appendChild(el('div', 'note', 'المنشآت تنتج وأنت بعيد. وسّعها تدريجياً.'));
      body.appendChild(el('div', 'note', '— التصنيع في الورشة —'));
      for (const r of this.game.recipeDefs) {
        const can = this.game.canCraft(r);
        const inputs = Object.entries(r.inputs).map(([id, n]) => (ITEMS[id] ? name(ITEMS[id]) : id) + '×' + n).join(' ');
        this._row(body, {
          nm: name(r), sub: inputs + ' · نتيجة مضمونة', chip: can ? 'جاهز' : 'ناقص',
          buttons: [{ label: 'اصنع', primary: can, disabled: !can, onClick: () => { this.game.craft(r.id); this.openFacilities(); } }]
        });
      }
    });
  }

  openChat() {
    const panel = this._panel(t('chat'), (body) => {
      const log = el('div', 'chatlog');
      const paint = () => {
        log.innerHTML = '';
        for (const m of this.chat.slice(-40)) {
          const d = el('div', m.sys ? 'sys' : 'm');
          if (!m.sys) { const b = el('b', '', m.who + ': '); d.appendChild(b); d.appendChild(document.createTextNode(m.text)); }
          else d.textContent = m.text;
          log.appendChild(d);
        }
        log.scrollTop = log.scrollHeight;
      };
      paint();
      body.appendChild(log);
      const input = el('div', 'chatinput');
      const field = el('input');
      field.placeholder = 'اكتب رسالة…';
      field.maxLength = 140;
      const send = el('button', '', 'إرسال');
      const doSend = () => {
        const raw = field.value.trim();
        if (!raw) return;
        const text = filterChat(raw);
        this.chat.push({ who: 'أنت', text });
        this.game.net.send({ t: 'chat', d: { text } });
        field.value = '';
        paint();
      };
      send.addEventListener('click', doSend);
      field.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });
      input.append(field, send);
      body.appendChild(input);
      body.appendChild(el('div', 'note', 'الدردشة النصية فقط. فلتر ألفاظ، وكتم وحظر وإبلاغ متاح عند تشغيل الأونلاين.'));
    });
    return panel;
  }

  openSettings() {
    this.audio.play('ui_open');
    this._panel(t('settings'), (body) => {
      const soundRow = el('div', 'switch');
      soundRow.appendChild(el('div', '', t('sound')));
      const tg = el('div', 'toggle' + (this.audio.enabled ? ' on' : ''));
      tg.appendChild(el('i'));
      tg.addEventListener('click', () => { this.audio.setEnabled(!this.audio.enabled); tg.classList.toggle('on', this.audio.enabled); });
      soundRow.appendChild(tg);
      body.appendChild(soundRow);
      body.appendChild(el('div', 'note', t('music_none')));
      const langRow = el('div', 'switch');
      langRow.appendChild(el('div', '', t('language')));
      const lb = el('button', '', this.lang === 'ar' ? 'English' : 'العربية');
      lb.addEventListener('click', () => { this.setLangAndRebuild(this.lang === 'ar' ? 'en' : 'ar'); this.openSettings(); });
      langRow.appendChild(lb);
      body.appendChild(langRow);
      const saveRow = el('div', 'switch');
      saveRow.appendChild(el('div', '', t('save')));
      const sb = el('button', 'primary', t('save'));
      sb.addEventListener('click', () => { this.game.save(); this.toast(t('saved')); });
      saveRow.appendChild(sb);
      body.appendChild(saveRow);
      body.appendChild(el('div', 'note', 'نور 0.1.0 · محرك مكتوب يدوياً · ' + (this.game.net.online ? t('online') : t('offline'))));
    });
  }
}
