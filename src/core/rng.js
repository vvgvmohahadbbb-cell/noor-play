// Deterministic RNG (xorshift32) so world generation and loot stay reproducible.
export class RNG {
  constructor(seed = 123456789) { this.s = seed >>> 0 || 1; }
  next() { let x = this.s; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; this.s = x; return x / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + this.next() * (b - a); }
  pick(arr) { return arr[this.int(arr.length)]; }
  chance(p) { return this.next() < p; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = this.int(i + 1); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
}
// The test harness sets __NOOR_SEED so a session can be replayed exactly.
export const rng = new RNG(globalThis.__NOOR_SEED ?? (Date.now() & 0x7fffffff));
