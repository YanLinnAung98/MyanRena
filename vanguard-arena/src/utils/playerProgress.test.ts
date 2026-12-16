import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyResult, freshProgress, normalizeProgress, quizAccuracy, totalWins, winRate,
} from './playerProgress.ts';

test('result tracking: wins, streaks, win rate, dedupe by key', () => {
  let p = freshProgress();
  let r = applyResult(p, 'connect4', 'win', { key: 'm1' });
  p = r.next;
  assert.deepEqual(r.unlocked, ['first-win']);
  r = applyResult(p, 'connect4', 'win', { key: 'm1' }); // duplicate key ignored
  assert.equal(r.next.stats.connect4.played, 1);
  p = applyResult(p, 'connect4', 'win').next;
  r = applyResult(p, 'connect4', 'win');
  p = r.next;
  assert.ok(r.unlocked.includes('streak-3'));
  assert.equal(p.stats.connect4.bestStreak, 3);
  p = applyResult(p, 'connect4', 'loss').next;
  assert.equal(p.stats.connect4.currentStreak, 0);
  assert.equal(totalWins(p), 3);
  assert.equal(winRate(p.stats.connect4), 75);
});

test('all-games + memory achievements; old proverb save ignored', () => {
  let p = normalizeProgress({
    stats: { proverb: { played: 9, wins: 9 }, memory: { played: 1, wins: 1 } },
    playedGames: ['proverb', 'memory'],
    achievements: ['proverb-master', 'first-win'],
    howToSeen: ['proverb'],
  });
  assert.deepEqual(p.playedGames, ['memory']);
  assert.deepEqual(p.achievements, ['first-win']);
  assert.deepEqual(p.howToSeen, []);
  assert.equal((p.stats as Record<string, unknown>).proverb, undefined);
  const unlocked: string[] = [];
  for (const g of ['connect4', 'tictactoe', 'rps', 'sakarhtar'] as const) {
    const step = applyResult(p, g, 'draw');
    p = step.next;
    unlocked.push(...step.unlocked);
  }
  assert.ok(unlocked.includes('all-games'));
  const r = applyResult(p, 'memory', 'win', { memoryPerfect: true });
  assert.ok(r.unlocked.includes('memory-perfect'));
});

test('quiz accuracy', () => {
  const p = freshProgress();
  p.quizAnswered = 8;
  p.quizCorrect = 6;
  assert.equal(quizAccuracy(p), 75);
  assert.equal(quizAccuracy(freshProgress()), 0);
});
