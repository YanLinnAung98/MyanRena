/* Local player progress: per-game stats, achievements/badges, how-to-play
   seen flags. Guest-friendly (localStorage only), framework-free so the
   pure reducers can be unit-tested. Old saves with a removed 'proverb'
   game entry are ignored on load. */

import { grantItem, itemCount, useItem } from './bag.ts';

export type ProgressGameId = 'connect4' | 'tictactoe' | 'rps' | 'sakarhtar' | 'memory';
export const PROGRESS_GAMES: ProgressGameId[] = ['connect4', 'tictactoe', 'rps', 'sakarhtar', 'memory'];

export interface GameStat {
  played: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
}

export interface PlayerProgress {
  stats: Record<ProgressGameId, GameStat>;
  playedGames: ProgressGameId[];
  quizCorrect: number;
  quizAnswered: number;
  memoryPerfect: number;
  memoryFast: number;
  dailyClaims: number;
  dailyStreakBest: number;
  achievements: string[];
  howToSeen: string[];
  recordedKeys: string[];
}

export interface AchievementDef {
  id: string;
  icon: string;
  titleMy: string;
  titleEn: string;
  descMy: string;
  descEn: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-win', icon: '🏆', titleMy: 'ပထမဆုံး အောင်ပွဲ', titleEn: 'First Victory', descMy: 'ပထမဆုံး ပွဲကို အနိုင်ရပါ', descEn: 'Win your first match' },
  { id: 'wins-10', icon: '👑', titleMy: 'ချန်ပီယံ ၁၀ ပွဲ', titleEn: '10-Time Champion', descMy: 'စုစုပေါင်း ၁၀ ပွဲ အနိုင်ရပါ', descEn: 'Win 10 matches in total' },
  { id: 'streak-3', icon: '🔥', titleMy: 'သုံးပွဲဆက် အနိုင်ရ', titleEn: 'On Fire', descMy: 'တစ်ဂိမ်းတွင် ၃ ပွဲဆက် အနိုင်ရပါ', descEn: 'Win 3 in a row in one game' },
  { id: 'quiz-10', icon: '🦉', titleMy: 'ဇီးကွက် ပညာရှိ', titleEn: 'Wise Owl Scholar', descMy: 'ဉာဏ်စမ်း ၁၀ ခု မှန်အောင်ဖြေပါ', descEn: 'Answer 10 quiz questions correctly' },
  { id: 'memory-perfect', icon: '🧠', titleMy: 'မှတ်ဉာဏ် ဆရာကြီး', titleEn: 'Memory Master', descMy: 'အမှားမရှိ (သို့) အမြန်ဆုံး ကတ်တွဲအားလုံး ရှာပါ', descEn: 'Clear Memory Match with no misses or lightning fast' },
  { id: 'daily-3', icon: '🎁', titleMy: 'နေ့စဉ် မပျက်သူ', titleEn: 'Daily Devotee', descMy: 'နေ့စဉ်ဆု ၃ ရက် ယူပါ', descEn: 'Claim the daily reward on 3 days' },
  { id: 'all-games', icon: '🎮', titleMy: 'ဂိမ်းစုံ ကစားသူ', titleEn: 'Arena Explorer', descMy: 'ဂိမ်း ၅ မျိုးလုံး ကစားပါ', descEn: 'Play all 5 games' },
];

const KEY = 'myanrena_progress_v1';
export const ACHIEVEMENT_EVENT = 'myanrena-achievement';
export const PROGRESS_EVENT = 'myanrena-progress';

const emptyStat = (): GameStat => ({ played: 0, wins: 0, losses: 0, draws: 0, currentStreak: 0, bestStreak: 0 });

export function freshProgress(): PlayerProgress {
  return {
    stats: {
      connect4: emptyStat(), tictactoe: emptyStat(), rps: emptyStat(),
      sakarhtar: emptyStat(), memory: emptyStat(),
    },
    playedGames: [],
    quizCorrect: 0,
    quizAnswered: 0,
    memoryPerfect: 0,
    memoryFast: 0,
    dailyClaims: 0,
    dailyStreakBest: 0,
    achievements: [],
    howToSeen: [],
    recordedKeys: [],
  };
}

export function normalizeProgress(raw: unknown): PlayerProgress {
  const base = freshProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, any>;
  for (const g of PROGRESS_GAMES) {
    const s = r.stats?.[g];
    if (s && typeof s === 'object') {
      const nn = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1e7, Math.max(0, Math.floor(n))) : 0; };
      base.stats[g] = {
        played: nn(s.played), wins: nn(s.wins), losses: nn(s.losses), draws: nn(s.draws),
        currentStreak: nn(s.currentStreak), bestStreak: nn(s.bestStreak),
      };
    }
  }
  base.playedGames = Array.isArray(r.playedGames)
    ? r.playedGames.filter((g: unknown): g is ProgressGameId => PROGRESS_GAMES.includes(g as ProgressGameId))
    : [];
  const nn2 = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.min(1e7, Math.max(0, Math.floor(n))) : 0; };
  base.quizCorrect = nn2(r.quizCorrect); base.quizAnswered = Math.max(base.quizCorrect, nn2(r.quizAnswered));
  base.memoryPerfect = nn2(r.memoryPerfect); base.memoryFast = nn2(r.memoryFast);
  base.dailyClaims = nn2(r.dailyClaims); base.dailyStreakBest = nn2(r.dailyStreakBest);
  const known = new Set(ACHIEVEMENTS.map((a) => a.id));
  base.achievements = Array.isArray(r.achievements) ? r.achievements.filter((a: unknown) => known.has(String(a))) : [];
  base.howToSeen = Array.isArray(r.howToSeen)
    ? r.howToSeen.filter((g: unknown) => PROGRESS_GAMES.includes(g as ProgressGameId))
    : [];
  base.recordedKeys = Array.isArray(r.recordedKeys) ? r.recordedKeys.slice(-200).map(String) : [];
  return base;
}

export function totalWins(p: PlayerProgress): number {
  return PROGRESS_GAMES.reduce((n, g) => n + p.stats[g].wins, 0);
}

export function winRate(s: GameStat): number {
  const decided = s.wins + s.losses + s.draws;
  return decided === 0 ? 0 : Math.round((s.wins / decided) * 100);
}

export function quizAccuracy(p: PlayerProgress): number {
  return p.quizAnswered === 0 ? 0 : Math.round((p.quizCorrect / p.quizAnswered) * 100);
}

/** Which achievement ids the progress now satisfies. */
export function satisfiedAchievements(p: PlayerProgress): string[] {
  const out: string[] = [];
  if (totalWins(p) >= 1) out.push('first-win');
  if (totalWins(p) >= 10) out.push('wins-10');
  if (PROGRESS_GAMES.some((g) => p.stats[g].bestStreak >= 3)) out.push('streak-3');
  if (p.quizCorrect >= 10) out.push('quiz-10');
  if (p.memoryPerfect >= 1 || p.memoryFast >= 1) out.push('memory-perfect');
  if (p.dailyClaims >= 3 || p.dailyStreakBest >= 3) out.push('daily-3');
  if (PROGRESS_GAMES.every((g) => p.playedGames.includes(g))) out.push('all-games');
  return out;
}

/** Pure reducer: apply a mutation, return next progress + newly unlocked ids. */
export function applyProgress(
  p: PlayerProgress,
  mutate: (draft: PlayerProgress) => void,
): { next: PlayerProgress; unlocked: string[] } {
  const next: PlayerProgress = JSON.parse(JSON.stringify(p)) as PlayerProgress;
  mutate(next);
  const unlocked = satisfiedAchievements(next).filter((id) => !next.achievements.includes(id));
  next.achievements = [...next.achievements, ...unlocked];
  return { next, unlocked };
}

export type MatchOutcome = 'win' | 'loss' | 'draw';

export function applyResult(
  p: PlayerProgress,
  game: ProgressGameId,
  outcome: MatchOutcome,
  opts: { key?: string; memoryPerfect?: boolean; memoryFast?: boolean; shieldAvailable?: boolean } = {},
): { next: PlayerProgress; unlocked: string[]; shieldUsed: boolean } {
  if (opts.key && p.recordedKeys.includes(opts.key)) return { next: p, unlocked: [], shieldUsed: false };
  // Streak shield: a loss with a live streak keeps the streak, once.
  const shieldUsed = outcome === 'loss' && Boolean(opts.shieldAvailable)
    && p.stats[game].currentStreak >= 2;
  const res = applyProgress(p, (d) => {
    if (opts.key) d.recordedKeys = [...d.recordedKeys, opts.key].slice(-200);
    if (!d.playedGames.includes(game)) d.playedGames.push(game);
    const s = d.stats[game];
    s.played += 1;
    if (outcome === 'win') {
      s.wins += 1;
      s.currentStreak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.currentStreak);
    } else if (outcome === 'loss') {
      s.losses += 1;
      if (!shieldUsed) s.currentStreak = 0;
    } else {
      s.draws += 1;
      s.currentStreak = 0;
    }
    if (opts.memoryPerfect) d.memoryPerfect += 1;
    if (opts.memoryFast) d.memoryFast += 1;
  });
  return { ...res, shieldUsed };
}

/* ---------------- storage-backed API ---------------- */

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(KEY);
    return normalizeProgress(raw ? JSON.parse(raw) : null);
  } catch {
    return freshProgress();
  }
}

function commit(result: { next: PlayerProgress; unlocked: string[] }): string[] {
  try { localStorage.setItem(KEY, JSON.stringify(result.next)); } catch { /* ignore */ }
  try {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: result.next }));
    if (result.unlocked.length > 0) {
      window.dispatchEvent(new CustomEvent(ACHIEVEMENT_EVENT, { detail: result.unlocked }));
    }
  } catch { /* ignore */ }
  // Achievement reward lands in the bag.
  for (const _id of result.unlocked) grantItem('coin-pack');
  return result.unlocked;
}

export function recordPlayed(game: ProgressGameId): void {
  const p = loadProgress();
  if (p.playedGames.includes(game)) return;
  commit(applyProgress(p, (d) => { d.playedGames.push(game); }));
}

export function recordResult(
  game: ProgressGameId,
  outcome: MatchOutcome,
  opts: { key?: string; memoryPerfect?: boolean; memoryFast?: boolean } = {},
): string[] {
  const res = applyResult(loadProgress(), game, outcome, {
    ...opts, shieldAvailable: itemCount('streak-shield') > 0,
  });
  if (res.shieldUsed) useItem('streak-shield');
  return commit(res);
}

export function recordQuizAnswer(correct: boolean): void {
  commit(applyProgress(loadProgress(), (d) => {
    d.quizAnswered += 1;
    if (correct) d.quizCorrect += 1;
    if (!d.playedGames.includes('sakarhtar')) d.playedGames.push('sakarhtar');
  }));
}

export function recordDailyClaim(totalClaims: number, streak: number): void {
  commit(applyProgress(loadProgress(), (d) => {
    d.dailyClaims = Math.max(d.dailyClaims, totalClaims);
    d.dailyStreakBest = Math.max(d.dailyStreakBest, streak);
  }));
}

export function hasSeenHowTo(game: ProgressGameId): boolean {
  return loadProgress().howToSeen.includes(game);
}

export function markHowToSeen(game: ProgressGameId): void {
  const p = loadProgress();
  if (p.howToSeen.includes(game)) return;
  commit(applyProgress(p, (d) => { d.howToSeen.push(game); }));
}
