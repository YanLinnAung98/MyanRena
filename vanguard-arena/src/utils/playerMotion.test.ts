import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIMING_CHARTS, frameAt, cycleTicks, SHEET_COLS } from './playerMotion.ts';

test('every cycle is a 24-tick cinematic chart within the sheet', () => {
  for (const [cycle, chart] of Object.entries(TIMING_CHARTS)) {
    assert.equal(chart.length, 24, cycle);
    assert.equal(cycleTicks(cycle as never), 24);
    for (const col of chart) assert.ok(col >= 0 && col < SHEET_COLS, `${cycle} col ${col}`);
    // cinematic spacing: holds exist (not a linear 0..7 loop)
    assert.ok(chart.some((c, i) => i > 0 && c === chart[i - 1]), `${cycle} has holds`);
    // uses at least 6 distinct drawn frames
    assert.ok(new Set(chart).size >= 6, `${cycle} distinct frames`);
  }
});

test('frameAt maps cycles to sheet rows and wraps', () => {
  assert.equal(frameAt('idle', 0).row, 0);
  assert.equal(frameAt('wave', 0).row, 1);
  assert.equal(frameAt('win', 0).row, 2);
  assert.equal(frameAt('think', 0).row, 3);
  assert.deepEqual(frameAt('idle', 24), frameAt('idle', 0));
  assert.deepEqual(frameAt('idle', -1), frameAt('idle', 23));
});
