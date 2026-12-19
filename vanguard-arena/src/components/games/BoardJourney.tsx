import React from 'react';
import '../../styles/boardJourney.css';
import {
  BOARD_ZONES, TILE_LABEL_MY, boardTiles, newBoardPlayer, movePath, tileEffect,
  applyBump, badgeCount, missingBadge, BADGE_TILE, SHOP_ITEMS,
  type BoardPlayer, type BadgeId,
} from '../../games/boardJourney.ts';
import { loadBag, playerCharacter } from '../../utils/bag.ts';
import { playerCharacterImage } from '../CharacterSprites.tsx';
import { soundEngine } from '../../utils/sound.ts';
import boardPaintedImg from '../../assets/images/board-integrated.svg';

/* အရီနာချန်ပီယံ ခရီးစဉ် (Arena Champion Journey) — full game, vd20-board.
   Yan approved wide-S integrated painted board 2026-12-19: "လုပ်လိုက်တော့
   professional international AAA game ဖြစ်အောင် အကောင်းဆုံးလုပ်".
   Solo vs 3 bots on the painted stepping-stone village: dice, hop movement
   with camera follow, badges via mini-challenges, shortcuts, hazards, shop,
   bump, exact-finish bounce-back, win ceremony + rewards. MY/EN. */

const MARKER = 'vd20-board';
const BADGE_ICONS = ['♟️', '✋', '🦉'];
const BADGE_NAMES: Record<BadgeId, { my: string; en: string; icon: string }> = {
  strategy: { my: 'ဗျူဟာတံဆိပ်', en: 'Strategy Badge', icon: '♟️' },
  quick: { my: 'လက်မြန်တံဆိပ်', en: 'Quick-Hands Badge', icon: '✋' },
  wisdom: { my: 'ဉာဏ်ရည်တံဆိပ်', en: 'Wisdom Badge', icon: '🦉' },
};
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
};
/* Traced centres of the painted stones (wide-S scene, per-1000 coords). */
const STONE_CENTERS: [number, number][] = [
  [355,990],[408,962],[498,953],[512,918],[558,892],[695,845],[758,822],[818,798],
  [862,768],[887,718],[842,693],[792,673],[733,653],[673,638],[613,623],[543,610],
  [473,598],[403,588],[338,578],[273,568],[213,553],[153,538],[113,518],[88,498],
  [94,460],[118,443],[153,428],[198,413],[253,403],[318,396],[388,390],[458,388],
  [532,402],[602,432],[545,362],[492,358],[438,353],[385,358],[335,372],[390,338],
  [460,332],[530,335],[595,342],[640,330],[685,315],[718,300],[748,285],[743,270],
  [713,258],[683,246],[648,236],[608,228],[568,220],[533,212],[498,204],[463,195],
  [435,182],[442,150],[515,122],[620,88],
];
const WORLD_W = 1024, WORLD_H = 1824;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

interface GP extends BoardPlayer { charId: string; color: string; you: boolean }
type Modal =
  | { kind: 'quiz'; badge?: BadgeId }
  | { kind: 'rps'; badge?: BadgeId }
  | { kind: 'strategy'; badge?: BadgeId }
  | { kind: 'shop' } | { kind: 'pause' } | { kind: 'howto' } | null;

const QUIZ = [
  { qMy: 'မြန်မာနိုင်ငံ၏ မြို့တော်က ဘယ်မြို့လဲ?', qEn: 'What is the capital of Myanmar?',
    optsMy: ['ရန်ကုန်', 'နေပြည်တော်', 'မန္တလေး'], optsEn: ['Yangon', 'Naypyidaw', 'Mandalay'], a: 1 },
  { qMy: 'ဧရာဝတီမြစ် စီးဆင်းရာ ပင်လယ်က?', qEn: 'The Ayeyarwady flows into which sea?',
    optsMy: ['အန္ဒာမန်', 'တောင်တရုတ်', 'အာရေဗျ'], optsEn: ['Andaman Sea', 'South China Sea', 'Arabian Sea'], a: 0 },
  { qMy: 'တန်ဆောင်တိုင်ပွဲ ကျင်းပသည့်လက?', qEn: 'Tazaungdaing festival is in which month?',
    optsMy: ['သီတင်းကျွတ်', 'တန်ဆောင်မုန်း', 'ပြာသို'], optsEn: ['Thadingyut', 'Tazaungmon', 'Pyatho'], a: 1 },
  { qMy: '၇ × 8 = ?', qEn: '7 × 8 = ?', optsMy: ['54', '56', '64'], optsEn: ['54', '56', '64'], a: 1 },
  { qMy: 'မြန်မာ့ အမျိုးသားပန်းက?', qEn: "Myanmar's national flower?",
    optsMy: ['ပိတောက်', 'နှင်းဆီ', 'ကြာ'], optsEn: ['Padauk', 'Rose', 'Lotus'], a: 0 },
  { qMy: 'ရေခဲမှတ် အပူချိန်က?', qEn: 'Water freezes at?',
    optsMy: ['0°C', '10°C', '-10°C'], optsEn: ['0°C', '10°C', '-10°C'], a: 0 },
];

export interface BoardJourneyProps {
  lang?: 'my' | 'en';
  onBack?: () => void;
  onWallet?: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}

export const BoardJourney: React.FC<BoardJourneyProps> = ({ lang = 'my', onBack, onWallet, onNotify }) => {
  const isMy = lang === 'my';
  const L = (my: string, en: string) => (isMy ? my : en);
  const tiles = React.useMemo(boardTiles, []);
  const tileCenter = React.useCallback((n: number) => {
    const c = STONE_CENTERS[Math.min(60, Math.max(1, n)) - 1];
    return { x: c[0] / 1000 * WORLD_W, y: c[1] / 1000 * WORLD_H };
  }, []);
  const ROAD_LINE = React.useMemo(() => STONE_CENTERS
    .map(([x, y]) => `${(x / 1000 * WORLD_W).toFixed(1)},${(y / 1000 * WORLD_H).toFixed(1)}`).join(' '), []);

  const makePlayers = React.useCallback((): GP[] => {
    const equipped = loadBag().equippedCharacter;
    const others = ['acheik-girl', 'shan-girl', 'football-boy', 'thingyan-girl', 'royal-prince', 'taikpon-boy']
      .filter((id) => id !== equipped);
    const colors = ['#f3d27a', '#7fd0ff', '#ff9db1', '#9fe8b1'];
    return [equipped, others[0], others[1], others[2]].map((charId, i) => ({
      ...newBoardPlayer(), charId, color: colors[i], you: i === 0,
    }));
  }, []);

  const G = React.useRef({ players: makePlayers(), turn: 0, sixChain: 0, busy: false, over: false, rewarded: false, round: 1 });
  const [, setTick] = React.useState(0);
  const render = () => setTick((t) => t + 1);
  const [screen, setScreen] = React.useState<'intro' | 'play' | 'win'>('intro');
  const [die, setDie] = React.useState(6);
  const [rolling, setRolling] = React.useState(false);
  const [msg, setMsg] = React.useState('');
  const [banner, setBanner] = React.useState<{ icon: string; text: string; key: number } | null>(null);
  const [modal, setModal] = React.useState<Modal>(null);
  const [muted, setMuted] = React.useState(() => soundEngine.isMuted());
  const [armedReroll, setArmedReroll] = React.useState(false);
  const [particles, setParticles] = React.useState<{ id: number; x: number; d: number; e: string }[]>([]);
  const [animPos, setAnimPos] = React.useState<Record<number, { x: number; y: number }>>({});
  const modalResolve = React.useRef<((v: boolean) => void) | null>(null);
  const shopResolve = React.useRef<(() => void) | null>(null);
  const pausedRef = React.useRef(false);

  const nameOf = (p: GP) => p.you ? L('သင်', 'You')
    : (isMy ? playerCharacter(p.charId).nameMy : playerCharacter(p.charId).nameEn);

  const showBanner = (icon: string, text: string) => {
    setBanner({ icon, text, key: Date.now() });
    window.setTimeout(() => setBanner((b) => (b && Date.now() - b.key > 1800 ? null : b)), 2000);
  };
  const burst = (emojis = ['✨', '🏮', '⭐', '🪙']) => {
    const ps = Array.from({ length: 26 }, (_, i) => ({
      id: Date.now() + i, x: 4 + Math.random() * 92, d: Math.random() * 0.5,
      e: emojis[i % emojis.length],
    }));
    setParticles(ps);
    window.setTimeout(() => setParticles([]), 2600);
  };

  /* ---------- camera ---------- */
  const WORLD_SCALE = 2.6;
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const [view, setView] = React.useState({ w: 0, h: 0 });
  const boardW = view.w * WORLD_SCALE, boardH = boardW * WORLD_H / WORLD_W;
  const fitS = view.w ? Math.min(view.w / boardW, view.h / boardH) : 1;
  const clampCam = React.useCallback((c: { s: number; x: number; y: number }) => {
    const s2 = Math.min(2.2, Math.max(fitS, c.s));
    const bw = boardW * s2, bh = boardH * s2;
    const clampAxis = (v: number, size: number, box: number) =>
      size <= box ? (box - size) / 2 : Math.min(0, Math.max(box - size, v));
    return { s: s2, x: clampAxis(c.x, bw, view.w), y: clampAxis(c.y, bh, view.h) };
  }, [boardW, boardH, fitS, view]);
  const centerOn = React.useCallback((pt: { x: number; y: number }, s: number) =>
    clampCam({ s, x: view.w / 2 - (pt.x / WORLD_W) * boardW * s,
               y: view.h / 2 - (pt.y / WORLD_H) * boardH * s }),
  [clampCam, boardW, boardH, view]);
  const [cam, setCam] = React.useState<{ s: number; x: number; y: number } | null>(null);
  const camRef = React.useRef(cam); camRef.current = cam;
  React.useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const ro = new ResizeObserver(() => setView({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setView({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [screen]);
  React.useEffect(() => {
    if (cam || view.w < 50 || view.h < 50) return;
    setCam(centerOn(tileCenter(4), 1));
  }, [cam, view, centerOn, tileCenter]);
  const camNow = cam || { s: 1, x: 0, y: 0 };
  const followTile = React.useCallback((n: number, s?: number) => {
    setCam((c) => centerOn(tileCenter(n), s ?? Math.max(0.95, c?.s ?? 1)));
  }, [centerOn, tileCenter]);
  const zoomBy = (f: number) => setCam((c) => {
    if (!c) return c;
    const s2 = Math.min(2.2, Math.max(fitS, c.s * f)), k = s2 / c.s;
    return clampCam({ s: s2, x: view.w / 2 - (view.w / 2 - c.x) * k,
                      y: view.h / 2 - (view.h / 2 - c.y) * k });
  });
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const pinch = React.useRef<{ d: number; s: number } | null>(null);
  const camHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      (e.target as Element).setPointerCapture?.(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: camNow.s };
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const prev = pointers.current.get(e.pointerId);
      if (!prev) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2 && pinch.current) {
        const [a, b] = [...pointers.current.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        setCam((c) => c && clampCam({ ...c, s: pinch.current!.s * d / Math.max(1, pinch.current!.d) }));
      } else if (pointers.current.size === 1) {
        setCam((c) => c && clampCam({ ...c, x: c.x + e.clientX - prev.x, y: c.y + e.clientY - prev.y }));
      }
    },
    onPointerUp: (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); pinch.current = null; },
    onPointerCancel: (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); pinch.current = null; },
    onWheel: (e: React.WheelEvent) => zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12),
    onDoubleClick: () => setCam((c) => c && (c.s > fitS * 1.3
      ? centerOn({ x: WORLD_W / 2, y: WORLD_H / 2 }, fitS)
      : centerOn(tileCenter(G.current.players[G.current.turn].tile), 1.1))),
  };

  /* ---------- movement animation ---------- */
  const hopTo = async (idx: number, fromTile: number, toTile: number, ms = 300) => {
    const a = tileCenter(fromTile), b = tileCenter(toTile);
    const t0 = performance.now();
    await new Promise<void>((done) => {
      const frame = (t: number) => {
        const k = Math.min(1, (t - t0) / ms);
        const arc = Math.sin(k * Math.PI) * 44;
        setAnimPos((m) => ({ ...m, [idx]: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - arc } }));
        if (k < 1) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    soundEngine.playTilePlace?.();
    G.current.players[idx].tile = toTile;
    setAnimPos((m) => { const n = { ...m }; delete n[idx]; return n; });
    render();
  };
  const walkPath = async (idx: number, path: number[]) => {
    for (const step of path) {
      followTile(step);
      await hopTo(idx, G.current.players[idx].tile, step, 290);
    }
  };

  /* ---------- mini-challenges / shop (human modal, bot auto) ---------- */
  const askChallenge = (kind: 'quiz' | 'rps' | 'strategy', badge?: BadgeId): Promise<boolean> =>
    new Promise((res) => { modalResolve.current = res; setModal({ kind, badge } as Modal); });
  const finishChallenge = (won: boolean) => {
    setModal(null);
    modalResolve.current?.(won);
    modalResolve.current = null;
  };
  const runChallenge = async (idx: number, badge?: BadgeId): Promise<boolean> => {
    const p = G.current.players[idx];
    const kind = badge === 'wisdom' ? 'quiz' : badge === 'quick' ? 'rps'
      : badge === 'strategy' ? 'strategy'
      : (['quiz', 'rps', 'strategy'] as const)[Math.floor(Math.random() * 3)];
    if (!p.you) {
      showBanner(badge ? BADGE_NAMES[badge].icon : '⚔️',
        L(`${nameOf(p)} စိန်ခေါ်မှု လုပ်နေသည်…`, `${nameOf(p)} attempts the challenge…`));
      await sleep(900);
      return Math.random() < 0.66;
    }
    return askChallenge(kind, badge);
  };
  const runShop = async (idx: number) => {
    const p = G.current.players[idx];
    if (!p.you) {
      if (p.coins >= 35 && p.shields === 0) { p.coins -= 35; p.shields++; }
      else if (p.coins >= 45 && p.tile > 40) { p.coins -= 45; await walkPath(idx, movePath(p.tile, 2)); }
      render(); return;
    }
    await new Promise<void>((res) => { shopResolve.current = res; setModal({ kind: 'shop' }); });
  };
  const buyItem = async (id: string) => {
    const p = G.current.players[0];
    const item = SHOP_ITEMS.find((i) => i.id === id)!;
    if (p.coins < item.price) { soundEngine.playQuizWrong?.(); return; }
    p.coins -= item.price;
    if (id === 'shield') p.shields++;
    if (id === 'reroll') p.rerolls++;
    soundEngine.playCoin?.(); render();
    setModal(null); shopResolve.current?.(); shopResolve.current = null;
    if (id === 'boost') await walkPath(0, movePath(p.tile, 2));
  };
  const closeShop = () => { setModal(null); shopResolve.current?.(); shopResolve.current = null; };

  /* ---------- turn engine ---------- */
  const waitUnpaused = async () => { while (pausedRef.current) await sleep(250); };

  const resolveLanding = async (idx: number): Promise<boolean> => {
    /* returns true if extra turn granted by tile */
    const p = G.current.players[idx];
    for (let hop = 0; hop < 5; hop++) {
      const fx = tileEffect(p.tile);
      if (fx.type === 'none' || fx.type === 'safe') {
        if (fx.type === 'safe') showBanner('⭐', L('လုံခြုံအကွက်!', 'Safe tile!'));
        return false;
      }
      if (fx.type === 'badge') {
        if (p.badges[fx.badge]) { showBanner('🏅', L('ဒီတံဆိပ် ရပြီးသားပါ', 'Badge already earned')); return false; }
        const won = await runChallenge(idx, fx.badge);
        if (won) {
          p.badges[fx.badge] = true; p.coins += 30;
          soundEngine.playWin?.(); burst(['🏅', '✨', '🏮']);
          showBanner(BADGE_NAMES[fx.badge].icon,
            L(`${nameOf(p)} ${BADGE_NAMES[fx.badge].my} ရပြီ! (${badgeCount(p)}/၃)`,
              `${nameOf(p)} earned the ${BADGE_NAMES[fx.badge].en}! (${badgeCount(p)}/3)`));
        } else {
          soundEngine.playQuizWrong?.();
          showBanner('💨', L('တံဆိပ် မရသေးပါ — နောက်တစ်ခါ ပြန်လာပါ', 'No badge yet — come back and retry'));
        }
        render(); return false;
      }
      if (fx.type === 'shortcut') {
        showBanner(fx.via === 'boat' ? '⛵' : '🎈',
          L(fx.via === 'boat' ? 'လှေဖြတ်လမ်း! ရှေ့တိုးသွားပြီ' : 'မီးပုံးပျံ ဖြတ်လမ်း! ပျံသွားပြီ',
            fx.via === 'boat' ? 'Boat shortcut!' : 'Lantern-balloon shortcut!'));
        soundEngine.playNotify?.();
        await sleep(650);
        await hopTo(idx, p.tile, fx.to, 750);
        followTile(p.tile);
        continue;
      }
      if (fx.type === 'hazard') {
        const label = TILE_LABEL_MY[fx.kind] || '';
        if (p.shields > 0) {
          p.shields--;
          showBanner('🛡️', L(`အကာအကွယ်က ${label} ကို ကာလိုက်ပြီ!`, `Shield blocked the ${label}!`));
          soundEngine.playNotify?.(); render(); return false;
        }
        p.coins = Math.max(0, p.coins - fx.coinLoss);
        showBanner(fx.kind === 'hazard-boar' ? '🐗' : fx.kind === 'hazard-monkey' ? '🐒'
          : fx.kind === 'hazard-thief' ? '🥷' : '🌧️',
          L(`${label}! အကွက် ${fx.back} ကွက် နောက်ဆုတ်${fx.coinLoss ? `၊ ဒင်္ဂါး ${fx.coinLoss} ဆုံး` : ''}`,
            `${label}! Back ${fx.back}${fx.coinLoss ? `, -${fx.coinLoss} coins` : ''}`));
        soundEngine.playLose?.(); soundEngine.vibrate?.([30, 40, 30]);
        await sleep(700);
        const backPath = Array.from({ length: fx.back }, (_, i) => Math.max(1, p.tile - i - 1));
        await walkPath(idx, backPath);
        render(); return false;
      }
      if (fx.type === 'coin') {
        p.coins += fx.amount; soundEngine.playCoin?.(); burst(['🪙', '✨']);
        showBanner('🪙', L(`ဒင်္ဂါး +${fx.amount}`, `+${fx.amount} coins`));
        render(); return false;
      }
      if (fx.type === 'villager') {
        showBanner('🙌', L('ရွာသားတွေ အားပေးလို့ နောက်တစ်လှည့်!', 'Villagers cheer — extra turn!'));
        soundEngine.playKidHappy?.(); return true;
      }
      if (fx.type === 'shop') {
        showBanner('🛒', L('ဈေးဆိုင် ရောက်ပြီ', 'Village shop'));
        await sleep(450);
        await runShop(idx);
        return false;
      }
      if (fx.type === 'challenge') {
        const won = await runChallenge(idx);
        if (won) { p.coins += 40; soundEngine.playCoin?.(); burst();
          showBanner('🏆', L('စိန်ခေါ်မှု အောင်မြင်! ဒင်္ဂါး +၄၀', 'Challenge won! +40 coins')); }
        else { soundEngine.playQuizWrong?.();
          showBanner('💨', L('စိန်ခေါ်မှု မအောင်မြင်ပါ', 'Challenge failed')); }
        render(); return false;
      }
      if (fx.type === 'goal') {
        const miss = missingBadge(p);
        if (!miss) return false; // winner handled by caller
        showBanner('🦉', L(`တံဆိပ် မပြည့်သေးပါ! ${BADGE_NAMES[miss].my} ဇုန်ကို ပြန်သွားရမည်`,
          `Badges incomplete! Back to the ${BADGE_NAMES[miss].en} zone`));
        soundEngine.playLose?.();
        await sleep(900);
        await hopTo(idx, p.tile, BADGE_TILE[miss], 900);
        followTile(p.tile);
        continue;
      }
      return false;
    }
    return false;
  };

  const endGame = (winnerIdx: number) => {
    const g = G.current;
    g.over = true; g.players[winnerIdx].finished = true;
    followTile(60, fitS);
    if (!g.rewarded) {
      g.rewarded = true;
      const human = g.players[0];
      const coins = winnerIdx === 0 ? 300 : 60 + badgeCount(human) * 30;
      const xp = winnerIdx === 0 ? 100 : 40;
      onWallet?.(coins, xp);
      onNotify?.(winnerIdx === 0 ? 'success' : 'info',
        L(`အရီနာချန်ပီယံ ခရီးစဉ်: ဒင်္ဂါး +${coins}၊ XP +${xp}`,
          `Arena Champion Journey: +${coins} coins, +${xp} XP`));
    }
    if (winnerIdx === 0) { soundEngine.playWin?.(); burst(['🏆', '🏮', '✨', '🎉']); }
    else soundEngine.playLose?.();
    setScreen('win'); render();
  };

  const doTurn = async () => {
    const g = G.current;
    if (g.busy || g.over) return;
    g.busy = true; render();
    const idx = g.turn;
    const p = g.players[idx];
    followTile(p.tile);
    setMsg(L(`${nameOf(p)} အလှည့်…`, `${nameOf(p)}'s turn…`));
    await sleep(p.you ? 150 : 850);
    await waitUnpaused();
    /* dice roll — 3D-feel tumble with cycling faces */
    setRolling(true);
    soundEngine.playRpsShake?.();
    let value = 1 + Math.floor(Math.random() * 6);
    if (p.you && armedReroll && p.rerolls > 0) {
      p.rerolls--; setArmedReroll(false);
      value = Math.max(value, 1 + Math.floor(Math.random() * 6));
    }
    for (let i = 0; i < 9; i++) { setDie(1 + Math.floor(Math.random() * 6)); await sleep(70); }
    setDie(value); setRolling(false);
    soundEngine.vibrate?.(25);
    setMsg(L(`${nameOf(p)} အံစာ ${value} ကျပြီ${value === 6 ? ' — နောက်တစ်လှည့် အပို!' : ''}`,
      `${nameOf(p)} rolled ${value}${value === 6 ? ' — extra turn!' : ''}`));
    await sleep(420);
    await walkPath(idx, movePath(p.tile, value));
    const extraByTile = await resolveLanding(idx);
    /* bump opponents on the same tile */
    const bumped = applyBump(g.players, idx);
    if (bumped.length) {
      showBanner('💥', L(`${bumped.map((i) => nameOf(g.players[i])).join(', ')} နောက်ဆုတ် ၃ ကွက်!`,
        `${bumped.map((i) => nameOf(g.players[i])).join(', ')} bumped back 3!`));
      soundEngine.vibrate?.([20, 30, 20]);
      await sleep(650); render();
    }
    if (p.tile === 60 && !missingBadge(p)) { g.busy = false; endGame(idx); return; }
    const extraBySix = value === 6 && g.sixChain < 2;
    g.sixChain = value === 6 ? g.sixChain + 1 : 0;
    if (!(extraBySix || extraByTile)) {
      g.turn = (g.turn + 1) % 4;
      g.sixChain = 0;
      if (g.turn === 0) g.round++;
    }
    g.busy = false; render();
  };
  const doTurnRef = React.useRef(doTurn); doTurnRef.current = doTurn;

  /* bot driver */
  React.useEffect(() => {
    if (screen !== 'play') return;
    const g = G.current;
    if (g.over || g.busy || modal) return;
    if (g.turn !== 0) {
      const t = window.setTimeout(() => { void doTurnRef.current(); }, 650);
      return () => window.clearTimeout(t);
    }
  });

  const startGame = () => {
    G.current = { players: makePlayers(), turn: 0, sixChain: 0, busy: false, over: false, rewarded: false, round: 1 };
    setScreen('play'); setDie(6); setArmedReroll(false);
    setMsg(L('ဇီးကွက်ကြီး: “တံဆိပ် ၃ ခု စုပြီး ရွှေဖလားဆီ သွားကြစို့!” အံစာလှိမ့်ပါ။',
      'Wise Owl: “Collect 3 badges and reach the golden trophy!” Roll the dice.'));
    setCam(null);
    soundEngine.playNotify?.(); render();
  };

  const g = G.current;
  const players = g.players;
  const byTile = new Map<number, number[]>();
  players.forEach((p, i) => byTile.set(p.tile, [...(byTile.get(p.tile) || []), i]));
  const humanTurn = screen === 'play' && g.turn === 0 && !g.busy && !modal;

  const actors = players.map((p, i) => {
    const c = animPos[i] || tileCenter(p.tile);
    const group = byTile.get(p.tile) || [i];
    const gi = group.indexOf(i);
    const off = animPos[i] || group.length <= 1 ? { x: 0, y: 0 }
      : [{ x: -27, y: -20 }, { x: 27, y: -20 }, { x: -27, y: 14 }, { x: 27, y: 14 }][gi % 4];
    const depthScale = 0.78 + (c.y / WORLD_H) * 0.34;
    const h = (group.length > 1 && !animPos[i] ? 96 : 122) * depthScale;
    const bx = c.x + off.x, by = c.y + off.y + 6;
    return {
      y: by,
      node: (
        <g key={p.charId}>
          <ellipse cx={bx + 3} cy={by + 2} rx={h * 0.3} ry={h * 0.11} fill="rgba(74,44,14,.42)" />
          <ellipse cx={bx} cy={by} rx={h * 0.27} ry={h * 0.1} fill="none" stroke={p.color}
            strokeWidth={g.turn === i && screen === 'play' ? 5 : 3} opacity=".9" />
          <image href={playerCharacterImage(p.charId)} x={bx - h * 0.41} y={by - h}
            width={h * 0.82} height={h} preserveAspectRatio="xMidYMax meet"
            style={{ filter: 'sepia(.16) saturate(1.06) brightness(1.02) drop-shadow(2px 3px 3px rgba(74,44,14,.45))' }} />
          {p.you && <text x={bx} y={by - h - 6} textAnchor="middle" fontSize="24" fontWeight="700" fill="#fff3cf"
            stroke="rgba(60,35,5,.85)" strokeWidth="5" paintOrder="stroke">▼ {L('သင်', 'You')}</text>}
          {p.shields > 0 && <text x={bx + h * 0.34} y={by - h * 0.72} fontSize="26">🛡️</text>}
        </g>
      ),
    };
  }).sort((a, b) => a.y - b.y);

  const winner = players.findIndex((p) => p.finished);

  return (
    <div className="bj-root" lang={isMy ? 'my' : 'en'} data-board-marker={MARKER}>
      <div className="bj-stars" aria-hidden="true" />
      {particles.length > 0 && (
        <div className="bj-particles" aria-hidden="true">
          {particles.map((p) => (
            <span key={p.id} style={{ left: `${p.x}%`, animationDelay: `${p.d}s` }}>{p.e}</span>
          ))}
        </div>
      )}

      {screen === 'intro' ? (
        <div className="bj-intro">
          <img className="bj-intro-bg" src={boardPaintedImg} alt="" draggable={false} />
          <div className="bj-intro-shade" />
          <div className="bj-intro-card">
            <div className="bj-intro-owl">🦉</div>
            <h1>{L('အရီနာချန်ပီယံ ခရီးစဉ်', 'Arena Champion Journey')}</h1>
            <p>{L('မီးပုံးရွာ တစ်နှစ်တစ်ခါ ချန်ပီယံပြိုင်ပွဲ! အံစာခေါက်၊ ကျောက်တုံးလမ်းအတိုင်း ခရီးသွား၊ တံဆိပ် ၃ ခု စုဆောင်းပြီး အရီနာစင်က ရွှေဖလားကို ယူပါ။ Bot ၃ ယောက်နဲ့ ပြိုင်ရမည်။',
              'The lantern village’s annual champion race! Roll the dice, travel the stepping-stone road, collect 3 badges and claim the golden trophy — against 3 bots.')}</p>
            <div className="bj-intro-rules">
              <span>🎲 {L('၆ ကျရင် နောက်တစ်လှည့်', 'Roll 6 = extra turn')}</span>
              <span>♟️✋🦉 {L('တံဆိပ် ၃ ခု မပြည့်ဘဲ မနိုင်ပါ', 'All 3 badges required')}</span>
              <span>🏆 {L('ပန်းတိုင် အတိအကျ ဝင်ရမည်', 'Exact roll to finish')}</span>
              <span>⛵🎈 {L('ဖြတ်လမ်းများ', 'Shortcuts')} · 🐗🐒🥷🌧️ {L('အနှောင့်အယှက်များ', 'Hazards')}</span>
            </div>
            <div className="bj-intro-players">
              {players.map((p) => (
                <span key={p.charId} style={{ borderColor: p.color }}>
                  <img src={playerCharacterImage(p.charId)} alt="" draggable={false} />
                  {nameOf(p)}
                </span>
              ))}
            </div>
            <button type="button" className="bj-big-btn" onClick={startGame}>
              🏮 {L('ပြိုင်ပွဲ စမည်', 'Start the Race')}
            </button>
            {onBack && (
              <button type="button" className="bj-ghost-btn" onClick={onBack}>
                ← {L('ဂိမ်းခန်းသို့', 'Back to Arcade')}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <header className="bj-head">
            {onBack && (
              <button type="button" className="bj-icon-btn" aria-label={L('ထွက်မည်', 'Exit')}
                onClick={() => { pausedRef.current = true; setModal({ kind: 'pause' }); }}>⏸</button>
            )}
            <div className="bj-title">
              <h1>🏮 {L('အရီနာချန်ပီယံ ခရီးစဉ်', 'Arena Champion Journey')}</h1>
              <p>{L(`အလှည့် ${g.round} · တံဆိပ် ၃ ခု စုဆောင်းပါ`, `Round ${g.round} · Collect 3 badges`)}</p>
            </div>
            <button type="button" className="bj-icon-btn" aria-label={L('အသံ', 'Sound')}
              onClick={() => { const m = !muted; setMuted(m); soundEngine.setMuted(m); }}>
              {muted ? '🔇' : '🔊'}
            </button>
            <div className="bj-turn">{L('အလှည့်', 'Turn')}: {nameOf(players[g.turn])}</div>
          </header>

          <section className="bj-players" aria-label={L('ကစားသူများ', 'Players')}>
            {players.map((p, i) => (
              <div key={p.charId} className={`bj-player${g.turn === i ? ' is-turn' : ''}`}>
                <div className="bj-player-top">
                  <img src={playerCharacterImage(p.charId)} alt="" draggable={false} />
                  <span className="bj-coins">🪙 {p.coins}</span>
                </div>
                <div className="bj-player-name" style={{ color: p.color }}>
                  {nameOf(p)} · {L('အကွက်', 'Tile')} {p.tile}
                </div>
                <div className="bj-player-meta">
                  {(['strategy', 'quick', 'wisdom'] as BadgeId[]).map((b, bi) => (
                    <span key={b} className={`bj-badge${p.badges[b] ? '' : ' off'}`}>{BADGE_ICONS[bi]}</span>
                  ))}
                  {p.shields > 0 && <span>🛡️{p.shields}</span>}
                  {p.rerolls > 0 && <span>🎲{p.rerolls}</span>}
                </div>
              </div>
            ))}
          </section>

          <div className="bj-board-wrap bj-iso-wrap" ref={wrapRef} {...camHandlers}>
            <div className="bj-cam" style={{ width: boardW, height: boardH,
              transform: `translate(${camNow.x}px, ${camNow.y}px) scale(${camNow.s})`,
              transition: g.busy ? 'transform .35s ease-out' : 'none' }}>
              <svg className="bj-iso" viewBox={`0 0 ${WORLD_W} ${WORLD_H}`} preserveAspectRatio="xMidYMid meet"
                role="img" aria-label={L('အကွက် ၆၀ board', '60-tile board')}>
                <image href={boardPaintedImg} x="0" y="0" width={WORLD_W} height={WORLD_H} />
                <defs>
                  <radialGradient id="bj-badge-glow">
                    <stop offset="0" stopColor="#ffe9a8" stopOpacity=".75" />
                    <stop offset=".55" stopColor="#f3d27a" stopOpacity=".32" />
                    <stop offset="1" stopColor="#f3d27a" stopOpacity="0" />
                  </radialGradient>
                </defs>
                {tiles.map((t) => {
                  const c = tileCenter(t.n);
                  const isBadge = t.kind.startsWith('badge');
                  const isTarget = players[g.turn].tile === t.n;
                  return (
                    <g key={t.n} pointerEvents="none">
                      <title>{t.n} · {TILE_LABEL_MY[t.kind] || t.zone.nameMy}</title>
                      {(isBadge || t.kind === 'goal') && <>
                        <ellipse cx={c.x} cy={c.y} rx="52" ry="27" fill="url(#bj-badge-glow)" />
                        <ellipse cx={c.x} cy={c.y} rx="40" ry="20" fill="none"
                          stroke="rgba(146,102,20,.55)" strokeWidth="3" />
                        <ellipse cx={c.x} cy={c.y - 1.5} rx="40" ry="20" fill="none"
                          stroke="rgba(255,226,150,.5)" strokeWidth="1.6" />
                      </>}
                      {isTarget && screen === 'play' && (
                        <ellipse cx={c.x} cy={c.y} rx="46" ry="23" fill="none"
                          stroke={players[g.turn].color} strokeWidth="4" opacity=".85">
                          <animate attributeName="opacity" values=".85;.3;.85" dur="1.1s" repeatCount="indefinite" />
                        </ellipse>
                      )}
                      <text x={c.x} y={c.y + 10.5} textAnchor="middle" fontSize="24" fontWeight="800"
                        fill="rgba(255,240,210,.5)">{t.n}</text>
                      <text x={c.x} y={c.y + 9} textAnchor="middle" fontSize="24" fontWeight="800"
                        fill="rgba(74,48,20,.78)">{t.n}</text>
                    </g>
                  );
                })}
                {actors.map((a, i) => <React.Fragment key={i}>{a.node}</React.Fragment>)}
              </svg>
            </div>
            {banner && (
              <div key={banner.key} className="bj-banner" role="status">
                <span>{banner.icon}</span> {banner.text}
              </div>
            )}
            <div className="bj-minimap" aria-label="Minimap" onPointerDown={(e) => e.stopPropagation()}>
              <svg viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}>
                <image href={boardPaintedImg} width={WORLD_W} height={WORLD_H} />
                <polyline points={ROAD_LINE} fill="none" stroke="#f3d27a" strokeWidth={13}
                  strokeLinecap="round" strokeLinejoin="round" opacity=".85" />
                {players.map((p) => { const c = tileCenter(p.tile); return (
                  <circle key={p.charId} cx={c.x} cy={c.y} r={17} fill={p.color}
                    stroke="#141b30" strokeWidth={5} />); })}
                <rect x={(-camNow.x / (boardW * camNow.s)) * WORLD_W}
                  y={(-camNow.y / (boardH * camNow.s)) * WORLD_H}
                  width={(view.w / (boardW * camNow.s)) * WORLD_W}
                  height={(view.h / (boardH * camNow.s)) * WORLD_H}
                  fill="rgba(255,255,255,.14)" stroke="#fff" strokeWidth={6} />
              </svg>
            </div>
            <div className="bj-zoom" aria-label="Zoom">
              <button type="button" onClick={() => zoomBy(1.35)} aria-label="Zoom in">＋</button>
              <button type="button" onClick={() => zoomBy(1 / 1.35)} aria-label="Zoom out">－</button>
              <button type="button" onClick={() => followTile(players[g.turn].tile, 1.1)}
                aria-label="Follow current player" title={L('လက်ရှိကစားသူဆီ', 'Follow player')}>🎯</button>
              <button type="button" onClick={() => setCam(centerOn({ x: WORLD_W / 2, y: WORLD_H / 2 }, fitS))}
                aria-label="Overview" title={L('တစ်ခုလုံးမြင်', 'Overview')}>🗺</button>
              <span>{Math.round(camNow.s / fitS * 100)}%</span>
            </div>
          </div>

          <nav className="bj-legend" aria-label={L('ဇုန်များ', 'Zones')}>
            {BOARD_ZONES.map((z, i) => (
              <span key={z.id}><b>{i + 1}</b> {z.icon} {isMy ? z.nameMy : z.nameEn}</span>
            ))}
          </nav>

          <footer className="bj-bottom">
            <div className="bj-msg">{msg}</div>
            {players[0].rerolls > 0 && humanTurn && (
              <button type="button" className={`bj-reroll${armedReroll ? ' armed' : ''}`}
                onClick={() => setArmedReroll((a) => !a)}>
                🎲×2 {armedReroll ? '✓' : ''}
              </button>
            )}
            <button type="button" className="bj-dice-btn" disabled={!humanTurn}
              onClick={() => { void doTurnRef.current(); }}
              aria-label={L('အံစာလှိမ့်ရန်', 'Roll dice')}>
              <span className={`bj-die${rolling ? ' rolling' : ''}`}>
                {PIPS[die].map(([x, y], i) => (
                  <span key={i} className="bj-pip" style={{ left: `${x}%`, top: `${y}%` }} />
                ))}
              </span>
              {humanTurn ? L('အံစာလှိမ့်', 'Roll') : L('စောင့်ပါ…', 'Wait…')}
            </button>
          </footer>
        </>
      )}

      {screen === 'win' && winner >= 0 && (
        <div className="bj-overlay">
          <div className="bj-card bj-win-card">
            <div className="bj-trophy">🏆</div>
            <img className="bj-win-char" src={playerCharacterImage(players[winner].charId)} alt="" draggable={false} />
            <h2>{winner === 0
              ? L('ချန်ပီယံ ဖြစ်ပြီ! 🎉', 'You are the Champion! 🎉')
              : L(`${nameOf(players[winner])} ချန်ပီယံ ဖြစ်သွားပြီ`, `${nameOf(players[winner])} is the Champion`)}</h2>
            <p>{L(`အလှည့် ${g.round} အတွင်း တံဆိပ် ၃ ခုလုံး စုပြီး ရွှေဖလား ရယူသွားသည်။`,
              `Collected all 3 badges and claimed the trophy in ${g.round} rounds.`)}</p>
            <div className="bj-standings">
              {[...players].sort((a, b) => (b.finished ? 1 : 0) - (a.finished ? 1 : 0)
                || badgeCount(b) - badgeCount(a) || b.tile - a.tile).map((p, i) => (
                <div key={p.charId}>
                  <span>{['🥇', '🥈', '🥉', '4️⃣'][i]}</span>
                  <img src={playerCharacterImage(p.charId)} alt="" draggable={false} />
                  <b style={{ color: p.color }}>{nameOf(p)}</b>
                  <span>{L('အကွက်', 'Tile')} {p.tile} · 🏅{badgeCount(p)}/3 · 🪙{p.coins}</span>
                </div>
              ))}
            </div>
            <button type="button" className="bj-big-btn" onClick={startGame}>
              🔁 {L('ထပ်ကစားမည်', 'Rematch')}
            </button>
            {onBack && (
              <button type="button" className="bj-ghost-btn" onClick={onBack}>
                ← {L('ဂိမ်းခန်းသို့', 'Back to Arcade')}
              </button>
            )}
          </div>
        </div>
      )}

      {modal?.kind === 'pause' && (
        <div className="bj-overlay">
          <div className="bj-card">
            <h2>⏸ {L('ခဏရပ်ထားသည်', 'Paused')}</h2>
            <button type="button" className="bj-big-btn"
              onClick={() => { pausedRef.current = false; setModal(null); }}>
              ▶ {L('ဆက်ကစားမည်', 'Resume')}
            </button>
            <button type="button" className="bj-ghost-btn"
              onClick={() => setModal({ kind: 'howto' })}>❓ {L('ကစားနည်း', 'How to play')}</button>
            <button type="button" className="bj-ghost-btn"
              onClick={() => { pausedRef.current = false; setModal(null); startGame(); }}>
              🔁 {L('အသစ်ပြန်စမည်', 'Restart')}
            </button>
            {onBack && (
              <button type="button" className="bj-ghost-btn" onClick={onBack}>
                ← {L('ထွက်မည်', 'Quit to Arcade')}
              </button>
            )}
          </div>
        </div>
      )}

      {modal?.kind === 'howto' && (
        <div className="bj-overlay">
          <div className="bj-card bj-howto">
            <h2>❓ {L('ကစားနည်း', 'How to play')}</h2>
            <ul>
              <li>🎲 {L('အံစာခေါက်ပြီး အကွက်ရွှေ့ပါ။ ၆ ကျရင် နောက်တစ်လှည့် (အများဆုံး ၂ ကြိမ်ဆက်)။',
                'Roll and move. Rolling 6 grants an extra turn (max 2 in a row).')}</li>
              <li>♟️✋🦉 {L('တံဆိပ်အကွက်မှာ စိန်ခေါ်မှု အောင်မြင်မှ တံဆိပ်ရမည်။ ၃ ခုလုံး မပြည့်ဘဲ ပန်းတိုင် မဝင်နိုင်ပါ။',
                'Win the mini-challenge on badge tiles. All 3 badges are required to finish.')}</li>
              <li>🏆 {L('အကွက် ၆၀ ကို အတိအကျ ဝင်ရမည် — ပိုသွားရင် နောက်ပြန်ရေတွက်သည်။',
                'Land exactly on tile 60 — overshoot bounces back.')}</li>
              <li>⛵🎈 {L('ဖြတ်လမ်းများ ရှေ့တိုးပေးသည်။', 'Shortcuts jump you forward.')}
                {' '}🐗🐒🥷🌧️ {L('အနှောင့်အယှက်များ နောက်ဆုတ်စေသည်။', 'Hazards push you back.')}</li>
              <li>💥 {L('သူများရှိတဲ့ အကွက်ရောက်ရင် သူတို့ ၃ ကွက် နောက်ဆုတ်သည် (လုံခြုံအကွက်မှလွဲ)။',
                'Landing on opponents bumps them back 3 (except safe tiles).')}</li>
              <li>🛒 {L('ဆိုင်မှာ အကာအကွယ်၊ အံစာနှစ်ခါခေါက်၊ ခြေလှမ်း+၂ ဝယ်နိုင်သည်။',
                'Buy shields, re-rolls and step boosts at shops.')}</li>
              <li>🖐 {L('လက်နဲ့ ရွှေ့ကြည့်၊ pinch zoom ချဲ့ကြည့်နိုင်သည်။',
                'Drag to pan, pinch to zoom.')}</li>
            </ul>
            <button type="button" className="bj-big-btn"
              onClick={() => { pausedRef.current = false; setModal(null); }}>
              {L('နားလည်ပြီ', 'Got it')}
            </button>
          </div>
        </div>
      )}

      {modal?.kind === 'shop' && (
        <div className="bj-overlay">
          <div className="bj-card">
            <h2>🛒 {L('ရွာဈေးဆိုင်', 'Village Shop')} · 🪙 {players[0].coins}</h2>
            {SHOP_ITEMS.map((item) => (
              <button key={item.id} type="button" className="bj-shop-item"
                disabled={players[0].coins < item.price}
                onClick={() => { void buyItem(item.id); }}>
                <span className="bj-shop-icon">{item.icon}</span>
                <span className="bj-shop-text">
                  <b>{isMy ? item.nameMy : item.nameEn}</b>
                  <small>{isMy ? item.descMy : item.descEn}</small>
                </span>
                <span className="bj-shop-price">🪙 {item.price}</span>
              </button>
            ))}
            <button type="button" className="bj-ghost-btn" onClick={closeShop}>
              {L('မဝယ်ဘဲ ဆက်သွားမည်', 'Skip shop')}
            </button>
          </div>
        </div>
      )}

      {(modal?.kind === 'quiz' || modal?.kind === 'rps' || modal?.kind === 'strategy') && (
        <ChallengeModal key={`${modal.kind}-${Date.now()}`} kind={modal.kind} badge={modal.badge}
          isMy={isMy} onDone={finishChallenge} />
      )}
    </div>
  );
};

/* ---------- mini-challenge modal: owl quiz / RPS / strategy ---------- */
const ChallengeModal: React.FC<{
  kind: 'quiz' | 'rps' | 'strategy'; badge?: BadgeId; isMy: boolean;
  onDone: (won: boolean) => void;
}> = ({ kind, badge, isMy, onDone }) => {
  const L = (my: string, en: string) => (isMy ? my : en);
  const [quiz] = React.useState(() => QUIZ[Math.floor(Math.random() * QUIZ.length)]);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [rpsResult, setRpsResult] = React.useState<string>('');
  const title = badge
    ? `${BADGE_NAMES[badge].icon} ${isMy ? BADGE_NAMES[badge].my : BADGE_NAMES[badge].en}`
    : L('⚔️ စိန်ခေါ်မှု', '⚔️ Challenge');
  const done = (won: boolean, delay = 950) => {
    if (won) soundEngine.playQuizCorrect?.(); else soundEngine.playQuizWrong?.();
    window.setTimeout(() => onDone(won), delay);
  };

  if (kind === 'quiz') {
    return (
      <div className="bj-overlay"><div className="bj-card">
        <h2>{title}</h2>
        <div className="bj-chal-owl">🦉</div>
        <p className="bj-chal-q">{isMy ? quiz.qMy : quiz.qEn}</p>
        {(isMy ? quiz.optsMy : quiz.optsEn).map((opt, i) => (
          <button key={i} type="button" disabled={picked !== null}
            className={`bj-opt${picked === i ? (i === quiz.a ? ' right' : ' wrong') : ''}${picked !== null && i === quiz.a ? ' right' : ''}`}
            onClick={() => { setPicked(i); done(i === quiz.a, 1100); }}>
            {opt}
          </button>
        ))}
      </div></div>
    );
  }
  if (kind === 'rps') {
    const hands = [
      { id: 0, icon: '✊', my: 'ကျောက်တုံး', en: 'Rock' },
      { id: 1, icon: '✋', my: 'စက္ကူ', en: 'Paper' },
      { id: 2, icon: '✌️', my: 'ကတ်ကြေး', en: 'Scissors' },
    ];
    const play = (id: number) => {
      if (picked !== null) return;
      const bot = Math.floor(Math.random() * 3);
      setPicked(id);
      soundEngine.playRpsShake?.();
      const won = (id - bot + 3) % 3 === 1;
      const draw = id === bot;
      setRpsResult(`${hands[id].icon} ${L('နှင့်', 'vs')} ${hands[bot].icon} — ${
        draw ? L('သရေ! တစ်ခါ ထပ်ကြိုးစားပါ', 'Draw — try again!')
        : won ? L('နိုင်ပြီ!', 'You win!') : L('ရှုံးပြီ', 'You lose')}`);
      if (draw) { window.setTimeout(() => { setPicked(null); setRpsResult(''); }, 1000); }
      else done(won, 1200);
    };
    return (
      <div className="bj-overlay"><div className="bj-card">
        <h2>{title}</h2>
        <p className="bj-chal-q">{L('လက်မြန်မြန် ရွေးပါ!', 'Pick your hand — quick!')}</p>
        <div className="bj-rps-row">
          {hands.map((h) => (
            <button key={h.id} type="button" className="bj-rps-btn" disabled={picked !== null}
              onClick={() => play(h.id)}>
              <span>{h.icon}</span>{isMy ? h.my : h.en}
            </button>
          ))}
        </div>
        {rpsResult && <p className="bj-chal-result">{rpsResult}</p>}
      </div></div>
    );
  }
  /* strategy: pick the winning tic-tac-toe move */
  const boards = [
    { cells: ['X', 'X', '', 'O', 'O', '', '', '', ''], answer: 2 },
    { cells: ['O', '', 'X', 'O', 'X', '', '', '', ''], answer: 6 },
    { cells: ['X', 'O', 'O', '', 'X', '', '', '', ''], answer: 8 },
  ];
  const [board] = React.useState(() => boards[Math.floor(Math.random() * boards.length)]);
  return (
    <div className="bj-overlay"><div className="bj-card">
      <h2>{title}</h2>
      <p className="bj-chal-q">{L('X အနိုင်ရမည့် အကွက်ကို နှိပ်ပါ', 'Tap the winning move for X')}</p>
      <div className="bj-ttt">
        {board.cells.map((c, i) => (
          <button key={i} type="button" disabled={picked !== null || c !== ''}
            className={`bj-ttt-cell${picked === i ? (i === board.answer ? ' right' : ' wrong') : ''}`}
            onClick={() => { setPicked(i); done(i === board.answer, 1100); }}>
            {c || (picked === i ? 'X' : '·')}
          </button>
        ))}
      </div>
    </div></div>
  );
};
