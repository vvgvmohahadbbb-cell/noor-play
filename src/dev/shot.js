// Scene scripts for real captures of the running game. Loaded only when the page is opened with
// ?shot=<scene>, so normal play never touches it. It changes state, never the render path: the
// pixels still come from the game's own draw call.
export async function runShot(noor, scene, params) {
  const { game, ui, renderer } = noor;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const settle = async () => { await wait(120); };
  const player = game.player;

  const goTo = (tx, ty) => {
    player.x = tx * 32; player.y = ty * 32;
    game.camera.snap(player.x, player.y);
  };

  switch (scene) {
    case 'spawn': {
      // first load, exactly where a player starts
      ui.refresh();
      await wait(400);
      break;
    }
    case 'combat': {
      const map = game.map;
      const slime = game.world.query('monster').find((m) => !m.dead && !m.boss);
      if (slime) {
        player.x = slime.x - 26; player.y = slime.y;
        game.camera.snap(player.x, player.y);
        game.attack();
        game.step(1 / 60);
      }
      ui.refresh();
      await wait(60);
      break;
    }
    case 'shop': {
      goTo(48, 40);
      ui.openShop();
      await settle();
      break;
    }
    case 'shopsell': {
      goTo(48, 40);
      ui.openShop();
      await settle();
      // scroll to the bottom, where the merchant's buyback prices are
      const scrollAll = (el) => {
        if (!el) return;
        if (el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight;
        for (const c of el.querySelectorAll('*')) if (c.scrollHeight > c.clientHeight) c.scrollTop = c.scrollHeight;
      };
      scrollAll(ui.panel);
      await settle();
      scrollAll(ui.panel);
      break;
    }
    case 'bag': {
      // fill the bag with one of each kind so the icon wiring can be judged row by row
      const p = game.player;
      for (const id of ['sword_wood', 'bow_wood', 'robe_linen', 'potion_hp', 'bread', 'gel', 'herb', 'gem']) {
        if (!p.inventory.some((st) => st.id === id)) p.inventory.push({ id, n: 1 });
      }
      ui.openBag();
      await settle();
      break;
    }
    case 'skills': {
      ui.openSkills();
      await settle();
      break;
    }
    case 'village': {
      goTo(48, 44);
      ui.refresh();
      await wait(300);
      break;
    }
    case 'villageedge': {
      // the south edge of the village: the square behind, the wilds and its monsters ahead
      goTo(48, 63);
      ui.refresh();
      await wait(300);
      break;
    }
    case 'dungeon': {
      const d = game.map.dungeon;
      if (d) goTo(d.boss.x - 2, d.boss.y - 3);
      ui.refresh();
      await wait(300);
      break;
    }
    case 'monsters': {
      // line up the imported creatures next to the hero, all facing the camera, so their silhouettes
      // can be judged at the size the game actually draws them
      const { createMonster } = await import('../entities/factory.js');
      const list = ['wolf', 'scorpion', 'spider', 'crab', 'golem', 'wasp', 'shade', 'dune'];
      goTo(48, 44);
      const px = player.x, py = player.y;
      // clear the field first so the line-up is only the imported art
      for (const m of game.world.query('monster')) { m.dead = true; m.x = -9999; }
      list.forEach((type, i) => {
        const m = createMonster(game.world, type, px - 245 + i * 70, py - 130);
        m.anim.state = 'idle';
        m.dir = 'down';
        m.dead = false; m.hp = m.maxHp = 9999;
      });
      ui.refresh();
      await wait(300);
      break;
    }
    case 'world': {
      // stand the player next to a creature or villager the world itself spawned, where it lives, so the
      // frame proves it is reachable and behaving rather than merely imported
      const type = params && params.get('type');
      const npcId = params && params.get('npc');
      const subject = npcId
        ? game.world.query('npc').find((e) => e.npcId === npcId)
        : game.world.query('monster').find((e) => !e.dead && e.type === type);
      if (!subject) throw new Error('nothing in the world for ' + (npcId || type));
      // clear the neighbours so the frame shows the subject alone: a crowd of beetles beside the boss
      // proves nothing about the boss
      for (const other of game.world.query('monster')) {
        if (other !== subject && !other.dead && Math.hypot(other.x - subject.x, other.y - subject.y) < 220) other.dead = true;
      }
      if (subject.boss) { subject.speed = 0; subject.aggro = 0; }
      player.hp = player.maxHp = Math.max(player.maxHp || 0, 9999);
      const frame = () => {
        // re-read the subject each time: a boss that has moved since the snap would otherwise sit off-frame
        const dx = npcId ? -40 : -44;
        const dy = npcId ? 34 : 26;
        player.x = subject.x + dx; player.y = subject.y + dy;
        player.vx = 0; player.vy = 0;
        game.camera.snap(subject.x, subject.y);
        console.log('WORLDSHOT', subject.type || subject.npcId, Math.round(subject.x), Math.round(subject.y), Math.round(player.x), Math.round(player.y));
      };
      frame();
      ui.refresh();
      await wait(350);
      frame();
      await wait(200);
      break;
    }
    case 'loop': {
      // the fight loop as a sequence: swing, kill, loot, sell, buy. Each step replays the same opening
      // with the game's own systems, so every frame is a real state, not a posed one.
      const step = Number((params && params.get('step')) || 1);
      const p = game.player;
      p.hp = p.maxHp = 9999;
      const wolf = game.world.query('monster').find((e) => !e.dead && e.type === 'wolf');
      if (!wolf) throw new Error('no wolf in the world');
      // one wolf in the frame: a pack stacked on the player proves nothing about a fight
      for (const other of game.world.query('monster')) {
        if (other !== wolf && !other.dead && Math.hypot(other.x - wolf.x, other.y - wolf.y) < 240) other.dead = true;
      }
      const stand = () => {
        p.x = wolf.x - 26; p.y = wolf.y + 2; p.vx = 0; p.vy = 0;
        // a swing lands along the facing arc, so the player has to look at the wolf it is hitting
        p.facing = { x: 1, y: 0 }; p.dir = 'right';
        game.camera.snap(wolf.x, wolf.y);
      };
      stand();
      ui.refresh();
      await wait(120);
      game.attack();
      game.step(1 / 60);
      game.step(1 / 60);
      await wait(70);
      if (step >= 2) {
        for (let i = 0; i < 400 && !wolf.dead; i++) {
          stand(); game.attack();
          for (let f = 0; f < 32; f++) game.step(1 / 60);
        }
        game.camera.snap(wolf.x, wolf.y);
        ui.refresh();
        await wait(220);
      }
      if (step >= 3) {
        // only the loot this kill left behind: the world's hidden caches are not part of this frame
        const near = () => game.world.query('drop').filter((d) => Math.hypot(d.x - wolf.x, d.y - wolf.y) < 160);
        for (let i = 0; i < 200 && near().length; i++) {
          const d = near()[0];
          p.x = d.x; p.y = d.y;
          game.camera.snap(d.x, d.y);
          game.step(1 / 60);
        }
        ui.openBag();
        await wait(160);
      }
      if (step >= 4) {
        const loot = p.inventory.find((st) => !['sword_wood', 'robe_linen', 'potion_hp'].includes(st.id) && st.id !== 'bow_wood');
        if (loot) game.sell(loot.id);
        ui.openBag();
        await wait(160);
      }
      if (step >= 5) {
        ui.closePanels();
        p.x = 48 * 32; p.y = 40 * 32;
        game.camera.snap(p.x, p.y);
        game.step(1 / 60);
        ui.openShop();
        await wait(200);
      }
      await wait(150);
      break;
    }
    case 'contrast': {
      // the pale wolf beside the crab and the scorpion on the light stone floor: the frame that shows
      // whether the silhouette edge grounds the art or reads as a sticker line
      const { createMonster } = await import('../entities/factory.js');
      renderer.creatureOutline = !(params && params.get('outline') === '0');
      const list = ['wolf', 'crab', 'scorpion'];
      goTo(48, 44);
      const px = player.x, py = player.y;
      for (const m of game.world.query('monster')) { m.dead = true; m.x = -9999; }
      list.forEach((type, i) => {
        const m = createMonster(game.world, type, px - 80 + i * 80, py - 96);
        m.anim.state = 'idle';
        m.dir = 'down';
        m.dead = false; m.hp = m.maxHp = 9999;
      });
      ui.refresh();
      await wait(300);
      break;
    }
    case 'heroes': {
      // the three player sheets and a slime in one frame, all facing the camera, at the size the
      // game draws them, so palettes can be judged in a crowd rather than side by side
      const { createMonster } = await import('../entities/factory.js');
      goTo(48, 44);
      const px = player.x, py = player.y;
      for (const m of game.world.query('monster')) { m.dead = true; m.x = -9999; }
      player.sheet = 'player'; player.dir = 'down'; player.anim.state = 'idle';
      [['player_archer', -80], ['player_energy', 80]].forEach(([sheet, dx]) => {
        const m = createMonster(game.world, 'slime', px + dx, py);
        m.sheet = sheet; m.anim.state = 'idle'; m.dir = 'down';
        m.dead = false; m.hp = m.maxHp = 9999;
      });
      const sl = createMonster(game.world, 'slime', px + 160, py);
      sl.anim.state = 'idle'; sl.dir = 'down'; sl.dead = false; sl.hp = sl.maxHp = 9999;
      ui.refresh();
      await wait(300);
      break;
    }
    case 'minimap': {
      goTo(48, 44);
      ui.refresh();
      await wait(300);
      break;
    }
    default: break;
  }
  // one drawn frame after the state change, then hand back so the screenshot is taken
  renderer.draw(game.world, game.player, game.camera, game.particles, game.env);
  await wait(250);
  window.__shotReady = true;
}
