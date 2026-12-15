/* Stage 3 — online room-code multiplayer, player codes, weekly bot
   tournament and coin-merge logic. Pure functions only (no Firebase, no DOM)
   so every rule can be unit-tested; the Firestore transport in
   src/lib/onlineRoom.ts applies these transitions inside transactions. */
import {
  applyConnect4Move,
  applyRPSMove,
  applyTTTMove,
  createConnect4State,
  createRPSState,
  createTTTState,
} from './engine.ts';
import type { Connect4State, RPSChoice, RPSState, TTTState } from '../types.ts';

export type RoomGame = 'tictactoe' | 'connect4' | 'rps';
export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RoomPlayer {
  /** Firebase Auth uid (anonymous for guests) — rules key on this. */
  uid: string;
  /** App profile id (guest_… or account uid) for display/friends. */
  profileId: string;
  name: string;
  avatarUrl?: string;
  lastSeenMs: number;
}

export interface OnlineRoom {
  code: string;
  game: RoomGame;
  status: RoomStatus;
  hostUid: string;
  players: RoomPlayer[]; // [host] while waiting, [host, guest] after join
  /** Serialized engine state for the current game. */
  state: TTTState | Connect4State | RPSState;
  /** uid of the winner, 'draw', or null while undecided. */
  winnerUid: string | 'draw' | null;
  finishReason: 'win' | 'draw' | 'forfeit' | 'disconnect' | null;
  rematch: Record<string, boolean>;
  round: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type RoomResult =
  | { ok: true; room: OnlineRoom }
  | { ok: false; error: RoomError };

export type RoomError =
  | 'invalid-code'
  | 'room-full'
  | 'already-in-room'
  | 'not-in-room'
  | 'not-playing'
  | 'not-your-turn'
  | 'invalid-move'
  | 'already-submitted'
  | 'already-finished'
  | 'opponent-online';

/* ── Room codes ──────────────────────────────────────────────────────── */
// No 0/O/1/I/L so codes are easy to read aloud and type.
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

export function generateRoomCode(rand: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(rand() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return (
    code.length === ROOM_CODE_LENGTH &&
    [...code].every((c) => ROOM_CODE_ALPHABET.includes(c))
  );
}

/* ── Player (friend) codes ───────────────────────────────────────────── */
// Deterministic 6-char code derived from the profile id, displayed as
// MR-XXXXXX. Same alphabet as room codes.
export function playerCodeFor(profileId: string): string {
  const id = String(profileId || 'guest');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < id.length; i++) {
    h1 = Math.imul(h1 ^ id.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + id.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
  }
  let n = (h1 ^ h2) >>> 0;
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[n % ROOM_CODE_ALPHABET.length];
    n = Math.floor(n / ROOM_CODE_ALPHABET.length) + Math.imul(h1, i + 3) % 997;
    n = n >>> 0;
  }
  return code;
}

export function formatPlayerCode(code: string): string {
  return `MR-${normalizeRoomCode(code)}`;
}

export function parsePlayerCode(raw: string): string {
  return normalizeRoomCode(String(raw || '').replace(/^mr[-\s]?/i, ''));
}

/* ── Room lifecycle ──────────────────────────────────────────────────── */

export function initialStateFor(game: RoomGame): TTTState | Connect4State | RPSState {
  if (game === 'connect4') return createConnect4State();
  if (game === 'rps') return createRPSState(3);
  return createTTTState();
}

export function createRoom(
  code: string,
  game: RoomGame,
  host: RoomPlayer,
  nowMs: number
): OnlineRoom {
  return {
    code,
    game,
    status: 'waiting',
    hostUid: host.uid,
    players: [{ ...host, lastSeenMs: nowMs }],
    state: initialStateFor(game),
    winnerUid: null,
    finishReason: null,
    rematch: {},
    round: 1,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
}

export function playerNumber(room: OnlineRoom, uid: string): 1 | 2 | 0 {
  if (room.players[0]?.uid === uid) return 1;
  if (room.players[1]?.uid === uid) return 2;
  return 0;
}

export function joinRoom(room: OnlineRoom, guest: RoomPlayer, nowMs: number): RoomResult {
  if (playerNumber(room, guest.uid) !== 0) return { ok: false, error: 'already-in-room' };
  if (room.status !== 'waiting' || room.players.length >= 2) {
    return { ok: false, error: 'room-full' };
  }
  return {
    ok: true,
    room: {
      ...room,
      status: 'playing',
      players: [room.players[0], { ...guest, lastSeenMs: nowMs }],
      updatedAtMs: nowMs,
    },
  };
}

/** Whose turn it is (uid), or null for RPS / waiting / finished. */
export function turnUid(room: OnlineRoom): string | null {
  if (room.status !== 'playing' || room.game === 'rps') return null;
  const turn = (room.state as TTTState | Connect4State).turn;
  return room.players[turn - 1]?.uid ?? null;
}

export type RoomMove =
  | { kind: 'cell'; index: number } // TTT
  | { kind: 'column'; col: number } // Connect 4
  | { kind: 'choice'; choice: RPSChoice }; // RPS

export function applyRoomMove(
  room: OnlineRoom,
  uid: string,
  move: RoomMove,
  nowMs: number
): RoomResult {
  const num = playerNumber(room, uid);
  if (num === 0) return { ok: false, error: 'not-in-room' };
  if (room.status === 'finished') return { ok: false, error: 'already-finished' };
  if (room.status !== 'playing') return { ok: false, error: 'not-playing' };

  let nextState: TTTState | Connect4State | RPSState;
  if (room.game === 'tictactoe') {
    if (move.kind !== 'cell') return { ok: false, error: 'invalid-move' };
    const res = applyTTTMove(room.state as TTTState, num, move.index);
    if (!res.ok) {
      return { ok: false, error: res.error === 'Not your turn' ? 'not-your-turn' : 'invalid-move' };
    }
    nextState = res.next;
  } else if (room.game === 'connect4') {
    if (move.kind !== 'column') return { ok: false, error: 'invalid-move' };
    const res = applyConnect4Move(room.state as Connect4State, num, move.col);
    if (!res.ok) {
      return { ok: false, error: res.error === 'Not your turn' ? 'not-your-turn' : 'invalid-move' };
    }
    nextState = res.next;
  } else {
    if (move.kind !== 'choice') return { ok: false, error: 'invalid-move' };
    const res = applyRPSMove(room.state as RPSState, num, move.choice);
    if (!res.ok) {
      return {
        ok: false,
        error: res.error.startsWith('Already submitted') ? 'already-submitted' : 'invalid-move',
      };
    }
    nextState = res.next;
  }

  const winner = (nextState as { winner: 0 | 1 | 2 | 'draw' }).winner;
  const finished = winner !== 0;
  return {
    ok: true,
    room: {
      ...room,
      state: nextState,
      status: finished ? 'finished' : 'playing',
      winnerUid: finished
        ? winner === 'draw'
          ? 'draw'
          : room.players[(winner as 1 | 2) - 1].uid
        : null,
      finishReason: finished ? (winner === 'draw' ? 'draw' : 'win') : null,
      players: room.players.map((p) =>
        p.uid === uid ? { ...p, lastSeenMs: nowMs } : p
      ),
      updatedAtMs: nowMs,
    },
  };
}

export function forfeitRoom(room: OnlineRoom, uid: string, nowMs: number): RoomResult {
  const num = playerNumber(room, uid);
  if (num === 0) return { ok: false, error: 'not-in-room' };
  if (room.status === 'finished') return { ok: false, error: 'already-finished' };
  if (room.status !== 'playing' || room.players.length < 2) {
    return { ok: false, error: 'not-playing' };
  }
  const other = room.players[num === 1 ? 1 : 0];
  return {
    ok: true,
    room: {
      ...room,
      status: 'finished',
      winnerUid: other.uid,
      finishReason: 'forfeit',
      updatedAtMs: nowMs,
    },
  };
}

/** Presence: a player counts as online if seen within the window. */
export const PRESENCE_WINDOW_MS = 45_000;

export function isPresent(player: RoomPlayer, nowMs: number): boolean {
  return nowMs - (player.lastSeenMs || 0) <= PRESENCE_WINDOW_MS;
}

/**
 * Claim a win because the opponent disconnected. Only allowed while playing
 * and only once the opponent has been silent past the presence window.
 */
export function claimDisconnectWin(room: OnlineRoom, uid: string, nowMs: number): RoomResult {
  const num = playerNumber(room, uid);
  if (num === 0) return { ok: false, error: 'not-in-room' };
  if (room.status !== 'playing' || room.players.length < 2) {
    return { ok: false, error: 'not-playing' };
  }
  const other = room.players[num === 1 ? 1 : 0];
  if (isPresent(other, nowMs)) return { ok: false, error: 'opponent-online' };
  return {
    ok: true,
    room: {
      ...room,
      status: 'finished',
      winnerUid: uid,
      finishReason: 'disconnect',
      updatedAtMs: nowMs,
    },
  };
}

/**
 * Rematch: each player flags readiness; when both have, the board resets.
 * The loser (or guest on a draw) moves first next round by swapping seats,
 * which keeps first-move advantage alternating fairly.
 */
export function requestRematch(room: OnlineRoom, uid: string, nowMs: number): RoomResult {
  const num = playerNumber(room, uid);
  if (num === 0) return { ok: false, error: 'not-in-room' };
  if (room.status !== 'finished') return { ok: false, error: 'not-playing' };
  const rematch = { ...room.rematch, [uid]: true };
  const bothReady = room.players.length === 2 && room.players.every((p) => rematch[p.uid]);
  if (!bothReady) {
    return { ok: true, room: { ...room, rematch, updatedAtMs: nowMs } };
  }
  const loserFirst =
    room.winnerUid && room.winnerUid !== 'draw'
      ? room.players.find((p) => p.uid !== room.winnerUid)
      : room.players[1];
  const players =
    loserFirst && loserFirst.uid !== room.players[0].uid
      ? [room.players[1], room.players[0]]
      : room.players;
  return {
    ok: true,
    room: {
      ...room,
      status: 'playing',
      players: players.map((p) => ({ ...p, lastSeenMs: nowMs })),
      state: initialStateFor(room.game),
      winnerUid: null,
      finishReason: null,
      rematch: {},
      round: room.round + 1,
      updatedAtMs: nowMs,
    },
  };
}

/** Hide the opponent's un-revealed RPS pick from a viewer. */
export function sanitizeRoomForViewer(room: OnlineRoom, uid: string): OnlineRoom {
  if (room.game !== 'rps' || room.status === 'finished') return room;
  const num = playerNumber(room, uid);
  const s = room.state as RPSState;
  return {
    ...room,
    state: {
      ...s,
      p1Choice: num === 1 ? s.p1Choice : null,
      p2Choice: num === 2 ? s.p2Choice : null,
    },
  };
}

/* ── Weekly bot tournament ───────────────────────────────────────────── */
// Honest labelling: every opponent is a bot. 8-slot bracket, the player
// plays quarter-final → semi-final → final; the other quarter-finals are
// simulated between bots so the bracket fills in truthfully as "bot vs bot".
export interface WeeklyBot {
  id: string;
  nameMy: string;
  nameEn: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export const WEEKLY_BOTS: WeeklyBot[] = [
  { id: 'bot_lantern', nameMy: 'Bot မီးအိမ်', nameEn: 'Bot Lantern', difficulty: 'easy' },
  { id: 'bot_river', nameMy: 'Bot မြစ်ကမ်း', nameEn: 'Bot Riverbank', difficulty: 'easy' },
  { id: 'bot_pagoda', nameMy: 'Bot စေတီ', nameEn: 'Bot Pagoda', difficulty: 'medium' },
  { id: 'bot_market', nameMy: 'Bot ဈေးသည်', nameEn: 'Bot Market', difficulty: 'medium' },
  { id: 'bot_tea', nameMy: 'Bot လက်ဖက်ရည်', nameEn: 'Bot Teashop', difficulty: 'medium' },
  { id: 'bot_monk', nameMy: 'Bot ကိုရင်', nameEn: 'Bot Novice', difficulty: 'hard' },
  { id: 'bot_champion', nameMy: 'Bot ချန်ပီယံ', nameEn: 'Bot Champion', difficulty: 'hard' },
];

export const WEEKLY_ROUND_POINTS = [100, 200, 400] as const; // QF, SF, Final win

/** ISO week id in Asia/Yangon, e.g. "2026-W51". */
export function yangonWeekId(d = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Yangon', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
  const date = new Date(`${parts}T12:00:00Z`);
  const day = (date.getUTCDay() + 6) % 7; // Mon=0
  date.setUTCDate(date.getUTCDate() - day + 3); // Thursday of this week
  const isoYear = date.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
  const fDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fDay + 3);
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

export interface WeeklyProgress {
  weekId: string;
  /** Rounds won so far: 0 = not started / lost QF, 3 = champion. */
  roundsWon: number;
  /** True once the player has lost or won the final (run over for the week). */
  finished: boolean;
  points: number;
  game: RoomGame;
  /** Simulated bot-vs-bot winners shown in the bracket (bot ids). */
  simWinners: string[];
}

export function freshWeekly(weekId: string, game: RoomGame, rand: () => number = Math.random): WeeklyProgress {
  // Simulate the three bot-only quarter-finals + the other semi-final path.
  const pool = [...WEEKLY_BOTS];
  const pick = () => pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0];
  const simWinners: string[] = [];
  // Player faces WEEKLY_BOTS[0] in QF by design (easiest first); remaining
  // six bots play three QFs, winners listed in bracket order.
  const rest = pool.slice(1);
  for (let i = 0; i + 1 < rest.length; i += 2) {
    simWinners.push(rest[rand() < 0.5 ? i : i + 1].id);
  }
  void pick;
  return { weekId, roundsWon: 0, finished: false, points: 0, game, simWinners };
}

/** Bot the player faces in a given round (0=QF,1=SF,2=Final). */
export function weeklyOpponent(progress: WeeklyProgress, round: number): WeeklyBot {
  if (round <= 0) return WEEKLY_BOTS[0];
  const sim = progress.simWinners
    .map((id) => WEEKLY_BOTS.find((b) => b.id === id))
    .filter(Boolean) as WeeklyBot[];
  if (round === 1) return sim[0] || WEEKLY_BOTS[2];
  // Final: the strongest surviving simulated bot (hard preferred).
  return sim.find((b) => b.difficulty === 'hard') || sim[1] || WEEKLY_BOTS[6];
}

export function recordWeeklyResult(
  progress: WeeklyProgress,
  won: boolean
): WeeklyProgress {
  if (progress.finished) return progress;
  const round = progress.roundsWon; // round just played
  if (!won) return { ...progress, finished: true };
  const roundsWon = progress.roundsWon + 1;
  return {
    ...progress,
    roundsWon,
    points: progress.points + (WEEKLY_ROUND_POINTS[round] || 0),
    finished: roundsWon >= 3,
  };
}

/* ── Leaderboard + coin merge helpers ────────────────────────────────── */

export interface LeaderboardEntry {
  id: string;
  displayName: string;
  gameId?: string;
  avatarUrl?: string;
  frameId?: string;
  xp: number;
  wins: number;
  losses: number;
  weeklyPoints?: number;
}

/** Dedupe by id (keep the higher-XP copy), sort by XP desc, cap the list. */
export function mergeLeaderboard(
  entries: LeaderboardEntry[],
  cap = 100
): LeaderboardEntry[] {
  const byId = new Map<string, LeaderboardEntry>();
  for (const e of entries) {
    if (!e || !e.id) continue;
    const prev = byId.get(e.id);
    if (!prev || (e.xp || 0) > (prev.xp || 0)) byId.set(e.id, e);
  }
  return [...byId.values()]
    .sort((a, b) => (b.xp || 0) - (a.xp || 0) || (b.wins || 0) - (a.wins || 0))
    .slice(0, cap);
}

export function sortByWeeklyPoints(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort(
    (a, b) => (b.weeklyPoints || 0) - (a.weeklyPoints || 0) || (b.xp || 0) - (a.xp || 0)
  );
}

/**
 * Daily rewards accumulate locally (coins + xpBonus totals). Merging into a
 * profile must only add the not-yet-merged delta, exactly once per claim.
 */
export function dailyMergeDelta(
  dailyTotals: { coins: number; xpBonus: number },
  alreadyMerged: { coins: number; xp: number }
): { coins: number; xp: number } {
  return {
    coins: Math.max(0, (dailyTotals.coins || 0) - (alreadyMerged.coins || 0)),
    xp: Math.max(0, (dailyTotals.xpBonus || 0) - (alreadyMerged.xp || 0)),
  };
}
