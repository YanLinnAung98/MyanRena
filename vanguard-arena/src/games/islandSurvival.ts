/* ကျွန်းပေါ် ရှင်သန်ရေး Island Survival — Stage 1 pure logic. */
export type ResourceKind = 'wood' | 'coconut' | 'berry' | 'fish' | 'water';
export type NodeKind = 'palm' | 'berry' | 'pond' | 'fish' | 'campfire';
export interface IslandNode {
  id: string; kind: NodeKind;
  x: number; y: number;       // node centre, bg fractions
  sx: number; sy: number;     // where the boy stands to use it
  respawnSec: number;
}
export const ISLAND_NODES: IslandNode[] = [
  { id: 'palm-nw', kind: 'palm', x: 0.245, y: 0.175, sx: 0.315, sy: 0.245, respawnSec: 50 },
  { id: 'palm-se', kind: 'palm', x: 0.775, y: 0.575, sx: 0.685, sy: 0.625, respawnSec: 50 },
  { id: 'berry-ne', kind: 'berry', x: 0.815, y: 0.355, sx: 0.735, sy: 0.400, respawnSec: 40 },
  { id: 'berry-w', kind: 'berry', x: 0.145, y: 0.415, sx: 0.225, sy: 0.450, respawnSec: 40 },
  { id: 'pond', kind: 'pond', x: 0.685, y: 0.225, sx: 0.595, sy: 0.270, respawnSec: 25 },
  { id: 'fish-s', kind: 'fish', x: 0.330, y: 0.775, sx: 0.360, sy: 0.715, respawnSec: 35 },
  { id: 'campfire', kind: 'campfire', x: 0.405, y: 0.355, sx: 0.405, sy: 0.405, respawnSec: 0 },
];
export const NODE_YIELD: Record<NodeKind, Partial<Record<ResourceKind, number>>> = {
  palm: { wood: 2, coconut: 1 },
  berry: { berry: 2 },
  pond: { water: 2 },
  fish: { fish: 1 },
  campfire: {},
};
export const ACTION_SEC: Record<NodeKind, number> = {
  palm: 2.4, berry: 1.6, pond: 1.6, fish: 3.2, campfire: 3,
};
export interface Gauges { food: number; water: number; energy: number }
export type Inventory = Record<ResourceKind, number>;
export const freshGauges = (): Gauges => ({ food: 82, water: 78, energy: 90 });
export const freshInventory = (): Inventory => ({ wood: 0, coconut: 1, berry: 2, fish: 0, water: 1 });

export const DAY_LENGTH_SEC = 240;
export const isNight = (t: number) => t >= 0.72 || t < 0.22;
/** 0 = full day, 1 = full night, smooth dawn/dusk. */
export function nightAmount(t: number): number {
  if (t >= 0.78 || t < 0.16) return 1;
  if (t >= 0.64 && t < 0.78) return (t - 0.64) / 0.14;
  if (t >= 0.16 && t < 0.30) return 1 - (t - 0.16) / 0.14;
  return 0;
}
const clamp100 = (v: number) => Math.max(0, Math.min(100, v));
/** Drain gauges over dt seconds. Returns new gauges. */
export function drainGauges(g: Gauges, dt: number, t: number, resting: boolean): Gauges {
  const per = dt / DAY_LENGTH_SEC;
  const night = isNight(t);
  return {
    food: clamp100(g.food - 95 * per),
    water: clamp100(g.water - 125 * per),
    energy: clamp100(g.energy + (resting ? 260 * per : -(night ? 175 : 105) * per)),
  };
}
export function eat(inv: Inventory, g: Gauges): { inv: Inventory; gauges: Gauges; used: ResourceKind } | null {
  const order: [ResourceKind, number][] = [['fish', 42], ['berry', 26], ['coconut', 30]];
  for (const [kind, gain] of order) {
    if (inv[kind] > 0) {
      return { inv: { ...inv, [kind]: inv[kind] - 1 }, gauges: { ...g, food: clamp100(g.food + gain) }, used: kind };
    }
  }
  return null;
}
export function drink(inv: Inventory, g: Gauges): { inv: Inventory; gauges: Gauges; used: ResourceKind } | null {
  if (inv.water > 0) return { inv: { ...inv, water: inv.water - 1 }, gauges: { ...g, water: clamp100(g.water + 45) }, used: 'water' };
  if (inv.coconut > 0) return { inv: { ...inv, coconut: inv.coconut - 1 }, gauges: { ...g, water: clamp100(g.water + 32) }, used: 'coconut' };
  return null;
}
export const dayReward = (day: number) => ({ coins: 40 + day * 10, xp: 15 + day * 2 });
export const fainted = (g: Gauges) => g.food <= 0 || g.water <= 0 || g.energy <= 0;
