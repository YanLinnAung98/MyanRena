/* Daily reward + daily missions, persisted locally (guest-friendly).
   Day boundary is Asia/Yangon regardless of device timezone. */
export interface DailyState {
  coins: number;
  xpBonus: number;
  streak: number;
  lastClaimDate: string | null;
  totalClaims: number;
  missionDate: string;
  progress: { play: number; win: number; quiz: number; newgame: number };
  claimedMissions: string[];
  seenModalDate: string | null;
}

import { recordDailyClaim } from './playerProgress.ts';
import { grantItem } from './bag.ts';

const KEY = 'myanrena_daily_v1';

export const DAILY_REWARDS = [
  { coins: 50, xp: 10 }, { coins: 80, xp: 15 }, { coins: 120, xp: 20 },
  { coins: 160, xp: 25 }, { coins: 220, xp: 35 }, { coins: 300, xp: 45 },
  { coins: 500, xp: 80 },
] as const;

export const DAILY_MISSIONS = [
  { id: 'play', target: 3, coins: 60, xp: 15, my: 'ဂိမ်း ၃ ပွဲ ကစားပါ', en: 'Play 3 games' },
  { id: 'win', target: 1, coins: 80, xp: 20, my: '၁ ပွဲ အနိုင်ရပါ', en: 'Win 1 game' },
  { id: 'quiz', target: 5, coins: 100, xp: 25, my: 'ဉာဏ်စမ်း ၅ ခု မှန်အောင်ဖြေပါ', en: 'Answer 5 quiz questions correctly' },
  { id: 'newgame', target: 1, coins: 70, xp: 18, my: 'မှတ်ဉာဏ် ကတ်တွဲ ၁ ပွဲ ကစားပါ', en: 'Play Memory Match once' },
] as const;

export type MissionId = (typeof DAILY_MISSIONS)[number]['id'];

export function yangonDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

function yesterdayOf(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const fresh = (): DailyState => ({
  coins: 0, xpBonus: 0, streak: 0, lastClaimDate: null, totalClaims: 0,
  missionDate: yangonDate(), progress: { play: 0, win: 0, quiz: 0, newgame: 0 },
  claimedMissions: [], seenModalDate: null,
});

const num = (v: unknown, max = 1e9) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0; };
export function normalizeDaily(raw: unknown): DailyState {
  const base = fresh();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, any>;
  const p = (r.progress && typeof r.progress === 'object') ? r.progress : {};
  return {
    coins: num(r.coins), xpBonus: num(r.xpBonus), streak: num(r.streak, 3650),
    lastClaimDate: typeof r.lastClaimDate === 'string' ? r.lastClaimDate : null,
    totalClaims: num(r.totalClaims),
    missionDate: typeof r.missionDate === 'string' ? r.missionDate : base.missionDate,
    progress: { play: num(p.play, 999), win: num(p.win, 999), quiz: num(p.quiz, 999), newgame: num(p.newgame, 999) },
    claimedMissions: Array.isArray(r.claimedMissions) ? r.claimedMissions.map(String).slice(0, 16) : [],
    seenModalDate: typeof r.seenModalDate === 'string' ? r.seenModalDate : null,
  };
}
export function loadDaily(): DailyState {
  let s = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = normalizeDaily(JSON.parse(raw));
  } catch { /* keep fresh */ }
  const today = yangonDate();
  if (s.missionDate !== today) {
    s = { ...s, missionDate: today, progress: { play: 0, win: 0, quiz: 0, newgame: 0 }, claimedMissions: [] };
    saveDaily(s);
  }
  return s;
}

export function saveDaily(s: DailyState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent('myanrena-daily', { detail: s })); } catch { /* ignore */ }
}

/** Which calendar slot (0-6) today's claim would be. */
export function todayRewardIndex(s: DailyState): number {
  const today = yangonDate();
  if (s.lastClaimDate === today) return Math.max(0, (s.streak - 1) % 7);
  const continuing = s.lastClaimDate === yesterdayOf(today);
  return (continuing ? s.streak : 0) % 7;
}

export function canClaimReward(s: DailyState): boolean {
  return s.lastClaimDate !== yangonDate();
}

export function claimDailyReward(): { state: DailyState; coins: number; xp: number } | null {
  const s = loadDaily();
  if (!canClaimReward(s)) return null;
  const idx = todayRewardIndex(s);
  const reward = DAILY_REWARDS[idx];
  const continuing = s.lastClaimDate === yesterdayOf(yangonDate());
  const next: DailyState = {
    ...s,
    coins: s.coins + reward.coins,
    xpBonus: s.xpBonus + reward.xp,
    streak: continuing ? s.streak + 1 : 1,
    lastClaimDate: yangonDate(),
    totalClaims: s.totalClaims + 1,
  };
  saveDaily(next);
  recordDailyClaim(next.totalClaims, next.streak);
  // Bag reward: a hint token every day, plus a streak shield on day 7.
  grantItem('hint-token');
  if (idx === 6) grantItem('streak-shield');
  return { state: next, coins: reward.coins, xp: reward.xp };
}

export function recordMission(id: MissionId, amount = 1): DailyState {
  const s = loadDaily();
  const mission = DAILY_MISSIONS.find((m) => m.id === id);
  if (!mission) return s;
  const next: DailyState = {
    ...s,
    progress: { ...s.progress, [id]: Math.min(mission.target, (s.progress[id] || 0) + amount) },
  };
  saveDaily(next);
  return next;
}

export function claimMission(id: MissionId): { state: DailyState; coins: number; xp: number } | null {
  const s = loadDaily();
  const mission = DAILY_MISSIONS.find((m) => m.id === id);
  if (!mission || s.claimedMissions.includes(id) || (s.progress[id] || 0) < mission.target) return null;
  const next: DailyState = {
    ...s,
    coins: s.coins + mission.coins,
    xpBonus: s.xpBonus + mission.xp,
    claimedMissions: [...s.claimedMissions, id],
  };
  saveDaily(next);
  // Bag reward per mission.
  const bagReward: Record<string, string> = {
    play: 'hint-token', win: 'streak-shield', quiz: 'hint-token', newgame: 'coin-pack',
  };
  if (bagReward[id]) grantItem(bagReward[id]);
  return { state: next, coins: mission.coins, xp: mission.xp };
}

export function claimableCount(s: DailyState): number {
  let n = canClaimReward(s) ? 1 : 0;
  for (const m of DAILY_MISSIONS) {
    if (!s.claimedMissions.includes(m.id) && (s.progress[m.id] || 0) >= m.target) n += 1;
  }
  return n;
}
