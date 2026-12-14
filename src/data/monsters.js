// Every monster is a fantastical creature: nothing human is ever fought.
export const MONSTERS = {
  slime:   { id: 'slime',   ar: 'لزج الأخضر',   en: 'Green Slime',   sheet: 'slime',   hp: 34,  dmg: 4,  speed: 26, xp: 12, gold: [2, 6],   radius: 12, aggro: 110, atkRange: 26, atkCd: 1.4, tier: 1, drop: [{ id: 'gel', p: 0.5 }] },
  bat:     { id: 'bat',     ar: 'خفاش الكهف',   en: 'Cave Bat',      sheet: 'bat',     hp: 26,  dmg: 6,  speed: 58, xp: 16, gold: [3, 8],   radius: 10, aggro: 150, atkRange: 24, atkCd: 1.0, tier: 1, drop: [{ id: 'wing', p: 0.35 }] },
  wolf:    { id: 'wolf',    ar: 'ذئب الغابة',   en: 'Forest Wolf',   sheet: 'wolf',    hp: 62,  dmg: 9,  speed: 72, xp: 30, gold: [5, 12],  radius: 13, aggro: 170, atkRange: 30, atkCd: 1.1, tier: 2, drop: [{ id: 'fang', p: 0.4 }] },
  scorpion:{ id: 'scorpion',ar: 'عقرب الصحراء', en: 'Sand Scorpion', sheet: 'scorpion',hp: 78,  dmg: 12, speed: 48, xp: 42, gold: [8, 16],  radius: 14, aggro: 140, atkRange: 32, atkCd: 1.5, tier: 2, drop: [{ id: 'chitin', p: 0.45 }] },
  spider:  { id: 'spider',  ar: 'عنكبوت الكهف', en: 'Cave Spider',   sheet: 'spider',  hp: 96,  dmg: 14, speed: 66, xp: 58, gold: [10, 20], radius: 15, aggro: 165, atkRange: 30, atkCd: 1.2, tier: 3, drop: [{ id: 'silk', p: 0.5 }] },
  golem:   { id: 'golem',   ar: 'حجر حيّ',      en: 'Stone Golem',   sheet: 'golem',   hp: 190, dmg: 20, speed: 34, xp: 95, gold: [18, 34], radius: 18, aggro: 120, atkRange: 36, atkCd: 1.9, tier: 3, drop: [{ id: 'ore', p: 0.6 }] },
  wraith:  { id: 'wraith',  ar: 'طيف الطريق',   en: 'Road Wraith',   sheet: 'wraith',  hp: 140, dmg: 17, speed: 74, xp: 120, gold: [20, 40], radius: 14, aggro: 190, atkRange: 34, atkCd: 1.3, tier: 4, drop: [{ id: 'essence', p: 0.5 }] },
  dune:    { id: 'dune',    ar: 'دودة الرمل',   en: 'Sand Worm',     sheet: 'worm',    hp: 260, dmg: 26, speed: 42, xp: 180, gold: [30, 60], radius: 20, aggro: 150, atkRange: 40, atkCd: 2.0, tier: 4, drop: [{ id: 'scale', p: 0.5 }] },
  beetle:  { id: 'beetle',  ar: 'جعل مدرع',     en: 'Armoured Beetle', sheet: 'beetle', hp: 88,  dmg: 11, speed: 40, xp: 38, gold: [7, 14],  radius: 15, aggro: 120, atkRange: 28, atkCd: 1.6, tier: 2, drop: [{ id: 'chitin', p: 0.6 }] },
  wasp:    { id: 'wasp',    ar: 'زنبور المستنقع', en: 'Marsh Wasp',   sheet: 'wasp',   hp: 54,  dmg: 9,  speed: 86, xp: 34, gold: [6, 13],  radius: 11, aggro: 190, atkRange: 26, atkCd: 0.9, tier: 2, drop: [{ id: 'wing', p: 0.5 }, { id: 'essence', p: 0.2 }] },
  crab:    { id: 'crab',    ar: 'سلطعون الصخر',  en: 'Rock Crab',     sheet: 'crab',   hp: 130, dmg: 13, speed: 34, xp: 52, gold: [9, 18],  radius: 16, aggro: 110, atkRange: 32, atkCd: 1.7, tier: 3, drop: [{ id: 'chitin', p: 0.55 }, { id: 'scale', p: 0.2 }] },
  shade:   { id: 'shade',   ar: 'ظل الطريق',     en: 'Road Shade',    sheet: 'shade',  hp: 110, dmg: 15, speed: 70, xp: 68, gold: [12, 24], radius: 13, aggro: 175, atkRange: 34, atkCd: 1.2, tier: 3, drop: [{ id: 'essence', p: 0.45 }] },
  grave_warden: { id: 'grave_warden', ar: 'حارس المقابر', en: 'Grave Warden', sheet: 'gravewarden', hp: 420, dmg: 24, speed: 44, xp: 420, gold: [80, 140], radius: 22, aggro: 240, atkRange: 44, atkCd: 1.6, tier: 5, boss: true,
    // Guaranteed, never rolled: the dungeon's reward is a promise, not a lottery.
    drop: [{ id: 'sword_iron', p: 1 }, { id: 'gem', p: 1 }, { id: 'essence', p: 1 }] },
  boss_noor:{ id: 'boss_noor', ar: 'حارس النور', en: 'Warden of Light', sheet: 'warden', hp: 900, dmg: 32, speed: 46, xp: 900, gold: [150, 260], radius: 26, aggro: 260, atkRange: 52, atkCd: 1.8, tier: 5, boss: true, drop: [{ id: 'gem', p: 1 }, { id: 'relic', p: 0.3 }] }
};
export const SPAWNS = [
  { monster: 'slime',   cx: 52, cy: 54, r: 8,  count: 8 },
  { monster: 'bat',     cx: 30, cy: 30, r: 9,  count: 6 },
  { monster: 'wolf',    cx: 20, cy: 52, r: 10, count: 7 },
  { monster: 'spider',  cx: 30, cy: 28, r: 7,  count: 5 },
  { monster: 'scorpion',cx: 74, cy: 52, r: 10, count: 7 },
  { monster: 'dune',    cx: 82, cy: 66, r: 7,  count: 4 },
  { monster: 'golem',   cx: 62, cy: 24, r: 8,  count: 4 },
  { monster: 'wraith',  cx: 30, cy: 78, r: 8,  count: 5 },
  // the old graves: two rooms of the restless, then the warden
  { monster: 'shade',   cx: 48, cy: 75, r: 2,  count: 3 },
  { monster: 'beetle',  cx: 48, cy: 81, r: 2,  count: 3 },
  { monster: 'slime',   cx: 48, cy: 42, r: 4,  count: 5 },
  { monster: 'wasp',    cx: 44, cy: 46, r: 4,  count: 3 },
  { monster: 'beetle',  cx: 54, cy: 46, r: 4,  count: 3 },
  { monster: 'crab',    cx: 40, cy: 56, r: 5,  count: 3 },
  { monster: 'shade',   cx: 58, cy: 60, r: 5,  count: 3 }
];
