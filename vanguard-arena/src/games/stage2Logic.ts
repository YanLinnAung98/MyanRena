/* Pure logic for Stage 2 games: Memory Match + Myanmar Proverb Quiz.
   Kept framework-free so it can be unit-tested with node:test. */
import { PROVERBS, type ProverbItem } from '../data/proverbs.ts';

export type Stage2Difficulty = 'easy' | 'medium' | 'hard';
export type Stage2Mode = 'solo' | 'bot' | '2p';

export function shuffle<T>(arr: readonly T[], rand: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ---------------- Memory Match ---------------- */

export interface MemoryFace {
  id: string;
  nameMy: string;
  nameEn: string;
  hue: number;
}

export const MEMORY_FACES: MemoryFace[] = [
  { id: 'pagoda', nameMy: 'စေတီ', nameEn: 'Pagoda', hue: 42 },
  { id: 'lantern', nameMy: 'မီးပုံး', nameEn: 'Lantern', hue: 18 },
  { id: 'owl', nameMy: 'ဇီးကွက်', nameEn: 'Owl', hue: 32 },
  { id: 'longyi', nameMy: 'လုံချည်', nameEn: 'Longyi', hue: 160 },
  { id: 'thanaka', nameMy: 'သနပ်ခါး', nameEn: 'Thanaka', hue: 48 },
  { id: 'boat', nameMy: 'လှေ', nameEn: 'Boat', hue: 200 },
  { id: 'harp', nameMy: 'စောင်း', nameEn: 'Harp', hue: 280 },
  { id: 'umbrella', nameMy: 'ထီး', nameEn: 'Umbrella', hue: 340 },
  { id: 'tea', nameMy: 'လက်ဖက်ရည်', nameEn: 'Tea', hue: 95 },
  { id: 'ruby', nameMy: 'ပတ္တမြား', nameEn: 'Ruby', hue: 350 },
  { id: 'elephant', nameMy: 'ဆင်', nameEn: 'Elephant', hue: 220 },
  { id: 'lotus', nameMy: 'ကြာပန်း', nameEn: 'Lotus', hue: 315 },
];

export const MEMORY_LEVELS: Record<Stage2Difficulty, { pairs: number; cols: number }> = {
  easy: { pairs: 6, cols: 3 },
  medium: { pairs: 8, cols: 4 },
  hard: { pairs: 10, cols: 4 },
};

export interface MemoryCard {
  key: string;
  faceId: string;
  matched: boolean;
}

export function buildMemoryDeck(
  difficulty: Stage2Difficulty,
  rand: () => number = Math.random,
): MemoryCard[] {
  const { pairs } = MEMORY_LEVELS[difficulty];
  const faces = shuffle(MEMORY_FACES, rand).slice(0, pairs);
  const cards = faces.flatMap((f) => [
    { key: `${f.id}-a`, faceId: f.id, matched: false },
    { key: `${f.id}-b`, faceId: f.id, matched: false },
  ]);
  return shuffle(cards, rand);
}

export function isMemoryComplete(cards: MemoryCard[]): boolean {
  return cards.length > 0 && cards.every((c) => c.matched);
}

/** Bot memory skill: chance the bot remembers a previously seen card. */
export const BOT_MEMORY_SKILL: Record<Stage2Difficulty, number> = {
  easy: 0.35,
  medium: 0.65,
  hard: 0.9,
};

/**
 * Choose the bot's next flip. `seen` maps card index -> faceId for cards the
 * bot has observed face-up. If a known pair exists (and the bot "remembers"
 * it), take it; otherwise flip an unknown card.
 */
export function botMemoryPick(
  cards: MemoryCard[],
  seen: ReadonlyMap<number, string>,
  flippedIdx: number | null,
  difficulty: Stage2Difficulty,
  rand: () => number = Math.random,
): number {
  const open = cards.map((c, i) => ({ c, i })).filter(({ c, i }) => !c.matched && i !== flippedIdx);
  if (open.length === 0) return -1;
  const remembers = rand() < BOT_MEMORY_SKILL[difficulty];
  if (remembers) {
    if (flippedIdx !== null) {
      const targetFace = cards[flippedIdx].faceId;
      const mate = open.find(({ i }) => seen.get(i) === targetFace);
      if (mate) return mate.i;
    } else {
      const byFace = new Map<string, number>();
      for (const { i } of open) {
        const face = seen.get(i);
        if (!face) continue;
        if (byFace.has(face)) return byFace.get(face) as number;
        byFace.set(face, i);
      }
    }
  }
  const unknown = open.filter(({ i }) => !seen.has(i));
  const pool = unknown.length > 0 ? unknown : open;
  return pool[Math.floor(rand() * pool.length)].i;
}

export function memoryXp(opts: {
  mode: Stage2Mode;
  difficulty: Stage2Difficulty;
  moves: number;
  pairs: number;
  seconds: number;
  playerPairs: number;
  rivalPairs: number;
}): number {
  const base = { easy: 30, medium: 45, hard: 65 }[opts.difficulty];
  if (opts.mode === '2p') return 0; // local 2P: ceremony only, no XP farming
  if (opts.mode === 'bot') {
    if (opts.playerPairs > opts.rivalPairs) return base + 25;
    if (opts.playerPairs === opts.rivalPairs) return 25;
    return 10;
  }
  const efficiency = Math.max(0, opts.pairs * 2 - Math.max(0, opts.moves - opts.pairs));
  const speedBonus = opts.seconds <= opts.pairs * 12 ? 15 : opts.seconds <= opts.pairs * 22 ? 8 : 0;
  return base + Math.min(20, efficiency) + speedBonus;
}

/* ---------------- Proverb Quiz ---------------- */

export interface ProverbQuestion {
  item: ProverbItem;
  /** Meaning options (indices into optionsMy/optionsEn), shuffled. */
  optionsMy: string[];
  optionsEn: string[];
  answerIndex: number;
}

export function buildProverbSet(
  count = 10,
  rand: () => number = Math.random,
  pool: ProverbItem[] = PROVERBS,
): ProverbQuestion[] {
  const picked = shuffle(pool, rand).slice(0, Math.min(count, pool.length));
  return picked.map((item) => {
    const distractors = shuffle(pool.filter((p) => p.id !== item.id), rand).slice(0, 3);
    const options = shuffle([item, ...distractors], rand);
    return {
      item,
      optionsMy: options.map((o) => o.meaningMy),
      optionsEn: options.map((o) => o.meaningEn),
      answerIndex: options.findIndex((o) => o.id === item.id),
    };
  });
}

export const PROVERB_QUESTION_SECONDS = 20;

export function proverbPoints(correct: boolean, secondsLeft: number, streak: number): number {
  if (!correct) return 0;
  return 100 + Math.max(0, Math.min(PROVERB_QUESTION_SECONDS, Math.round(secondsLeft))) * 5
    + Math.min(50, streak * 10);
}

/** Bot correctness probability per question by difficulty. */
export const BOT_PROVERB_SKILL: Record<Stage2Difficulty, number> = {
  easy: 0.4,
  medium: 0.62,
  hard: 0.82,
};

export function proverbXp(opts: {
  mode: Stage2Mode;
  correct: number;
  total: number;
  playerScore: number;
  rivalScore: number;
}): number {
  if (opts.mode === '2p') return 0;
  const base = opts.correct * 6;
  if (opts.mode === 'bot') {
    if (opts.playerScore > opts.rivalScore) return base + 30;
    if (opts.playerScore === opts.rivalScore) return base + 12;
    return Math.max(8, base);
  }
  return base + (opts.correct === opts.total ? 25 : opts.correct >= opts.total * 0.7 ? 12 : 0);
}

/* ---------------- Level / unlock helpers ---------------- */

export function levelForXp(xp: number): number {
  return Math.floor(Math.max(0, xp || 0) / 150) + 1;
}

export function newlyUnlocked<T extends { minXp: number }>(
  items: readonly T[],
  xpBefore: number,
  xpAfter: number,
): T[] {
  return items.filter((i) => i.minXp > xpBefore && i.minXp <= xpAfter);
}
