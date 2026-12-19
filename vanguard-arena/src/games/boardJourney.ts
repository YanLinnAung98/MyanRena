/* အရီနာချန်ပီယံ ခရီးစဉ် (Arena Champion Journey) — Stage 1 board data.
   60 tiles, serpentine route village entrance -> arena trophy, 7 zones.
   Pure data/layout so it is unit-testable; gameplay lands in Stage 2. */

export type BoardTileKind =
  | 'start' | 'normal' | 'badge-strategy' | 'badge-quick' | 'badge-wisdom'
  | 'shortcut-boat' | 'shortcut-balloon'
  | 'hazard-boar' | 'hazard-monkey' | 'hazard-thief' | 'hazard-rain'
  | 'shop' | 'villager' | 'challenge' | 'coin' | 'safe' | 'goal';

export interface BoardZone {
  id: string;
  nameMy: string;
  nameEn: string;
  icon: string;
  from: number; // first tile (1-based, inclusive)
  to: number;   // last tile (inclusive)
  hue: string;  // tile tint
}

export const BOARD_COLS = 6;
export const BOARD_ROWS = 10;
export const BOARD_TILES = 60;

export const BOARD_ZONES: BoardZone[] = [
  { id: 'lantern-forest', nameMy: 'မီးပုံးတော', nameEn: 'Lantern Forest', icon: '🏮', from: 1, to: 9, hue: '#1d3a2e' },
  { id: 'river-jetty', nameMy: 'မြစ်ဆိပ်', nameEn: 'River Jetty', icon: '⛵', from: 10, to: 18, hue: '#173a4d' },
  { id: 'market', nameMy: 'ဈေးတန်း', nameEn: 'Market', icon: '🧺', from: 19, to: 27, hue: '#3d2c17' },
  { id: 'bamboo-bridge', nameMy: 'ဝါးတံတား', nameEn: 'Bamboo Bridge', icon: '🎋', from: 28, to: 36, hue: '#2c3a1a' },
  { id: 'vd-camp', nameMy: 'ရွာကာကွယ်ရေးစခန်း', nameEn: 'Village Defense Camp', icon: '🛡️', from: 37, to: 45, hue: '#33241d' },
  { id: 'lantern-hill', nameMy: 'မီးပုံးတောင်', nameEn: 'Lantern Hill', icon: '⛰️', from: 46, to: 54, hue: '#2b2340' },
  { id: 'arena', nameMy: 'အရီနာစင်', nameEn: 'Arena Stage', icon: '🏆', from: 55, to: 60, hue: '#40351a' },
];

const SPECIAL: Record<number, BoardTileKind> = {
  1: 'start',
  4: 'coin', 7: 'villager',
  11: 'shortcut-boat', 14: 'hazard-rain', 17: 'coin',
  20: 'shop', 23: 'badge-strategy', 26: 'hazard-monkey',
  29: 'challenge', 32: 'badge-quick', 35: 'safe',
  38: 'hazard-boar', 41: 'shop', 44: 'villager',
  47: 'shortcut-balloon', 50: 'badge-wisdom', 53: 'hazard-thief',
  56: 'challenge', 58: 'safe',
  60: 'goal',
};

export const TILE_ICON: Record<BoardTileKind, string> = {
  start: '🚩', normal: '', 'badge-strategy': '🎯', 'badge-quick': '✋', 'badge-wisdom': '🦉',
  'shortcut-boat': '⛵', 'shortcut-balloon': '🎈',
  'hazard-boar': '🐗', 'hazard-monkey': '🐒', 'hazard-thief': '🥷', 'hazard-rain': '🌧️',
  shop: '🛒', villager: '🙌', challenge: '⚔️', coin: '🪙', safe: '⭐', goal: '🏆',
};

export const TILE_LABEL_MY: Partial<Record<BoardTileKind, string>> = {
  start: 'ရွာအဝင်', 'badge-strategy': 'ဗျူဟာတံဆိပ်', 'badge-quick': 'လက်မြန်တံဆိပ်',
  'badge-wisdom': 'ဉာဏ်ရည်တံဆိပ်', 'shortcut-boat': 'လှေဖြတ်လမ်း', 'shortcut-balloon': 'မီးပုံးပျံဖြတ်လမ်း',
  'hazard-boar': 'တောဝက်', 'hazard-monkey': 'မျောက်', 'hazard-thief': 'သူခိုး', 'hazard-rain': 'မိုးချော်',
  shop: 'ဆိုင်', villager: 'အားပေး', challenge: 'စိန်ခေါ်မှု', coin: 'ဒင်္ဂါး', safe: 'လုံခြုံ', goal: 'ရွှေဖလား',
};

export interface BoardTile {
  n: number;          // 1..60
  kind: BoardTileKind;
  zone: BoardZone;
  col: number;        // 0..5 left->right
  row: number;        // 0..9 bottom->top (row 0 = entrance row)
}

export function zoneOf(n: number): BoardZone {
  return BOARD_ZONES.find((z) => n >= z.from && n <= z.to) || BOARD_ZONES[0];
}

export function boardTiles(): BoardTile[] {
  const tiles: BoardTile[] = [];
  for (let n = 1; n <= BOARD_TILES; n++) {
    const idx = n - 1;
    const row = Math.floor(idx / BOARD_COLS);
    const inRow = idx % BOARD_COLS;
    const col = row % 2 === 0 ? inRow : BOARD_COLS - 1 - inRow;
    tiles.push({ n, kind: SPECIAL[n] || 'normal', zone: zoneOf(n), col, row });
  }
  return tiles;
}

/** Same-tile token arrangement: up to 4 tokens in a 2x2 cluster, none hidden.
    Returns offset fractions of tile size for the i-th of `count` tokens. */
export function tokenOffset(i: number, count: number): { x: number; y: number } {
  if (count <= 1) return { x: 0, y: 0 };
  if (count === 2) return [{ x: -0.24, y: 0 }, { x: 0.24, y: 0 }][i];
  const quad = [
    { x: -0.24, y: -0.2 }, { x: 0.24, y: -0.2 },
    { x: -0.24, y: 0.22 }, { x: 0.24, y: 0.22 },
  ];
  return quad[i % 4];
}

/* ================= Stage 2+3 engine (Yan approved 2026-12-19) =================
   Pure rules so the whole game is unit-testable + simulatable. */

export type BadgeId = 'strategy' | 'quick' | 'wisdom';
export const BADGE_TILE: Record<BadgeId, number> = { strategy: 23, quick: 32, wisdom: 50 };
export const BADGE_ORDER: BadgeId[] = ['strategy', 'quick', 'wisdom'];

export interface BoardPlayer {
  tile: number;                 // 1..60
  badges: Record<BadgeId, boolean>;
  coins: number;
  shields: number;              // blocks one hazard / bump
  rerolls: number;              // re-roll the die once
  finished: boolean;
}

export function newBoardPlayer(coins = 120): BoardPlayer {
  return { tile: 1, badges: { strategy: false, quick: false, wisdom: false },
    coins, shields: 0, rerolls: 0, finished: false };
}

export function badgeCount(p: BoardPlayer): number {
  return BADGE_ORDER.filter((b) => p.badges[b]).length;
}
export function missingBadge(p: BoardPlayer): BadgeId | null {
  return BADGE_ORDER.find((b) => !p.badges[b]) || null;
}

/** Tile-by-tile path for a dice move, with exact-finish bounce-back:
    overshooting 60 walks back down (58 +5 -> 59,60,59,58,57). */
export function movePath(from: number, steps: number): number[] {
  const path: number[] = [];
  let pos = from, dir = 1;
  for (let i = 0; i < steps; i++) {
    if (pos + dir > BOARD_TILES) dir = -1;
    if (pos + dir < 1) dir = 1;
    pos += dir;
    path.push(pos);
  }
  return path;
}

export type TileEffect =
  | { type: 'none' }
  | { type: 'badge'; badge: BadgeId }
  | { type: 'shortcut'; to: number; via: 'boat' | 'balloon' }
  | { type: 'hazard'; back: number; coinLoss: number; kind: BoardTileKind }
  | { type: 'coin'; amount: number }
  | { type: 'villager' }                       // extra turn
  | { type: 'shop' }
  | { type: 'challenge' }
  | { type: 'safe' }
  | { type: 'goal' };

export function tileEffect(tile: number): TileEffect {
  const kind = boardTiles()[tile - 1].kind;
  switch (kind) {
    case 'badge-strategy': return { type: 'badge', badge: 'strategy' };
    case 'badge-quick': return { type: 'badge', badge: 'quick' };
    case 'badge-wisdom': return { type: 'badge', badge: 'wisdom' };
    case 'shortcut-boat': return { type: 'shortcut', to: 18, via: 'boat' };
    case 'shortcut-balloon': return { type: 'shortcut', to: 55, via: 'balloon' };
    case 'hazard-boar': return { type: 'hazard', back: 4, coinLoss: 0, kind };
    case 'hazard-monkey': return { type: 'hazard', back: 3, coinLoss: 15, kind };
    case 'hazard-thief': return { type: 'hazard', back: 2, coinLoss: 40, kind };
    case 'hazard-rain': return { type: 'hazard', back: 2, coinLoss: 0, kind };
    case 'coin': return { type: 'coin', amount: 45 };
    case 'villager': return { type: 'villager' };
    case 'shop': return { type: 'shop' };
    case 'challenge': return { type: 'challenge' };
    case 'safe': return { type: 'safe' };
    case 'goal': return { type: 'goal' };
    default: return { type: 'none' };
  }
}

export function isSafeTile(tile: number): boolean {
  const k = boardTiles()[tile - 1].kind;
  return k === 'safe' || k === 'start' || k === 'goal' || k.startsWith('badge');
}

/** Bump: opponents sharing the landing tile go back 3 (not on safe tiles,
    shield blocks). Returns indices bumped. Mutates players. */
export function applyBump(players: BoardPlayer[], mover: number): number[] {
  const tile = players[mover].tile;
  if (isSafeTile(tile)) return [];
  const bumped: number[] = [];
  players.forEach((p, i) => {
    if (i === mover || p.finished || p.tile !== tile) return;
    if (p.shields > 0) { p.shields--; return; }
    p.tile = Math.max(1, p.tile - 3);
    bumped.push(i);
  });
  return bumped;
}

export const SHOP_ITEMS = [
  { id: 'shield', icon: '🛡️', price: 35, nameMy: 'အကာအကွယ်', nameEn: 'Shield',
    descMy: 'အနှောင့်အယှက်/နောက်ဆုတ်မှု တစ်ကြိမ် ကာကွယ်သည်', descEn: 'Blocks one hazard or bump' },
  { id: 'reroll', icon: '🎲', price: 30, nameMy: 'အံစာ နှစ်ခါခေါက်', nameEn: 'Re-roll',
    descMy: 'အံစာ မကြိုက်ရင် တစ်ခါ ပြန်ခေါက်နိုင်သည်', descEn: 'Re-roll the die once' },
  { id: 'boost', icon: '👟', price: 45, nameMy: 'ခြေလှမ်း +၂', nameEn: 'Step +2',
    descMy: 'ချက်ချင်း အကွက် ၂ ကွက် ရှေ့တိုးသည်', descEn: 'Move forward 2 tiles now' },
] as const;

/** Headless full-game simulation with a simple bot policy — proves games
    terminate, badges gate the finish, and balance is sane. */
export function simulateBoardGame(rng: () => number, maxTurns = 600):
  { winner: number; turns: number; players: BoardPlayer[] } {
  const players = [0, 1, 2, 3].map(() => newBoardPlayer());
  let turn = 0, sixChain = 0;
  for (let t = 0; t < maxTurns; t++) {
    const p = players[turn];
    const die = 1 + Math.floor(rng() * 6);
    const path = movePath(p.tile, die);
    p.tile = path[path.length - 1];
    let extra = die === 6 && sixChain < 2;
    sixChain = die === 6 ? sixChain + 1 : 0;
    // resolve landing (loop for shortcut/hazard chains, capped)
    for (let hop = 0; hop < 4; hop++) {
      const fx = tileEffect(p.tile);
      if (fx.type === 'badge') { if (rng() < 0.72) p.badges[fx.badge] = true; break; }
      if (fx.type === 'shortcut') { p.tile = fx.to; continue; }
      if (fx.type === 'hazard') {
        if (p.shields > 0) { p.shields--; }
        else { p.tile = Math.max(1, p.tile - fx.back); p.coins = Math.max(0, p.coins - fx.coinLoss); }
        break;
      }
      if (fx.type === 'coin') { p.coins += fx.amount; break; }
      if (fx.type === 'villager') { extra = true; break; }
      if (fx.type === 'shop') {
        if (p.coins >= 35 && p.shields === 0) { p.coins -= 35; p.shields++; }
        break;
      }
      if (fx.type === 'challenge') { if (rng() < 0.6) p.coins += 40; break; }
      if (fx.type === 'goal') {
        const miss = missingBadge(p);
        if (!miss) { p.finished = true; return { winner: turn, turns: t + 1, players }; }
        p.tile = BADGE_TILE[miss];   // sent back to earn the missing badge
        continue;
      }
      break;
    }
    applyBump(players, turn);
    if (!extra) { turn = (turn + 1) % 4; sixChain = 0; }
  }
  return { winner: -1, turns: maxTurns, players };
}
