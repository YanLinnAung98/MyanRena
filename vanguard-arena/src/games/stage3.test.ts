import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyRoomMove,
  claimDisconnectWin,
  createRoom,
  dailyMergeDelta,
  forfeitRoom,
  formatPlayerCode,
  freshWeekly,
  generateRoomCode,
  isPresent,
  isValidRoomCode,
  joinRoom,
  mergeLeaderboard,
  normalizeRoomCode,
  parsePlayerCode,
  playerCodeFor,
  recordWeeklyResult,
  requestRematch,
  sanitizeRoomForViewer,
  sortByWeeklyPoints,
  turnUid,
  weeklyOpponent,
  yangonWeekId,
  type OnlineRoom,
  type RoomPlayer,
} from './roomLogic.ts';
import type { RPSState, TTTState } from '../types.ts';

const host: RoomPlayer = { uid: 'uid_host', profileId: 'guest_a', name: 'Host', lastSeenMs: 0 };
const guest: RoomPlayer = { uid: 'uid_guest', profileId: 'guest_b', name: 'Guest', lastSeenMs: 0 };

function playingRoom(game: 'tictactoe' | 'connect4' | 'rps' = 'tictactoe'): OnlineRoom {
  const created = createRoom('ABC234', game, host, 1000);
  const joined = joinRoom(created, guest, 2000);
  assert.equal(joined.ok, true);
  return (joined as { ok: true; room: OnlineRoom }).room;
}

test('room codes are 6 chars from the unambiguous alphabet', () => {
  for (let i = 0; i < 200; i++) {
    const code = generateRoomCode();
    assert.equal(code.length, 6);
    assert.equal(isValidRoomCode(code), true, code);
    assert.equal(/[01OIL]/.test(code), false, code);
  }
  assert.equal(normalizeRoomCode(' ab-c 234 '), 'ABC234');
  assert.equal(isValidRoomCode('ABC23'), false);
  assert.equal(isValidRoomCode('ABC230'), false); // 0 not in alphabet
});

test('player codes are deterministic and parse with or without MR- prefix', () => {
  const code = playerCodeFor('guest_xyz');
  assert.equal(code, playerCodeFor('guest_xyz'));
  assert.equal(isValidRoomCode(code), true);
  assert.equal(formatPlayerCode(code), `MR-${code}`);
  assert.equal(parsePlayerCode(`MR-${code.toLowerCase()}`), code);
  assert.equal(parsePlayerCode(code), code);
  assert.notEqual(playerCodeFor('guest_xyz'), playerCodeFor('guest_abc'));
});

test('join rules: waiting room joins once, full room and rejoin rejected', () => {
  const created = createRoom('ABC234', 'tictactoe', host, 1000);
  assert.equal(created.status, 'waiting');
  const rejoin = joinRoom(created, host, 1500);
  assert.deepEqual(rejoin, { ok: false, error: 'already-in-room' });
  const joined = joinRoom(created, guest, 2000);
  assert.equal(joined.ok, true);
  if (joined.ok) {
    assert.equal(joined.room.status, 'playing');
    assert.equal(joined.room.players.length, 2);
    const third = joinRoom(joined.room, { ...guest, uid: 'uid_third' }, 3000);
    assert.deepEqual(third, { ok: false, error: 'room-full' });
  }
});

test('TTT turn enforcement, occupied cells, outsiders, and win detection', () => {
  let room = playingRoom('tictactoe');
  assert.equal(turnUid(room), 'uid_host');
  // Guest cannot move first.
  assert.deepEqual(applyRoomMove(room, 'uid_guest', { kind: 'cell', index: 0 }, 3000),
    { ok: false, error: 'not-your-turn' });
  // Outsider cannot move.
  assert.deepEqual(applyRoomMove(room, 'uid_stranger', { kind: 'cell', index: 0 }, 3000),
    { ok: false, error: 'not-in-room' });
  // Wrong move kind.
  assert.deepEqual(applyRoomMove(room, 'uid_host', { kind: 'column', col: 0 }, 3000),
    { ok: false, error: 'invalid-move' });

  const seq: [string, number][] = [
    ['uid_host', 0], ['uid_guest', 3], ['uid_host', 1], ['uid_guest', 4], ['uid_host', 2],
  ];
  for (const [uid, index] of seq) {
    const res = applyRoomMove(room, uid, { kind: 'cell', index }, 4000);
    assert.equal(res.ok, true, `${uid} -> ${index}`);
    if (res.ok) room = res.room;
  }
  assert.equal(room.status, 'finished');
  assert.equal(room.winnerUid, 'uid_host');
  assert.equal(room.finishReason, 'win');
  assert.deepEqual((room.state as TTTState).winLine, [0, 1, 2]);
  // No moves after finish.
  assert.deepEqual(applyRoomMove(room, 'uid_guest', { kind: 'cell', index: 8 }, 5000),
    { ok: false, error: 'already-finished' });
});

test('TTT occupied cell rejected without consuming the turn', () => {
  let room = playingRoom('tictactoe');
  const first = applyRoomMove(room, 'uid_host', { kind: 'cell', index: 4 }, 3000);
  assert.equal(first.ok, true);
  if (first.ok) room = first.room;
  assert.deepEqual(applyRoomMove(room, 'uid_guest', { kind: 'cell', index: 4 }, 3100),
    { ok: false, error: 'invalid-move' });
  assert.equal(turnUid(room), 'uid_guest');
});

test('Connect 4 gravity, turn order, and vertical win', () => {
  let room = playingRoom('connect4');
  const seq: [string, number][] = [
    ['uid_host', 0], ['uid_guest', 1], ['uid_host', 0], ['uid_guest', 1],
    ['uid_host', 0], ['uid_guest', 1], ['uid_host', 0],
  ];
  for (const [uid, col] of seq) {
    const res = applyRoomMove(room, uid, { kind: 'column', col }, 4000);
    assert.equal(res.ok, true, `${uid} col ${col}`);
    if (res.ok) room = res.room;
  }
  assert.equal(room.status, 'finished');
  assert.equal(room.winnerUid, 'uid_host');
  // Full column rejected.
  let room2 = playingRoom('connect4');
  for (let i = 0; i < 6; i++) {
    const uid = i % 2 === 0 ? 'uid_host' : 'uid_guest';
    const res = applyRoomMove(room2, uid, { kind: 'column', col: 3 }, 4000 + i);
    assert.equal(res.ok, true);
    if (res.ok) room2 = res.room;
  }
  assert.deepEqual(applyRoomMove(room2, 'uid_host', { kind: 'column', col: 3 }, 5000),
    { ok: false, error: 'invalid-move' });
});

test('RPS hidden picks, double-submit rejection, best-of-3 resolution', () => {
  let room = playingRoom('rps');
  const pick1 = applyRoomMove(room, 'uid_host', { kind: 'choice', choice: 'rock' }, 3000);
  assert.equal(pick1.ok, true);
  if (pick1.ok) room = pick1.room;
  // Opponent view must not leak the pick.
  const guestView = sanitizeRoomForViewer(room, 'uid_guest');
  assert.equal((guestView.state as RPSState).p1Choice, null);
  assert.equal((guestView.state as RPSState).p1Submitted, true);
  // Host cannot pick twice.
  assert.deepEqual(applyRoomMove(room, 'uid_host', { kind: 'choice', choice: 'paper' }, 3100),
    { ok: false, error: 'already-submitted' });

  const rounds: ['rock' | 'paper' | 'scissors', 'rock' | 'paper' | 'scissors'][] = [
    ['rock', 'scissors'], // host already picked rock; guest scissors -> host
    ['paper', 'rock'], // host
  ];
  // Finish round 1 with guest pick.
  let res = applyRoomMove(room, 'uid_guest', { kind: 'choice', choice: rounds[0][1] }, 3200);
  assert.equal(res.ok, true);
  if (res.ok) room = res.room;
  assert.equal((room.state as RPSState).p1Score, 1);
  // Round 2.
  res = applyRoomMove(room, 'uid_host', { kind: 'choice', choice: rounds[1][0] }, 3300);
  assert.equal(res.ok, true);
  if (res.ok) room = res.room;
  res = applyRoomMove(room, 'uid_guest', { kind: 'choice', choice: rounds[1][1] }, 3400);
  assert.equal(res.ok, true);
  if (res.ok) room = res.room;
  assert.equal(room.status, 'finished');
  assert.equal(room.winnerUid, 'uid_host');
});

test('forfeit gives the win to the opponent; waiting room cannot forfeit', () => {
  const waiting = createRoom('ABC234', 'tictactoe', host, 1000);
  assert.deepEqual(forfeitRoom(waiting, 'uid_host', 2000), { ok: false, error: 'not-playing' });
  const room = playingRoom();
  const res = forfeitRoom(room, 'uid_guest', 3000);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.room.winnerUid, 'uid_host');
    assert.equal(res.room.finishReason, 'forfeit');
  }
});

test('presence window and disconnect claim', () => {
  const room = playingRoom();
  const guestPlayer = room.players[1];
  assert.equal(isPresent(guestPlayer, 2000 + 44_000), true);
  assert.equal(isPresent(guestPlayer, 2000 + 46_000), false);
  // Too early: opponent still present.
  assert.deepEqual(claimDisconnectWin(room, 'uid_host', 2000 + 10_000),
    { ok: false, error: 'opponent-online' });
  const res = claimDisconnectWin(room, 'uid_host', 2000 + 60_000);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.room.winnerUid, 'uid_host');
    assert.equal(res.room.finishReason, 'disconnect');
  }
});

test('rematch needs both players and loser moves first next round', () => {
  let room = playingRoom('tictactoe');
  const seq: [string, number][] = [
    ['uid_host', 0], ['uid_guest', 3], ['uid_host', 1], ['uid_guest', 4], ['uid_host', 2],
  ];
  for (const [uid, index] of seq) {
    const res = applyRoomMove(room, uid, { kind: 'cell', index }, 4000);
    if (res.ok) room = res.room;
  }
  assert.equal(room.status, 'finished');
  const ask = requestRematch(room, 'uid_host', 5000);
  assert.equal(ask.ok, true);
  if (ask.ok) {
    assert.equal(ask.room.status, 'finished'); // still waiting for guest
    const accept = requestRematch(ask.room, 'uid_guest', 6000);
    assert.equal(accept.ok, true);
    if (accept.ok) {
      assert.equal(accept.room.status, 'playing');
      assert.equal(accept.room.round, 2);
      assert.equal(accept.room.winnerUid, null);
      // Loser (guest) is now player 1 and moves first.
      assert.equal(accept.room.players[0].uid, 'uid_guest');
      assert.equal(turnUid(accept.room), 'uid_guest');
      assert.deepEqual((accept.room.state as TTTState).board, Array(9).fill(0));
    }
  }
});

test('weekly tournament: bracket points, loss ends run, champion at 3 wins', () => {
  let p = freshWeekly('2026-W51', 'tictactoe', () => 0.1);
  assert.equal(p.simWinners.length, 3);
  assert.equal(weeklyOpponent(p, 0).difficulty, 'easy');
  p = recordWeeklyResult(p, true);
  assert.equal(p.points, 100);
  assert.equal(p.finished, false);
  p = recordWeeklyResult(p, true);
  assert.equal(p.points, 300);
  p = recordWeeklyResult(p, true);
  assert.equal(p.points, 700);
  assert.equal(p.finished, true);
  assert.equal(p.roundsWon, 3);
  // Further results ignored.
  assert.equal(recordWeeklyResult(p, true).points, 700);

  let q = freshWeekly('2026-W51', 'rps', () => 0.9);
  q = recordWeeklyResult(q, false);
  assert.equal(q.finished, true);
  assert.equal(q.points, 0);
});

test('yangon week id format and stability within a week', () => {
  const mon = yangonWeekId(new Date('2026-12-14T03:00:00Z')); // Mon Yangon
  const sun = yangonWeekId(new Date('2026-12-20T03:00:00Z')); // Sun Yangon
  assert.match(mon, /^\d{4}-W\d{2}$/);
  assert.equal(mon, sun);
  const nextMon = yangonWeekId(new Date('2026-12-21T03:00:00Z'));
  assert.notEqual(mon, nextMon);
});

test('leaderboard merge dedupes, sorts, and weekly sort prefers points', () => {
  const merged = mergeLeaderboard([
    { id: 'a', displayName: 'A', xp: 100, wins: 1, losses: 0 },
    { id: 'b', displayName: 'B', xp: 300, wins: 2, losses: 0 },
    { id: 'a', displayName: 'A', xp: 150, wins: 2, losses: 0 },
    { id: '', displayName: 'Ghost', xp: 9999, wins: 0, losses: 0 },
  ]);
  assert.deepEqual(merged.map((e) => e.id), ['b', 'a']);
  assert.equal(merged[1].xp, 150);
  const weekly = sortByWeeklyPoints([
    { id: 'a', displayName: 'A', xp: 900, wins: 0, losses: 0, weeklyPoints: 100 },
    { id: 'b', displayName: 'B', xp: 100, wins: 0, losses: 0, weeklyPoints: 400 },
  ]);
  assert.deepEqual(weekly.map((e) => e.id), ['b', 'a']);
});

test('daily merge delta only adds unmerged amounts, never negative', () => {
  assert.deepEqual(dailyMergeDelta({ coins: 500, xpBonus: 80 }, { coins: 0, xp: 0 }),
    { coins: 500, xp: 80 });
  assert.deepEqual(dailyMergeDelta({ coins: 580, xpBonus: 95 }, { coins: 500, xp: 80 }),
    { coins: 80, xp: 15 });
  assert.deepEqual(dailyMergeDelta({ coins: 100, xpBonus: 10 }, { coins: 500, xp: 80 }),
    { coins: 0, xp: 0 });
});
