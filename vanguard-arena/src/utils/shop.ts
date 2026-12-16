/* Shop (ဆိုင်) economy: player characters, usable items, coin skins and a
   date-rotated daily deal. Pure pricing/reducers are unit-tested; the
   storage-backed wrappers persist through the bag (guest localStorage OK).
   Coins themselves live on the user profile (App wallet) — buy functions
   return the cost so the caller debits the wallet exactly once.
   Honest limit: local-only economy, no server validation. */
import {
  ITEM_CATALOG, PLAYER_CHARACTERS, SKIN_CATALOG,
  applyDefenseUpgrade, applyEquipCharacter, applyGrantCharacter, applyGrantItem, applyGrantSkin,
  loadBag, playerCharacter, saveBag,
  type BagState,
} from './bag.ts';

export type ShopKind = 'character' | 'item' | 'skin' | 'upgrade';

export interface ShopEntry {
  kind: ShopKind;
  id: string;
  nameMy: string;
  nameEn: string;
  descMy: string;
  descEn: string;
  icon: string;
  basePrice: number;
}

/** Coin prices for usable items (coin-pack is never sold — it would loop). */
export const ITEM_PRICES: Record<string, number> = {
  'hint-token': 80,
  'streak-shield': 150,
  'xp-boost': 120,
};

export function shopCatalog(): ShopEntry[] {
  const chars: ShopEntry[] = PLAYER_CHARACTERS.map((c) => ({
    kind: 'character', id: c.id, nameMy: c.nameMy, nameEn: c.nameEn,
    descMy: c.descMy, descEn: c.descEn, icon: '🧑', basePrice: c.price,
  }));
  const items: ShopEntry[] = ITEM_CATALOG
    .filter((i) => ITEM_PRICES[i.id] !== undefined)
    .map((i) => ({
      kind: 'item', id: i.id, nameMy: i.nameMy, nameEn: i.nameEn,
      descMy: i.descMy, descEn: i.descEn, icon: i.icon, basePrice: ITEM_PRICES[i.id],
    }));
  const skins: ShopEntry[] = SKIN_CATALOG
    .filter((s) => s.obtain === 'coins')
    .map((s) => ({
      kind: 'skin', id: s.id, nameMy: s.nameMy, nameEn: s.nameEn,
      descMy: s.descMy, descEn: s.descEn, icon: s.icon, basePrice: s.price || 0,
    }));
  const upgrades: ShopEntry[] = ([
    ['lantern', 'မီးပုံးတိုင်', 'Lantern Post', '🏮'],
    ['fence', 'ဝါးခြံစည်းရိုး', 'Bamboo Fence', '🎋'],
    ['hut', 'ကင်းတဲ', 'Guard Hut', '🛖'],
    ['shrine', 'ရွှေစေတီ', 'Golden Shrine', '🛕'],
  ] as const).flatMap(([type, nameMy, nameEn, icon]) => [2, 3].map((level) => ({
    kind: 'upgrade' as ShopKind, id: `upgrade-${type}-${level}`,
    nameMy: `${nameMy} အဆင့် ${level}`, nameEn: `${nameEn} Lv.${level}`,
    descMy: 'ရွာကာကွယ်ရေး ကာကွယ်မှု အားကောင်းလာမည်', descEn: 'Stronger Village Defense defense',
    icon, basePrice: level === 2 ? 400 : 900,
  })));
  return [...chars, ...items, ...skins, ...upgrades];
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DailyDeal {
  kind: ShopKind;
  id: string;
  discountPct: number;
  dealPrice: number;
  basePrice: number;
}

/** One discounted entry per calendar date (Yangon date string YYYY-MM-DD). */
export function dailyDeal(dateStr: string): DailyDeal {
  const pool = shopCatalog().filter((e) => e.basePrice > 0);
  const entry = pool[hashString(`myanrena-deal:${dateStr}`) % pool.length];
  const discountPct = 30;
  const dealPrice = Math.max(10, Math.round((entry.basePrice * (100 - discountPct)) / 100 / 10) * 10);
  return { kind: entry.kind, id: entry.id, discountPct, dealPrice, basePrice: entry.basePrice };
}

export function priceFor(kind: ShopKind, id: string, dateStr: string): number {
  const entry = shopCatalog().find((e) => e.kind === kind && e.id === id);
  if (!entry) return -1;
  const deal = dailyDeal(dateStr);
  if (deal.kind === kind && deal.id === id) return deal.dealPrice;
  return entry.basePrice;
}

export type BuyResult =
  | { ok: true; next: BagState; cost: number }
  | { ok: false; error: 'insufficient' | 'owned' | 'unknown'; cost: number };

export function applyBuy(
  bag: BagState, kind: ShopKind, id: string, coins: number, dateStr: string,
): BuyResult {
  const cost = priceFor(kind, id, dateStr);
  if (cost < 0) return { ok: false, error: 'unknown', cost: 0 };
  if (kind === 'character' && bag.ownedCharacters.includes(id)) {
    return { ok: false, error: 'owned', cost };
  }
  if (kind === 'skin' && bag.ownedSkins.includes(id)) {
    return { ok: false, error: 'owned', cost };
  }
  if (kind === 'upgrade') {
    const m = /^upgrade-(lantern|fence|hut|shrine)-([23])$/.exec(id);
    if (!m) return { ok: false, error: 'unknown', cost: 0 };
    if ((bag.defenseUpgrades[m[1]] || 1) !== Number(m[2]) - 1) {
      return { ok: false, error: 'owned', cost };
    }
  }
  if (coins < cost) return { ok: false, error: 'insufficient', cost };
  let next = bag;
  if (kind === 'character') next = applyEquipCharacter(applyGrantCharacter(bag, id), id);
  else if (kind === 'item') next = applyGrantItem(bag, id, 1);
  else if (kind === 'upgrade') {
    const m = /^upgrade-(lantern|fence|hut|shrine)-([23])$/.exec(id) as RegExpExecArray;
    next = applyDefenseUpgrade(bag, m[1], Number(m[2]));
  }
  else next = applyGrantSkin(bag, id);
  return { ok: true, next, cost };
}

/* ---------------- storage-backed API ---------------- */

export function buyFromShop(
  kind: ShopKind, id: string, coins: number, dateStr: string,
): BuyResult {
  const res = applyBuy(loadBag(), kind, id, coins, dateStr);
  if (res.ok) saveBag(res.next);
  return res;
}

export function characterName(id: string, lang: 'my' | 'en'): string {
  const def = playerCharacter(id);
  return lang === 'my' ? def.nameMy : def.nameEn;
}

export const EARN_HINTS = {
  my: 'ဒင်္ဂါး ထပ်ရရန် — နေ့စဉ်ဆု၊ မစ်ရှင်များနှင့် ပွဲနိုင်မှုများမှ ရနိုင်ပါသည်',
  en: 'Earn more coins from daily rewards, missions and match wins',
} as const;
