// One wire protocol, written down once. The client and the room server both import this file, so a
// message the server refuses is a message the client could not have built by accident.
import { PROTOCOL_VERSION } from './rules.js';

export const C2S = ['hello', 'move', 'attack', 'chat', 'buy', 'ping'];
export const S2C = ['welcome', 'join', 'leave', 'move', 'snap', 'spawn', 'damage', 'kill', 'levelup',
  'chat', 'bought', 'sold', 'pong', 'refused'];

export function helloMsg(name) {
  return { t: 'hello', d: { v: PROTOCOL_VERSION, name: String(name || '').slice(0, 16) } };
}
export function moveMsg(x, y, dir) {
  return { t: 'move', d: { x: Number(x) || 0, y: Number(y) || 0, dir: dir || 'down' } };
}
export function attackMsg(target, ability) {
  return { t: 'attack', d: { target: String(target || ''), ability: ability ? String(ability) : undefined } };
}
export function chatMsg(text) { return { t: 'chat', d: { text: String(text || '').slice(0, 140) } }; }
export function buyMsg(id) { return { t: 'buy', d: { item: { id: String(id || '') } } }; }
export function pingMsg(sent) { return { t: 'ping', d: { sent: Number(sent) || 0 } }; }

// A message that is not an object with a known type is not a message.
export function decode(raw) {
  let m;
  try { m = JSON.parse(raw); } catch (e) { return null; }
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return null;
  return m;
}

export function isServerMessage(m) { return !!m && S2C.includes(m.t); }

export { PROTOCOL_VERSION };
