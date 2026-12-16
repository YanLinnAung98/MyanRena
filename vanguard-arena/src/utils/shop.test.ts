import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshBag, normalizeBag, applyEquipCharacter } from './bag.ts';
import { applyBuy, dailyDeal, priceFor, shopCatalog } from './shop.ts';
import { idleGreetPose, poseForMotion, rpsPose } from './poses.ts';

const DATE = '2026-12-16';

test('shop catalog has 6 characters with tiered prices, items and coin skins', () => {
  const cat = shopCatalog();
  const chars = cat.filter((e) => e.kind === 'character');
  assert.equal(chars.length, 6);
  assert.deepEqual(chars.map((c) => c.basePrice), [0, 300, 600, 1000, 1500, 2500]);
  assert.ok(cat.some((e) => e.kind === 'item' && e.id === 'hint-token'));
  assert.ok(cat.some((e) => e.kind === 'item' && e.id === 'streak-shield'));
  assert.ok(cat.some((e) => e.kind === 'item' && e.id === 'xp-boost'));
  assert.ok(!cat.some((e) => e.id === 'coin-pack'));
  assert.ok(cat.some((e) => e.kind === 'skin'));
});

test('buy character: deducts cost, owns and auto-equips', () => {
  const bag = freshBag();
  const price = priceFor('character', 'acheik-girl', DATE);
  const res = applyBuy(bag, 'character', 'acheik-girl', 5000, DATE);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.cost, price);
    assert.ok(res.next.ownedCharacters.includes('acheik-girl'));
    assert.equal(res.next.equippedCharacter, 'acheik-girl');
  }
});

test('buy character: insufficient coins rejected, bag unchanged', () => {
  const bag = freshBag();
  const res = applyBuy(bag, 'character', 'royal-prince', 100, DATE);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error, 'insufficient');
  assert.ok(!bag.ownedCharacters.includes('royal-prince'));
});

test('buy owned character rejected; equip requires ownership', () => {
  const bag = freshBag();
  const res = applyBuy(bag, 'character', 'taikpon-boy', 5000, DATE);
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.error, 'owned');
  assert.equal(applyEquipCharacter(bag, 'shan-girl').equippedCharacter, 'taikpon-boy');
  const owned = { ...bag, ownedCharacters: [...bag.ownedCharacters, 'shan-girl'] };
  assert.equal(applyEquipCharacter(owned, 'shan-girl').equippedCharacter, 'shan-girl');
});

test('buy item and skin grant into bag; unknown rejected', () => {
  const bag = freshBag();
  const item = applyBuy(bag, 'item', 'hint-token', 5000, DATE);
  assert.equal(item.ok, true);
  if (item.ok) assert.equal(item.next.items['hint-token'], 1);
  const skin = applyBuy(bag, 'skin', 'disc-ruby', 5000, DATE);
  assert.equal(skin.ok, true);
  if (skin.ok) assert.ok(skin.next.ownedSkins.includes('disc-ruby'));
  assert.equal(applyBuy(bag, 'item', 'nope', 5000, DATE).ok, false);
});

test('daily deal rotates by date and discounts 30%', () => {
  const a = dailyDeal('2026-12-16');
  assert.equal(a.discountPct, 30);
  assert.ok(a.dealPrice < a.basePrice);
  assert.equal(priceFor(a.kind, a.id, '2026-12-16'), a.dealPrice);
  const deals = new Set(
    Array.from({ length: 14 }, (_, i) => {
      const d = dailyDeal(`2026-12-${String(i + 1).padStart(2, '0')}`);
      return `${d.kind}:${d.id}`;
    }),
  );
  assert.ok(deals.size > 3, 'deal should rotate across days');
});

test('normalizeBag keeps characters and drops invalid equipped', () => {
  const bag = normalizeBag({
    ownedCharacters: ['acheik-girl', 'bogus'],
    equippedCharacter: 'royal-prince',
  });
  assert.ok(bag.ownedCharacters.includes('taikpon-boy'));
  assert.ok(bag.ownedCharacters.includes('acheik-girl'));
  assert.equal(bag.equippedCharacter, 'taikpon-boy');
  const bag2 = normalizeBag({ ownedCharacters: ['shan-girl'], equippedCharacter: 'shan-girl' });
  assert.equal(bag2.equippedCharacter, 'shan-girl');
});

test('pose mapping: bot states switch actual poses', () => {
  assert.equal(poseForMotion('phothar', 'c4-thinking'), 'think');
  assert.equal(poseForMotion('phothar', 'c4-placing'), 'place');
  assert.equal(poseForMotion('phothar', 'c4-win'), 'celebrate');
  assert.equal(poseForMotion('phothar', 'c4-lose'), 'sad');
  assert.equal(poseForMotion('maputu', 'ttt-thinking'), 'think');
  assert.equal(poseForMotion('maputu', 'ttt-placing'), 'place');
  assert.equal(poseForMotion('owl', 'owl-teach'), 'teach');
  assert.equal(poseForMotion('owl', 'owl-thinking'), 'think');
  assert.equal(poseForMotion('owl', 'owl-correct'), 'celebrate');
  assert.equal(poseForMotion('owl', 'owl-wrong'), 'stern');
  assert.equal(poseForMotion('memory-girl', 'memory-celebrate'), 'celebrate');
  assert.equal(poseForMotion('memory-girl', 'memory-encourage'), 'pump-up');
  assert.equal(idleGreetPose('phothar'), 'wave');
  assert.equal(idleGreetPose('owl'), 'teach');
});

test('rps poses: pump alternates, reveal shows hand then result', () => {
  assert.equal(rpsPose('boy', 'pumping', null, null, 0), 'pump-up');
  assert.equal(rpsPose('boy', 'pumping', null, null, 1), 'pump-down');
  assert.equal(rpsPose('boy', 'reveal', 'paper', 'win', 0, 'hand'), 'paper');
  assert.equal(rpsPose('girl', 'reveal', 'scissors', 'lose', 0, 'hand'), 'scissors');
  assert.equal(rpsPose('boy', 'reveal', 'rock', 'win', 0, 'result'), 'celebrate');
  assert.equal(rpsPose('girl', 'reveal', 'rock', 'lose', 0, 'result'), 'sad');
  assert.equal(rpsPose('boy', 'reveal', 'scissors', 'draw', 0, 'result'), 'rock');
});
