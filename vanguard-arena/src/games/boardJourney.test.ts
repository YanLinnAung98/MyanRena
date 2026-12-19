import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_TILES, BOARD_ZONES, boardTiles, tokenOffset, zoneOf } from './boardJourney.ts';

test('60 tiles, unique cells, serpentine adjacency', () => {
  const tiles = boardTiles();
  assert.equal(tiles.length, BOARD_TILES);
  const cells = new Set(tiles.map((t) => `${t.col},${t.row}`));
  assert.equal(cells.size, 60);
  for (let i = 1; i < tiles.length; i++) {
    const d = Math.abs(tiles[i].col - tiles[i - 1].col) + Math.abs(tiles[i].row - tiles[i - 1].row);
    assert.equal(d, 1, `tile ${i} -> ${i + 1} must be adjacent`);
  }
});

test('7 zones cover 1..60 without gaps', () => {
  assert.equal(BOARD_ZONES.length, 7);
  let expect = 1;
  for (const z of BOARD_ZONES) {
    assert.equal(z.from, expect);
    expect = z.to + 1;
  }
  assert.equal(expect, 61);
  assert.equal(zoneOf(60).id, 'arena');
});

test('start, goal and 3 badge tiles exist exactly once', () => {
  const kinds = boardTiles().map((t) => t.kind);
  for (const k of ['start', 'goal', 'badge-strategy', 'badge-quick', 'badge-wisdom'] as const) {
    assert.equal(kinds.filter((x) => x === k).length, 1, k);
  }
  assert.equal(boardTiles()[0].kind, 'start');
  assert.equal(boardTiles()[59].kind, 'goal');
});

test('same-tile offsets: 4 tokens all distinct, none centred-hidden', () => {
  const offs = [0, 1, 2, 3].map((i) => tokenOffset(i, 4));
  assert.equal(new Set(offs.map((o) => `${o.x},${o.y}`)).size, 4);
  assert.deepEqual(tokenOffset(0, 1), { x: 0, y: 0 });
});

import { movePath, tileEffect, applyBump, newBoardPlayer, simulateBoardGame, badgeCount } from './boardJourney.ts';

test('exact-finish bounce-back', () => {
  assert.deepEqual(movePath(58, 2), [59, 60]);
  assert.deepEqual(movePath(58, 5), [59, 60, 59, 58, 57]);
  assert.deepEqual(movePath(1, 6), [2, 3, 4, 5, 6, 7]);
});

test('tile effects: badges, shortcuts, hazards', () => {
  assert.equal(tileEffect(23).type, 'badge');
  assert.deepEqual(tileEffect(11), { type: 'shortcut', to: 18, via: 'boat' });
  assert.equal(tileEffect(38).type, 'hazard');
  assert.equal(tileEffect(60).type, 'goal');
});

test('bump sends opponents back 3, safe tiles and shields protect', () => {
  const ps = [newBoardPlayer(), newBoardPlayer(), newBoardPlayer()];
  ps.forEach((p) => { p.tile = 20; });
  assert.deepEqual(applyBump(ps, 0).sort(), [1, 2]);
  assert.equal(ps[1].tile, 17);
  ps.forEach((p) => { p.tile = 35; });           // safe tile
  assert.deepEqual(applyBump(ps, 0), []);
  ps.forEach((p) => { p.tile = 20; }); ps[1].shields = 1;
  assert.deepEqual(applyBump(ps, 0), [2]);
  assert.equal(ps[1].tile, 20); assert.equal(ps[1].shields, 0);
});

test('simulation: 300 games all finish, winner has 3 badges', () => {
  let seed = 42;
  const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let totalTurns = 0;
  for (let g = 0; g < 300; g++) {
    const r = simulateBoardGame(rng);
    assert.ok(r.winner >= 0, `game ${g} must finish`);
    assert.equal(badgeCount(r.players[r.winner]), 3);
    assert.equal(r.players[r.winner].tile, 60);
    totalTurns += r.turns;
  }
  const avg = totalTurns / 300;
  assert.ok(avg > 25 && avg < 220, `avg turns ${avg} sane for 8-18min`);
});
