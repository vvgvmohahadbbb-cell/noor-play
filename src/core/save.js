// Local save: the offline training profile. Versioned, and every version has a migration path,
// because a player must never lose progress to a format change.
export const SAVE_VERSION = 2;
const KEY = 'noor.save.v1';

// Each migration takes the state of version n and returns version n+1.
const MIGRATIONS = {
  1: (s) => {
    s.facilities = s.facilities || [
      { id: 'farm', lvl: 1, lastCollect: Date.now() },
      { id: 'workshop', lvl: 0, lastCollect: Date.now() },
      { id: 'tower', lvl: 0, lastCollect: Date.now() }
    ];
    s.lang = s.lang || 'ar';
    return s;
  }
};

export function migrate(state, fromVersion) {
  let v = fromVersion || 1;
  let s = state || {};
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (!step) break;
    s = step(s);
    v++;
  }
  return { state: s, version: v };
}

export const Save = {
  write(state) {
    try { localStorage.setItem(KEY, JSON.stringify({ v: SAVE_VERSION, t: Date.now(), state })); return true; }
    catch (e) { return false; }
  },
  read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const { state } = migrate(parsed.state, parsed.v || 1);
      return state;
    } catch (e) { return null; }
  },
  readRaw() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
  clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
};
