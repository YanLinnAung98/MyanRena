import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ISLAND_NODES, NODE_YIELD, drainGauges, eat, drink, freshGauges,
  freshInventory, isNight, nightAmount, dayReward, fainted, islandFacingForVelocity,
} from './islandSurvival.ts';

test('nodes cover palm/berry/pond/fish/campfire inside island', () => {
  const kinds = new Set(ISLAND_NODES.map((n) => n.kind));
  for (const k of ['palm', 'berry', 'pond', 'fish', 'campfire']) assert.ok(kinds.has(k as never), k);
  for (const n of ISLAND_NODES) {
    assert.ok(n.sx > 0.1 && n.sx < 0.9 && n.sy > 0.1 && n.sy < 0.85, n.id);
  }
  assert.equal(NODE_YIELD.palm.wood, 2);
  assert.equal(NODE_YIELD.fish.fish, 1);
});
test('gauges drain, water fastest, night energy faster, rest refills', () => {
  const g = drainGauges(freshGauges(), 120, 0.4, false);
  assert.ok(g.food < 82 && g.water < g.food - 5 && g.energy < 90);
  const day = drainGauges(freshGauges(), 60, 0.4, false);
  const night = drainGauges(freshGauges(), 60, 0.85, false);
  assert.ok(night.energy < day.energy);
  const rested = drainGauges({ food: 50, water: 50, energy: 20 }, 60, 0.85, true);
  assert.ok(rested.energy > 20);
});
test('eat prefers fish, drink prefers water, empty returns null', () => {
  const inv = { ...freshInventory(), fish: 1 };
  const e = eat(inv, { food: 10, water: 50, energy: 50 });
  assert.equal(e?.used, 'fish'); assert.equal(e?.gauges.food, 52); assert.equal(e?.inv.fish, 0);
  const d = drink(freshInventory(), { food: 50, water: 10, energy: 50 });
  assert.equal(d?.used, 'water'); assert.equal(d?.gauges.water, 55);
  assert.equal(eat({ wood: 3, coconut: 0, berry: 0, fish: 0, water: 0 }, freshGauges()), null);
});
test('day/night + rewards + faint', () => {
  assert.ok(isNight(0.85) && isNight(0.1) && !isNight(0.45));
  assert.equal(nightAmount(0.45), 0); assert.equal(nightAmount(0.9), 1);
  assert.ok(dayReward(3).coins > dayReward(1).coins);
  assert.ok(fainted({ food: 0, water: 50, energy: 50 }));
  assert.ok(!fainted(freshGauges()));
});

test('directional facing covers 8 directions with hysteresis', () => {
  assert.equal(islandFacingForVelocity(0, 1, 'side'), 'front');
  assert.equal(islandFacingForVelocity(0, -1, 'side'), 'back');
  assert.equal(islandFacingForVelocity(1, 0, 'front'), 'side');
  assert.equal(islandFacingForVelocity(-1, 0, 'back'), 'side');
  assert.equal(islandFacingForVelocity(0.7, 0.7, 'side'), 'front');
  assert.equal(islandFacingForVelocity(-0.7, -0.7, 'side'), 'back');
  assert.equal(islandFacingForVelocity(0.45, 0.89, 'side'), 'front');
  assert.equal(islandFacingForVelocity(-0.45, -0.89, 'side'), 'back');
  assert.equal(islandFacingForVelocity(0, 0, 'back'), 'back');
});
