// The starter chain: three steps, each a short walk from the village square, auto-accepted so a new
// player always has a goal on screen. This is the real player's number one request.
export const STARTER = ['q_start_1', 'q_start_2', 'q_start_3'];

export const QUESTS = [
  { id: 'q_start_1', starter: 1, ar: 'أول خطوة', en: 'First Steps', desc_ar: 'اهزم ٣ لزج أخضر قرب المروج.', desc_en: 'Defeat 3 green slimes in the meadow.', goal: { type: 'kill', monster: 'slime', count: 3 }, reward: { gold: 40, xp: 45, item: 'potion_hp', ability: 'heavy' } },
  { id: 'q_start_2', starter: 2, ar: 'أعشاب الطريق', en: 'Herbs by the Road', desc_ar: 'اجمع عشبتين طبيتين.', desc_en: 'Gather 2 healing herbs.', goal: { type: 'collect', item: 'herb', count: 2 }, reward: { gold: 60, xp: 70, item: 'bread' } },
  { id: 'q_start_3', starter: 3, ar: 'باب الصدقة', en: 'The Charity Door', desc_ar: 'تصدّق بعشرة ذهب في دار الصدقة.', desc_en: 'Give 10 gold at the charity house.', goal: { type: 'donate', count: 10 }, reward: { gold: 80, xp: 120, item: 'potion_en' } },
  { id: 'q_slimes', ar: 'نظّف مروج القرية', en: 'Clear the Village Meadows', desc_ar: 'اهزم ٦ من لزج الأخضر قرب المروج.', desc_en: 'Defeat 6 green slimes near the meadows.', goal: { type: 'kill', monster: 'slime', count: 6 }, reward: { gold: 120, xp: 90, item: 'potion_hp' } },
  { id: 'q_herbs', ar: 'أعشاب للطبيب', en: 'Herbs for the Healer', desc_ar: 'اجمع ٤ أعشاب طبية من الغابة.', desc_en: 'Gather 4 healing herbs in the forest.', goal: { type: 'collect', item: 'herb', count: 4 }, reward: { gold: 90, xp: 70, item: 'potion_en' } },
  { id: 'q_wolves', ar: 'حماية الرعاة', en: 'Guard the Shepherds', desc_ar: 'اهزم ٤ من ذئاب الغابة.', desc_en: 'Defeat 4 forest wolves.', goal: { type: 'kill', monster: 'wolf', count: 4 }, reward: { gold: 200, xp: 160, item: 'sword_iron', ability: 'whirl' } }
];
