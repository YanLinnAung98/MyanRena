/* ရွာကာကွယ်ရေး Village Defense — pure tower-defense logic (unit-tested).
   Enemies walk right→left along 5 lanes toward the village. The player
   builds lantern posts / fences / guard huts / watchtowers on a 5×7 grid with
   wood, then starts the night battle. Shop upgrades raise defense levels. */

export const VD_LANES = 5;
export const VD_COLS = 7;
export const VD_START_WOOD = 170;
export const VD_VILLAGE_HP = 20;

export type DefenseType = 'lantern' | 'fence' | 'hut' | 'shrine' | 'trap';
/* village gates: enemies enter through open gates only, more open by night */
export type GateId = 'bottom' | 'tl' | 'tr';
export const LANE_GATES: GateId[] = ['tl', 'tr', 'bottom', 'tl', 'bottom'];
export function gatesForNight(night: number): GateId[] {
  if (night <= 2) return ['bottom'];
  if (night <= 4) return ['bottom', 'tl'];
  return ['bottom', 'tl', 'tr'];
}
export const isOnRoadType = (t: DefenseType) => t === 'fence' || t === 'trap';
export type EnemyType = 'boar' | 'monkey' | 'thief' | 'tiger';

export interface DefenseDef {
  type: DefenseType;
  nameMy: string; nameEn: string;
  descMy: string; descEn: string;
  cost: number;       // wood
  damage: number;     // per shot (0 = blocker)
  rate: number;       // seconds between shots
  range: number;      // vd12: ground radius, map-width fractions (ring = logic)
  hp: number;
  slowPct: number;    // lantern/watchtower light scares enemies in range
}

export const DEFENSES: Record<DefenseType, DefenseDef> = {
  lantern: {
    type: 'lantern', nameMy: 'မီးပုံးတိုင်', nameEn: 'Lantern Post',
    descMy: 'အလင်းဖြင့် ပစ်ခတ်ပြီး ရန်သူကို နှေးစေသည်', descEn: 'Shoots light bolts and slows enemies',
    cost: 40, damage: 10, rate: 0.85, range: 0.185, hp: 90, slowPct: 0.25,
  },
  fence: {
    type: 'fence', nameMy: 'ဝါးခြံစည်းရိုး', nameEn: 'Bamboo Fence',
    descMy: 'ရန်သူကို ပိတ်ဆို့ထားသည် — ဖျက်မှ ကျော်နိုင်မည်', descEn: 'Blocks enemies until destroyed',
    cost: 25, damage: 0, rate: 0, range: 0, hp: 260, slowPct: 0,
  },
  hut: {
    type: 'hut', nameMy: 'ကင်းတဲ', nameEn: 'Guard Hut',
    descMy: 'အစောင့်က အားပြင်းစွာ ပစ်ခတ်သည်', descEn: 'Guard fires heavy shots',
    cost: 90, damage: 30, rate: 1.55, range: 0.225, hp: 150, slowPct: 0,
  },
  shrine: {
    type: 'shrine', nameMy: 'မျှော်စင်', nameEn: 'Watchtower',
    descMy: 'မျှော်စင်မီးဖြင့် ပတ်ဝန်းကျင် ရန်သူအားလုံးကို ထိခိုက်စေပြီး နှေးစေသည်', descEn: 'Tower light pulses hurt and slow all nearby enemies',
    cost: 140, damage: 16, rate: 1.9, range: 0.165, hp: 200, slowPct: 0.4,
  },
  trap: {
    type: 'trap', nameMy: 'ထောင်ချောက်', nameEn: 'Bamboo Snare',
    descMy: 'လမ်းပေါ်မှာ ထောင်ထားပါ — ရန်သူ နင်းမိရင် ထိခိုက်ပြီး ခဏ ရပ်တန့်မည် (၃ ကြိမ်)', descEn: 'Snare on the path: heavy damage and roots the enemy (3 charges)',
    cost: 30, damage: 55, rate: 0, range: 0.095, hp: 9999, slowPct: 0,
  },
};
export const TRAP_CHARGES = 3;
export const TRAP_ROOT_SECONDS = 1.25;

export interface EnemyDef {
  type: EnemyType;
  nameMy: string; nameEn: string;
  hp: number; speed: number; // cells per second
  damage: number;             // village HP lost on leak
  reward: number;             // wood on kill
  attackDps: number;          // vs fences/defenses
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  boar: { type: 'boar', nameMy: 'တောဝက်', nameEn: 'Wild Boar', hp: 58, speed: 0.52, damage: 2, reward: 9, attackDps: 16 },
  monkey: { type: 'monkey', nameMy: 'မျောက်', nameEn: 'Monkey', hp: 40, speed: 0.88, damage: 1, reward: 11, attackDps: 9 },
  thief: { type: 'thief', nameMy: 'သူခိုး', nameEn: 'Thief', hp: 135, speed: 0.44, damage: 3, reward: 20, attackDps: 14 },
  tiger: { type: 'tiger', nameMy: 'ကျား', nameEn: 'Tiger', hp: 360, speed: 0.36, damage: 5, reward: 45, attackDps: 30 },
};

/** Shop upgrade levels 1..3 multiply damage/hp. */
export function upgradeMultiplier(level: number): number {
  return level >= 3 ? 2.5 : level === 2 ? 1.65 : 1;
}
export const UPGRADE_PRICES: Record<number, number> = { 2: 400, 3: 900 };

export interface Defense {
  id: number; type: DefenseType; lane: number; col: number;
  hp: number; maxHp: number; cooldown: number;
  level?: number;     // placed-defense upgrade level 1..3 (wood, in-game)
  invested?: number;  // total wood spent (build + upgrades) for sell refund
  charges?: number;   // trap only: remaining triggers
  branch?: 'power' | 'range'; // Lv.3 branch choice
}
export interface Enemy {
  id: number; type: EnemyType; lane: number; x: number; // cell units, village at 0
  hp: number; maxHp: number; speed: number; flash: number;
  offset?: number;   // lateral path offset -1..1 (visual variety, no stacking)
  slowed?: boolean;  // inside lantern/watchtower light this tick
  blocked?: boolean; // attacking a blocking defense this tick
  elite?: boolean;   // boss enemy (every 5th night): bigger, tougher, richer
  rooted?: number;   // seconds left rooted by a snare trap
  trapCd?: number;   // seconds before another trap can trigger on this enemy
  gate?: GateId;
}
export interface Tracer { x1: number; y1: number; x2: number; y2: number; ttl: number; kind: DefenseType }

export interface VdState {
  night: number;
  wood: number;
  villageHp: number;
  defenses: Defense[];
  enemies: Enemy[];
  tracers: Tracer[];
  spawnQueue: EnemyType[];
  spawnTimer: number;
  spawned: number;
  killed: number;
  leaked: number;
  combo: number;      // kill streak within the combo window
  comboTimer: number; // seconds left to keep the streak alive
  bestCombo: number;
  nextId: number;
  levels: Record<DefenseType, number>;
}

export function freshVdState(night: number, levels: Record<DefenseType, number>): VdState {
  return {
    night, wood: VD_START_WOOD + (night - 1) * 30, villageHp: VD_VILLAGE_HP,
    defenses: [], enemies: [], tracers: [],
    spawnQueue: waveForNight(night), spawnTimer: 0,
    spawned: 0, killed: 0, leaked: 0, combo: 0, comboTimer: 0, bestCombo: 0, nextId: 1, levels,
  };
}

/** Deterministic wave composition; harder + new enemy kinds each night. */
export function waveForNight(night: number, rand: () => number = mulberry(night * 7919)): EnemyType[] {
  const count = 6 + night * 3;
  const pool: EnemyType[] = ['boar', 'boar', 'monkey'];
  if (night >= 2) pool.push('monkey', 'thief');
  if (night >= 3) pool.push('thief', 'boar');
  if (night >= 4) pool.push('tiger');
  if (night >= 6) pool.push('tiger', 'thief');
  const wave: EnemyType[] = [];
  for (let i = 0; i < count; i++) wave.push(pool[Math.floor(rand() * pool.length)]);
  if (night >= 4) wave.push('tiger');
  if (night % 5 === 0) wave.push('tiger'); // final spawn becomes the elite boss
  return wave;
}

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function enemyHpForNight(type: EnemyType, night: number): number {
  return Math.round(ENEMIES[type].hp * (1 + 0.27 * (night - 1)));
}

export type PlaceResult = 'ok' | 'occupied' | 'no-wood' | 'out-of-grid';
export function placeDefense(state: VdState, type: DefenseType, lane: number, col: number): PlaceResult {
  const colMax = vdIsRoadLane(lane) ? vdRoadCellCount(lane) : VD_COLS;
  if (!((lane >= 0 && lane < VD_LANES) || vdIsRoadLane(lane)) || col < 0 || col >= colMax) return 'out-of-grid';
  if (state.defenses.some((d) => d.lane === lane && d.col === col)) return 'occupied';
  const def = DEFENSES[type];
  if (state.wood < def.cost) return 'no-wood';
  const mult = upgradeMultiplier(state.levels[type] || 1);
  state.wood -= def.cost;
  state.defenses.push({
    id: state.nextId++, type, lane, col,
    hp: Math.round(def.hp * mult), maxHp: Math.round(def.hp * mult), cooldown: 0,
    level: 1, invested: def.cost, charges: type === 'trap' ? TRAP_CHARGES : undefined,
  });
  return 'ok';
}

export function removeDefense(state: VdState, lane: number, col: number): boolean {
  const idx = state.defenses.findIndex((d) => d.lane === lane && d.col === col);
  if (idx < 0) return false;
  state.wood += Math.floor((state.defenses[idx].invested ?? DEFENSES[state.defenses[idx].type].cost) / 2);
  state.defenses.splice(idx, 1);
  return true;
}

/** Wood cost to raise a placed defense to its next level (null = max). */
export function placedUpgradeCost(d: Defense): number | null {
  const level = d.level || 1;
  if (level >= 3) return null;
  return Math.round(DEFENSES[d.type].cost * 0.8 * level);
}
export function placedMultiplier(d: Defense): number {
  return (1 + 0.6 * ((d.level || 1) - 1)) * (d.branch === 'power' ? 1.5 : 1);
}
export function placedRangeBonus(d: Defense): number {
  return d.branch === 'range' ? 0.05 : 0;
}

/* ===== vd12 shared map geometry: ONE source of truth for roads, slots
   and range. Coordinates are painted-map fractions (x right, y down),
   dense waypoints measured on the map asset with a grid overlay so the
   polyline stays on the dirt-road center (no spline corner-cutting).
   The component renders enemies/defenses/rings from these exact points
   and stepVd targets with these exact distances, so what Yan sees is
   what the logic does: damage only inside the displayed ring. ===== */
export interface VdPt { x: number; y: number }
const P = (x: number, y: number): VdPt => ({ x: x / 100, y: y / 100 });
export const VD_PATHS: Record<GateId, VdPt[]> = {
  /* vd16: traced from the painted map itself — dirt-road pixels were
     detected by colour, then a centre-weighted shortest path was run
     gate→tree over that mask and smoothed/recentred perpendicular to
     the road. Every waypoint sits on the painted dirt centreline, so
     road cells and enemies share the exact road Yan sees. */
  bottom: [
    P(50, 99.5), P(49.99, 98.21), P(50.1, 96.72), P(50.47, 95.09), P(50.92, 93.77), P(51.29, 92.4),
    P(51.05, 91.02), P(49.95, 89.79), P(48.16, 88.79), P(46.11, 87.95), P(43.98, 87.2), P(41.75, 86.55),
    P(39.46, 85.97), P(37.15, 85.39), P(34.88, 84.75), P(32.62, 84.09), P(30.32, 83.48), P(27.92, 82.99),
    P(25.46, 82.62), P(23.05, 82.2), P(20.84, 81.58), P(18.89, 80.74), P(17.21, 79.74), P(15.94, 78.59),
    P(15.4, 77.31), P(15.93, 76.04), P(17.32, 74.93), P(19.11, 73.97), P(21.07, 73.11), P(23.08, 72.27),
    P(24.95, 71.36), P(26.46, 70.27), P(27.19, 69), P(26.79, 67.69), P(25.57, 66.49), P(23.91, 65.44),
    P(22.01, 64.51), P(20.26, 63.52), P(19.08, 62.35), P(18.81, 61.06), P(20, 59.51), P(21.7, 58.6),
    P(23.57, 57.74), P(25.49, 56.88), P(27.59, 56.18), P(29.89, 55.69), P(32.27, 55.36), P(34.69, 55.23),
    P(37.13, 55.32), P(39.55, 55.59), P(41.9, 56.03), P(44.15, 56.63), P(46.34, 57.33), P(48.46, 58.08),
    P(50.57, 58.86), P(52.76, 59.55), P(55.01, 60.19), P(57.24, 60.86), P(59.51, 61.48), P(61.88, 61.95),
    P(64.31, 62.3), P(66.77, 62.49), P(69.22, 62.38), P(71.56, 61.95), P(73.78, 61.3), P(75.95, 60.59),
    P(78.07, 59.86), P(80.11, 59.06), P(82.02, 58.17), P(83.4, 57.08), P(83.45, 55.38), P(82.2, 54.22),
    P(80.4, 53.26), P(78.39, 52.42), P(76.31, 51.64), P(74.14, 50.93), P(71.87, 50.3), P(69.53, 49.75),
    P(67.15, 49.25), P(64.78, 48.75), P(62.44, 48.22), P(60.13, 47.64), P(57.86, 47.01), P(55.64, 46.34),
    P(53.45, 45.63), P(51.31, 44.88), P(49.24, 44.07), P(47.2, 43.25), P(45.21, 42.41), P(43.51, 41.44),
    P(42.59, 39.84), P(43.21, 38.54), P(43.9, 37.24), P(43.48, 35.54), P(43.16, 33.9), P(43.92, 32.39),
    P(45.51, 31.29), P(47.62, 30.63), P(50, 28.9),
  ],
  tl: [
    P(12.85, 8.73), P(13.7, 10.04), P(15.2, 11.34), P(17.24, 12.56), P(18.81, 13.53), P(20.1, 15.04),
    P(19.42, 16.62), P(17.6, 17.96), P(16.19, 19.27), P(15.67, 20.63), P(16.09, 22.02), P(17.56, 23.31),
    P(19.52, 24.6), P(20.39, 26.18), P(19.36, 27.76), P(17.77, 28.77), P(16.22, 29.8), P(15.21, 30.97),
    P(15.35, 32.64), P(16.6, 33.74), P(18.4, 34.62), P(20.46, 35.35), P(22.67, 35.92), P(25.02, 36.27),
    P(27.45, 36.39), P(29.86, 36.26), P(32.19, 35.86), P(34.42, 35.28), P(36.63, 34.63), P(38.84, 33.99),
    P(40.89, 33.25), P(42.61, 32.3), P(44.32, 31.45), P(46.77, 30.67), P(48.81, 29.89), P(50, 28.9),
  ],
  tr: [
    P(87.8, 10.2), P(86.26, 11.29), P(84.58, 12.51), P(82.87, 13.8), P(81.74, 15.22), P(81.61, 16.83),
    P(82.67, 18.25), P(85.02, 19.35), P(86.89, 20.18), P(88.34, 21.18), P(88.56, 22.75), P(86.93, 24.2),
    P(85.18, 25.12), P(83.25, 25.96), P(81.32, 26.8), P(79.51, 27.72), P(77.84, 28.68), P(76.47, 30.15),
    P(77.26, 31.65), P(78.91, 32.56), P(80.73, 33.42), P(82.27, 34.83), P(81.71, 36.43), P(80.18, 37.43),
    P(78.21, 38.22), P(76.07, 38.89), P(73.78, 39.37), P(71.38, 39.64), P(68.92, 39.71), P(66.46, 39.63),
    P(64.03, 39.4), P(61.67, 38.98), P(59.39, 38.41), P(57.14, 37.8), P(54.81, 37.33), P(52.4, 37.04),
    P(49.93, 36.91), P(47.47, 36.78), P(45.36, 36.29), P(43.63, 34.93), P(43.44, 33.35), P(44.43, 31.93),
    P(46.32, 30.93), P(48.4, 30.11), P(50, 28.9),
  ],
};
/* vd14: platform deck TOP polygons measured corner-by-corner on the
   painted map (W,N,E,S vertices of each isometric deck top). The glow
   polygon uses these exact corners (inset slightly), so its edges run
   at the deck's own corner angle — never a generic square/hexagon.
   Slot center = polygon centroid; defense stands centered on the deck. */
export const VD_DECK_POLY: Record<string, VdPt[]> = {
  '0-1': [P(17, 31.2), P(26, 28.6), P(36, 31.2), P(27, 34)],
  '0-3': [P(18, 20.8), P(25, 17.8), P(34, 20.8), P(26, 23.8)],
  '0-5': [P(2.5, 14.2), P(10, 11.8), P(18.5, 14.2), P(11, 16.8)],
  '1-1': [P(58, 34.2), P(67, 31.6), P(77, 34.2), P(68, 37)],
  '1-3': [P(63, 21), P(72, 18.6), P(82, 21), P(73, 23.6)],
  '2-2': [P(78, 47.4), P(87, 44.8), P(97, 47.4), P(88, 50.2)],
  '2-3': [P(58, 54.8), P(67, 52), P(77, 54.8), P(68, 57.8)],
  '2-4': [P(25, 59.4), P(34, 56.6), P(44, 59.4), P(35, 62.4)],
  '2-5': [P(74, 80.8), P(83, 78), P(93, 80.8), P(84, 83.8)],
  '2-6': [P(60, 88.8), P(69, 86), P(79, 88.8), P(70, 91.8)],
  '3-0': [P(3, 44), P(12, 41.4), P(21, 44), P(12, 46.8)],
  '3-2': [P(4, 67.8), P(13, 65), P(22, 67.8), P(14, 70.8)],
  '3-4': [P(23, 75), P(32, 72.2), P(42, 75), P(33, 78)],
  '4-2': [P(80, 28.2), P(89, 25.6), P(98, 28.2), P(90, 31)],
  '4-5': [P(40, 79), P(49, 76.2), P(59, 79), P(50, 82)],
  '4-6': [P(22, 88.2), P(31, 85.4), P(41, 88.2), P(32, 91.2)],
};
const deckCenter = (key: string): VdPt => {
  const poly = VD_DECK_POLY[key];
  return { x: poly.reduce((a, p) => a + p.x, 0) / 4, y: poly.reduce((a, p) => a + p.y, 0) / 4 };
};
export const VD_SLOT_POS: VdPt[][] = [
  [deckCenter('0-1'), deckCenter('0-1'), deckCenter('0-3'), deckCenter('0-3'), deckCenter('0-5'), deckCenter('0-5'), deckCenter('0-5')],
  [deckCenter('1-1'), deckCenter('1-1'), deckCenter('1-3'), deckCenter('1-3'), deckCenter('1-3'), deckCenter('1-3'), deckCenter('1-3')],
  [deckCenter('2-2'), deckCenter('2-2'), deckCenter('2-2'), deckCenter('2-3'), deckCenter('2-4'), deckCenter('2-5'), deckCenter('2-6')],
  [deckCenter('3-0'), deckCenter('3-0'), deckCenter('3-2'), deckCenter('3-2'), deckCenter('3-4'), deckCenter('3-4'), deckCenter('3-4')],
  [deckCenter('4-2'), deckCenter('4-2'), deckCenter('4-2'), deckCenter('4-2'), deckCenter('4-2'), deckCenter('4-5'), deckCenter('4-6')],
];
/* vd15 road cells: fence/trap cells encode lane = 10 + gate lane
   (0=tl,1=tr,2=bottom). Yan 16:33: cells along the WHOLE road — 24 small
   diamond cells per gate road, evenly spaced gate→tree, so a road defense
   can be placed anywhere along the route. col 0 = gate end, 23 = tree end.
   vdRoadCellX maps a cell to enemy-x units (spawn 8.2 → tree 0.15). */
/* vd16: cell count follows painted road length (bottom road is ~2.6x
   the tl road) so spacing on the dirt stays even on every road. */
export const VD_ROAD_CELLS_BY_GATE: Record<GateId, number> = { tl: 20, tr: 24, bottom: 36 };
export const VD_ROAD_CELLS = 36; /* max, for bounds checks */
export const vdRoadCellCount = (lane: number): number =>
  VD_ROAD_CELLS_BY_GATE[LANE_GATES[lane % 10]];
export const vdRoadCellX = (col: number, lane = 12): number =>
  7.80 - col * (7.35 / (vdRoadCellCount(lane) - 1));
export const vdRoadLane = (gateLane: number) => 10 + gateLane;
export const vdIsRoadLane = (lane: number) => lane >= 10 && lane <= 12;
export const vdGateOfLane = (lane: number): GateId => LANE_GATES[lane % 10];
export const VD_MAP_ASPECT = 1152 / 2016; // width / height of painted map
/* range ring is a ground ellipse: height = VD_RANGE_ELLIPSE × width.
   Logic distance uses the same ellipse, so ring edge = damage edge. */
export const VD_RANGE_ELLIPSE = 0.8;
const pathCache = new Map<GateId, { pts: VdPt[]; cum: number[]; total: number }>();
function pathGeom(gate: GateId) {
  const hit = pathCache.get(gate);
  if (hit) return hit;
  const pts = VD_PATHS[gate];
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, (pts[i].y - pts[i - 1].y) / VD_MAP_ASPECT));
  }
  const entry = { pts, cum, total: cum[cum.length - 1] };
  pathCache.set(gate, entry);
  return entry;
}
/** Point + direction at arclength progress 0 (gate) → 1 (tree), on the road polyline. */
export function vdPathPoint(gate: GateId, progress: number): { pt: VdPt; dir: VdPt } {
  const { pts, cum, total } = pathGeom(gate);
  const d = Math.min(1, Math.max(0, progress)) * total;
  let lo = 0; let hi = cum.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
  const seg = cum[hi] - cum[lo] || 1;
  const t = (d - cum[lo]) / seg;
  const a = pts[lo]; const b = pts[hi];
  const dir = { x: b.x - a.x, y: (b.y - a.y) / VD_MAP_ASPECT };
  const dl = Math.hypot(dir.x, dir.y) || 1;
  return { pt: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, dir: { x: dir.x / dl, y: dir.y / dl } };
}
export const vdPathLength = (gate: GateId) => pathGeom(gate).total;
/** enemy cell x (8.2 spawn → 0.15 tree) → road progress */
export const vdProgressOf = (x: number) => Math.min(1, Math.max(0, (8.2 - x) / 8.05));
export const vdEnemyPos = (lane: number, x: number): VdPt =>
  vdPathPoint(LANE_GATES[lane], vdProgressOf(x)).pt;
/** defense ground point: fence/trap stand ON the road, others on their deck */
export const vdDefensePos = (type: DefenseType, lane: number, col: number): VdPt =>
  isOnRoadType(type) ? vdPathPoint(vdGateOfLane(lane), vdProgressOf(vdRoadCellX(col, lane))).pt : VD_SLOT_POS[lane][col];
/** ground distance in map-width fractions, matching the displayed ellipse ring */
export function vdGroundDist(a: VdPt, b: VdPt): number {
  const dy = ((a.y - b.y) / VD_MAP_ASPECT) / VD_RANGE_ELLIPSE;
  return Math.hypot(a.x - b.x, dy);
}
export const vdDefenseRadius = (d: Defense): number =>
  DEFENSES[d.type].range + placedRangeBonus(d);
/** TRUE only when the enemy is inside the defense's displayed range ring */
export function vdInRange(d: Defense, e: Enemy): boolean {
  const r = vdDefenseRadius(d);
  if (r <= 0) return false;
  return vdGroundDist(vdDefensePos(d.type, d.lane, d.col), vdEnemyPos(e.lane, e.x)) <= r;
}
export type PlacedUpgradeResult = 'ok' | 'max' | 'no-wood' | 'missing';
export function upgradePlacedDefense(state: VdState, id: number, branch?: 'power' | 'range'): PlacedUpgradeResult {
  const d = state.defenses.find((x) => x.id === id);
  if (!d) return 'missing';
  const cost = placedUpgradeCost(d);
  if (cost === null) return 'max';
  if (state.wood < cost) return 'no-wood';
  state.wood -= cost;
  d.level = (d.level || 1) + 1;
  if (d.level >= 3 && branch) d.branch = branch;
  d.invested = (d.invested ?? DEFENSES[d.type].cost) + cost;
  if (d.type === 'trap') {
    d.charges = (d.charges ?? 0) + 2;
  } else {
    const gain = Math.round(d.maxHp * 0.45);
    d.maxHp += gain;
    d.hp = Math.min(d.maxHp, d.hp + gain);
  }
  return 'ok';
}

export interface VdHit { type: EnemyType; x: number; lane: number; damage: number; kind: DefenseType; defLane: number; defCol: number }
export interface VdEvents {
  kills: { type: EnemyType; x: number; lane: number; reward: number; elite?: boolean }[];
  leaks: { type: EnemyType; lane: number; damage: number; elite?: boolean }[];
  hits: VdHit[];
  defenseHits: { lane: number; col: number; type: DefenseType }[];
  trapHits: { type: EnemyType; x: number; lane: number; damage: number; chargesLeft: number }[];
  comboBonus: { combo: number; wood: number; x: number; lane: number }[];
  bossSpawned: boolean;
  shots: number;
}

/** Move a placed defense to an empty slot (build phase, free). */
export function moveDefense(state: VdState, fromLane: number, fromCol: number, toLane: number, toCol: number): boolean {
  const colMax = vdIsRoadLane(toLane) ? vdRoadCellCount(toLane) : VD_COLS;
  if (!((toLane >= 0 && toLane < VD_LANES) || vdIsRoadLane(toLane)) || toCol < 0 || toCol >= colMax) return false;
  const d = state.defenses.find((x) => x.lane === fromLane && x.col === fromCol);
  if (!d || state.defenses.some((x) => x.lane === toLane && x.col === toCol)) return false;
  d.lane = toLane; d.col = toCol; d.cooldown = 0;
  return true;
}

/** Advance the battle by dt seconds (mutates state, returns events). */
export function stepVd(state: VdState, dt: number): VdEvents {
  const events: VdEvents = { kills: [], leaks: [], hits: [], defenseHits: [], trapHits: [], comboBonus: [], bossSpawned: false, shots: 0 };
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }
  const rand = mulberry(state.night * 104729 + state.spawned * 31 + 7);

  // spawn
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const type = state.spawnQueue.shift() as EnemyType;
      const elite = state.night % 5 === 0 && state.spawnQueue.length === 0 && type === 'tiger';
      const hp = enemyHpForNight(type, state.night) * (elite ? 4 : 1);
      if (elite) events.bossSpawned = true;
      const open = gatesForNight(state.night);
      const openLanes = LANE_GATES.map((g, i) => (open.includes(g) ? i : -1)).filter((i) => i >= 0);
      const lane = openLanes[Math.floor(rand() * openLanes.length)];
      state.enemies.push({
        id: state.nextId++, type, lane, gate: LANE_GATES[lane],
        x: VD_COLS + 1.2 + rand() * 0.35, hp, maxHp: hp,
        speed: ENEMIES[type].speed * (0.92 + rand() * 0.16) * (elite ? 0.85 : 1), flash: 0,
        offset: rand() * 2 - 1, slowed: false, blocked: false, elite,
        rooted: 0, trapCd: 0,
      });
      state.spawned += 1;
      state.spawnTimer = Math.max(0.55, 1.5 - state.night * 0.09);
    }
  }

  // defenses fire
  for (const d of state.defenses) {
    const def = DEFENSES[d.type];
    if (def.damage <= 0 || d.type === 'trap') continue;
    d.cooldown -= dt;
    if (d.cooldown > 0) continue;
    const mult = upgradeMultiplier(state.levels[d.type] || 1) * placedMultiplier(d);
    if (d.type === 'shrine') {
      const targets = state.enemies.filter((e) => vdInRange(d, e)); /* vd12: ring-only AoE */
      if (targets.length === 0) continue;
      d.cooldown = def.rate;
      for (const e of targets) {
        e.hp -= def.damage * mult; e.flash = 0.16;
        events.hits.push({ type: e.type, x: e.x, lane: e.lane, damage: Math.round(def.damage * mult), kind: d.type, defLane: d.lane, defCol: d.col });
        state.tracers.push({ x1: d.col + 0.5, y1: d.lane, x2: e.x, y2: e.lane, ttl: 0.18, kind: d.type });
        events.shots += 1;
      }
    } else {
      /* vd12: fire ONLY at enemies inside the displayed range ring,
         nearest the tree first. Damage is dealt at fire time while the
         target is in range; the visual projectile cannot hit outside. */
      const target = state.enemies
        .filter((e) => vdInRange(d, e))
        .sort((a, b) => vdProgressOf(b.x) - vdProgressOf(a.x))[0];
      if (!target) continue;
      d.cooldown = def.rate;
      target.hp -= def.damage * mult;
      target.flash = 0.16;
      events.hits.push({ type: target.type, x: target.x, lane: target.lane, damage: Math.round(def.damage * mult), kind: d.type, defLane: d.lane, defCol: d.col });
      state.tracers.push({ x1: d.col + 0.5, y1: d.lane, x2: target.x, y2: target.lane, ttl: 0.16, kind: d.type });
      events.shots += 1;
    }
  }

  // deaths
  for (const e of [...state.enemies]) {
    if (e.hp <= 0) {
      state.enemies.splice(state.enemies.indexOf(e), 1);
      const reward = ENEMIES[e.type].reward * (e.elite ? 5 : 1);
      state.wood += reward;
      state.killed += 1;
      state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
      state.comboTimer = 2.5;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      if (state.combo >= 5 && state.combo % 5 === 0) {
        state.wood += state.combo;
        events.comboBonus.push({ combo: state.combo, wood: state.combo, x: e.x, lane: e.lane });
      }
      events.kills.push({ type: e.type, x: e.x, lane: e.lane, reward, elite: e.elite });
    }
  }

  // enemies move / attack blocking defense / leak
  for (const e of [...state.enemies]) {
    e.flash = Math.max(0, e.flash - dt);
    e.trapCd = Math.max(0, (e.trapCd || 0) - dt);
    if ((e.rooted || 0) > 0) {
      e.rooted = Math.max(0, (e.rooted || 0) - dt);
      e.blocked = false;
      continue;
    }
    const trap = state.defenses.find((d) => d.type === 'trap' && vdGateOfLane(d.lane) === LANE_GATES[e.lane]
      && (d.charges ?? 0) > 0 && Math.abs(e.x - vdRoadCellX(d.col, d.lane)) <= 0.20 && vdInRange(d, e));
    if (trap && (e.trapCd || 0) <= 0 && !e.elite) {
      const dmg = Math.round(DEFENSES.trap.damage * placedMultiplier(trap));
      e.hp -= dmg; e.flash = 0.2; e.rooted = TRAP_ROOT_SECONDS; e.trapCd = 2;
      trap.charges = (trap.charges ?? 1) - 1;
      events.trapHits.push({ type: e.type, x: e.x, lane: e.lane, damage: dmg, chargesLeft: trap.charges });
      if (trap.charges <= 0) state.defenses.splice(state.defenses.indexOf(trap), 1);
      continue;
    }
    let slow = 0;
    for (const d of state.defenses) {
      const def = DEFENSES[d.type];
      if (def.slowPct > 0 && vdInRange(d, e)) { /* vd12: slow only inside ring */
        slow = Math.max(slow, def.slowPct);
      }
    }
    e.slowed = slow > 0;
    /* vd13: ONLY fences block (deck defenses never block the road) */
    const blocker = state.defenses
      .filter((d) => d.type === 'fence' && vdGateOfLane(d.lane) === LANE_GATES[e.lane]
        && e.x > vdRoadCellX(d.col, d.lane) + 0.04 && e.x <= vdRoadCellX(d.col, d.lane) + 0.52)
      .sort((a, b) => vdRoadCellX(b.col, b.lane) - vdRoadCellX(a.col, a.lane))[0];
    e.blocked = Boolean(blocker);
    if (blocker) {
      blocker.hp -= ENEMIES[e.type].attackDps * (e.elite ? 1.6 : 1) * dt;
      events.defenseHits.push({ lane: blocker.lane, col: blocker.col, type: blocker.type });
      if (blocker.hp <= 0) state.defenses.splice(state.defenses.indexOf(blocker), 1);
      continue;
    }
    // distinct behaviors: tiger shrugs off light-slow, wounded boar charges
    const effSlow = e.type === 'tiger' ? slow * 0.5 : slow;
    const effSpeed = e.type === 'boar' && e.hp < e.maxHp / 2 ? e.speed * 1.35 : e.speed;
    let step = effSpeed * (1 - effSlow) * dt;
    // separation: queue behind the enemy ahead in this lane, never stack
    const ahead = state.enemies
      .filter((o) => o !== e && o.x < e.x
        && (LANE_GATES[o.lane] === LANE_GATES[e.lane] || e.x < 2.2)) /* vd15: queues merge near tree, no stacking */
      .sort((a, b) => b.x - a.x)[0];
    if (ahead) step = Math.min(step, Math.max(0, e.x - ahead.x - 0.62));
    e.x -= step;
    if (e.x <= 0.15) {
      state.enemies.splice(state.enemies.indexOf(e), 1);
      const dmg = ENEMIES[e.type].damage * (e.elite ? 2 : 1);
      state.villageHp -= dmg;
      if (e.type === 'thief') state.wood = Math.max(0, state.wood - 15); // thief steals wood
      state.leaked += 1;
      state.combo = 0; state.comboTimer = 0;
      events.leaks.push({ type: e.type, lane: e.lane, damage: dmg, elite: e.elite });
    }
  }

  for (const e of [...state.enemies]) {
    if (e.hp <= 0) {
      state.enemies.splice(state.enemies.indexOf(e), 1);
      const reward = ENEMIES[e.type].reward * (e.elite ? 5 : 1);
      state.wood += reward;
      state.killed += 1;
      state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
      state.comboTimer = 2.5;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      if (state.combo >= 5 && state.combo % 5 === 0) {
        state.wood += state.combo;
        events.comboBonus.push({ combo: state.combo, wood: state.combo, x: e.x, lane: e.lane });
      }
      events.kills.push({ type: e.type, x: e.x, lane: e.lane, reward, elite: e.elite });
    }
  }
  for (const t of state.tracers) t.ttl -= dt;
  state.tracers = state.tracers.filter((t) => t.ttl > 0);
  return events;
}

export function battleOver(state: VdState): 'won' | 'lost' | null {
  if (state.villageHp <= 0) return 'lost';
  if (state.spawnQueue.length === 0 && state.enemies.length === 0) return 'won';
  return null;
}

export interface NightReward { coins: number; xp: number; woodBonus: number; item: string | null }
export function nightReward(night: number, villageHp: number): NightReward {
  const perfect = villageHp >= VD_VILLAGE_HP;
  return {
    coins: 40 + night * 15 + (perfect ? 25 : 0),
    xp: 30 + night * 10,
    woodBonus: 50 + night * 10,
    item: night % 3 === 0 ? 'hint-token' : perfect ? 'streak-shield' : null,
  };
}
