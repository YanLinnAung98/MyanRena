/* ရွာကာကွယ်ရေး Village Defense — painted-scene rebuild.
   The village is one painted isometric night scene (banyan center, dirt
   paths entering top-left, top-right and the bottom gate). Gameplay logic
   stays in games/villageDefense.ts (5 lanes × 7 cols); here each lane is a
   polyline along a painted path and each build slot sits beside its path.
   Enemies walk the paths with 4-frame cycles tied to distance travelled,
   depth-scaled, with ground shadows. No pagoda/shrine anywhere. */
import React from 'react';
import { ChevronLeft, ChevronRight, Coins, FastForward, Gift, Heart, MessageCircle, Moon, Pause, Play, Send, Shield, TreePine, Trophy, X } from 'lucide-react';
import type { Language } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';
import { grantItem, loadBag } from '../../utils/bag.ts';
import { recordMission } from '../../utils/daily.ts';
import {
  DEFENSES, ENEMIES, VD_COLS, VD_LANES, battleOver, freshVdState, nightReward,
  placeDefense, removeDefense, stepVd,
  type DefenseType, type EnemyType, type VdState,
} from '../../games/villageDefense.ts';
import { MotionCharacter, PlayerCharacter } from '../CharacterSprites.tsx';
import bgImg from '../../assets/characters/vd2-bg.svg';
import boarSheet from '../../assets/characters/vd2-boar.svg';
import monkeySheet from '../../assets/characters/vd2-monkey.svg';
import thiefSheet from '../../assets/characters/vd2-thief.svg';
import tigerSheet from '../../assets/characters/vd2-tiger.svg';
import buildingsSheet from '../../assets/characters/vd2-buildings.svg';
import guardSheet from '../../assets/characters/vd2-guard.svg';

const ENEMY_SHEET: Record<EnemyType, string> = {
  boar: boarSheet, monkey: monkeySheet, thief: thiefSheet, tiger: tigerSheet,
};
/* frame canvas aspect (w/h) + display width as fraction of painted-bg width */
const ENEMY_ART: Record<EnemyType, { aspect: number; w: number; framesPerCell: number }> = {
  boar: { aspect: 322 / 214, w: 0.155, framesPerCell: 12 },
  monkey: { aspect: 186 / 214, w: 0.108, framesPerCell: 10 },
  thief: { aspect: 169 / 214, w: 0.102, framesPerCell: 9 },
  tiger: { aspect: 404 / 214, w: 0.188, framesPerCell: 10 },
};
const BUILDING_IDX: Record<DefenseType, number> = { lantern: 0, fence: 1, hut: 2, shrine: 3 };
const BUILDING_W: Record<DefenseType, number> = { lantern: 0.125, fence: 0.175, hut: 0.195, shrine: 0.165 };
const DEFENSE_ORDER: DefenseType[] = ['lantern', 'fence', 'hut', 'shrine'];
const BEST_KEY = 'myanrena_vd_best_night';
const BG_ASPECT = 960 / 1680;

/* Painted paths in bg fractions (x right, y down), spawn → village center. */
type Pt = { x: number; y: number };
const PATHS: Record<string, Pt[]> = {
  tl: [
    { x: -0.02, y: 0.098 }, { x: 0.07, y: 0.126 }, { x: 0.155, y: 0.160 },
    { x: 0.222, y: 0.198 }, { x: 0.262, y: 0.238 }, { x: 0.258, y: 0.300 },
    { x: 0.268, y: 0.362 }, { x: 0.302, y: 0.412 }, { x: 0.365, y: 0.445 },
    { x: 0.425, y: 0.458 },
  ],
  tr: [
    { x: 1.02, y: 0.106 }, { x: 0.928, y: 0.140 }, { x: 0.858, y: 0.180 },
    { x: 0.798, y: 0.216 }, { x: 0.766, y: 0.252 }, { x: 0.776, y: 0.314 },
    { x: 0.746, y: 0.374 }, { x: 0.682, y: 0.418 }, { x: 0.598, y: 0.449 },
    { x: 0.512, y: 0.458 },
  ],
  bottom: [
    { x: 0.282, y: 1.01 }, { x: 0.304, y: 0.918 }, { x: 0.344, y: 0.828 },
    { x: 0.384, y: 0.756 }, { x: 0.419, y: 0.706 }, { x: 0.454, y: 0.656 },
    { x: 0.474, y: 0.600 }, { x: 0.474, y: 0.546 }, { x: 0.464, y: 0.496 },
    { x: 0.454, y: 0.464 },
  ],
};
/* lane → path + lateral side (-1/+1); two lanes share TL and bottom paths */
const LANES: { path: string; side: number }[] = [
  { path: 'tl', side: -1 },
  { path: 'tr', side: -1 },
  { path: 'bottom', side: -1 },
  { path: 'tl', side: 1 },
  { path: 'bottom', side: 1 },
];

/* Build slots [lane][col] in bg fractions (col 0 = village center, col 6 =
   spawn side). Every ring is hand-placed on painted ground — dirt path,
   stone plaza or grass clearing — never on a hut roof, the banyan canopy
   or the painted lantern post. Coordinates stay inside the phone crop
   (x 0.16–0.82) and above the dock (y ≤ 0.76) so all 35 stay tappable
   on phone, small and PC viewports without clamping. */
const SLOT_POS: Pt[][] = [
  /* lane 0 — TL path, west side: plaza → dirt corridor → path */
  [
    { x: 0.330, y: 0.450 }, { x: 0.255, y: 0.415 }, { x: 0.235, y: 0.360 },
    { x: 0.235, y: 0.295 }, { x: 0.225, y: 0.235 }, { x: 0.190, y: 0.195 },
    { x: 0.160, y: 0.160 },
  ],
  /* lane 1 — TR path: plaza → dirt corridor east of the big hut → path */
  [
    { x: 0.545, y: 0.455 }, { x: 0.625, y: 0.440 }, { x: 0.675, y: 0.405 },
    { x: 0.745, y: 0.375 }, { x: 0.750, y: 0.320 }, { x: 0.785, y: 0.260 },
    { x: 0.815, y: 0.205 },
  ],
  /* lane 2 — bottom path, west side: plaza → grass → gate → path/grass */
  [
    { x: 0.395, y: 0.475 }, { x: 0.385, y: 0.580 }, { x: 0.365, y: 0.630 },
    { x: 0.385, y: 0.685 }, { x: 0.350, y: 0.725 }, { x: 0.305, y: 0.755 },
    { x: 0.250, y: 0.735 },
  ],
  /* lane 3 — TL path, east side: plaza east → forest clearing → path edge */
  [
    { x: 0.475, y: 0.450 }, { x: 0.525, y: 0.415 }, { x: 0.595, y: 0.395 },
    { x: 0.695, y: 0.365 }, { x: 0.350, y: 0.120 }, { x: 0.230, y: 0.170 },
    { x: 0.175, y: 0.135 },
  ],
  /* lane 4 — bottom path, east side: dirt → grass inside/outside fence */
  [
    { x: 0.530, y: 0.540 }, { x: 0.565, y: 0.585 }, { x: 0.575, y: 0.635 },
    { x: 0.550, y: 0.685 }, { x: 0.515, y: 0.725 }, { x: 0.565, y: 0.750 },
    { x: 0.635, y: 0.755 },
  ],
];

function pathPoint(path: Pt[], p: number): { pt: Pt; dir: Pt } {
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const dx = (path[i].x - path[i - 1].x) * BG_ASPECT;
    const dy = path[i].y - path[i - 1].y;
    const len = Math.hypot(dx, dy);
    segs.push(len); total += len;
  }
  let d = Math.min(1, Math.max(0, p)) * total;
  for (let i = 1; i < path.length; i++) {
    if (d <= segs[i - 1] || i === path.length - 1) {
      const t = segs[i - 1] === 0 ? 0 : Math.min(1, d / segs[i - 1]);
      const a = path[i - 1]; const b = path[i];
      const dir = { x: b.x - a.x, y: b.y - a.y };
      const dl = Math.hypot(dir.x, dir.y) || 1;
      return {
        pt: { x: a.x + dir.x * t, y: a.y + dir.y * t },
        dir: { x: dir.x / dl, y: dir.y / dl },
      };
    }
    d -= segs[i - 1];
  }
  return { pt: path[path.length - 1], dir: { x: 0, y: 1 } };
}

/* enemy cell x (8.2 spawn → 0.15 leak) → path progress */
const progressOf = (x: number) => Math.min(1, Math.max(0, (8.2 - x) / 8.05));
const depthScale = (y: number) => 0.60 + 0.52 * Math.min(1, Math.max(0, y));

type Phase = 'build' | 'battle' | 'won' | 'lost';

interface Props {
  lang: Language;
  onBack: () => void;
  onWallet?: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}

export const VillageDefense: React.FC<Props> = ({ lang, onBack, onWallet, onNotify }) => {
  const isMy = lang === 'my';
  const levels = React.useMemo(() => {
    const u = loadBag().defenseUpgrades;
    return {
      lantern: u.lantern || 1, fence: u.fence || 1, hut: u.hut || 1, shrine: u.shrine || 1,
    } as Record<DefenseType, number>;
  }, []);
  const stateRef = React.useRef<VdState>(freshVdState(1, levels));
  const [phase, setPhase] = React.useState<Phase>('build');
  const [selected, setSelected] = React.useState<DefenseType>('lantern');
  const [speed, setSpeed] = React.useState(1);
  const [paused, setPaused] = React.useState(false);
  const [, setTick] = React.useState(0);
  const rewardedRef = React.useRef(0);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [stage, setStage] = React.useState({ w: 390, h: 700 });
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setStage({ w: Math.max(1, r.width), h: Math.max(1, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* visual-only state: walk distance, deaths, guard attacks, battle clock */
  const clockRef = React.useRef(0);
  const enemyVis = React.useRef(new Map<number, { dist: number; lastX: number; blocked: boolean }>());
  const deathsRef = React.useRef<{ id: number; type: EnemyType; lane: number; x: number; frame: number; ttl: number }[]>([]);
  const guardAtk = React.useRef(new Map<number, number>());
  const seenTracers = React.useRef(new WeakSet<object>());
  const [banner, setBanner] = React.useState<string | null>(null);
  const [floaters, setFloaters] = React.useState<{ id: number; x: number; lane: number; text: string }[]>([]);
  const [justPlaced, setJustPlaced] = React.useState<number>(-1);

  /* Collapsible villager chat: edge arrow, badge, closed by default. */
  interface ChatMsg { id: number; from: 'phothar' | 'maputu' | 'owl' | 'you'; textMy: string; textEn: string }
  const [chatOpen, setChatOpen] = React.useState(false);
  const [chatUnread, setChatUnread] = React.useState(0);
  const [chatInput, setChatInput] = React.useState('');
  const [chatMsgs, setChatMsgs] = React.useState<ChatMsg[]>([]);
  const chatIdRef = React.useRef(0);
  const chatOpenRef = React.useRef(false);
  chatOpenRef.current = chatOpen;
  const pushChat = React.useCallback((from: ChatMsg['from'], textMy: string, textEn: string) => {
    chatIdRef.current += 1;
    setChatMsgs((prev) => [...prev.slice(-29), { id: chatIdRef.current, from, textMy, textEn }]);
    if (!chatOpenRef.current && from !== 'you') setChatUnread((u) => u + 1);
  }, []);
  React.useEffect(() => {
    if (phase === 'build') {
      pushChat('phothar', 'မီးပုံးတိုင်တွေကို လမ်းကြောင်းတိုင်းမှာ ထားပါ။ ခြံစည်းရိုးက ရန်သူကို ပိတ်ဆို့ထားတယ်။',
        'Put lantern posts on every path. Fences block enemies.');
    } else if (phase === 'battle') {
      pushChat('maputu', 'ရန်သူတွေ လာနေပြီ! သစ်သားရရင် ထပ်တည်ဆောက်ပါ။',
        'Enemies incoming! Build more as wood comes in.');
    } else if (phase === 'won') {
      pushChat('owl', 'ကောင်းလိုက်တာ! ရွာသားတွေက ဆုချီးမြှင့်လိုက်ပြီ။',
        'Well defended! The villagers sent rewards.');
    } else if (phase === 'lost') {
      pushChat('phothar', 'မပူပါနဲ့၊ နောက်တစ်ခေါက် ထပ်ကြိုးစားကြမယ်။',
        "Don't worry — we will try again.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    pushChat('you', text, text);
    window.setTimeout(() => {
      pushChat('maputu', 'ဟုတ်ကဲ့! ရွာကို အတူတူ ကာကွယ်ကြမယ်။', 'Yes! We defend the village together.');
    }, 1100);
  };
  const st = stateRef.current;
  const best = Number(localStorage.getItem(BEST_KEY) || 0);

  React.useEffect(() => {
    if (phase !== 'battle' || paused) return undefined;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * speed;
      last = now;
      clockRef.current += dt;
      const s = stateRef.current;
      const before = new Map(s.enemies.map((e) => [e.id, e]));
      const events = stepVd(s, dt);
      /* walk distance from real movement → stride-matched frames */
      for (const e of s.enemies) {
        const vis = enemyVis.current.get(e.id) || { dist: 0, lastX: e.x, blocked: false };
        const moved = Math.max(0, vis.lastX - e.x);
        vis.dist += moved;
        vis.blocked = moved < dt * 0.02;
        vis.lastX = e.x;
        enemyVis.current.set(e.id, vis);
      }
      for (const k of events.kills) {
        const dead = [...before.values()].find((e) => e.type === k.type && e.lane === k.lane && Math.abs(e.x - k.x) < 0.6);
        deathsRef.current.push({
          id: Math.random(), type: k.type, lane: k.lane, x: k.x,
          frame: dead ? Math.floor((enemyVis.current.get(dead.id)?.dist || 0) * ENEMY_ART[k.type].framesPerCell) % 4 : 0,
          ttl: 0.65,
        });
      }
      deathsRef.current = deathsRef.current.filter((d) => (d.ttl -= dt) > 0);
      for (const t of s.tracers) {
        if (!seenTracers.current.has(t)) {
          seenTracers.current.add(t);
          if (t.kind === 'hut') {
            const hut = s.defenses.find((d) => d.type === 'hut' && d.lane === t.y1 && d.col + 0.5 === t.x1);
            if (hut) guardAtk.current.set(hut.id, clockRef.current);
          }
        }
      }
      if (events.leaks.length) { soundEngine.vibrate(24); }
      if (events.kills.length) {
        const fresh = events.kills.map((k) => ({
          id: Math.random(), x: k.x, lane: k.lane, text: `+${k.reward} 🪵`,
        }));
        setFloaters((prev) => [...prev.slice(-8), ...fresh]);
        window.setTimeout(() => {
          setFloaters((prev) => prev.filter((f) => !fresh.includes(f)));
        }, 900);
      }
      const over = battleOver(s);
      acc += dt;
      if (acc > 0.033 || over) { acc = 0; setTick((t) => t + 1); }
      if (over) {
        if (over === 'won') {
          if (rewardedRef.current !== s.night) {
            rewardedRef.current = s.night;
            const reward = nightReward(s.night, s.villageHp);
            onWallet?.(reward.coins, reward.xp);
            if (reward.item) grantItem(reward.item, 1);
            recordMission('play'); recordMission('win');
            const prevBest = Number(localStorage.getItem(BEST_KEY) || 0);
            if (s.night > prevBest) localStorage.setItem(BEST_KEY, String(s.night));
            soundEngine.playCoin();
          }
          setPhase('won');
        } else {
          recordMission('play');
          setPhase('lost');
        }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused, speed, onWallet]);

  const press = () => { soundEngine.playClick?.(); soundEngine.vibrate(10); };

  const tapCell = (lane: number, col: number) => {
    if (phase === 'won' || phase === 'lost') return;
    const existing = st.defenses.find((d) => d.lane === lane && d.col === col);
    if (existing) {
      if (phase === 'build' && removeDefense(st, lane, col)) { press(); setTick((t) => t + 1); }
      return;
    }
    const res = placeDefense(st, selected, lane, col);
    if (res === 'ok') {
      press();
      setJustPlaced(st.defenses[st.defenses.length - 1]?.id ?? -1);
      setTick((t) => t + 1);
    } else if (res === 'no-wood') {
      soundEngine.vibrate(28);
      onNotify?.('error', isMy ? 'သစ်သား မလုံလောက်ပါ — ရန်သူ သတ်လျှင် သစ်သား ရမည်' : 'Not enough wood — defeat enemies to earn wood');
    }
  };

  const startBattle = () => {
    press(); setPaused(false); setPhase('battle');
    setBanner(isMy ? `ည ${st.night} — ရန်သူများ လာနေပြီ!` : `Night ${st.night} — enemies incoming!`);
    soundEngine.playNotify?.();
    window.setTimeout(() => setBanner(null), 1900);
  };
  const nextNight = () => {
    press();
    const s = stateRef.current;
    const reward = nightReward(s.night, s.villageHp);
    const next = freshVdState(s.night + 1, levels);
    next.wood = s.wood + reward.woodBonus;
    next.defenses = s.defenses.map((d) => ({ ...d, hp: d.maxHp, cooldown: 0 }));
    next.villageHp = Math.min(20, s.villageHp + 5);
    stateRef.current = next;
    enemyVis.current.clear(); deathsRef.current = [];
    setPhase('build');
    setTick((t) => t + 1);
  };
  const retry = () => {
    press();
    stateRef.current = freshVdState(st.night, levels);
    rewardedRef.current = 0;
    enemyVis.current.clear(); deathsRef.current = [];
    setPhase('build');
    setTick((t) => t + 1);
  };

  const reward = nightReward(st.night, st.villageHp);
  const enemiesLeft = st.spawnQueue.length + st.enemies.length;

  /* ---- scene transform: painted bg cover-fills the stage ---- */
  const scale = Math.max(stage.w / 960, stage.h / 1680);
  const bgW = 960 * scale; const bgH = 1680 * scale;
  const offX = (stage.w - bgW) / 2; const offY = (stage.h - bgH) / 2;
  const toPx = (pt: Pt) => ({ x: offX + pt.x * bgW, y: offY + pt.y * bgH });

  /* position on a lane: lateral offset in bg-width fractions, +side = left of travel */
  const lanePos = (lane: number, x: number, lateral: number) => {
    const def = LANES[lane];
    const { pt, dir } = pathPoint(PATHS[def.path], progressOf(x));
    /* perpendicular in px space */
    const dpx = { x: dir.x * bgW, y: dir.y * bgH };
    const dl = Math.hypot(dpx.x, dpx.y) || 1;
    const perp = { x: -dpx.y / dl, y: dpx.x / dl };
    const base = toPx(pt);
    const off = (def.side * 0.016 + lateral) * bgW;
    return {
      x: base.x + perp.x * off, y: base.y + perp.y * off,
      dirX: dpx.x / dl, dirY: dpx.y / dl, bgY: pt.y,
    };
  };
  const slotPos = (lane: number, col: number) => {
    const pt = SLOT_POS[lane][col];
    const pos = { ...toPx(pt), bgY: pt.y };
    /* safety clamp only — SLOT_POS already fits phone/small/PC uncropped */
    pos.x = Math.min(stage.w - 26, Math.max(26, pos.x));
    pos.y = Math.min(stage.h - 96, Math.max(62, pos.y));
    return pos;
  };

  const sheetStyle = (sheet: string, frame: number, frames: number): React.CSSProperties => ({
    backgroundImage: `url(${sheet})`,
    backgroundSize: `${frames * 100}% 100%`,
    backgroundPosition: `${(frame * 100) / (frames - 1)}% 0`,
    backgroundRepeat: 'no-repeat',
  });

  const clock = clockRef.current;

  return (
    <section className="vd2-screen" aria-label={isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'} data-vd-phase={phase}>
      <h1 className="vd2-sr">{isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'}</h1>
      <div className="vd2-backdrop" aria-hidden="true" style={{ backgroundImage: `url(${bgImg})` }} />
      <div className="vd2-stage" ref={stageRef} data-vd-board>
        <img className="vd2-bg" src={bgImg} alt="" draggable={false} aria-hidden="true"
          style={{ width: bgW, height: bgH, left: offX, top: offY }} />
        <span className="vd2-vignette" aria-hidden="true" />
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="vd2-firefly" aria-hidden="true"
            style={{
              left: `${8 + ((i * 61) % 84)}%`, top: `${12 + ((i * 37) % 62)}%`,
              animationDelay: `${(i % 7) * 0.9}s`, animationDuration: `${5 + (i % 5)}s`,
            }} />
        ))}

        {/* build slot markers */}
        {(phase === 'build' || phase === 'battle') &&
          Array.from({ length: VD_LANES }, (_, lane) =>
            Array.from({ length: VD_COLS }, (_, col) => {
              const d = st.defenses.find((x) => x.lane === lane && x.col === col);
              const pos = slotPos(lane, col);
              const w = 0.070 * bgW * depthScale(pos.bgY);
              return (
                <button key={`${lane}-${col}`} type="button"
                  className={`vd2-slot ${d ? 'has-defense' : ''} ${phase === 'battle' ? 'is-battle' : ''}`}
                  data-vd-cell={`${lane}-${col}`}
                  style={{
                    left: pos.x, top: pos.y, width: w, height: w * 0.42,
                    zIndex: 320 + Math.round(pos.y / 10),
                  }}
                  aria-label={d
                    ? (isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn)
                    : (isMy ? 'တည်ဆောက်ရန် နေရာ' : 'Build spot')}
                  onClick={() => tapCell(lane, col)} />
              );
            }))}

        {/* defenses, depth-sorted by ground y */}
        {st.defenses.map((d) => {
          const pos = slotPos(d.lane, d.col);
          const ds = depthScale(pos.bgY);
          const w = BUILDING_W[d.type] * bgW * ds;
          const h = w * (304 / 283);
          const atkStart = guardAtk.current.get(d.id);
          const attacking = d.type === 'hut' && atkStart !== undefined && clock - atkStart < 0.5;
          const atkFrame = attacking ? 4 + Math.min(3, Math.floor((clock - (atkStart as number)) * 9)) : 0;
          const target = st.enemies.filter((e) => e.lane === d.lane).sort((a, b) => a.x - b.x)[0];
          const guardFlip = target ? lanePos(d.lane, target.x, 0).x < pos.x : LANES[d.lane].side < 0;
          const pulsing = d.type === 'shrine' && st.tracers.some((t) => t.kind === 'shrine' && t.y1 === d.lane && t.x1 === d.col + 0.5);
          return (
            <span key={d.id} className="vd2-defense" aria-hidden="true"
              style={{ left: pos.x, top: pos.y, width: w, height: h, zIndex: 10 + Math.round(pos.y / 4) }}>
              <span className="vd2-shadow" />
              {(d.type === 'lantern' || d.type === 'shrine') && <span className="vd2-glow" />}
              {pulsing && <span className="vd2-pulse" />}
              <span className={`vd2-sprite ${d.id === justPlaced ? 'vd-place-pop' : ''}`}
                style={sheetStyle(buildingsSheet, BUILDING_IDX[d.type], 4)} />
              {d.type === 'hut' && (
                <span className={`vd2-guard ${attacking ? 'is-attacking' : ''}`}
                  style={{
                    width: 0.123 * bgW * ds, height: 0.123 * bgW * ds * (294 / 230),
                    transform: `translate(-50%,-100%) scaleX(${guardFlip ? -1 : 1})`,
                    ...sheetStyle(guardSheet, attacking ? atkFrame : 0, 8),
                  }} />
              )}
              {d.hp < d.maxHp && (
                <span className="vd2-hpbar"><i style={{ width: `${(d.hp / d.maxHp) * 100}%` }} /></span>
              )}
              {levels[d.type] > 1 && <span className="vd2-level">Lv.{levels[d.type]}</span>}
            </span>
          );
        })}

        {/* projectile bolts + impact sparks */}
        <svg className="vd2-tracers" width={stage.w} height={stage.h} aria-hidden="true">
          {st.tracers.map((t, i) => {
            const a = slotPos(t.y1, Math.round(t.x1 - 0.5));
            const b = lanePos(t.y2, t.x2, 0);
            const ay = a.y - 0.09 * bgW * depthScale(a.bgY);
            const by = b.y - 0.045 * bgW * depthScale(b.bgY);
            const op = Math.min(1, t.ttl * 6);
            return (
              <g key={i} opacity={op}>
                <line x1={a.x} y1={ay} x2={b.x} y2={by} stroke="rgba(246,183,60,.35)" strokeWidth={5} strokeLinecap="round" />
                <line x1={a.x} y1={ay} x2={b.x} y2={by} stroke="#ffe9a8" strokeWidth={2} strokeLinecap="round" />
                <circle cx={b.x} cy={by} r={5} fill="rgba(255,220,140,.85)" />
                <circle cx={b.x} cy={by} r={2.2} fill="#fff7e0" />
              </g>
            );
          })}
        </svg>

        {/* enemies walking the painted paths */}
        {st.enemies.map((e) => {
          const art = ENEMY_ART[e.type];
          const pos = lanePos(e.lane, e.x, 0);
          const ds = depthScale(pos.bgY);
          const w = art.w * bgW * ds;
          const h = w / art.aspect;
          const vis = enemyVis.current.get(e.id);
          const dist = vis?.dist || 0;
          const frame = vis?.blocked
            ? Math.floor(clock * 3.2 + e.id) % 4
            : Math.floor(dist * art.framesPerCell + (e.id % 4)) % 4;
          const bob = vis?.blocked ? 0 : Math.abs(Math.sin(dist * art.framesPerCell * Math.PI)) * h * 0.045;
          const flip = pos.dirX > 0.08 ? -1 : 1; /* sprites face left */
          const knock = e.flash > 0 ? -pos.dirX * 4 : 0;
          const lunge = vis?.blocked ? Math.sin(clock * 6 + e.id) * 2.5 : 0;
          return (
            <span key={e.id} className={`vd2-enemy ${e.flash > 0 ? 'is-hit' : ''}`}
              data-vd-enemy={e.type} data-vd-frame={frame} aria-hidden="true"
              style={{
                left: pos.x + knock + pos.dirX * lunge, top: pos.y,
                width: w, height: h, zIndex: 10 + Math.round(pos.y / 4),
              }}>
              <span className="vd2-shadow" />
              <span className="vd2-sprite"
                style={{
                  ...sheetStyle(ENEMY_SHEET[e.type], frame, 4),
                  transform: `translateY(${-bob}px) scaleX(${flip})`,
                }} />
              {e.hp < e.maxHp && (
                <span className="vd2-hpbar vd2-enemy-hp">
                  <i style={{ width: `${Math.max(0, (e.hp / e.maxHp) * 100)}%` }} />
                </span>
              )}
            </span>
          );
        })}

        {/* death fall/fade */}
        {deathsRef.current.map((d) => {
          const art = ENEMY_ART[d.type];
          const pos = lanePos(d.lane, d.x, 0);
          const w = art.w * bgW * depthScale(pos.bgY);
          const t = 1 - d.ttl / 0.65;
          return (
            <span key={d.id} className="vd2-enemy vd2-death" aria-hidden="true"
              style={{
                left: pos.x, top: pos.y, width: w, height: w / art.aspect,
                zIndex: 10 + Math.round(pos.y / 4), opacity: 1 - t,
              }}>
              <span className="vd2-sprite"
                style={{
                  ...sheetStyle(ENEMY_SHEET[d.type], d.frame, 4),
                  transform: `rotate(${(pos.dirX > 0.08 ? 1 : -1) * t * 55}deg) translateY(${t * 6}px) scaleX(${pos.dirX > 0.08 ? -1 : 1})`,
                  transformOrigin: '50% 100%',
                }} />
            </span>
          );
        })}

        {floaters.map((f) => {
          const pos = lanePos(f.lane, f.x, 0);
          return (
            <span key={f.id} className="vd-floater" aria-hidden="true"
              style={{ left: pos.x, top: pos.y - 30 }}>{f.text}</span>
          );
        })}
        {banner && (
          <div className="vd-wave-banner" data-vd-banner role="status">
            <Moon className="h-6 w-6 text-amber-200" aria-hidden="true" />
            <span>{banner}</span>
          </div>
        )}

        {/* HUD */}
        <div className="vd2-hud-top">
          <span className="vd2-pill" data-vd-hp
            aria-label={isMy ? `ည ${st.night}၊ ရွာ အသက် ${st.villageHp}` : `Night ${st.night}, village HP ${st.villageHp}`}>
            <Moon className="h-4 w-4 text-amber-200" aria-hidden="true" />
            <b className="tabular-nums">{st.night}</b>
            <span className="vd2-pill-sep" aria-hidden="true" />
            <span className="vd-hearts" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <Heart key={i} className={`h-4 w-4 ${st.villageHp > i * 4 ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`} />
              ))}
            </span>
          </span>
          <span className="vd2-pill" data-vd-wood aria-label={isMy ? `သစ်သား ${st.wood}` : `${st.wood} wood`}>
            <TreePine className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            <b className="tabular-nums">{st.wood}</b>
          </span>
          {phase === 'battle' && (
            <span className="vd2-pill vd2-pill-enemies">
              <Shield className="h-4 w-4 text-amber-200" aria-hidden="true" />
              <b className="tabular-nums">{enemiesLeft}</b>
            </span>
          )}
          <span className="vd2-hud-spacer" />
          <button type="button" className="vd2-exit" onClick={() => { press(); onBack(); }}
            aria-label={isMy ? 'ထွက်မည်' : 'Exit'}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* bottom dock: hint/controls row + build cards */}
        <div className="vd2-dock">
          <div className="vd2-dock-row">
            <p className="vd2-hint">
              {phase === 'build'
                ? (isMy
                  ? `${DEFENSES[selected].nameMy} — ${DEFENSES[selected].descMy}`
                  : `${DEFENSES[selected].nameEn} — ${DEFENSES[selected].descEn}`)
                : phase === 'battle'
                  ? (isMy ? 'သစ်သားရလျှင် ထပ်တည်ဆောက်နိုင်သည်' : 'Build more as wood comes in')
                  : best > 0 ? (isMy ? `အကောင်းဆုံး ည ${best}` : `Best night ${best}`) : ''}
            </p>
            {phase === 'build' && (
              <button type="button" className="aaa-btn-gold vd2-start" data-vd-start onClick={startBattle}>
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                {isMy ? `ည ${st.night} စတင်မည်` : `Start Night ${st.night}`}
              </button>
            )}
            {phase === 'battle' && (
              <>
                <button type="button" className="vd2-ctl" data-vd-pause
                  aria-label={paused ? (isMy ? 'ဆက်ကစားမည်' : 'Resume') : (isMy ? 'ခဏရပ်မည်' : 'Pause')}
                  onClick={() => { press(); setPaused((p) => !p); }}>
                  {paused ? <Play className="h-5 w-5 fill-current" /> : <Pause className="h-5 w-5" />}
                </button>
                <button type="button" className="vd2-ctl" data-vd-speed
                  aria-label={isMy ? 'အမြန်နှုန်း' : 'Speed'}
                  onClick={() => { press(); setSpeed((s) => (s === 1 ? 2 : s === 2 ? 3 : 1)); }}>
                  <FastForward className="h-5 w-5" aria-hidden="true" /> ×{speed}
                </button>
              </>
            )}
          </div>
          <div className="vd2-cards" role="group" aria-label={isMy ? 'ကာကွယ်မှု ရွေးရန်' : 'Choose defense'}>
            {DEFENSE_ORDER.map((type) => {
              const def = DEFENSES[type];
              const afford = st.wood >= def.cost;
              return (
                <button key={type} type="button" data-vd-card={type}
                  className={`vd2-card ${selected === type ? 'is-selected' : ''} ${afford ? '' : 'cant-afford'}`}
                  aria-pressed={selected === type}
                  onClick={() => { press(); setSelected(type); }}>
                  <span className="vd2-card-img" aria-hidden="true"
                    style={sheetStyle(buildingsSheet, BUILDING_IDX[type], 4)} />
                  <span className="vd2-card-name">{isMy ? def.nameMy : def.nameEn}</span>
                  <span className="vd2-card-cost">
                    <TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {def.cost}
                  </span>
                  {levels[type] > 1 && <span className="vd2-level">Lv.{levels[type]}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {(phase === 'won' || phase === 'lost') && (
        <div className="vd-overlay" role="dialog" aria-modal="true"
          aria-label={phase === 'won' ? (isMy ? 'အနိုင်ရပါပြီ' : 'Victory') : (isMy ? 'ရှုံးနိမ့်ပါပြီ' : 'Defeat')}>
          <div className={`vd-overlay-card aaa-frame ${phase === 'won' ? 'is-sunrise' : ''}`}>
            <span className="s2-sparkles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</span>
            {phase === 'won' && (
              <span className="vd-stars" data-vd-stars aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={st.villageHp >= [1, 10, 18][i] ? 'is-on' : ''}>★</span>
                ))}
              </span>
            )}
            <span className="vd-overlay-chars" aria-hidden="true">
              <MotionCharacter character="phothar" className="vd-char"
                motion={phase === 'won' ? 'c4-win' : 'c4-lose'} />
              <MotionCharacter character="maputu" className="vd-char"
                motion={phase === 'won' ? 'ttt-win' : 'ttt-lose'} />
              <PlayerCharacter className="vd-char" reaction={phase === 'won' ? 'win' : 'lose'} />
            </span>
            <h2 className="aaa-gold-text vd-overlay-title">
              {phase === 'won'
                ? (isMy ? `ည ${st.night} ကို ကာကွယ်နိုင်ခဲ့ပြီ!` : `Night ${st.night} defended!`)
                : (isMy ? 'ရွာ ကျဆုံးသွားပြီ…' : 'The village fell…')}
            </h2>
            <p className="vd-overlay-detail">
              {isMy
                ? `ရန်သူ ${st.killed} ကောင် နှိမ်နင်းပြီး · ${st.leaked} ကောင် ဝင်ရောက်ခဲ့သည်`
                : `${st.killed} enemies defeated · ${st.leaked} slipped through`}
            </p>
            {phase === 'won' && (
              <span className="vd-chest" aria-hidden="true"><Gift className="h-12 w-12" /></span>
            )}
            {phase === 'won' && (
              <p className="vd-rewards" data-vd-rewards>
                <span><Coins className="h-4 w-4" aria-hidden="true" /> +{reward.coins}</span>
                <span>+{reward.xp} XP</span>
                <span><TreePine className="h-4 w-4" aria-hidden="true" /> +{reward.woodBonus}</span>
                {reward.item && <span>{reward.item === 'hint-token' ? '💡' : '🛡️'} {isMy ? 'အိတ်ထဲ ထည့်ပြီး' : 'in your bag'}</span>}
              </p>
            )}
            <div className="vd-overlay-btns">
              {phase === 'won' ? (
                <button type="button" className="aaa-btn-gold vd-start" data-vd-next onClick={nextNight}>
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                  {isMy ? `ည ${st.night + 1} သို့ ဆက်မည်` : `Continue to Night ${st.night + 1}`}
                </button>
              ) : (
                <button type="button" className="aaa-btn-gold vd-start" data-vd-retry onClick={retry}>
                  <Shield className="h-5 w-5" aria-hidden="true" />
                  {isMy ? 'ထပ်ကြိုးစားမည်' : 'Try Again'}
                </button>
              )}
              <button type="button" className="aaa-btn-navy vd-start" onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}
      <button type="button" className="vd-chat-arrow" data-vd-chat-arrow
        aria-label={chatOpen
          ? (isMy ? 'စကားပြောခန်း ပိတ်မည်' : 'Close chat')
          : (isMy ? 'စကားပြောခန်း ဖွင့်မည်' : 'Open chat')}
        aria-expanded={chatOpen}
        onClick={() => {
          press();
          setChatOpen((o) => !o);
          setChatUnread(0);
        }}>
        {chatOpen ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {!chatOpen && chatUnread > 0 && (
          <span className="vd-chat-badge" data-vd-chat-badge>{chatUnread}</span>
        )}
      </button>
      {chatOpen && (
        <aside className="vd-chat-panel" data-vd-chat-panel aria-label={isMy ? 'ရွာသားများ စကားပြောခန်း' : 'Villager chat'}>
          <header className="vd-chat-head">
            <strong>{isMy ? 'ရွာသားများ' : 'Villagers'}</strong>
            <button type="button" className="vd-chat-close" aria-label={isMy ? 'ပိတ်မည်' : 'Close'}
              onClick={() => { press(); setChatOpen(false); }}>
              <X className="h-4 w-4" />
            </button>
          </header>
          <div className="vd-chat-msgs">
            {chatMsgs.map((m) => (
              <div key={m.id} className={`vd-chat-msg ${m.from === 'you' ? 'is-you' : ''}`}>
                <span className="vd-chat-from">
                  {m.from === 'you' ? (isMy ? 'သင်' : 'You')
                    : m.from === 'phothar' ? (isMy ? 'ဖိုးသား' : 'Phothar')
                    : m.from === 'maputu' ? (isMy ? 'မပုတု' : 'Maputu')
                    : (isMy ? 'ပညာရှိ ဇီးကွက်' : 'Wise Owl')}
                </span>
                <span>{isMy ? m.textMy : m.textEn}</span>
              </div>
            ))}
          </div>
          <div className="vd-chat-input-row">
            <input className="vd-chat-input" value={chatInput} data-vd-chat-input
              placeholder={isMy ? 'စာရေးပါ…' : 'Type a message…'}
              aria-label={isMy ? 'စာရေးပါ' : 'Type a message'}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendChat(); }} />
            <button type="button" className="vd-chat-send" data-vd-chat-send
              aria-label={isMy ? 'ပို့မည်' : 'Send'} onClick={sendChat}>
              <Send className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}
      <span className="vd-enemy-legend" aria-hidden="true">
        {(Object.keys(ENEMIES) as EnemyType[]).map((t) => (
          <span key={t}>{isMy ? ENEMIES[t].nameMy : ENEMIES[t].nameEn}</span>
        ))}
      </span>
    </section>
  );
};
