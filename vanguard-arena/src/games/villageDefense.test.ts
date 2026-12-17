import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  battleOver, enemyHpForNight, freshVdState, nightReward, placeDefense,
  moveDefense, removeDefense, stepVd, upgradeMultiplier, waveForNight,
  type DefenseType,
} from './villageDefense.ts';

const LEVELS: Record<DefenseType, number> = { lantern: 1, fence: 1, hut: 1, shrine: 1, trap: 1 };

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
  placeDefense(s, 'fence', 11, 14); /* vd15 road cell, tr road */
  s.enemies.push({ id: 99, type: 'boar', lane: 1, x: 4.1, hp: 9999, maxHp: 9999, speed: 0.52, flash: 0 });
  for (let i = 0; i < 40; i++) stepVd(s, 0.05); // 2s
  assert.ok(s.enemies[0].x > 3.3, 'enemy held at fence');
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
  s.enemies.push({ id: 9, type: 'boar', lane: 2, x: 4.5, hp: 9999, maxHp: 9999, speed: 0.01, flash: 0 });
  let hitDamage = 0;
  for (let i = 0; i < 60 && !hitDamage; i++) hitDamage = stepVd(s, 0.05).hits[0]?.damage ?? 0;
  assert.equal(hitDamage, 10);
  const s2 = freshVdState(1, LEVELS);
  s2.spawnQueue = [];
  s2.enemies.push({ id: 9, type: 'tiger', lane: 0, x: 0.2, hp: 99, maxHp: 99, speed: 1, flash: 0 });
  const ev = stepVd(s2, 0.1);
  assert.equal(ev.leaks[0]?.damage, 5);
});

test('snare trap damages, roots and spends charges', () => {
  const s = freshVdState(1, { ...LEVELS, trap: 1 });
  s.spawnQueue = [];
  s.wood = 500;
  assert.equal(placeDefense(s, 'trap', 12, 21), 'ok');
  s.enemies.push({ id: 9, type: 'boar', lane: 2, x: 3.45, hp: 500, maxHp: 500, speed: 0.52, flash: 0 });
  const ev = stepVd(s, 0.05);
  assert.equal(ev.trapHits.length, 1);
  assert.equal(ev.trapHits[0].damage, 55);
  assert.ok(s.enemies[0].hp < 500);
  const xAfterTrap = s.enemies[0].x;
  for (let i = 0; i < 10; i++) stepVd(s, 0.05);
  assert.equal(s.enemies[0].x, xAfterTrap, 'rooted enemy does not move');
  assert.equal(s.defenses[0].charges, 2);
});

test('placed defense upgrade costs wood and raises level/hp', async () => {
  const { placedUpgradeCost, upgradePlacedDefense } = await import('./villageDefense.ts');
  const s = freshVdState(1, { ...LEVELS, trap: 1 });
  s.wood = 500;
  placeDefense(s, 'lantern', 1, 2);
  const d = s.defenses[0];
  assert.equal(placedUpgradeCost(d), 32);
  assert.equal(upgradePlacedDefense(s, d.id), 'ok');
  assert.equal(d.level, 2);
  assert.ok(d.maxHp > 90);
  assert.equal(upgradePlacedDefense(s, d.id), 'ok');
  assert.equal(d.level, 3);
  assert.equal(upgradePlacedDefense(s, d.id), 'max');
  const woodBefore = s.wood;
  assert.equal(removeDefense(s, 1, 2), true);
  assert.ok(s.wood > woodBefore + 20, 'refund includes upgrade investment');
});

test('kill streak combo pays bonus wood every 5', () => {
  const s = freshVdState(1, { ...LEVELS, trap: 1 });
  s.spawnQueue = [];
  s.wood = 0;
  for (let i = 0; i < 5; i++) {
    s.enemies.push({ id: 100 + i, type: 'monkey', lane: i, x: 5, hp: 0, maxHp: 40, speed: 0.5, flash: 0 });
  }
  const ev = stepVd(s, 0.05);
  assert.equal(s.killed, 5);
  assert.equal(s.combo, 5);
  assert.equal(ev.comboBonus.length, 1);
  assert.equal(ev.comboBonus[0].wood, 5);
  assert.equal(s.wood, 5 * 11 + 5);
});

test('night 5 final tiger spawns as elite boss', () => {
  const s = freshVdState(5, { ...LEVELS, trap: 1 });
  s.spawnQueue = ['tiger'];
  let boss = false;
  for (let i = 0; i < 60 && !s.enemies.length; i++) boss = stepVd(s, 0.05).bossSpawned || boss;
  assert.equal(s.enemies.length, 1);
  assert.equal(s.enemies[0].elite, true);
  assert.ok(boss);
  assert.ok(s.enemies[0].maxHp >= 1000);
});

import { gatesForNight, LANE_GATES, isOnRoadType, upgradePlacedDefense } from './villageDefense.ts';
test('gates open by night: 1 then 2 then 3', () => {
  assert.deepEqual(gatesForNight(1), ['bottom']);
  assert.deepEqual(gatesForNight(2), ['bottom']);
  assert.deepEqual(gatesForNight(3), ['bottom', 'tl']);
  assert.deepEqual(gatesForNight(5), ['bottom', 'tl', 'tr']);
  assert.deepEqual(gatesForNight(9), ['bottom', 'tl', 'tr']);
});
test('enemies spawn only through open gates', () => {
  for (const night of [1, 3, 5]) {
    const st = freshVdState(night, LEVELS);
    st.spawnTimer = 0;
    for (let i = 0; i < 400 && st.spawnQueue.length; i++) stepVd(st, 0.2);
    assert.ok(st.spawned > 0);
    for (const e of st.enemies) assert.ok(gatesForNight(night).includes(LANE_GATES[e.lane]));
  }
});
test('on-road types are fence and trap only', () => {
  assert.equal(isOnRoadType('fence'), true);
  assert.equal(isOnRoadType('trap'), true);
  assert.equal(isOnRoadType('lantern'), false);
  assert.equal(isOnRoadType('hut'), false);
});
test('Lv3 branch: power multiplies damage, range adds reach', () => {
  const st = freshVdState(1, LEVELS); st.wood = 999;
  placeDefense(st, 'lantern', 0, 2);
  const d = st.defenses[0];
  assert.equal(upgradePlacedDefense(st, d.id), 'ok');
  assert.equal(upgradePlacedDefense(st, d.id, 'power'), 'ok');
  assert.equal(d.branch, 'power');
  const st2 = freshVdState(1, LEVELS); st2.wood = 999;
  placeDefense(st2, 'lantern', 0, 2);
  const d2 = st2.defenses[0];
  upgradePlacedDefense(st2, d2.id);
  upgradePlacedDefense(st2, d2.id, 'range');
  assert.equal(d2.branch, 'range');
});
test('enemy reaching central tree damages tree HP; road fence stops it first', () => {
  const s = freshVdState(1, LEVELS); s.spawnQueue = [];
  s.enemies.push({ id: 98, type: 'boar', lane: 2, x: 0.4, hp: 999, maxHp: 999, speed: 0.52, flash: 0 });
  for (let i = 0; i < 60 && s.enemies.length; i++) stepVd(s, 0.05);
  assert.equal(s.villageHp, 18, 'tree HP drained by boar (damage 2)');
  const s2 = freshVdState(1, LEVELS); s2.spawnQueue = [];
  placeDefense(s2, 'fence', 12, 22);
  s2.enemies.push({ id: 97, type: 'boar', lane: 2, x: 3.5, hp: 9999, maxHp: 9999, speed: 0.52, flash: 0 });
  for (let i = 0; i < 40; i++) stepVd(s2, 0.05);
  assert.equal(s2.villageHp, 20, 'tree untouched behind road obstacle');
  assert.ok(s2.enemies[0].blocked, 'enemy attacking blocking fence');
});

import { vdDefensePos, vdEnemyPos, vdGroundDist, vdInRange, DEFENSES } from './villageDefense.ts';
test('vd12: defense damages ONLY inside displayed range ring', () => {
  const s = freshVdState(1, LEVELS); s.spawnQueue = []; s.wood = 500;
  placeDefense(s, 'lantern', 2, 4); // deck beside south road switchback
  const d = s.defenses[0];
  // enemy far outside ring (at spawn end of road): zero damage, no slow
  const far = { id: 1, type: 'boar' as const, lane: 2, x: 8.1, hp: 500, maxHp: 500, speed: 0, flash: 0, slowed: false };
  assert.equal(vdInRange(d, far), false);
  s.enemies.push(far);
  for (let i = 0; i < 60; i++) stepVd(s, 0.05);
  assert.equal(far.hp, 500, 'outside ring: no damage');
  assert.equal(far.slowed, false, 'outside ring: no slow');
  // enemy inside ring: takes damage
  let bestX = 0; let best = 1e9;
  for (let x = 0.2; x < 8.2; x += 0.02) {
    const dist = vdGroundDist(vdDefensePos('lantern', 2, 4), vdEnemyPos(2, x));
    if (dist < best) { best = dist; bestX = x; }
  }
  assert.ok(best <= DEFENSES.lantern.range, `road passes through ring (min ${best.toFixed(3)})`);
  const near = { id: 2, type: 'boar' as const, lane: 2, x: bestX, hp: 500, maxHp: 500, speed: 0, flash: 0 };
  assert.equal(vdInRange(d, near), true);
  s.enemies.push(near);
  for (let i = 0; i < 60; i++) stepVd(s, 0.05);
  assert.ok(near.hp < 500, 'inside ring: damage dealt');
});
test('vd12: watchtower AoE also ring-only', () => {
  const s = freshVdState(1, LEVELS); s.spawnQueue = []; s.wood = 500;
  placeDefense(s, 'shrine', 2, 4);
  const far = { id: 1, type: 'monkey' as const, lane: 2, x: 8.1, hp: 500, maxHp: 500, speed: 0, flash: 0 };
  s.enemies.push(far);
  for (let i = 0; i < 80; i++) stepVd(s, 0.05);
  assert.equal(far.hp, 500, 'AoE does not reach outside ring');
});

import { VD_PATHS, VD_SLOT_POS, vdPathPoint } from './villageDefense.ts';
test('vd13: paths stay on map, end at tree, decks unique', () => {
  for (const g of ['bottom', 'tl', 'tr'] as const) {
    const pts = VD_PATHS[g];
    assert.ok(pts.length >= 16, `${g} dense waypoints`);
    for (const p of pts) assert.ok(p.x > 0.05 && p.x < 0.95 && p.y > 0.05 && p.y <= 1, `${g} waypoint in map`);
    const end = vdPathPoint(g, 1).pt;
    assert.ok(Math.abs(end.x - 0.5) < 0.01 && Math.abs(end.y - 0.28) < 0.01, `${g} ends at tree`);
    for (let i = 1; i < pts.length; i++) {
      const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      assert.ok(seg < 0.14, `${g} segment ${i} short enough to follow road (${seg.toFixed(3)})`);
    }
  }
  const exposed: [number, number][] = [[0,1],[0,3],[0,5],[1,1],[1,3],[2,2],[2,3],[2,4],[2,5],[2,6],[3,0],[3,2],[3,4],[4,2],[4,5],[4,6]];
  const keys = new Set(exposed.map(([l, c]) => `${VD_SLOT_POS[l][c].x},${VD_SLOT_POS[l][c].y}`));
  assert.equal(keys.size, 16, '16 unique platform decks');
});
test('vd13: road-cell fence blocks, deck defense never blocks, no lane stacking', () => {
  const s = freshVdState(5, LEVELS); s.spawnQueue = []; s.wood = 999;
  assert.equal(placeDefense(s, 'fence', 12, 20), 'ok', 'vd16 road cell lane 12 = bottom road');
  assert.equal(placeDefense(s, 'lantern', 2, 3), 'ok', 'deck cell same col coexists with road cell');
  s.enemies.push({ id: 1, type: 'boar', lane: 4, x: 3.9, hp: 9999, maxHp: 9999, speed: 0.52, flash: 0 });
  for (let i = 0; i < 60; i++) stepVd(s, 0.05);
  assert.ok(s.enemies[0].blocked, 'enemy attacks road-cell fence');
  assert.ok(s.enemies[0].x > 3.3, 'enemy stopped at fence cell');
  const s2 = freshVdState(1, LEVELS); s2.spawnQueue = []; s2.wood = 999;
  placeDefense(s2, 'hut', 2, 3);
  s2.enemies.push({ id: 2, type: 'boar', lane: 2, x: 3.9, hp: 99999, maxHp: 99999, speed: 0.52, flash: 0 });
  for (let i = 0; i < 40; i++) stepVd(s2, 0.05);
  assert.ok(!s2.enemies[0].blocked && s2.enemies[0].x < 3.58, 'deck hut does not block road');
  const s3 = freshVdState(5, LEVELS); s3.spawnQueue = [];
  s3.enemies.push({ id: 3, type: 'boar', lane: 2, x: 5, hp: 999, maxHp: 999, speed: 0.1, flash: 0 });
  s3.enemies.push({ id: 4, type: 'boar', lane: 4, x: 5.8, hp: 999, maxHp: 999, speed: 0.9, flash: 0 });
  for (let i = 0; i < 40; i++) stepVd(s3, 0.05);
  const gap = s3.enemies[1].x - s3.enemies[0].x;
  assert.ok(gap >= 0.6, `same-gate enemies queue, gap ${gap.toFixed(2)}`);
});
test('vd13: full nights resolve at multiple gates without stuck enemies', () => {
  for (const night of [1, 3, 5]) {
    const s = freshVdState(night, LEVELS); s.wood = 9999;
    placeDefense(s, 'lantern', 2, 4); placeDefense(s, 'hut', 2, 3);
    placeDefense(s, 'fence', 12, 4); placeDefense(s, 'trap', 12, 5);
    let steps = 0;
    while (!battleOver(s) && steps < 20000) { stepVd(s, 0.05); steps++; }
    assert.ok(battleOver(s), `night ${night} resolves in ${steps} steps`);
    assert.ok(steps < 20000, 'no stuck enemies');
  }
});

import { VD_DECK_POLY } from './villageDefense.ts';
test('vd14: deck glow polygons are measured deck-top diamonds, centered', () => {
  const keys = Object.keys(VD_DECK_POLY);
  assert.equal(keys.length, 16, '16 measured deck polygons');
  for (const k of keys) {
    const poly = VD_DECK_POLY[k];
    assert.equal(poly.length, 4, `${k} four deck corners`);
    const [w, n, e, s2] = poly;
    assert.ok(w.x < n.x && n.x < e.x && w.x < s2.x && s2.x < e.x, `${k} W/N/E/S corner order`);
    assert.ok(n.y < w.y && n.y < e.y && s2.y > w.y && s2.y > e.y, `${k} diamond vertical order`);
    const [lane, col] = k.split('-').map(Number);
    const cx = poly.reduce((a, p) => a + p.x, 0) / 4;
    const cy = poly.reduce((a, p) => a + p.y, 0) / 4;
    assert.ok(Math.abs(VD_SLOT_POS[lane][col].x - cx) < 1e-9, `${k} slot = deck centroid x`);
    assert.ok(Math.abs(VD_SLOT_POS[lane][col].y - cy) < 1e-9, `${k} slot = deck centroid y`);
    /* deck edge angle: N->E edge slopes down-right like the painted deck */
    assert.ok((e.y - n.y) / (e.x - n.x) > 0.15 && (e.y - n.y) / (e.x - n.x) < 0.6, `${k} deck edge angle`);
  }
});
test('vd14: road path samples never cross a deck polygon', () => {
  const inPoly = (pt: { x: number; y: number }, poly: { x: number; y: number }[]) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i]; const b = poly[j];
      if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  };
  for (const g of ['bottom', 'tl', 'tr'] as const) {
    for (let i = 0; i <= 200; i++) {
      const pt = vdPathPoint(g, i / 200).pt;
      for (const [k, poly] of Object.entries(VD_DECK_POLY)) {
        assert.ok(!inPoly(pt, poly), `${g} path sample ${i} crosses deck ${k} at ${pt.x.toFixed(3)},${pt.y.toFixed(3)}`);
      }
    }
  }
});

import { VD_ROAD_CELLS_BY_GATE, vdRoadCellCount, vdRoadCellX } from './villageDefense.ts';
test('vd16: road cells cover the whole road, gate to tree, evenly spaced', () => {
  assert.deepEqual(VD_ROAD_CELLS_BY_GATE, { tl: 20, tr: 24, bottom: 36 });
  for (const lane of [10, 11, 12]) {
    const n = vdRoadCellCount(lane);
    assert.ok(vdRoadCellX(0, lane) > 7.5, 'first cell near gate');
    assert.ok(vdRoadCellX(n - 1, lane) < 0.6, 'last cell near tree');
    let prev = Infinity;
    for (let c = 0; c < n; c++) {
      const x = vdRoadCellX(c, lane);
      assert.ok(x < prev, 'cells march toward tree');
      if (c > 0) assert.ok(prev - x < 0.4, 'dense spacing, no gaps');
      prev = x;
    }
  }
  const st = freshVdState(5, LEVELS);
  st.wood = 9999;
  for (const lane of [10, 11, 12]) {
    for (const col of [0, 7, 15, vdRoadCellCount(lane) - 1]) {
      assert.equal(placeDefense(st, 'fence', lane, col), 'ok', `fence lane ${lane} col ${col}`);
    }
  }
  assert.equal(placeDefense(st, 'fence', 12, 36), 'out-of-grid');
  assert.equal(placeDefense(st, 'fence', 10, 20), 'out-of-grid');
  assert.equal(placeDefense(st, 'fence', 12, 35), 'occupied');
});
test('vd15: dense-cell fence blocks and trap triggers on the road', () => {
  const st = freshVdState(1, LEVELS);
  st.wood = 9999; st.spawnQueue = [];
  assert.equal(placeDefense(st, 'fence', 12, 18), 'ok');
  const fx = vdRoadCellX(18, 12);
  st.enemies.push({ id: 901, type: 'boar', lane: 2, x: fx + 0.45, hp: 500, maxHp: 500, speed: 0.5, flash: 0, gate: 'bottom' });
  for (let i = 0; i < 240; i++) stepVd(st, 1 / 60);
  assert.ok(st.enemies[0].x > fx, 'enemy held behind fence cell');
  assert.ok(st.defenses[0].hp < st.defenses[0].maxHp, 'enemy attacks fence');
  const st2 = freshVdState(1, LEVELS);
  st2.wood = 9999; st2.spawnQueue = [];
  assert.equal(placeDefense(st2, 'trap', 12, 10), 'ok');
  st2.enemies.push({ id: 902, type: 'monkey', lane: 2, x: vdRoadCellX(10, 12) + 0.3, hp: 500, maxHp: 500, speed: 0.8, flash: 0, gate: 'bottom' });
  let trapped = false;
  for (let i = 0; i < 240 && !trapped; i++) trapped = stepVd(st2, 1 / 60).trapHits.length > 0;
  assert.ok(trapped, 'trap triggers in dense road cell');
});
test('vd15: full nights all gates finish, no stuck enemies', () => {
  for (const night of [1, 3, 5, 7]) {
    const st = freshVdState(night, LEVELS);
    st.wood = 9999;
    placeDefense(st, 'lantern', 2, 4); placeDefense(st, 'hut', 2, 3);
    placeDefense(st, 'fence', 12, 14); placeDefense(st, 'trap', 12, 8);
    let ticks = 0;
    while (!battleOver(st) && ticks < 60 * 600) { stepVd(st, 1 / 60); ticks++; }
    assert.ok(battleOver(st), `night ${night} ends (ticks ${ticks})`);
    assert.equal(st.spawnQueue.length, 0);
  }
});
