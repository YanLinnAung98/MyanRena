import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIMING_CHARTS, frameAt, cycleTicks, SHEET_COLS } from './playerMotion.ts';

test('every cycle changes drawing almost every tick (no 6fps pair-holds)', () => {
  for (const [cycle, chart] of Object.entries(TIMING_CHARTS)) {
    assert.ok(chart.length >= 24 && chart.length <= 40, `${cycle} ${chart.length}`);
    assert.equal(cycleTicks(cycle as never), chart.length);
    const changes = chart.filter((c,i)=>i>0&&c!==chart[i-1]).length;
    assert.ok(changes/(chart.length-1) >= 0.85, `${cycle} changes ${changes}/${chart.length-1}`);
    for (const col of chart) assert.ok(col >= 0 && col < SHEET_COLS, `${cycle} col ${col}`);
    // uses at least 6 distinct drawn frames
    assert.ok(new Set(chart).size >= 24, `${cycle} distinct frames`);
  }
});

test('frameAt maps cycles to sheet rows and wraps', () => {
  assert.equal(frameAt('idle', 0).row, 0);
  assert.equal(frameAt('wave', 0).row, 1);
  assert.equal(frameAt('win', 0).row, 2);
  assert.equal(frameAt('think', 0).row, 3);
  assert.deepEqual(frameAt('idle', cycleTicks('idle')), frameAt('idle', 0));
  assert.deepEqual(frameAt('idle', -1), frameAt('idle', cycleTicks('idle') - 1));
});
