// Minimal entity-component store. Entities are plain objects; components are their own keys.
let nextId = 1;
export class World {
  constructor() { this.entities = []; this.byId = new Map(); this.tags = new Map(); this.time = 0; this.events = []; }
  create(props = {}) {
    const e = Object.assign({ id: nextId++, alive: true }, props);
    this.entities.push(e); this.byId.set(e.id, e);
    return e;
  }
  destroy(e) { if (!e || !e.alive) return; e.alive = false; this.byId.delete(e.id); const i = this.entities.indexOf(e); if (i >= 0) this.entities.splice(i, 1); }
  get(id) { return this.byId.get(id); }
  // Query entities that have every listed component.
  query(...names) {
    const out = [];
    for (const e of this.entities) {
      let ok = true;
      for (const n of names) if (e[n] === undefined || e[n] === null) { ok = false; break; }
      if (ok) out.push(e);
    }
    return out;
  }
  emit(type, data) { this.events.push({ type, data, t: this.time }); }
  drain() { const ev = this.events; this.events = []; return ev; }
}
