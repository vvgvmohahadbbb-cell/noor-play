// Fixed, clearly stated prices. No purchases with real money, no random paid boxes.
export const RARITY = { common: { ar: 'عادي', en: 'Common', color: '#b9b2a2' }, rare: { ar: 'نادر', en: 'Rare', color: '#5b9bd5' }, epic: { ar: 'ملحمي', en: 'Epic', color: '#a06bd5' }, legendary: { ar: 'أسطوري', en: 'Legendary', color: '#d8a44a' } };
export const ITEMS = {
  sword_wood:   { id: 'sword_wood',   ar: 'سيف خشبي',      en: 'Wooden Sword',   kind: 'weapon', rarity: 'common', reqLevel: 1,    atk: 4,  price: 40,   icon: 'sword' },
  sword_iron:   { id: 'sword_iron',   ar: 'سيف حديد',      en: 'Iron Sword',     kind: 'weapon', rarity: 'rare', reqLevel: 8,      atk: 11, price: 320,  icon: 'sword' },
  sword_light:  { id: 'sword_light',  ar: 'سيف النور',     en: 'Sword of Light', kind: 'weapon', rarity: 'legendary', reqLevel: 22, atk: 26, price: 2400, icon: 'sword' },
  bow_wood:     { id: 'bow_wood',     ar: 'قوس خشبي',      en: 'Wooden Bow',     kind: 'weapon', rarity: 'common', reqLevel: 1,    atk: 3,  price: 45,   icon: 'bow' },
  bow_composite:{ id: 'bow_composite',ar: 'قوس مركّب',     en: 'Composite Bow',  kind: 'weapon', rarity: 'epic', reqLevel: 14,      atk: 15, price: 900,  icon: 'bow' },
  robe_linen:   { id: 'robe_linen',   ar: 'ثوب كتان',      en: 'Linen Robe',     kind: 'armor',  rarity: 'common', reqLevel: 1,    def: 3,  price: 35,   icon: 'armor' },
  armor_iron:   { id: 'armor_iron',   ar: 'درع حديدي',     en: 'Iron Armor',     kind: 'armor',  rarity: 'rare', reqLevel: 10,      def: 9,  price: 280,  icon: 'armor' },
  armor_light:  { id: 'armor_light',  ar: 'درع النور',     en: 'Armor of Light', kind: 'armor',  rarity: 'legendary', reqLevel: 24, def: 22, price: 2200, icon: 'armor' },
  potion_hp:    { id: 'potion_hp',    ar: 'شراب شفاء',     en: 'Healing Draught',kind: 'potion', rarity: 'common', reqLevel: 1,    heal: 45, price: 18,   icon: 'potion' },
  potion_en:    { id: 'potion_en',    ar: 'شراب طاقة',     en: 'Energy Draught', kind: 'potion', rarity: 'common', reqLevel: 6,    energy: 40, price: 16, icon: 'potion' },
  bread:        { id: 'bread',        ar: 'خبز',           en: 'Bread',          kind: 'food',   rarity: 'common', reqLevel: 1,    heal: 18, price: 6,    icon: 'food' },
  dates:        { id: 'dates',        ar: 'تمر',           en: 'Dates',          kind: 'food',   rarity: 'common', reqLevel: 1,    heal: 12, price: 5,    icon: 'food' },
  gel:          { id: 'gel',          ar: 'هلام',          en: 'Gel',            kind: 'material',rarity: 'common',   price: 4,    icon: 'mat' },
  wing:         { id: 'wing',         ar: 'جناح',          en: 'Wing',           kind: 'material',rarity: 'common',   price: 6,    icon: 'mat' },
  fang:         { id: 'fang',         ar: 'ناب',           en: 'Fang',           kind: 'material',rarity: 'common',   price: 9,    icon: 'mat' },
  chitin:       { id: 'chitin',       ar: 'هيكل صلب',      en: 'Chitin',         kind: 'material',rarity: 'common',   price: 11,   icon: 'mat' },
  silk:         { id: 'silk',         ar: 'حرير',          en: 'Silk',           kind: 'material',rarity: 'common',   price: 14,   icon: 'mat' },
  ore:          { id: 'ore',          ar: 'خام حديد',      en: 'Iron Ore',       kind: 'material',rarity: 'common',   price: 16,   icon: 'mat' },
  essence:      { id: 'essence',      ar: 'جوهر طاقة',     en: 'Energy Essence', kind: 'material',rarity: 'rare',     price: 24,   icon: 'gem' },
  scale:        { id: 'scale',        ar: 'حرشف',          en: 'Scale',          kind: 'material',rarity: 'rare',     price: 30,   icon: 'mat' },
  herb:         { id: 'herb',         ar: 'عشبة طبية',     en: 'Healing Herb',   kind: 'material',rarity: 'common',   price: 7,    icon: 'herb' },
  gem:          { id: 'gem',          ar: 'جوهرة',         en: 'Gem',            kind: 'material',rarity: 'epic',     price: 120,  icon: 'gem' },
  relic:        { id: 'relic',        ar: 'آثار قديمة',    en: 'Old Relic',      kind: 'material',rarity: 'legendary',price: 400,  icon: 'gem' }
};
// Crafting: two outlets for gathered materials, both guaranteed with a fixed recipe.
// A recipe never fails and never rolls: the same inputs always give the same output.
export const RECIPES = [
  { id: 'r_potion', ar: 'شراب شفاء', en: 'Healing Draught', facility: 'workshop', inputs: { herb: 2, gel: 1 }, output: 'potion_hp', qty: 1 },
  { id: 'r_energy', ar: 'شراب طاقة', en: 'Energy Draught', facility: 'workshop', inputs: { herb: 2, gel: 1 }, output: 'potion_en', qty: 2 },
  { id: 'r_armor', ar: 'درع حديدي', en: 'Iron Armor', facility: 'workshop', inputs: { ore: 4, chitin: 2 }, output: 'armor_iron', qty: 1 },
  { id: 'r_bow', ar: 'قوس مركّب', en: 'Composite Bow', facility: 'workshop', inputs: { silk: 3, fang: 2, ore: 1 }, output: 'bow_composite', qty: 1 }
];

export const SHOP_STOCK = ['potion_hp', 'potion_en', 'bread', 'dates', 'sword_wood', 'bow_wood', 'robe_linen', 'armor_iron', 'bow_composite', 'sword_iron'];

// The merchant's margin, published: he pays this fraction of the listed price for materials.
// Fixed, visible before the player commits, and the same everywhere.
export const BUYBACK_RATE = 0.35;
export const sellPriceOf = (item) => Math.max(1, Math.floor((item.price || 0) * BUYBACK_RATE));
