import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CINEMATIC_CHARTS, cinematicFrame, cinematicTicks, cycleForMotion, tickMsFor,
  type CinematicCycle,
} from './cinematicMotion.ts';

test('base cycles run on twos (12fps), fast action on ones (24fps)', () => {
  assert.ok(Math.abs(tickMsFor('idle') - 1000 / 12) < 0.01);
  assert.ok(Math.abs(tickMsFor('signature') - 1000 / 12) < 0.01);
  assert.ok(Math.abs(tickMsFor('win') - 1000 / 24) < 0.01);
  assert.ok(Math.abs(tickMsFor('attack') - 1000 / 24) < 0.01);
});

test('idle loop is 1.5-2s with 12 unique drawings', () => {
  const secs = (cinematicTicks('idle') * tickMsFor('idle')) / 1000;
  assert.ok(secs >= 1.5 && secs <= 2, `${secs}s`);
  assert.equal(new Set(CINEMATIC_CHARTS.idle).size, 12);
});

test('attack has anticipation, strike on ones, follow-through, recover', () => {
  const cols = CINEMATIC_CHARTS.attack;
  assert.equal(Math.max(...cols), 11);
  assert.equal(cols[0], 0);
  assert.equal(cols[cols.length - 1], 11);
  assert.deepEqual(cols.slice(3, 7), [3, 4, 5, 6]);
});

test('frames stay inside the 12-column sheet and wrap', () => {
  for (const cycle of Object.keys(CINEMATIC_CHARTS) as CinematicCycle[]) {
    for (let t = -30; t < 60; t++) {
      const f = cinematicFrame(cycle, t);
      assert.ok(f.col >= 0 && f.col < 12, `${cycle} ${t}`);
    }
  }
});

test('maps game motions to cycles', () => {
  assert.equal(cycleForMotion('c4-win'), 'win');
  assert.equal(cycleForMotion('owl-wrong'), 'thinklose');
  assert.equal(cycleForMotion('owl-correct'), 'win');
  assert.equal(cycleForMotion('ttt-thinking'), 'thinklose');
  assert.equal(cycleForMotion('rps-pump'), 'pump');
  assert.equal(cycleForMotion('c4-placing'), 'signature');
  assert.equal(cycleForMotion('hall-idle-sway'), 'idle');
});

test('no pair-hold judder: drawing changes on >=85% of ticks', () => {
  for (const cycle of Object.keys(CINEMATIC_CHARTS) as CinematicCycle[]) {
    const chart = CINEMATIC_CHARTS[cycle];
    const changes = chart.filter((c, i) => i > 0 && c !== chart[i - 1]).length;
    assert.ok(changes / (chart.length - 1) >= (cycle === 'death' ? 0.7 : 0.85), `${cycle} ${changes}/${chart.length - 1}`);
  }
});
