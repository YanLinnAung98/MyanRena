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
  const colMax = vdIsRoadLane(lane) ? VD_ROAD_CELLS : VD_COLS;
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
  /* vd15: re-measured on a 5% grid overlay of the painted map. The
     middle east-west road runs at y≈57-61 (south of the centre house),
     NOT y≈52 through the houses as before. */
  bottom: [
    P(50, 99.5), P(49, 95), P(47, 89.5), P(41, 86), P(31, 83), P(23, 80.5),
    P(20, 76), P(22.5, 70), P(25, 64.5), P(32, 63.8), P(42, 62.8),
    P(48, 62.3), P(58, 61.6), P(70, 61.5), P(80, 60.5), P(85.5, 56.5),
    P(81, 53), P(76.5, 49), P(75, 43.5), P(78, 39.8), P(72, 40),
    P(62, 39.8), P(54, 39.8), P(48, 40.2), P(43.5, 36), P(43.5, 32),
    P(47, 29), P(50, 27.5),
  ],
  tl: [
    P(13, 9), P(16, 10.5), P(20, 13), P(21, 16.5), P(18, 19.5), P(14, 22),
    P(12.5, 25), P(13, 28.5), P(15, 32), P(20, 35), P(28, 36), P(36, 35.2),
    P(42, 34), P(45, 31), P(47.5, 29.5), P(49.5, 27.8),
  ],
  tr: [
    P(88, 9), P(85, 12.5), P(83, 16.5), P(85, 20.5), P(86, 24),
    P(80, 27), P(78, 30.5), P(79.5, 34.5), P(79, 38.5), P(72, 40),
    P(62, 39.8), P(54, 39.8), P(48, 40.2), P(43.5, 36), P(43.5, 32),
    P(47, 29), P(50, 27.5),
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
export const VD_ROAD_CELLS = 24;
export const vdRoadCellX = (col: number): number =>
  7.80 - col * (7.35 / (VD_ROAD_CELLS - 1));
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
  isOnRoadType(type) ? vdPathPoint(vdGateOfLane(lane), vdProgressOf(vdRoadCellX(col))).pt : VD_SLOT_POS[lane][col];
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
  const colMax = vdIsRoadLane(toLane) ? VD_ROAD_CELLS : VD_COLS;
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
      && (d.charges ?? 0) > 0 && Math.abs(e.x - vdRoadCellX(d.col)) <= 0.20 && vdInRange(d, e));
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
        && e.x > vdRoadCellX(d.col) + 0.04 && e.x <= vdRoadCellX(d.col) + 0.52)
      .sort((a, b) => vdRoadCellX(b.col) - vdRoadCellX(a.col))[0];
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
