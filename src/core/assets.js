// Loads the generated atlases and sound effects, with progress reporting.
export class Assets {
  constructor() { this.images = new Map(); this.manifest = null; this.sounds = new Map(); }
  async load(onProgress) {
    const base = new URL('../../assets/', import.meta.url);
    const res = await fetch(new URL('art/manifest.json', base).href);
    this.manifest = await res.json();
    const names = Object.keys(this.manifest.sheets);
    let done = 0;
    await Promise.all(names.map((name) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.images.set(name, img); done++; onProgress && onProgress(done, names.length); resolve(); };
      img.onerror = () => { done++; onProgress && onProgress(done, names.length); resolve(); };
      img.src = new URL('art/' + this.manifest.sheets[name].file, base).href;
    })));
    return this.manifest;
  }
  image(name) { return this.images.get(name); }
  frame(sheet, key) {
    const s = this.manifest.sheets[sheet];
    if (!s) return null;
    return s.frames[key] || null;
  }
}
