import { Assets } from './core/assets.js';
import { AudioEngine } from './core/audio.js';
import { Input } from './core/input.js';
import { Loop } from './core/loop.js';
import { Renderer } from './systems/render.js';
import { UI } from './ui/ui.js';
import { Game } from './game.js';
import { LocalNet, WebSocketNet } from './net/net.js';
import { serverUrl } from './net/config.js';
import { Save } from './core/save.js';

const AMBIENT = ['wind_loop', 'rain_loop', 'water_loop', 'birds'];
const SFX_EXTRA = ['deny'];
const SFX = ['step_grass', 'step_stone', 'step_sand', 'sword', 'whirl', 'bow', 'bolt', 'hurt', 'kill', 'pickup', 'coin', 'ui_click', 'ui_open', 'heal', 'shield', 'levelup', 'quest', 'drink', 'build', 'down'];

async function boot() {
  const canvas = document.getElementById('game');
  const bootEl = document.getElementById('boot');
  const fill = document.getElementById('bootfill');
  const msg = document.getElementById('bootmsg');
  const assets = new Assets();
  const audio = new AudioEngine();

  const setProgress = (done, total, text) => {
    fill.style.width = Math.round((done / Math.max(1, total)) * 100) + '%';
    if (text) msg.textContent = text;
  };
  setProgress(0, 1, 'يقرأ الرسوم…');
  await assets.load((d, t) => setProgress(d, t, 'الرسوم ' + d + '/' + t));

  setProgress(0, 1, 'يجهّز الصوت…');
  audio.init();
  await audio.load(SFX.concat(SFX_EXTRA, AMBIENT), new URL('../assets/sfx/', import.meta.url).href);

  const input = new Input(canvas);
  const renderer = new Renderer(canvas, assets, null);
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.resize(w, h);
    if (renderer.map) { /* camera keeps its own size */ }
  };

  const saved = Save.read();
  // Online when a room URL is configured, otherwise the offline training mode.
  let net = new LocalNet();
  const url = serverUrl();
  if (url) {
    const online = new WebSocketNet(url);
    const ok = await online.connect();
    if (ok) net = online;
    else { net = new LocalNet(); await net.connect(); }
  } else {
    await net.connect();
  }

  // The renderer needs the map before it can cache chunks, so the game is built first with a stub renderer size.
  renderer.resize(window.innerWidth, window.innerHeight);
  const ui = new UI(document.getElementById('ui'), null, audio, input);
  const game = new Game({ assets, audio, input, renderer, ui, net });
  ui.game = game;
  ui.assets = assets;   // the icon resolver reads the asset manifest directly
  renderer.map = game.map;
  game.camera.resize(renderer.w, renderer.h);
  game.camera.setWorld(game.map.w * 32, game.map.h * 32);
  if (saved && saved.lang) ui.setLangAndRebuild(saved.lang);
  ui.refresh();
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 220));
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });

  // first touch unlocks audio on mobile browsers
  const unlock = () => { audio.resume(); window.removeEventListener('touchstart', unlock); window.removeEventListener('click', unlock); };
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('click', unlock);

  game.start();

  const loop = new Loop({
    update: (dt) => game.step(dt),
    render: () => renderer.draw(game.world, game.player, game.camera, game.particles, game.env)
  });
  loop.start();

  setProgress(1, 1, 'جاهز');
  setTimeout(() => bootEl.classList.add('hide'), 250);
  // the renderer asks the HUD where the free band is, so a world label can never sit under it
  renderer.safeProvider = () => ui.safeBand();
  window.__noor = { game, loop, renderer, ui, assets, audio };
  // Real captures for the review: only when the page is opened with ?shot=<scene>.
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) {
    try {
      const mod = await import('./dev/shot.js');
      await mod.runShot(window.__noor, shot, new URLSearchParams(location.search));
    } catch (e) { window.__shotError = String(e && e.message ? e.message : e); }
  }
  // simple footstep audio: plays a surface sound while walking, on a timer
  let stepT = 0;
  setInterval(() => {
    const p = game.player;
    if (!p || p.anim.state !== 'walk') return;
    stepT++;
    if (stepT % 2) return;
    audio.play('step_grass', { vol: 0.35, rate: 0.95 + Math.random() * 0.1, throttleMs: 220 });
  }, 260);
}

boot().catch((err) => {
  const msg = document.getElementById('bootmsg');
  if (msg) msg.textContent = 'خطأ في التحميل: ' + (err && err.message ? err.message : String(err));
  console.error(err);
});
