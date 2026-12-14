// Resolves an icon spec ('sheet:frame') into the inline background of a span, straight from the asset
// manifest. Percentage positions mean one rule works at every size the interface draws (16px in a
// list row, 34px on the main action button), so there are no per-size offset tables to keep in step.
export function applyIcon(span, assets, spec) {
  if (!spec || !assets || !assets.manifest) return false;
  const [sheetName, frameName] = String(spec).split(':');
  const sheet = assets.manifest.sheets[sheetName];
  // icon sheets name their frames icon_<name>; accept both spellings so a spec never has to care
  const f = sheet && sheet.frames && (sheet.frames['icon_' + frameName] || sheet.frames[frameName]);
  if (!f) return false;
  const frames = Object.values(sheet.frames);
  const sw = frames.reduce((m, fr) => Math.max(m, fr.x + fr.w), 0);
  const sh = frames.reduce((m, fr) => Math.max(m, fr.y + fr.h), 0);
  span.style.backgroundImage = "url('assets/art/" + sheet.file + "')";
  span.style.backgroundSize = ((sw / f.w) * 100) + '% ' + ((sh / f.h) * 100) + '%';
  span.style.backgroundPosition = (sw > f.w ? (f.x / (sw - f.w)) * 100 : 0) + '% ' + (sh > f.h ? (f.y / (sh - f.h)) * 100 : 0) + '%';
  span.style.imageRendering = 'pixelated';
  span.style.backgroundRepeat = 'no-repeat';
  return true;
}
