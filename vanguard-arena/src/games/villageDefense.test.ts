import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  battleOver, enemyHpForNight, freshVdState, nightReward, placeDefense,
  moveDefense, removeDefense, stepVd, upgradeMultiplier, waveForNight,
  type DefenseType,
} from './villageDefense.ts';

const LEVELS: Record<DefenseType, number> = { lantern: 1, fence: 1, hut: 1, shrine: 1 };

test('waves grow and unlock harder enemies by night', () => {
  assert.equal(waveForNight(1).length, 9);
  assert.ok(waveForNight(5).length > waveForNight(1).length);
  assert.ok(!waveForNight(1).includes('tiger'));
  assert.ok(waveForNight(4).includes('tiger'));
  assert.ok(enemyHpForNight('boar', 5) > enemyHpForNight('boar', 1));
});

test('placement costs wood, rejects occupied and unaffordable', () => {
  const s = freshVdState(1, LEVELS);
  const wood0 = s.wood;
  assert.equal(placeDefense(s, 'lantern', 2, 3), 'ok');
  assert.equal(s.wood, wood0 - 40);
  assert.equal(placeDefense(s, 'fence', 2, 3), 'occupied');
  s.wood = 10;
  assert.equal(placeDefense(s, 'hut', 0, 0), 'no-wood');
  assert.equal(placeDefense(s, 'fence', 9, 0), 'out-of-grid');
  assert.equal(removeDefense(s, 2, 3), true);
  assert.equal(s.wood, 30); // half refund
});

test('lantern kills a boar and pays wood reward', () => {
  const s = freshVdState(1, LEVELS);
  s.spawnQueue = [];
  placeDefense(s, 'lantern', 2, 2);
  placeDefense(s, 'lantern', 2, 4);
  s.enemies.push({ id: 99, type: 'boar', lane: 2, x: 6.5, hp: 58, maxHp: 58, speed: 0.52, flash: 0 });
  const woodAfterBuild = s.wood;
  for (let i = 0; i < 600 && s.enemies.length; i++) stepVd(s, 0.05);
  assert.equal(s.killed, 1);
  assert.equal(s.wood, woodAfterBuild + 9);
  assert.equal(battleOver(s), 'won');
});

test('undefended enemy leaks and damages village', () => {
  const s = freshVdState(1, LEVELS);
  s.spawnQueue = [];
  s.enemies.push({ id: 99, type: 'monkey', lane: 0, x: 2, hp: 40, maxHp: 40, speed: 0.88, flash: 0 });
  for (let i = 0; i < 200 && s.enemies.length; i++) stepVd(s, 0.05);
  assert.equal(s.leaked, 1);
  assert.equal(s.villageHp, 19);
});

test('fence blocks enemy until destroyed', () => {
  const s = freshVdState(1, LEVELS);
  s.spawnQueue = [];
  placeDefense(s, 'fence', 1, 3);
  s.enemies.push({ id: 99, type: 'boar', lane: 1, x: 4.1, hp: 9999, maxHp: 9999, speed: 0.52, flash: 0 });
  for (let i = 0; i < 40; i++) stepVd(s, 0.05); // 2s
  assert.ok(s.enemies[0].x > 3.5, 'enemy held at fence');
  assert.ok(s.defenses[0].hp < s.defenses[0].maxHp, 'fence took damage');
});

test('upgrade multiplier and night rewards scale', () => {
  assert.equal(upgradeMultiplier(1), 1);
  assert.ok(upgradeMultiplier(2) > 1);
  assert.ok(upgradeMultiplier(3) > upgradeMultiplier(2));
  const r1 = nightReward(1, 20);
  const r5 = nightReward(5, 12);
  assert.ok(r5.coins > r1.coins && r5.xp > r1.xp);
  assert.equal(nightReward(3, 10).item, 'hint-token');
  const s = freshVdState(1, { ...LEVELS, lantern: 3 });
  placeDefense(s, 'lantern', 0, 0);
  assert.ok(s.defenses[0].maxHp > 90, 'upgraded lantern has more hp');
});

test('full night simulation terminates', () => {
  const s = freshVdState(1, LEVELS);
  for (let lane = 0; lane < 5; lane++) placeDefense(s, 'lantern', lane, 3);
  let steps = 0;
  while (!battleOver(s) && steps < 20000) { stepVd(s, 0.05); steps++; }
  assert.ok(battleOver(s), `battle ended after ${steps} steps, villageHp=${s.villageHp}`);
});

test('enemies queue with separation instead of stacking', () => {
  const s = freshVdState(1, LEVELS);
  s.spawnQueue = [];
  s.enemies.push({ id: 1, type: 'boar', lane: 2, x: 4.0, hp: 9999, maxHp: 9999, speed: 0.1, flash: 0 });
  s.enemies.push({ id: 2, type: 'monkey', lane: 2, x: 4.4, hp: 9999, maxHp: 9999, speed: 2.5, flash: 0 });
  for (let i = 0; i < 100; i++) stepVd(s, 0.05);
  const [a, b] = s.enemies;
  assert.ok(b.x - a.x >= 0.55, `gap kept: ${b.x - a.x}`);
});

test('hits and leaks report damage; moveDefense relocates free', () => {
  const s = freshVdState(1, LEVELS);
  s.spawnQueue = [];
  placeDefense(s, 'lantern', 2, 3);
  const wood = s.wood;
  assert.equal(moveDefense(s, 2, 3, 2, 4), true);
  assert.equal(s.wood, wood);
  assert.equal(moveDefense(s, 2, 4, 2, 4), false);
  s.enemies.push({ id: 9, type: 'boar', lane: 2, x: 6, hp: 9999, maxHp: 9999, speed: 0.01, flash: 0 });
  let hitDamage = 0;
  for (let i = 0; i < 60 && !hitDamage; i++) hitDamage = stepVd(s, 0.05).hits[0]?.damage ?? 0;
  assert.equal(hitDamage, 10);
  const s2 = freshVdState(1, LEVELS);
  s2.spawnQueue = [];
  s2.enemies.push({ id: 9, type: 'tiger', lane: 0, x: 0.2, hp: 99, maxHp: 99, speed: 1, flash: 0 });
  const ev = stepVd(s2, 0.1);
  assert.equal(ev.leaks[0]?.damage, 5);
});
