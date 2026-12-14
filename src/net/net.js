import { PROTOCOL_VERSION } from '../shared/rules.js';
import { helloMsg, pingMsg, decode, isServerMessage } from '../shared/protocol.js';

// Network layer behind one interface, so the same game code runs offline today and online later.
// The server is authoritative for gold, items, damage and XP; the client only predicts its own motion.
export class NetClient {
  constructor() { this.state = 'offline'; this.peers = []; this.handlers = {}; }
  on(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); }
  emit(type, data) { for (const fn of (this.handlers[type] || [])) fn(data); }
  async connect() { this.state = 'offline'; return false; }
  send() {}
  tick() {}
  get online() { return this.state === 'online'; }
}

export class LocalNet extends NetClient {
  constructor() { super(); this.state = 'local'; this.latency = 0; }
  async connect() { return true; }
  send(msg) { this.lastSent = msg; }
}

export class WebSocketNet extends NetClient {
  constructor(url) {
    super();
    this.url = url; this.ws = null; this.queue = []; this.retry = 0;
    this.selfId = null; this.peersById = new Map();
    this.pingMs = 5000; this.staleMs = 12000;
    this.lastPing = 0; this.lastPong = 0; this.latency = 0;
    this.protocolOk = null; this.updateRefused = false; this.refusal = '';
  }
  async connect() {
    return new Promise((resolve) => {
      try {
        const sep = this.url.indexOf('?') >= 0 ? '&' : '?';
        this.ws = new WebSocket(this.url + sep + 'v=' + PROTOCOL_VERSION);
        this.ws.onopen = () => {
          this.state = 'online'; this.retry = 0;
          this.lastPong = Date.now();
          // the handshake carries the protocol version, so an old client is refused with a message
          this.send(helloMsg(this.name || ''));
          this.flush();
          this.emit('open', {});
          resolve(true);
        };
        this.ws.onmessage = (ev) => {
          const m = decode(ev.data);
          if (!m || !isServerMessage(m)) return;
          this.lastPong = Date.now();
          if (m.t === 'welcome') {
            this.protocolOk = true;
            this.selfId = m.d && m.d.id ? m.d.id : this.selfId;
            this.applySnapshot(m.d && m.d.snapshot);
          }
          if (m.t === 'refused' && m.d && m.d.act === 'hello') {
            this.updateRefused = true;
            this.refusal = m.d.message || 'update required';
          }
          if (m.t === 'snap') this.applySnapshot(m.d);
          if (m.t === 'join' && m.d && m.d.id !== this.selfId) this.peersById.set(m.d.id, m.d);
          if (m.t === 'leave' && m.d) this.peersById.delete(m.d.id);
          if (m.t === 'pong' && m.d && m.d.sent) this.latency = Math.max(0, Date.now() - m.d.sent);
          this.emit(m.t, m.d);
        };
        this.ws.onclose = () => { this.state = 'offline'; this.emit('close', {}); this.scheduleReconnect(); };
        this.ws.onerror = () => { this.state = 'offline'; resolve(false); };
        setTimeout(() => { if (this.state !== 'online') resolve(false); }, 4000);
      } catch (e) { resolve(false); }
    });
  }
  scheduleReconnect() {
    this.retry = Math.min(this.retry + 1, 6);
    const delay = Math.min(30000, 1000 * Math.pow(2, this.retry));
    setTimeout(() => this.connect(), delay);
  }
  send(msg) { if (this.ws && this.state === 'online') this.ws.send(JSON.stringify(msg)); else this.queue.push(msg); }

  // Called from the game loop. Keeps the link honest: a link that stops answering is dropped and
  // rebuilt instead of being trusted, and a refused protocol version stops all further attempts.
  tick(now) {
    if (this.updateRefused) return;
    if (this.state !== 'online') return;
    if (now - this.lastPong > this.staleMs) {
      this.state = 'stale';
      try { this.ws.close(); } catch (e) {}
      return;
    }
    if (now - this.lastPing > this.pingMs) {
      this.lastPing = now;
      this.send(pingMsg(now));
    }
  }
  // The room's own picture of the world, with this player taken out of it: peers are other people.
  applySnapshot(snap) {
    if (!snap || !Array.isArray(snap.players)) return;
    this.peersById.clear();
    for (const p of snap.players) if (p.id !== this.selfId) this.peersById.set(p.id, p);
    this.monsters = Array.isArray(snap.monsters) ? snap.monsters : [];
    this.peers = [...this.peersById.values()];
    this.emit('snapshot', { players: this.peers, monsters: this.monsters });
  }

  // Only drains when the socket is actually open; otherwise the messages stay queued, never dropped.
  flush() {
    if (this.state !== 'online') return;
    const q = this.queue;
    this.queue = [];
    for (const m of q) this.send(m);
  }
}
