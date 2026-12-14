// Pure rules shared by the client and the server. No DOM, no state, no side effects:
// the same function decides what happens on the phone and what the server accepts.

export const MAX_STEP = 14;          // px per accepted move message
export const MIN_MOVE_MS = 40;       // one move per 40 ms at most
export const MIN_ATTACK_MS = 250;    // human floor between attacks
export const MAX_CHAT_PER_MIN = 20;

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// A move is accepted only if it is small enough to be a real step at the walk speed.
export function validMove(dx, dy, dtMs, speed) {
  const dist = Math.hypot(dx, dy);
  if (!isFinite(dist)) return false;
  const allowed = Math.max(MAX_STEP, speed * (dtMs / 1000) * 1.6 + 4);
  return dist <= allowed;
}

export function clampMove(dx, dy) {
  const d = Math.hypot(dx, dy);
  if (d <= MAX_STEP || d === 0) return { dx, dy };
  return { dx: dx / d * MAX_STEP, dy: dy / d * MAX_STEP };
}

export function inRange(ax, ay, bx, by, range, radiusB = 0) {
  return Math.hypot(ax - bx, ay - by) <= range + radiusB;
}

// Deterministic damage: the same seed always gives the same roll, so a replay matches.
export function rollDamage(seed, power, defense, critChance = 0.08) {
  const r1 = fract(Math.sin(seed * 12.9898) * 43758.5453);
  const r2 = fract(Math.sin(seed * 78.233) * 43758.5453);
  const crit = r1 < critChance;
  const base = power * (0.92 + r2 * 0.16) * (crit ? 1.8 : 1);
  return { damage: Math.max(1, Math.round(base * (100 / (100 + defense * 4)))), crit };
}

export function rollLoot(seed, drops) {
  const out = [];
  drops.forEach((d, i) => {
    const r = fract(Math.sin((seed + i * 31) * 12.9898) * 43758.5453);
    if (r < d.p) out.push(d.id);
  });
  return out;
}

export function xpForLevel(level) { return Math.floor(40 * Math.pow(level, 1.62)); }

// Fixed prices, never random. Selling returns a fixed fraction, buying costs the listed price.
export function buyPrice(item) { return item.price; }
export function sellPrice(item) { return Math.max(1, Math.floor(item.price * 0.45)); }

export function fract(x) { return x - Math.floor(x); }

// One version number for the wire protocol. The server refuses anything older with a clear message.
export const PROTOCOL_VERSION = 1;
export function protocolCheck(clientVersion) {
  if (clientVersion === PROTOCOL_VERSION) return { ok: true };
  return { ok: false, message: 'هذه النسخة قديمة. نزّل أحدث نسخة من صفحة الإصدارات.' };
}
