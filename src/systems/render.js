import { TILE } from '../data/config.js';
import { T } from '../world/map.js';
import { ZOOM } from '../data/config.js';

const CHUNK = 8;              // 8x8 tiles per cached chunk
const CHUNK_PX = CHUNK * TILE;

export class Renderer {
  constructor(canvas, assets, map) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.assets = assets;
    this.map = map;
    this.chunks = new Map();
    this.water = new Map();   // water tiles per chunk, drawn animated on top
    this.dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    this.w = canvas.width; this.h = canvas.height;
    this.lang = 'ar';
    this.creatureOutline = true;   // tight dark edge + contact shadow so pale art still reads on light ground
    this._sil = new Map();         // dark silhouette of one sprite frame, built once per sheet frame
    this.rain = [];
    for (let i = 0; i < 90; i++) this.rain.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.6 });
  }

  resize(cssW, cssH) {
    // Logical size is the CSS size divided by the zoom; the canvas is stretched back to fill the
    // screen. Pixel art at an integer scale stays crisp, and everything in the world reads bigger.
    this.w = Math.max(1, Math.floor(cssW / ZOOM));
    this.h = Math.max(1, Math.floor(cssH / ZOOM));
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.canvas.style.imageRendering = 'pixelated';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  chunkKey(cx, cy) { return cx + ',' + cy; }

  // The HUD owns the top and bottom bands, so a world label slides to the edge of the free band
  // instead of disappearing under a plate or a button. A player's name is never hidden by furniture.
  // Every rect is recorded in labelRects so tools/hud-test.mjs can prove it at two screen sizes.
  static SAFE = { side: 8, margin: 8, maxSlide: 20 };
  placeLabel(cam, cx, top, w, h) {
    const S = Renderer.SAFE;
    const band = this.safeProvider ? this.safeProvider() : { top: 168, bottom: 280 };
    // the HUD reports its bands in css pixels; the canvas is drawn at 1/ZOOM of that
    const safeTop = (band.top + S.margin) / ZOOM;
    const safeBottom = cam.vh - (band.bottom + S.margin) / ZOOM;
    let x = cx - w / 2;
    let y = top;
    const maxY = safeBottom - h;
    if (y < safeTop) y = safeTop;
    if (y > maxY) y = Math.max(safeTop, maxY);
    // a label may slide a little to stay clear of the furniture, but a name floating far from its
    // owner is worse than no name: past the cap the label is dropped for this frame
    if (Math.abs(y - top) > S.maxSlide) return null;
    if (x < S.side) x = S.side;
    if (x > cam.vw - w - S.side) x = cam.vw - w - S.side;
    this.labelRects.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
    return { x, y };
  }

  // Terrain families and their base colours: used to soften the seam between two kinds of ground
  // and to scatter small detail, so a field is not one flat colour.
  static FAMILY = { 0: 'grass', 1: 'grass', 2: 'dirt', 3: 'stone', 4: 'sand', 16: 'sand', 5: 'water', 6: 'tree', 7: 'rock', 8: 'floor', 9: 'wall', 10: 'grass', 11: 'grass', 12: 'dirt', 13: 'wood', 14: 'wood', 15: 'grave', 17: 'cave' };
  static GROUND = { grass: '#3f6b4a', dirt: '#6b563c', stone: '#6c7379', sand: '#c2a877', water: '#2c5c7a', tree: '#2f5a3c', rock: '#6c7379', floor: '#6a675c', wall: '#565c60', wood: '#7a5535', grave: '#5c6a52', cave: '#3a3a42' };

  buildChunk(cx, cy) {
    const c = document.createElement('canvas');
    c.width = CHUNK_PX; c.height = CHUNK_PX;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const tilesImg = this.assets.image('tiles');
    const decals = this.assets.image('decals');
    const dsheet = this.assets.manifest && this.assets.manifest.sheets.decals;
    const m = this.map;
    const water = [];
    for (let ty = 0; ty < CHUNK; ty++) {
      for (let tx = 0; tx < CHUNK; tx++) {
        const wx = cx * CHUNK + tx, wy = cy * CHUNK + ty;
        if (wx >= m.w || wy >= m.h) continue;
        const t = m.tiles[wy * m.w + wx];
        const frame = this.tileFrame(t, wx, wy);
        if (tilesImg && frame) g.drawImage(tilesImg, frame.x, frame.y, frame.w, frame.h, tx * TILE, ty * TILE, TILE, TILE);
        else { g.fillStyle = '#3f6b4a'; g.fillRect(tx * TILE, ty * TILE, TILE, TILE); }
        if (t === T.WATER) water.push({ x: tx * TILE, y: ty * TILE });
        const px = tx * TILE, py = ty * TILE;
        const h = ((wx * 73856093) ^ (wy * 19349663)) >>> 0;
        // a soft band where this ground meets different ground, instead of a hard cut
        const fam = Renderer.FAMILY[t] || 'grass';
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = wx + dx, ny = wy + dy;
          if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
          const nf = Renderer.FAMILY[m.tiles[ny * m.w + nx]];
          if (!nf || nf === fam) continue;
          // the seam is broken into slices of different depth, so two grounds meet on an edge that
          // wanders instead of a straight stripe, and the neighbour's colour bleeds unevenly in
          g.fillStyle = Renderer.GROUND[nf] || '#3f6b4a';
          for (let k = 0; k < TILE; k += 2) {
            const d = 1 + ((h >> ((k / 2) % 13)) & 5);   // 1 to 6px deep, uneven along the edge
            g.globalAlpha = 0.3 + (((h >> (k % 9)) & 3) * 0.09);
            if (dx === 1) g.fillRect(px + TILE - d, py + k, d, 2);
            else if (dx === -1) g.fillRect(px, py + k, d, 2);
            else if (dy === 1) g.fillRect(px + k, py + TILE - d, 2, d);
            else g.fillRect(px + k, py, 2, d);
          }
          // and a darker line right at the seam, so the edge reads even where the colours are close
          g.globalAlpha = 0.22;
          g.fillStyle = '#000000';
          if (dx === 1) g.fillRect(px + TILE - 1, py, 1, TILE);
          else if (dx === -1) g.fillRect(px, py, 1, TILE);
          else if (dy === 1) g.fillRect(px, py + TILE - 1, TILE, 1);
          else g.fillRect(px, py, TILE, 1);
          g.globalAlpha = 1;
        }
        // a slight value change tile to tile, so a field is not one colour
        // always a little darker, never alternating light and dark: that reads as a chessboard
        g.globalAlpha = 0.02 + ((h >>> 3) % 4) * 0.013;
        g.fillStyle = '#000000';
        g.fillRect(px, py, TILE, TILE);
        g.globalAlpha = 1;
        // scattered detail: tufts on grass, pebbles on dirt, a crack on stone, grains on sand
        if (fam === 'grass' || fam === 'dirt' || fam === 'stone' || fam === 'sand') {
          const spots = fam === 'stone' ? 2 : 5;
          for (let k = 0; k < spots; k++) {
            const hx = ((h >> (k * 5 + 3)) & 31), hy = ((h >> (k * 7 + 5)) & 31);
            g.globalAlpha = fam === 'sand' ? 0.32 : 0.5;
            g.fillStyle = fam === 'grass' ? '#2c5238' : fam === 'dirt' ? '#54432f' : fam === 'stone' ? '#4d5257' : '#a08b5e';
            g.fillRect(px + hx, py + hy, fam === 'stone' ? 3 : 2, 1);
            if (fam === 'grass' && k === 0) g.fillRect(px + hx + 1, py + hy - 1, 1, 2);
          }
          g.globalAlpha = 1;
        }
        // scenery: tufts, pebbles, twigs and the odd crate, so a large open field has something in it
        if (decals && dsheet) {
          const roll = ((h >>> 7) % 100);
          let name = null;
          if (fam === 'grass') name = roll < 24 ? ['tuft_a', 'tuft_b', 'tuft_c', 'leaf'][roll % 4] : (roll < 30 ? 'pebble_a' : null);
          else if (fam === 'dirt') name = roll < 22 ? ['pebble_a', 'pebble_b', 'twig', 'gravel'][roll % 4] : null;
          else if (fam === 'sand') name = roll < 15 ? ['pebble_b', 'gravel'][roll % 2] : null;
          else if (fam === 'stone') name = roll < 14 ? ['crack', 'gravel'][roll % 2] : null;
          else if (fam === 'plank') name = roll < 10 ? ['leaf', 'twig'][roll % 2] : null;
          else if (fam === 'cave') name = roll < 13 ? ['gravel', 'crack'][roll % 2] : null;
          // props only where a prop belongs: open ground, rarely, never on a road or a floor
          if (!name && (fam === 'grass' || fam === 'dirt') && roll >= 94) {
            name = ['barrel', 'crate', 'log', 'sack', 'pot', 'stump'][roll % 6];
          }
          const f = name && dsheet.frames[name];
          if (f) {
            const ox = px + 2 + ((h >>> 11) % 12), oy = py + 2 + ((h >>> 17) % 12);
            g.drawImage(decals, f.x, f.y, f.w, f.h, ox, oy, 16, 16);
          }
        }
      }
    }
    this.chunks.set(this.chunkKey(cx, cy), c);
    this.water.set(this.chunkKey(cx, cy), water);
    return c;
  }

  tileFrame(t, wx, wy) {
    const sheet = this.assets.manifest && this.assets.manifest.sheets.tiles;
    if (!sheet) return null;
    const h = ((wx * 73856093) ^ (wy * 19349663)) >>> 0;
    const coarse = (((wx >> 1) * 83492791) ^ ((wy >> 1) * 2654435761)) >>> 0;
    // two scales: the coarse hash groups neighbours into patches, the fine hash picks within the patch,
    // so a field is a mix of a few grounds rather than the same tile stamped in a grid
    // grass and sand blend as patches, which is how ground grows; a built surface keeps its tone and
    // only varies tile to tile, because patches on a plaza read as a checkerboard
    // a patchy ground picks its variant from the coarse hash, so one variant covers a 2x2 block and
    // the field reads as patches; a small share of tiles take the fine hash so the block edges are
    // never a straight line. Mixing the two hashes per tile made a visible checkerboard.
    const pick = (base, n, patchy) => base + (patchy ? ((h % 100) < 12 ? h % n : (coarse >>> 2) % n) : h % n);
    const fixed = {};
    fixed[T.TREE] = 'tree'; fixed[T.ROCK] = 'rock'; fixed[T.BUSH] = 'bush';
    fixed[T.FLOWER] = 'flower'; fixed[T.CROP] = 'crop'; fixed[T.FLOOR] = 'floor';
    fixed[T.WALL] = 'wall'; fixed[T.DOOR] = 'door'; fixed[T.GRAVE] = 'grave';
    let key = fixed[t];
    if (!key) {
      const fam = Renderer.FAMILY[t] || 'grass';
      if (fam === 'grass') key = pick('grass', 5, true);
      else if (fam === 'dirt') key = pick('dirt', 4, true);
      else if (fam === 'sand') key = pick('sand', 3, true);
      else if (fam === 'stone') key = pick('stone', 3, false);
      else if (fam === 'wood') key = pick('plank', 3, false);
      else if (fam === 'cave') key = pick('cave', 3, false);
      else if (fam === 'water') key = 'water' + (Math.floor(wx / 2 + wy / 2) % 4);
      else key = String(t);
    }
    return sheet.frames[key] || sheet.frames[String(t)] || null;
  }

  drawChunks(cam, time) {
    const ctx = this.ctx;
    const tilesSheet = this.assets.manifest && this.assets.manifest.sheets.tiles;
    const tilesImg = this.assets.image('tiles');
    const wf = 'water' + (Math.floor((time || 0) * 2.6) % 4);
    const x0 = Math.floor(cam.x / CHUNK_PX), y0 = Math.floor(cam.y / CHUNK_PX);
    const x1 = Math.floor((cam.x + cam.vw) / CHUNK_PX), y1 = Math.floor((cam.y + cam.vh) / CHUNK_PX);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (cx < 0 || cy < 0 || cx * CHUNK >= this.map.w || cy * CHUNK >= this.map.h) continue;
        const key = this.chunkKey(cx, cy);
        let chunk = this.chunks.get(key);
        if (!chunk) chunk = this.buildChunk(cx, cy);
        ctx.drawImage(chunk, cx * CHUNK_PX - cam.x, cy * CHUNK_PX - cam.y);
        const cells = this.water.get(key);
        if (cells && tilesImg && tilesSheet && tilesSheet.frames[wf]) {
          const f = tilesSheet.frames[wf];
          for (const c2 of cells) {
            ctx.drawImage(tilesImg, f.x, f.y, f.w, f.h, c2.x + cx * CHUNK_PX - cam.x, c2.y + cy * CHUNK_PX - cam.y, TILE, TILE);
          }
        }
      }
    }
  }

  // Buildings are tiles, so their depth is drawn on top: an overhanging roof with a shadow under it,
  // a framed door, two lit windows and a sign over the door.
  drawBuildings(cam) {
    const map = this.map;
    if (!map || !map.buildings) return;
    const ctx = this.ctx;
    for (const b of map.buildings) {
      const x = b.x * TILE - cam.x, y = b.y * TILE - cam.y;
      const w = b.w * TILE, h = b.h * TILE;
      if (x + w < -40 || y + h < -40 || x > cam.vw + 40 || y > cam.vh + 40) continue;
      // roof overhang: a darker band inside the top wall, with a lit lip on the outer edge
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(x + 2, y + 2, w - 4, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x + 2, y + 2, w - 4, 2);
      // a soft shadow cast on the ground below the roof line
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 4, y + 14, w - 8, 4);
      // walls read a step darker than the ground around them
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      // the door: a frame, a lintel and a warm light from inside
      if (b.door) {
        const dx = b.door.x * TILE - cam.x, dy = b.door.y * TILE - cam.y;
        ctx.fillStyle = '#3a2b1c';
        ctx.fillRect(dx - 2, dy - 2, TILE + 4, TILE + 2);
        ctx.fillStyle = '#7a5535';
        ctx.fillRect(dx + 1, dy + 1, TILE - 2, TILE - 1);
        ctx.fillStyle = 'rgba(255,190,110,0.30)';
        ctx.fillRect(dx + 4, dy + 4, TILE - 8, TILE - 6);
      }
      // two lit windows on the front wall
      for (const wx of [x + w * 0.25, x + w * 0.75]) {
        const wy = y + 20;
        ctx.fillStyle = '#2b2118';
        ctx.fillRect(wx - 6, wy - 2, 12, 14);
        ctx.fillStyle = 'rgba(255,200,120,0.55)';
        ctx.fillRect(wx - 4, wy, 8, 10);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(wx - 1, wy, 2, 10);
      }
    }
  }

  // One-pixel dark silhouette of a sprite frame, cached: drawn under the sprite it lifts pale art off
  // light ground without touching the drawing. Same pass for hand-made and generated sheets.
  silhouette(sheetName, f, img) {
    const key = sheetName + ':' + f.x + ',' + f.y + ',' + f.w + ',' + f.h;
    const hit = this._sil.get(key);
    if (hit) return hit;
    const cv = document.createElement('canvas');
    cv.width = f.w; cv.height = f.h;
    const g2 = cv.getContext('2d');
    g2.imageSmoothingEnabled = false;
    g2.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    g2.globalCompositeOperation = 'source-in';
    g2.fillStyle = '#12100f';
    g2.fillRect(0, 0, f.w, f.h);
    // harden the edge: a soft anti-aliased rim would turn the outline into speckle around thin legs.
    // A canvas without pixel access (the headless QA harness) keeps the soft edge instead of failing.
    if (typeof g2.getImageData === 'function' && typeof g2.putImageData === 'function') {
      const px = g2.getImageData(0, 0, f.w, f.h);
      const d = px.data;
      for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
      g2.putImageData(px, 0, 0);
    }
    this._sil.set(key, cv);
    return cv;
  }

  frameFor(sheetName, state, dir, frame) {
    const sheet = this.assets.manifest && this.assets.manifest.sheets[sheetName];
    if (!sheet) return null;
    const f = sheet.frames[state + '_' + dir + '_' + frame] || sheet.frames[state + '_' + dir + '_0'] || sheet.frames['idle_' + dir + '_0'];
    return f || null;
  }

  drawEntity(e, cam, time) {
    const ctx = this.ctx;
    const img = this.assets.image(e.sheet);
    if (!img) return;
    const a = e.anim || { state: 'idle', dir: 'down', frame: 0 };
    const f = this.frameFor(e.sheet, a.state, a.dir || e.dir || 'down', a.frame || 0);
    if (!f) return;
    const sx = Math.round(e.x - cam.x), sy = Math.round(e.y - cam.y);
    // a boss is a landmark, not another creature in the row: drawn larger so its size says so before
    // its health bar does, and scaled about its feet so it stays planted on the tile it stands on
    const k = e.boss ? 1.6 : 1;
    if (k !== 1) { ctx.save(); ctx.translate(sx, sy); ctx.scale(k, k); ctx.translate(-sx, -sy); }
    // ground shadow keeps every entity anchored to the tile
    if (e.rare) {
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = '#d8b25a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, f.w * 0.42, f.w * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, f.w * 0.28, f.w * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const bob = a.state === 'walk' ? Math.sin(a.t * 12) * 1.2 : 0;
    const dx = sx - f.w / 2, dy = sy - f.h + f.w * 0.35 + bob;
    // tight, low-alpha dark edge on the silhouette: grounding, not a sticker line
    if (this.creatureOutline) {
      const sil = this.silhouette(e.sheet, f, img);
      ctx.globalAlpha = 0.38;
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(sil, dx + ox, dy + oy);
      ctx.globalAlpha = 1;
    }
    if (e.hurtT > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(img, f.x, f.y, f.w, f.h, dx, dy, f.w, f.h);
      ctx.restore();

    // a soft edge darkening so the frame has depth instead of ending flat
    const vg = ctx.createRadialGradient(cam.vw / 2, cam.vh / 2, Math.min(cam.vw, cam.vh) * 0.45, cam.vw / 2, cam.vh / 2, Math.max(cam.vw, cam.vh) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, cam.vw, cam.vh);
    }
    ctx.drawImage(img, f.x, f.y, f.w, f.h, dx, dy, f.w, f.h);
    if (k !== 1) ctx.restore();
    return { x: dx, y: dy, w: f.w * k, h: f.h * k };
  }

  drawHealthBar(e, cam, box) {
    if (!box || e.monster === undefined) return;
    const pct = Math.max(0, e.hp / e.maxHp);
    if (pct >= 0.999) return;
    const ctx = this.ctx;
    const w = e.boss ? 46 : 26, h = e.boss ? 5 : 3;
    const x = Math.round(e.x - cam.x - w / 2), y = Math.round(box.y - 7);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = e.boss ? '#d8a44a' : '#c0483f';
    ctx.fillRect(x, y, w * pct, h);
  }

  draw(world, player, cam, particles, env) {
    const ctx = this.ctx;
    const t = world.time;
    ctx.fillStyle = '#243b2c';
    ctx.fillRect(0, 0, cam.vw, cam.vh);
    const off = cam.offset();
    ctx.save();
    ctx.translate(Math.round(off.x), Math.round(off.y));
    this.labelRects = [];
    this.drawChunks(cam, t);

    this.drawBuildings(cam);

    // signposts: a post, a board, and the name of the place in the current language
    if (this.map && this.map.signs) {
      ctx.font = '600 9px "Noto Sans Arabic", system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const g of this.map.signs) {
        const sx = Math.round(g.x - cam.x), sy = Math.round(g.y - cam.y);
        if (sx < -60 || sx > cam.vw + 60 || sy < -60 || sy > cam.vh + 60) continue;
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(sx - 1, sy - 8, 3, 10);
        ctx.fillStyle = '#8a6238'; ctx.fillRect(sx - 11, sy - 15, 23, 8);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(sx - 10.5, sy - 14.5, 22, 7);
        const label = (this.lang === 'en' ? (g.en || g.ar) : (g.ar || g.en)) || '';
        const tw = ctx.measureText(label).width;
        const p = this.placeLabel(cam, sx, sy - 27, tw + 6, 12);
        if (p) {
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(p.x, p.y, tw + 6, 12);
          ctx.fillStyle = '#f0e6cf';
          ctx.fillText(label, p.x + (tw + 6) / 2, p.y + 9.5);
        }
      }
    }

    // painter order: lowest on screen last, so everything overlaps naturally
    const drawables = [];
    for (const e of world.entities) {
      if (e.monster || e.npc || e.player || e.peer) drawables.push(e);
    }
    drawables.sort((a, b) => a.y - b.y);
    for (const e of drawables) {
      if (e.x < cam.x - 80 || e.x > cam.x + cam.vw + 80 || e.y < cam.y - 120 || e.y > cam.y + cam.vh + 120) continue;
      // the hero is drawn a little larger, so the clearest thing on screen is the player
      const hero = !!e.player;
      if (hero) {
        const hx = e.x - cam.x, hy = e.y - cam.y;
        ctx.save(); ctx.translate(hx, hy); ctx.scale(1.16, 1.16); ctx.translate(-hx, -hy);
      }
      const box = this.drawEntity(e, cam, t);
      if (hero) ctx.restore();
      this.drawHealthBar(e, cam, box);
      if (e.npc || e.peer) {
        ctx.font = '600 10px "Noto Sans Arabic", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        const label = e.peer ? (e.label || e.name || '') : ((this.lang === 'en' ? (e.en || e.ar) : (e.ar || e.en)) || '');
        const tw = ctx.measureText(label).width;
        const p = this.placeLabel(cam, e.x - cam.x, box.y - 16, tw + 6, 12);
        if (p) {
          ctx.fillRect(p.x, p.y, tw + 6, 12);
          ctx.fillStyle = '#e8e2d4';
          ctx.fillText(label, p.x + (tw + 6) / 2, p.y + 9.5);
        }
      }
    }

    // dropped items
    for (const d of world.query('drop')) {
      const sx = d.x - cam.x, sy = d.y - cam.y + Math.sin(d.t * 3 + d.bob) * 2;
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = d.cache ? 'rgba(143,191,90,0.35)' : 'rgba(216,178,90,0.25)';
      ctx.beginPath(); ctx.arc(sx, sy, d.cache ? 9 : 7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      const f = this.frameFor('items', 'item', 'down', 0);
      if (f) ctx.drawImage(this.assets.image('items'), f.x, f.y, f.w, f.h, sx - 6, sy - 8, 12, 12);
    }

    // projectiles
    for (const p of world.query('proj')) {
      const sx = p.x - cam.x, sy = p.y - cam.y;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.kind === 'bolt' ? '#8fd0ff' : '#e8dcc0';
      ctx.fillRect(-6, -1.5, 12, 3);
      if (p.kind === 'bolt') {
        ctx.globalAlpha = 0.4; ctx.fillStyle = '#4f8fd0';
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // slash arcs
    for (const s of particles.slashes) {
      const k = 1 - s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = '#f0e6cc';
      ctx.lineWidth = 3;
      const a = Math.atan2(s.dir.y, s.dir.x);
      const r = s.range * (0.6 + k * 0.6);
      ctx.beginPath();
      ctx.arc(s.x - cam.x, s.y - cam.y - 6, r, a - (s.aoe ? Math.PI : 0.9), a + (s.aoe ? Math.PI : 0.9));
      ctx.stroke();
      ctx.restore();
    }

    // particles
    for (const p of particles.pool.active) {
      const k = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      const s = Math.max(1, p.size * k);
      ctx.fillRect(p.x - cam.x - s / 2, p.y - cam.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    // floating damage numbers
    for (const f of particles.floats) {
      const k = f.life / f.maxLife;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.font = '700 ' + (f.crit ? 15 : 12) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText(f.text, f.x - cam.x + 1, f.y - cam.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    this.drawWeather(cam, env, t);
    this.drawLighting(cam, env);
  }

  drawWeather(cam, env, t) {
    if (!env || !env.rain) return;
    const ctx = this.ctx;
    ctx.strokeStyle = 'rgba(180,205,230,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const r of this.rain) {
      const x = ((r.x * cam.vw + t * 40 * r.s) % cam.vw);
      const y = ((r.y * cam.vh + t * 420 * r.s) % cam.vh);
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 12 * r.s);
    }
    ctx.stroke();
  }

  drawLighting(cam, env) {
    if (!env || env.darkness <= 0.01) return;
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(cam.vw / 2, cam.vh / 2, cam.vh * 0.15, cam.vw / 2, cam.vh / 2, cam.vh * 0.75);
    g.addColorStop(0, 'rgba(8,12,20,0)');
    g.addColorStop(1, 'rgba(8,12,20,' + (env.darkness * 0.85).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.vw, cam.vh);
  }
}
