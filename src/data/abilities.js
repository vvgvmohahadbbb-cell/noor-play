// Every ability is EARNED, not granted. A new player starts with one basic attack; the rest have a
// discoverable source in the world: a trainer, a quest reward, a hidden cache, or a rare creature.
// Nothing in the UI lists an ability the player has not found.
// The only in-fight limits are energy and cooldown. No level ever unlocks an ability.
export const PATHS = ['melee', 'ranged', 'energy'];

export const ABILITIES = {
  strike:  { id: 'strike',  path: 'melee',  ar: 'ضربة',        en: 'Strike',        cost: 0,  cd: 0.65, range: 42,  dmg: 1.0,  innate: true },
  heavy:   { id: 'heavy',   path: 'melee',  ar: 'ضربة قوية',   en: 'Heavy Blow',    cost: 12, cd: 3.0,  range: 46,  dmg: 2.1,  source: { type: 'quest', id: 'q_start_1', ar: 'مكافأة مهمة أول خطوة' } },
  whirl:   { id: 'whirl',   path: 'melee',  ar: 'دوران السيف', en: 'Sword Whirl',   cost: 22, cd: 6.0,  range: 60,  dmg: 1.6,  aoe: true, source: { type: 'quest', id: 'q_wolves', ar: 'مكافأة مهمة حماية الرعاة' } },
  shot:    { id: 'shot',    path: 'ranged', ar: 'سهم',         en: 'Arrow',         cost: 0,  cd: 0.9,  range: 260, dmg: 1.0,  proj: 'arrow', source: { type: 'trainer', npc: 'npc_guide', price: 0, ar: 'يتعلمها المرشد في الساحة' } },
  pierce:  { id: 'pierce',  path: 'ranged', ar: 'سهم نافذ',    en: 'Piercing Shot', cost: 14, cd: 3.4,  range: 300, dmg: 1.9,  proj: 'arrow', pierce: true, source: { type: 'cache', ar: 'مخبأ بين صخور الشمال' } },
  volley:  { id: 'volley',  path: 'ranged', ar: 'وابل أسهم',   en: 'Volley',        cost: 26, cd: 7.0,  range: 240, dmg: 1.2,  proj: 'arrow', spread: 3, source: { type: 'cache', ar: 'مخبأ بعيد في الصحراء' } },
  bolt:    { id: 'bolt',    path: 'energy', ar: 'شعاع طاقة',   en: 'Energy Bolt',   cost: 10, cd: 1.1,  range: 220, dmg: 1.1,  proj: 'bolt', source: { type: 'trainer', npc: 'npc_healer', price: 40, ar: 'يتعلمها الطبيب حكيم' } },
  mend:    { id: 'mend',    path: 'energy', ar: 'نور الشفاء',  en: 'Healing Light', cost: 20, cd: 8.0,  range: 0,   heal: 0.28, source: { type: 'trainer', npc: 'npc_healer', price: 60, ar: 'يتعلمها الطبيب حكيم' } },
  ward:    { id: 'ward',    path: 'energy', ar: 'درع نور',     en: 'Light Ward',    cost: 24, cd: 12.0, range: 0,   shield: 0.35, source: { type: 'cache', ar: 'مخبأ في القبور القديمة' } }
};

export const XP_TABLE = (lvl) => Math.floor(40 * Math.pow(lvl, 1.62));

// Equipment is upgraded with gold and materials at a fixed, visible cost and a guaranteed result.
export const UPGRADE = {
  maxLevel: 10,
  cost: (level) => Math.round(30 * Math.pow(1.55, level)),
  materials: (level) => (level < 3 ? { ore: 1 + level } : { ore: 2 + level, gel: 2 + level }),
  gain: 2
};
