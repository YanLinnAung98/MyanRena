import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LF_COSTS, freshLfState, launchBalloon, launchFree, mulberry, quotaForWave,
  stepLf, useFan, useRepair, useShield, waveReward,
} from './lanternDefense.ts';

function playing(wave = 1) {
  const s = freshLfState(wave);
  s.phase = 'playing';
  return s;
}

test('quota grows with wave', () => {
  assert.equal(quotaForWave(1), 5);
  assert.ok(quotaForWave(5) > quotaForWave(1));
});

test('launch costs energy, respects quota and cooldown', () => {
  const s = playing();
  const rand = mulberry(7);
  assert.equal(launchBalloon(s, rand), true);
  assert.equal(s.energy, 70 - LF_COSTS.launch);
  assert.equal(launchBalloon(s, rand), false); // cooldown
  s.cooldowns.launch = 0;
  s.energy = 5;
  assert.equal(launchBalloon(s, rand), false); // no energy
  s.energy = 120;
  s.launched = s.quota;
  assert.equal(launchBalloon(s, rand), false); // quota spent
});

test('free launch does not consume energy', () => {
  const s = playing();
  assert.equal(launchFree(s, mulberry(3)), true);
  assert.equal(s.energy, 70);
  assert.equal(s.balloons.length, 1);
});

test('balloon rising to the top is saved and scores', () => {
  const s = playing();
  launchFree(s, mulberry(11));
  const b = s.balloons[0];
  b.y = 70; b.vy = -60;
  s.clouds = [];
  s.cloudTimer = 999; s.gustTimer = 999;
  for (let i = 0; i < 40 && s.balloons.length; i++) stepLf(s, 0.05, mulberry(1));
  assert.equal(s.saved, 1);
  assert.ok(s.score >= 100);
});

test('storm cloud damages balloon; shield blocks it', () => {
  const s = playing();
  launchFree(s, mulberry(5));
  const b = s.balloons[0];
  b.x = 270; b.y = 400; b.vy = 0;
  s.clouds.push({ id: 99, x: 270, y: 370, vx: 0, r: 70, rain: true, seed: 1 });
  s.cloudTimer = 999; s.gustTimer = 999;
  const hp0 = b.hp;
  for (let i = 0; i < 20; i++) { b.x = 270; b.y = 400; stepLf(s, 0.05, mulberry(2)); }
  assert.ok(b.hp < hp0, 'rain cloud hurt the balloon');
  assert.equal(useShield(s), true);
  const hpShielded = b.hp;
  for (let i = 0; i < 20; i++) { b.x = 270; b.y = 400; stepLf(s, 0.05, mulberry(2)); }
  assert.equal(b.hp, hpShielded, 'shield blocked storm damage');
});

test('fan pushes clouds away from centre and calms gust', () => {
  const s = playing();
  s.clouds.push({ id: 1, x: 120, y: 300, vx: 40, r: 60, rain: false, seed: 1 });
  s.clouds.push({ id: 2, x: 430, y: 300, vx: -40, r: 60, rain: false, seed: 2 });
  assert.equal(useFan(s), true);
  assert.ok(s.clouds[0].vx < 0);
  assert.ok(s.clouds[1].vx > 0);
  assert.equal(useFan(s), false); // cooldown
});

test('repair heals the most damaged balloon', () => {
  const s = playing();
  launchFree(s, mulberry(9));
  launchFree(s, mulberry(10));
  s.balloons[0].hp = 80;
  s.balloons[1].hp = 30;
  const target = useRepair(s);
  assert.equal(target?.id, s.balloons[1].id);
  assert.equal(s.balloons[1].hp, 75);
});

test('destroyed balloon hurts festival; zero-save wave fails instead of clearing', () => {
  const s = playing();
  s.quota = 1;
  launchFree(s, mulberry(13));
  const b = s.balloons[0];
  b.hp = 1;
  s.clouds.push({ id: 99, x: b.x, y: b.y - 30, vx: 0, r: 80, rain: true, seed: 3 });
  s.cloudTimer = 999; s.gustTimer = 999;
  let events = stepLf(s, 0.05, mulberry(4));
  for (let i = 0; i < 40 && s.phase === 'playing'; i++) events = stepLf(s, 0.05, mulberry(4));
  assert.equal(s.lost, 1);
  assert.equal(s.festivalHp, 88);
  assert.equal(s.saved, 0);
  assert.equal(s.phase, 'lost'); // overhaul: losing every balloon is a failed wave, no clear reward
  assert.ok(!events.waveCleared);
});

test('gust warning fires before push', () => {
  const s = playing(3);
  launchFree(s, mulberry(17));
  s.cloudTimer = 999;
  s.gustTimer = 0.01;
  const events = stepLf(s, 0.05, mulberry(21));
  assert.ok(events.gustWarning === 1 || events.gustWarning === -1);
  assert.ok(s.gust);
});

test('wave reward scales with wave and saves', () => {
  assert.ok(waveReward(3, 6, 0).coins > waveReward(1, 4, 1).coins);
  assert.ok(waveReward(2, 5, 0).xp > 0);
});
