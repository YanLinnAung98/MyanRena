import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MEMORY_LEVELS, botMemoryPick, buildMemoryDeck, buildProverbSet,
  isMemoryComplete, levelForXp, memoryXp, newlyUnlocked,
  proverbPoints, proverbXp,
} from './stage2Logic.ts';
import { PROVERBS } from '../data/proverbs.ts';
import { QUIZ_BANK_100, getShuffledQuizSet, normalizeQuizCategory } from '../data/quizBank100.ts';

// Deterministic RNG for stable tests.
function seeded(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

test('memory deck has exact pairs per difficulty', () => {
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    const deck = buildMemoryDeck(diff, seeded());
    assert.equal(deck.length, MEMORY_LEVELS[diff].pairs * 2);
    const counts = new Map<string, number>();
    deck.forEach((c) => counts.set(c.faceId, (counts.get(c.faceId) || 0) + 1));
    assert.equal(counts.size, MEMORY_LEVELS[diff].pairs);
    counts.forEach((n) => assert.equal(n, 2));
    assert.equal(isMemoryComplete(deck), false);
    assert.equal(isMemoryComplete(deck.map((c) => ({ ...c, matched: true }))), true);
  }
});

test('bot takes a known pair on hard, avoids matched/flipped cards', () => {
  const deck = buildMemoryDeck('easy', seeded(7));
  const seen = new Map<number, string>();
  deck.forEach((c, i) => seen.set(i, c.faceId));
  const first = botMemoryPick(deck, seen, null, 'hard', () => 0.01);
  assert.ok(first >= 0);
  const mate = botMemoryPick(deck, seen, first, 'hard', () => 0.01);
  assert.equal(deck[mate].faceId, deck[first].faceId);
  assert.notEqual(mate, first);
  const allMatched = deck.map((c) => ({ ...c, matched: true }));
  assert.equal(botMemoryPick(allMatched, seen, null, 'hard', seeded()), -1);
});

test('memory XP: solo rewards efficiency, bot win > draw > loss, 2P earns none', () => {
  const soloFast = memoryXp({ mode: 'solo', difficulty: 'easy', moves: 7, pairs: 6, seconds: 40, playerPairs: 6, rivalPairs: 0 });
  const soloSlow = memoryXp({ mode: 'solo', difficulty: 'easy', moves: 25, pairs: 6, seconds: 400, playerPairs: 6, rivalPairs: 0 });
  assert.ok(soloFast > soloSlow && soloSlow >= 30);
  const win = memoryXp({ mode: 'bot', difficulty: 'medium', moves: 10, pairs: 8, seconds: 90, playerPairs: 6, rivalPairs: 2 });
  const draw = memoryXp({ mode: 'bot', difficulty: 'medium', moves: 10, pairs: 8, seconds: 90, playerPairs: 4, rivalPairs: 4 });
  const loss = memoryXp({ mode: 'bot', difficulty: 'medium', moves: 10, pairs: 8, seconds: 90, playerPairs: 2, rivalPairs: 6 });
  assert.ok(win > draw && draw > loss);
  assert.equal(memoryXp({ mode: '2p', difficulty: 'hard', moves: 10, pairs: 10, seconds: 60, playerPairs: 7, rivalPairs: 3 }), 0);
});

test('proverb bank has 40+ unique bilingual entries', () => {
  assert.ok(PROVERBS.length >= 40, `only ${PROVERBS.length}`);
  assert.equal(new Set(PROVERBS.map((p) => p.id)).size, PROVERBS.length);
  assert.equal(new Set(PROVERBS.map((p) => p.proverbMy)).size, PROVERBS.length);
  for (const p of PROVERBS) {
    assert.ok(p.proverbMy && p.proverbEn && p.meaningMy && p.meaningEn);
    assert.ok(p.explanationMy && p.explanationEn);
  }
});

test('proverb set: 10 unique questions, 4 options, correct answer present', () => {
  const set = buildProverbSet(10, seeded(3));
  assert.equal(set.length, 10);
  assert.equal(new Set(set.map((q) => q.item.id)).size, 10);
  for (const q of set) {
    assert.equal(q.optionsMy.length, 4);
    assert.equal(q.optionsEn.length, 4);
    assert.equal(new Set(q.optionsMy).size, 4);
    assert.equal(q.optionsMy[q.answerIndex], q.item.meaningMy);
    assert.equal(q.optionsEn[q.answerIndex], q.item.meaningEn);
  }
});

test('proverb scoring and XP', () => {
  assert.equal(proverbPoints(false, 20, 5), 0);
  assert.ok(proverbPoints(true, 20, 0) > proverbPoints(true, 0, 0));
  assert.ok(proverbPoints(true, 10, 3) > proverbPoints(true, 10, 0));
  assert.equal(proverbXp({ mode: '2p', correct: 10, total: 10, playerScore: 900, rivalScore: 100 }), 0);
  assert.ok(
    proverbXp({ mode: 'bot', correct: 8, total: 10, playerScore: 800, rivalScore: 400 })
    > proverbXp({ mode: 'bot', correct: 8, total: 10, playerScore: 400, rivalScore: 800 }),
  );
  assert.ok(proverbXp({ mode: 'solo', correct: 10, total: 10, playerScore: 1000, rivalScore: 0 }) >= 85);
});

test('quiz bank: 100+ questions across all six categories with explanations', () => {
  assert.ok(QUIZ_BANK_100.length >= 100, `only ${QUIZ_BANK_100.length}`);
  const cats = new Map<string, number>();
  for (const q of QUIZ_BANK_100) {
    cats.set(q.category, (cats.get(q.category) || 0) + 1);
    assert.equal(q.optionsMy.length, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
    assert.ok(q.explanationMy.length > 0 && q.explanationEn.length > 0);
    assert.ok(q.questionMy.length > 0);
  }
  for (const cat of ['myanmar', 'world', 'science', 'history', 'sports', 'fun']) {
    assert.ok((cats.get(cat) || 0) >= 10, `${cat} has only ${cats.get(cat)}`);
  }
});

test('quiz set respects category and never repeats within a set', () => {
  for (const cat of ['myanmar', 'world', 'science', 'history', 'sports', 'fun']) {
    const set = getShuffledQuizSet(10, undefined, cat);
    assert.equal(set.length, 10);
    assert.equal(new Set(set.map((q) => q.id)).size, 10);
    assert.ok(set.every((q) => q.category === cat), `${cat} leaked another category`);
  }
  assert.equal(normalizeQuizCategory('riddle'), 'fun');
  assert.equal(normalizeQuizCategory('general'), 'world');
  assert.equal(normalizeQuizCategory('nonsense'), 'all');
  assert.equal(normalizeQuizCategory(null), 'all');
});

test('level and unlock helpers', () => {
  assert.equal(levelForXp(0), 1);
  assert.equal(levelForXp(149), 1);
  assert.equal(levelForXp(150), 2);
  assert.equal(levelForXp(1000), 7);
  const items = [{ minXp: 0 }, { minXp: 1000 }, { minXp: 1300 }, { minXp: 2500 }];
  assert.deepEqual(newlyUnlocked(items, 990, 1310).map((i) => i.minXp), [1000, 1300]);
  assert.deepEqual(newlyUnlocked(items, 1310, 1310), []);
});
