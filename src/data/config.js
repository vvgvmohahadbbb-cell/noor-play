export const TILE = 32;
export const MAP_W = 96;
export const MAP_H = 96;
export const STEP = 1 / 60;
// The world is drawn at 1/ZOOM of the screen size and stretched back with crisp pixels, so tiles,
// characters and names fill the screen instead of reading as a wide empty diagram.
export const ZOOM = 1.5;
export const VERSION = '0.1.24';
export const BUILD = 18;
export const PALETTE = {
  night: '#0d1420', grass: '#3f6b4a', grassAlt: '#48774f', dirt: '#6b563c',
  stone: '#6c7379', sand: '#c2a877', water: '#2c5c7a', wood: '#7a5535',
  leaf: '#2f5a3c', ui: '#121a26', uiEdge: '#2a3a4f', gold: '#d8b25a',
  hp: '#c0483f', energy: '#4f8fd0', xp: '#8fbf5a', text: '#e8e2d4'
};
export const SAVE_INTERVAL = 15;
