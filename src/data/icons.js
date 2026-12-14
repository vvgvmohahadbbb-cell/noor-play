// Which icon frame each item and each interface button draws. Everything comes from the icons_*
// sheets, so the moment a hand-made sheet replaces its generated placeholder the same code draws it.
// The spec is 'sheet:frame'; the UI resolves it against the asset manifest at draw time.

export const ITEM_ICONS = {
  sword_wood: 'icons_weapons:sword_iron',
  sword_iron: 'icons_weapons:sword_steel',
  sword_light: 'icons_equipment_extra:sword_light',
  bow_wood: 'icons_weapons:bow_wood',
  bow_composite: 'icons_weapons:bow_recurve',
  robe_linen: 'icons_armor:robe_cloth',
  armor_iron: 'icons_armor:chest_iron',
  armor_light: 'icons_equipment_extra:armor_light',
  potion_hp: 'icons_potions:health',
  potion_en: 'icons_potions:energy',
  bread: 'icons_food:bread',
  dates: 'icons_food:dates',
  gel: 'icons_drops:gel',
  wing: 'icons_drops:wing',
  fang: 'icons_drops:fang',
  chitin: 'icons_drops:chitin',
  silk: 'icons_drops:silk',
  ore: 'icons_materials:ore',
  essence: 'icons_currency:essence',
  scale: 'icons_drops:scale',
  herb: 'icons_drops:herb',
  gem: 'icons_currency:gem_purple',
  relic: 'icons_drops:relic'
};

// The interface buttons the HUD, the dock and the panels draw. The keys are the class names the
// stylesheet used before the icon sheets existed, so no markup has to change.
export const UI_ICONS = {
  bag: 'icons_ui:bag',
  spark: 'icons_ui:crossed_swords',
  scroll: 'icons_ui:scroll',
  hall: 'icons_ui:house',
  chat: 'icons_ui:speech',
  gear: 'icons_ui:gear',
  coin: 'icons_currency:coin',
  gem: 'icons_currency:gem_blue',
  sword: 'icons_weapons:sword_iron',
  shield: 'icons_armor:chest_iron',
  hand: 'icons_armor:gloves',
  hammer: 'icons_materials:ore',
  bell: 'icons_ui:bell',
  potion: 'icons_potions:health',
  map: 'icons_ui:map',
  house: 'icons_ui:house',
  speech: 'icons_ui:speech',
  food: 'icons_food:bread',
  health: 'icons_potions:health',
  energy: 'icons_potions:energy'
};

export function itemIcon(id) {
  return ITEM_ICONS[id] || null;
}

export function uiIcon(key) {
  return UI_ICONS[key] || null;
}
