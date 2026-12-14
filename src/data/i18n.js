export const STRINGS = {
  ar: {
    play: 'ابدأ', continue: 'أكمل', newgame: 'لعبة جديدة', settings: 'إعدادات', close: 'إغلاق',
    hp: 'صحة', energy: 'طاقة', xp: 'خبرة', level: 'المستوى', gold: 'ذهب', gems: 'جواهر',
    inventory: 'الحقيبة', skills: 'المهارات', quests: 'المهام', shop: 'المتجر', build: 'المنشآت',
    chat: 'الدردشة', map: 'الخريطة', stats: 'الحالة', charity: 'الصدقة', donate: 'تصدّق',
    attack: 'هجوم', use: 'استخدم', equip: 'تجهيز', unequip: 'نزع', buy: 'شراء', sell: 'بيع',
    empty: 'فارغ', back: 'رجوع', online: 'متصل', offline: 'بدون اتصال', levelup: 'ارتفع مستواك!',
    questdone: 'أُنجزت المهمة', questprogress: 'التقدّم', reward: 'المكافأة', accept: 'اقبل',
    claim: 'استلم', talk: 'تحدّث', travel: 'انتقل', sound: 'الصوت', music_none: 'بلا موسيقى — مؤثرات فقط',
    language: 'اللغة', save: 'حفظ', saved: 'تم الحفظ', respawn: 'عدت إلى القرية', died: 'أُغمي عليك',
    sadaqah_desc: 'تصدّق لدار الصدقة فتأتيك بركة في الخبرة والرزق.', sadaqah_boost: 'بركة الصدقة فعّالة',
    melee: 'قتال قريب', ranged: 'قتال بعيد', energy_path: 'قدرات الطاقة',
    not_enough: 'لا يكفي', full_bag: 'الحقيبة ممتلئة', locked: 'مقفل — يحتاج مستوى',
    welcome: 'مرحباً بك في نور', hint_move: 'اسحب يسار الشاشة للحركة، وزر السيف للقتال',
    players_online: 'لاعبون', ping: 'الاستجابة'
  },
  en: {
    play: 'Play', continue: 'Continue', newgame: 'New game', settings: 'Settings', close: 'Close',
    hp: 'HP', energy: 'Energy', xp: 'XP', level: 'Level', gold: 'Gold', gems: 'Gems',
    inventory: 'Bag', skills: 'Skills', quests: 'Quests', shop: 'Shop', build: 'Buildings',
    chat: 'Chat', map: 'Map', stats: 'Status', charity: 'Charity house', donate: 'Donate',
    attack: 'Attack', use: 'Use', equip: 'Equip', unequip: 'Unequip', buy: 'Buy', sell: 'Sell',
    empty: 'Empty', back: 'Back', online: 'Online', offline: 'Offline', levelup: 'Level up!',
    questdone: 'Quest complete', questprogress: 'Progress', reward: 'Reward', accept: 'Accept',
    claim: 'Claim', talk: 'Talk', travel: 'Travel', sound: 'Sound', music_none: 'No music - effects only',
    language: 'Language', save: 'Save', saved: 'Saved', respawn: 'Back in the village', died: 'You were knocked out',
    sadaqah_desc: 'Give to the charity house and find blessing in experience and provision.', sadaqah_boost: 'Charity blessing active',
    melee: 'Melee', ranged: 'Ranged', energy_path: 'Energy',
    not_enough: 'Not enough', full_bag: 'Bag is full', locked: 'Locked - needs level',
    welcome: 'Welcome to Noor', hint_move: 'Drag on the left to move, sword button to attack',
    players_online: 'Players', ping: 'Ping'
  }
};
let lang = 'ar';
export function setLang(l) { lang = l === 'en' ? 'en' : 'ar'; }
export function getLang() { return lang; }
export function t(key) { return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.ar[key] || key; }
export function name(obj) { return lang === 'en' ? (obj.en || obj.ar) : (obj.ar || obj.en); }
