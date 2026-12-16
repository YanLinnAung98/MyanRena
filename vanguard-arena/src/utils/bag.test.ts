import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SKIN_CATALOG, applyBuySkin, applyEquipSkin, applyGrantItem, applyGrantSkin,
  applyUseItem, bagBadgeCount, freshBag, isSkinOwned, normalizeBag,
} from './bag.ts';

test('fresh bag owns defaults and equips them', () => {
  const bag = freshBag();
  assert.equal(bag.equipped.disc, 'disc-classic');
  assert.ok(bag.ownedSkins.includes('card-lantern'));
  assert.equal(bagBadgeCount(bag), 0);
});

test('grant item stacks and raises badge', () => {
  let bag = freshBag();
  bag = applyGrantItem(bag, 'hint-token');
  bag = applyGrantItem(bag, 'hint-token', 2);
  assert.equal(bag.items['hint-token'], 3);
  assert.equal(bagBadgeCount(bag), 2);
  assert.equal(applyGrantItem(bag, 'nope'), bag);
});

test('use item decrements and removes at zero', () => {
  let bag = applyGrantItem(freshBag(), 'streak-shield');
  bag = applyUseItem(bag, 'streak-shield')!;
  assert.equal(bag.items['streak-shield'], undefined);
  assert.equal(applyUseItem(bag, 'streak-shield'), null);
});

test('buy skin checks coins and ownership', () => {
  const bag = freshBag();
  assert.equal(applyBuySkin(bag, 'disc-ruby', 100), null);
  const res = applyBuySkin(bag, 'disc-ruby', 500)!;
  assert.equal(res.cost, 300);
  assert.ok(res.next.ownedSkins.includes('disc-ruby'));
  assert.equal(applyBuySkin(res.next, 'disc-ruby', 500), null);
  assert.equal(applyBuySkin(bag, 'disc-jade', 9999), null); // xp skin not buyable
});

test('xp and achievement skins unlock by condition', () => {
  const bag = freshBag();
  const jade = SKIN_CATALOG.find((s) => s.id === 'disc-jade')!;
  const royal = SKIN_CATALOG.find((s) => s.id === 'disc-royal')!;
  assert.equal(isSkinOwned(bag, jade, 100, []), false);
  assert.equal(isSkinOwned(bag, jade, 1300, []), true);
  assert.equal(isSkinOwned(bag, royal, 9999, []), false);
  assert.equal(isSkinOwned(bag, royal, 0, ['wins-10']), true);
});

test('equip swaps slot and grant skin is idempotent', () => {
  let bag = applyGrantSkin(freshBag(), 'aura-golden');
  assert.equal(applyGrantSkin(bag, 'aura-golden'), bag);
  bag = applyEquipSkin(bag, 'aura-golden');
  assert.equal(bag.equipped.aura, 'aura-golden');
  assert.equal(bag.equipped.disc, 'disc-classic');
});

test('normalize drops unknown ids and keeps defaults', () => {
  const bag = normalizeBag({
    ownedSkins: ['disc-ruby', 'bogus'],
    equipped: { disc: 'disc-ruby', board: 'nope' },
    items: { 'hint-token': 2, bogus: 5, 'coin-pack': 0 },
    unseen: ['item:hint-token'],
  });
  assert.ok(bag.ownedSkins.includes('disc-ruby'));
  assert.ok(bag.ownedSkins.includes('disc-classic'));
  assert.equal(bag.equipped.disc, 'disc-ruby');
  assert.equal(bag.equipped.board, 'board-lacquer');
  assert.deepEqual(bag.items, { 'hint-token': 2 });
  assert.equal(bagBadgeCount(bag), 1);
});
