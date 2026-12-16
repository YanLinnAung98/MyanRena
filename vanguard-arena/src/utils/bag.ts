/* Bag (အိတ်) inventory: skins, usable items, frames/banners live here.
   Guest-friendly localStorage; pure reducers are unit-tested.
   Rewards earned in game (daily / missions / achievements / level-up)
   are granted into the bag and announce themselves with a toast event. */

export type SkinSlot = 'disc' | 'board' | 'cardback' | 'aura';
export const SKIN_SLOTS: SkinSlot[] = ['disc', 'board', 'cardback', 'aura'];

export type ObtainKind = 'default' | 'coins' | 'xp' | 'achievement';
export interface SkinDef {
  id: string;
  slot: SkinSlot;
  icon: string;
  nameMy: string;
  nameEn: string;
  descMy: string;
  descEn: string;
  obtain: ObtainKind;
  price?: number;        // coins, when obtain === 'coins'
  minXp?: number;        // when obtain === 'xp'
  achievementId?: string; // when obtain === 'achievement'
  colors: [string, string, string]; // preview + CSS-var gradient stops
}

export const SKIN_CATALOG: SkinDef[] = [
  // Connect Four discs (your discs)
  { id: 'disc-classic', slot: 'disc', icon: '🟡', nameMy: 'ရွှေဒင်္ဂါး အဝိုင်း', nameEn: 'Classic Gold Disc', descMy: '၄ လုံးတန်းမှာ သင့်အဝိုင်းများ ရွှေရောင်', descEn: 'Your Connect Four discs in classic gold', obtain: 'default', colors: ['#fde68a', '#f59e0b', '#b45309'] },
  { id: 'disc-ruby', slot: 'disc', icon: '🔴', nameMy: 'ပတ္တမြား အဝိုင်း', nameEn: 'Ruby Disc', descMy: 'ပတ္တမြားနီ တောက်ပသော အဝိုင်းများ', descEn: 'Glowing ruby-red discs', obtain: 'coins', price: 300, colors: ['#fda4af', '#e11d48', '#881337'] },
  { id: 'disc-jade', slot: 'disc', icon: '🟢', nameMy: 'ကျောက်စိမ်း အဝိုင်း', nameEn: 'Jade Disc', descMy: 'မြန်မာ့ကျောက်စိမ်း အဝိုင်းများ', descEn: 'Myanmar jade discs', obtain: 'xp', minXp: 1300, colors: ['#a7f3d0', '#10b981', '#065f46'] },
  { id: 'disc-royal', slot: 'disc', icon: '👑', nameMy: 'ဘုရင့် ရွှေသရဖူ အဝိုင်း', nameEn: 'Royal Crown Disc', descMy: 'ချန်ပီယံများအတွက်သာ', descEn: 'For champions only', obtain: 'achievement', achievementId: 'wins-10', colors: ['#fef9c3', '#eab308', '#a16207'] },
  // Board frame
  { id: 'board-lacquer', slot: 'board', icon: '🪵', nameMy: 'ယွန်းထည် ဘောင်', nameEn: 'Lacquer Board', descMy: 'မြန်မာ့ယွန်းထည် သစ်သားဘောင်', descEn: 'Myanmar lacquerware board frame', obtain: 'default', colors: ['#b45309', '#78350f', '#451a03'] },
  { id: 'board-midnight', slot: 'board', icon: '🌌', nameMy: 'ညဉ့်နက် ဘောင်', nameEn: 'Midnight Board', descMy: 'ကြယ်ရောင် ညဉ့်နက် ဘောင်', descEn: 'Starlit midnight board frame', obtain: 'coins', price: 400, colors: ['#38bdf8', '#1d4ed8', '#0b1a33'] },
  { id: 'board-pagoda', slot: 'board', icon: '🛕', nameMy: 'ရွှေစေတီ ဘောင်', nameEn: 'Golden Pagoda Board', descMy: 'ရွှေစေတီတော် အလင်းရောင် ဘောင်', descEn: 'Golden pagoda glow board frame', obtain: 'xp', minXp: 1900, colors: ['#fef08a', '#f59e0b', '#92400e'] },
  // Memory card backs
  { id: 'card-lantern', slot: 'cardback', icon: '🏮', nameMy: 'မီးပုံး ကတ်ကျော', nameEn: 'Lantern Card Back', descMy: 'ရွာည မီးပုံး ကတ်ကျော', descEn: 'Village-night lantern card backs', obtain: 'default', colors: ['#fcd34d', '#b45309', '#451a03'] },
  { id: 'card-acheik', slot: 'cardback', icon: '🌊', nameMy: 'အချိတ် ကတ်ကျော', nameEn: 'Acheik Card Back', descMy: 'အချိတ်လှိုင်း ပုံစံ ကတ်ကျော', descEn: 'Acheik wave-pattern card backs', obtain: 'coins', price: 250, colors: ['#f0abfc', '#a21caf', '#581c87'] },
  { id: 'card-starlight', slot: 'cardback', icon: '✨', nameMy: 'ကြယ်ရောင် ကတ်ကျော', nameEn: 'Starlight Card Back', descMy: 'မှတ်ဉာဏ် ဆရာကြီးများအတွက်သာ', descEn: 'For Memory Masters only', obtain: 'achievement', achievementId: 'memory-perfect', colors: ['#bae6fd', '#6366f1', '#1e1b4b'] },
  // Character aura (hall glow)
  { id: 'aura-none', slot: 'aura', icon: '🌙', nameMy: 'သဘာဝ အလင်း', nameEn: 'Natural Glow', descMy: 'ဇာတ်ကောင် သဘာဝ အလင်းရောင်', descEn: 'Natural character glow', obtain: 'default', colors: ['#fde9b8', '#d99a3d', '#7c4a16'] },
  { id: 'aura-golden', slot: 'aura', icon: '🌟', nameMy: 'ရွှေရောင် အရှိန်', nameEn: 'Golden Aura', descMy: 'ခန်းမထဲ ဇာတ်ကောင်များ ရွှေအရှိန် တောက်ပမည်', descEn: 'Hall characters shine with a golden aura', obtain: 'coins', price: 500, colors: ['#fef08a', '#f59e0b', '#b45309'] },
  { id: 'aura-jade', slot: 'aura', icon: '💚', nameMy: 'ကျောက်စိမ်း အရှိန်', nameEn: 'Jade Aura', descMy: 'ကျောက်စိမ်းရောင် အရှိန်', descEn: 'Jade-green aura', obtain: 'xp', minXp: 2200, colors: ['#a7f3d0', '#059669', '#064e3b'] },
];

export const SLOT_NAMES: Record<SkinSlot, { my: string; en: string }> = {
  disc: { my: 'အဝိုင်း Skin', en: 'Disc Skins' },
  board: { my: 'ဘုတ် Skin', en: 'Board Skins' },
  cardback: { my: 'ကတ်ကျော Skin', en: 'Card Backs' },
  aura: { my: 'ဇာတ်ကောင် အရှိန်', en: 'Character Aura' },
};

export interface ItemDef {
  id: string;
  icon: string;
  nameMy: string;
  nameEn: string;
  descMy: string;
  descEn: string;
  /** open = usable from the bag itself; game = used inside a game. */
  use: 'open' | 'game';
  coins?: number;
  xp?: number;
}

export const ITEM_CATALOG: ItemDef[] = [
  { id: 'hint-token', icon: '💡', nameMy: 'အကြံပေး တိုကင်', nameEn: 'Hint Token', descMy: 'ဉာဏ်စမ်းမှာ အဖြေမှား ၂ ခု ဖယ်ပေးသည် / မှတ်ဉာဏ်မှာ ကတ်အားလုံး ခဏပြပေးသည်', descEn: 'Quiz: removes 2 wrong answers · Memory: peeks at all cards', use: 'game' },
  { id: 'streak-shield', icon: '🛡️', nameMy: 'အနိုင်ဆက် ဒိုင်း', nameEn: 'Streak Shield', descMy: 'ရှုံးသွားလျှင် အနိုင်ဆက်ကို တစ်ကြိမ် ကာကွယ်ပေးသည် (အလိုအလျောက်)', descEn: 'Protects your win streak once when you lose (automatic)', use: 'game' },
  { id: 'coin-pack', icon: '🪙', nameMy: 'ဒင်္ဂါး အိတ်', nameEn: 'Coin Pack', descMy: 'ဖွင့်လျှင် ဒင်္ဂါး ၁၅၀ ရမည်', descEn: 'Open for 150 coins', use: 'open', coins: 150 },
  { id: 'xp-boost', icon: '⚡', nameMy: 'XP အားဖြည့်', nameEn: 'XP Boost', descMy: 'သုံးလျှင် XP ၅၀ ချက်ချင်းရမည်', descEn: 'Use for +50 XP instantly', use: 'open', xp: 50 },
];


/* ---------------- player characters (shop) ---------------- */

export interface PlayerCharacterDef {
  id: string;
  nameMy: string;
  nameEn: string;
  descMy: string;
  descEn: string;
  price: number; // coins; 0 = free starter
  tierMy: string;
  tierEn: string;
}

export const PLAYER_CHARACTERS: PlayerCharacterDef[] = [
  { id: 'taikpon-boy', nameMy: 'မောင်တိုက်ပုံ', nameEn: 'Maung Taikpon', descMy: 'တိုက်ပုံနှင့် ပုဆိုး — စတင်ဇာတ်ကောင်', descEn: 'Taikpon jacket & longyi — starter hero', price: 0, tierMy: 'စတင်', tierEn: 'Starter' },
  { id: 'acheik-girl', nameMy: 'မအချိတ်', nameEn: 'Ma Acheik', descMy: 'ခရမ်းရောင် အချိတ်လုံချည် အလှမယ်', descEn: 'Purple acheik longyi beauty', price: 300, tierMy: 'သာမန်', tierEn: 'Common' },
  { id: 'shan-girl', nameMy: 'ရှမ်းမလေး', nameEn: 'Shan Girl', descMy: 'ရှမ်းရိုးရာ ဝတ်စုံနှင့် ငွေထည် အဆင်တန်ဆာ', descEn: 'Shan traditional outfit with silver ornaments', price: 600, tierMy: 'ရှားပါး', tierEn: 'Rare' },
  { id: 'football-boy', nameMy: 'ဘောလုံးသမား', nameEn: 'Football Star', descMy: 'အစိမ်းရောင် ဘောလုံးဝတ်စုံ နံပါတ် ၇', descEn: 'Green football kit, number 7', price: 1000, tierMy: 'ရှားပါး', tierEn: 'Rare' },
  { id: 'thingyan-girl', nameMy: 'သင်္ကြန်မလေး', nameEn: 'Thingyan Girl', descMy: 'သင်္ကြန်ပွဲတော် ပန်းကုံးနှင့် ရောင်စုံဝတ်စုံ', descEn: 'Thingyan festival garland & colours', price: 1500, tierMy: 'အထူး', tierEn: 'Epic' },
  { id: 'royal-prince', nameMy: 'ရွှေမင်းသား', nameEn: 'Golden Prince', descMy: 'ရွှေသရဖူနှင့် တော်ဝင်ဝတ်စုံ', descEn: 'Golden crown & royal attire', price: 2500, tierMy: 'ဒဏ္ဍာရီ', tierEn: 'Legendary' },
];

export const DEFAULT_CHARACTER_ID = 'taikpon-boy';

export function playerCharacter(id: string): PlayerCharacterDef {
  return PLAYER_CHARACTERS.find((c) => c.id === id) || PLAYER_CHARACTERS[0];
}

export interface BagState {
  ownedSkins: string[];
  equipped: Record<SkinSlot, string>;
  items: Record<string, number>;
  ownedCharacters: string[];
  equippedCharacter: string;
  /** Village Defense upgrade levels per defense type (1..3). */
  defenseUpgrades: Record<string, number>;
  /** Entry ids not yet seen in the bag (drives the nav badge). */
  unseen: string[];
}

const KEY = 'myanrena_bag_v1';
export const BAG_EVENT = 'myanrena-bag';
export const BAG_TOAST_EVENT = 'myanrena-bag-toast';

const defaultEquipped = (): Record<SkinSlot, string> => ({
  disc: 'disc-classic', board: 'board-lacquer', cardback: 'card-lantern', aura: 'aura-none',
});

export function freshBag(): BagState {
  return {
    ownedSkins: SKIN_CATALOG.filter((s) => s.obtain === 'default').map((s) => s.id),
    equipped: defaultEquipped(),
    items: {},
    ownedCharacters: [DEFAULT_CHARACTER_ID],
    equippedCharacter: DEFAULT_CHARACTER_ID,
    defenseUpgrades: { lantern: 1, fence: 1, hut: 1, shrine: 1 },
    unseen: [],
  };
}

export function normalizeBag(raw: unknown): BagState {
  const base = freshBag();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, any>;
  const skinIds = new Set(SKIN_CATALOG.map((s) => s.id));
  const itemIds = new Set(ITEM_CATALOG.map((i) => i.id));
  if (Array.isArray(r.ownedSkins)) {
    base.ownedSkins = [...new Set([...base.ownedSkins, ...r.ownedSkins.filter((id: unknown) => skinIds.has(String(id)))])];
  }
  if (r.equipped && typeof r.equipped === 'object') {
    for (const slot of SKIN_SLOTS) {
      const id = r.equipped[slot];
      const def = SKIN_CATALOG.find((s) => s.id === id && s.slot === slot);
      if (def) base.equipped[slot] = def.id;
    }
  }
  if (r.items && typeof r.items === 'object') {
    for (const [id, n] of Object.entries(r.items)) {
      if (itemIds.has(id) && Number(n) > 0) base.items[id] = Math.floor(Number(n));
    }
  }
  const charIds = new Set(PLAYER_CHARACTERS.map((c) => c.id));
  if (Array.isArray(r.ownedCharacters)) {
    base.ownedCharacters = [...new Set([DEFAULT_CHARACTER_ID,
      ...r.ownedCharacters.filter((id: unknown) => charIds.has(String(id)))])];
  }
  if (charIds.has(String(r.equippedCharacter)) && base.ownedCharacters.includes(String(r.equippedCharacter))) {
    base.equippedCharacter = String(r.equippedCharacter);
  }
  if (r.defenseUpgrades && typeof r.defenseUpgrades === 'object') {
    for (const k of ['lantern', 'fence', 'hut', 'shrine']) {
      const v = Math.floor(Number(r.defenseUpgrades[k]));
      if (v >= 1 && v <= 3) base.defenseUpgrades[k] = v;
    }
  }
  if (Array.isArray(r.unseen)) base.unseen = r.unseen.map(String).slice(-50);
  return base;
}

/** Owned outright, or unlocked by XP / achievement condition. */
export function isSkinOwned(
  bag: BagState, skin: SkinDef, xp: number, achievements: string[],
): boolean {
  if (bag.ownedSkins.includes(skin.id)) return true;
  if (skin.obtain === 'xp') return xp >= (skin.minXp || 0);
  if (skin.obtain === 'achievement') return achievements.includes(skin.achievementId || '');
  return false;
}

export function obtainText(skin: SkinDef, lang: 'my' | 'en'): string {
  const my = lang === 'my';
  switch (skin.obtain) {
    case 'coins': return my ? `ဒင်္ဂါး ${skin.price} ဖြင့် ဝယ်ရန်` : `Buy for ${skin.price} coins`;
    case 'xp': return my ? `XP ${skin.minXp} ရောက်လျှင် ပွင့်မည်` : `Unlocks at ${skin.minXp} XP`;
    case 'achievement': return my ? 'အောင်မြင်မှု ဆုရလျှင် ပွင့်မည်' : 'Unlocks with its achievement';
    default: return my ? 'ပိုင်ဆိုင်ပြီး' : 'Owned';
  }
}

/* ---------------- pure reducers ---------------- */

export function applyGrantItem(bag: BagState, itemId: string, count = 1): BagState {
  if (!ITEM_CATALOG.some((i) => i.id === itemId) || count <= 0) return bag;
  return {
    ...bag,
    items: { ...bag.items, [itemId]: (bag.items[itemId] || 0) + count },
    unseen: [...bag.unseen, `item:${itemId}`].slice(-50),
  };
}

export function applyGrantSkin(bag: BagState, skinId: string): BagState {
  if (!SKIN_CATALOG.some((s) => s.id === skinId) || bag.ownedSkins.includes(skinId)) return bag;
  return { ...bag, ownedSkins: [...bag.ownedSkins, skinId], unseen: [...bag.unseen, `skin:${skinId}`].slice(-50) };
}

export function applyBuySkin(
  bag: BagState, skinId: string, coins: number,
): { next: BagState; cost: number } | null {
  const skin = SKIN_CATALOG.find((s) => s.id === skinId);
  if (!skin || skin.obtain !== 'coins' || bag.ownedSkins.includes(skinId)) return null;
  const cost = skin.price || 0;
  if (coins < cost) return null;
  return { next: applyGrantSkin(bag, skinId), cost };
}

export function applyEquipSkin(bag: BagState, skinId: string): BagState {
  const skin = SKIN_CATALOG.find((s) => s.id === skinId);
  if (!skin) return bag;
  return { ...bag, equipped: { ...bag.equipped, [skin.slot]: skinId } };
}

export function applyUseItem(bag: BagState, itemId: string): BagState | null {
  const n = bag.items[itemId] || 0;
  if (n <= 0) return null;
  const items = { ...bag.items };
  if (n === 1) delete items[itemId]; else items[itemId] = n - 1;
  return { ...bag, items };
}

export function bagBadgeCount(bag: BagState): number {
  return bag.unseen.length;
}

/* ---------------- storage-backed API ---------------- */

export function loadBag(): BagState {
  try {
    const raw = localStorage.getItem(KEY);
    return normalizeBag(raw ? JSON.parse(raw) : null);
  } catch {
    return freshBag();
  }
}

export function saveBag(bag: BagState): BagState {
  try { localStorage.setItem(KEY, JSON.stringify(bag)); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent(BAG_EVENT, { detail: bag })); } catch { /* ignore */ }
  return bag;
}

function announce(nameMy: string, nameEn: string, icon: string) {
  try {
    window.dispatchEvent(new CustomEvent(BAG_TOAST_EVENT, { detail: { nameMy, nameEn, icon } }));
  } catch { /* ignore */ }
}

/** Grant an item into the bag + toast "အိတ်ထဲ ထည့်ပြီး". */
export function grantItem(itemId: string, count = 1): BagState {
  const next = saveBag(applyGrantItem(loadBag(), itemId, count));
  const def = ITEM_CATALOG.find((i) => i.id === itemId);
  if (def) announce(count > 1 ? `${def.nameMy} ×${count}` : def.nameMy, count > 1 ? `${def.nameEn} ×${count}` : def.nameEn, def.icon);
  return next;
}

export function grantSkin(skinId: string): BagState {
  const before = loadBag();
  const next = saveBag(applyGrantSkin(before, skinId));
  if (next !== before) {
    const def = SKIN_CATALOG.find((s) => s.id === skinId);
    if (def) announce(def.nameMy, def.nameEn, def.icon);
  }
  return next;
}

export function buySkin(skinId: string, coins: number): { bag: BagState; cost: number } | null {
  const res = applyBuySkin(loadBag(), skinId, coins);
  if (!res) return null;
  saveBag(res.next);
  const def = SKIN_CATALOG.find((s) => s.id === skinId);
  if (def) announce(def.nameMy, def.nameEn, def.icon);
  return { bag: res.next, cost: res.cost };
}

export function equipSkin(skinId: string): BagState {
  return saveBag(applyEquipSkin(loadBag(), skinId));
}

export function useItem(itemId: string): boolean {
  const next = applyUseItem(loadBag(), itemId);
  if (!next) return false;
  saveBag(next);
  return true;
}

export function itemCount(itemId: string): number {
  return loadBag().items[itemId] || 0;
}

export function markBagSeen(): BagState {
  const bag = loadBag();
  if (bag.unseen.length === 0) return bag;
  return saveBag({ ...bag, unseen: [] });
}


export function applyGrantCharacter(bag: BagState, characterId: string): BagState {
  if (!PLAYER_CHARACTERS.some((c) => c.id === characterId) || bag.ownedCharacters.includes(characterId)) return bag;
  return { ...bag, ownedCharacters: [...bag.ownedCharacters, characterId],
    unseen: [...bag.unseen, `character:${characterId}`].slice(-50) };
}

export function applyEquipCharacter(bag: BagState, characterId: string): BagState {
  if (!bag.ownedCharacters.includes(characterId)) return bag;
  return { ...bag, equippedCharacter: characterId };
}

export function grantCharacter(characterId: string): BagState {
  const before = loadBag();
  const next = saveBag(applyGrantCharacter(before, characterId));
  if (next !== before) {
    const def = playerCharacter(characterId);
    announce(def.nameMy, def.nameEn, '🧑');
  }
  return next;
}

export function equipCharacter(characterId: string): BagState {
  return saveBag(applyEquipCharacter(loadBag(), characterId));
}

export function equippedCharacterId(): string {
  return loadBag().equippedCharacter;
}

export function applyDefenseUpgrade(bag: BagState, defenseType: string, level: number): BagState {
  if (!['lantern', 'fence', 'hut', 'shrine'].includes(defenseType)) return bag;
  if ((bag.defenseUpgrades[defenseType] || 1) !== level - 1) return bag;
  return { ...bag, defenseUpgrades: { ...bag.defenseUpgrades, [defenseType]: level },
    unseen: [...bag.unseen, `upgrade:${defenseType}-${level}`].slice(-50) };
}

/** CSS variables for equipped skins (disc / board / card back / aura). */
export function equippedSkinVars(bag: BagState): Record<string, string> {
  const vars: Record<string, string> = {};
  const set = (prefix: string, skinId: string) => {
    const def = SKIN_CATALOG.find((s) => s.id === skinId);
    if (!def) return;
    vars[`--skin-${prefix}-a`] = def.colors[0];
    vars[`--skin-${prefix}-b`] = def.colors[1];
    vars[`--skin-${prefix}-c`] = def.colors[2];
  };
  set('disc', bag.equipped.disc);
  set('board', bag.equipped.board);
  set('card', bag.equipped.cardback);
  set('aura', bag.equipped.aura);
  return vars;
}
