// Where the online room lives. Empty means offline training mode: no server, no uploads,
// the local save stays local and never touches the online economy.
export const DEFAULT_SERVER_URL = '';
export function serverUrl() {
  try {
    const stored = localStorage.getItem('noor.server');
    if (stored !== null) return stored;
  } catch (e) {}
  if (DEFAULT_SERVER_URL) return DEFAULT_SERVER_URL;
  // Served by the room Worker itself: the same address that sent the game also holds the room, so
  // a player who opens the link is online with nothing to configure. Inside the APK this is empty
  // and the game stays the offline training mode until an address is set.
  try {
    const loc = globalThis.location;
    if (loc && /^https?:$/.test(loc.protocol) && loc.host && !/^(localhost|127\.0\.0\.1)(:|$)/.test(loc.host)) {
      return (loc.protocol === 'https:' ? 'wss://' : 'ws://') + loc.host + '/';
    }
  } catch (e) {}
  return '';
}
export function setServerUrl(url) {
  try { localStorage.setItem('noor.server', url || ''); } catch (e) {}
}
