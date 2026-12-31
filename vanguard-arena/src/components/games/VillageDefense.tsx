/* ရွာကာကွယ်ရေး Village Defense — painted-scene rebuild.
   The village is one painted isometric night scene (banyan center, dirt
   paths entering top-left, top-right and the bottom gate). Gameplay logic
   stays in games/villageDefense.ts (5 lanes × 7 cols); here each lane is a
   polyline along a painted path and each build slot sits beside its path.
   Enemies walk the paths with 8-frame cycles (side + back view) tied to distance travelled,
   depth-scaled, with ground shadows. No pagoda/shrine anywhere. */
import React from 'react';
import { ArrowUpCircle, Check, ChevronLeft, ChevronRight, Coins, Crosshair, FastForward, Flame, Gift, Heart, HelpCircle, Lock, Maximize, MessageCircle, Minus, Moon, Move, Pause, Play, Plus, RotateCcw, Send, Shield, TreePine, Trophy, X, Zap } from 'lucide-react';
import type { Language } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';
import { grantItem, loadBag } from '../../utils/bag.ts';
import { recordMission } from '../../utils/daily.ts';
import {
  DEFENSES, ENEMIES, LANE_GATES, TRAP_CHARGES, VD_COLS, VD_DECK_POLY, VD_LANES, VD_RANGE_ELLIPSE,
  VD_SLOT_POS, battleOver, freshVdState, gatesForNight,
  isOnRoadType, moveDefense, nightReward, placeDefense, placedMultiplier, placedRangeBonus, placedUpgradeCost,
  removeDefense, stepVd, upgradePlacedDefense, vdDefenseRadius, vdPathLength, vdPathPoint, vdProgressOf, vdRoadCellCount, vdRoadCellX,
  type DefenseType, type EnemyType, type GateId, type VdState,
} from '../../games/villageDefense.ts';
import { MotionCharacter, PlayerCharacter } from '../CharacterSprites.tsx';
import bgImg from '../../assets/characters/vd8-map.svg';
import boarSheet from '../../assets/characters/vd15-boar-walk.svg';
import monkeySheet from '../../assets/characters/vd15-monkey-walk.svg';
import thiefSheet from '../../assets/characters/vd15-thief-walk.svg';
import tigerSheet from '../../assets/characters/vd15-tiger-walk.svg';
import boarBack from '../../assets/characters/vd15-boar-back.svg';
import monkeyBack from '../../assets/characters/vd15-monkey-back.svg';
import thiefBack from '../../assets/characters/vd15-thief-back.svg';
import tigerBack from '../../assets/characters/vd15-tiger-back.svg';
import boarFront from '../../assets/characters/vd15-boar-front.svg';
import monkeyFront from '../../assets/characters/vd15-monkey-front.svg';
import thiefFront from '../../assets/characters/vd15-thief-front.svg';
import tigerFront from '../../assets/characters/vd15-tiger-front.svg';
import buildingsSheet from '../../assets/characters/vd2-buildings.svg';
import guardSheet from '../../assets/characters/vd19-guard32.svg';
import boarAtkDeath from '../../assets/characters/vd19-boar-attackdeath24.svg';
import monkeyAtkDeath from '../../assets/characters/vd19-monkey-attackdeath24.svg';
import thiefAtkDeath from '../../assets/characters/vd19-thief-attackdeath24.svg';
import tigerAtkDeath from '../../assets/characters/vd19-tiger-attackdeath24.svg';
import { cinematicFrame } from '../../utils/cinematicMotion.ts';

const ENEMY_SHEET: Record<EnemyType, string> = {
  boar: boarSheet, monkey: monkeySheet, thief: thiefSheet, tiger: tigerSheet,
};
/* back-view cycles for enemies walking up-screen away from camera */
const ENEMY_BACK: Record<EnemyType, string> = {
  boar: boarBack, monkey: monkeyBack, thief: thiefBack, tiger: tigerBack,
};
/* front-view cycles for enemies walking down-screen toward camera */
const ENEMY_FRONT: Record<EnemyType, string> = {
  boar: boarFront, monkey: monkeyFront, thief: thiefFront, tiger: tigerFront,
};
/* vd17 cinematic attack/death sheets: 12 cols x 2 rows (attack, death) */
const ENEMY_ATKDEATH: Record<EnemyType, string> = {
  boar: boarAtkDeath, monkey: monkeyAtkDeath, thief: thiefAtkDeath, tiger: tigerAtkDeath,
};
const ENEMY_FRAMES = 24; /* vd15: 24-frame walk cycles (side/back/front), stride-matched */
/* frame canvas aspect (w/h) + display width as fraction of painted-bg width */
/* night-graded painted sprites (vd9), sized against road width / house doors */
const ENEMY_ART: Record<EnemyType, { aspect: number; frontAspect: number; w: number }> = {
  boar: { aspect: 322 / 214, frontAspect: 124 / 214, w: 0.098 },
  monkey: { aspect: 186 / 214, frontAspect: 153 / 214, w: 0.072 },
  thief: { aspect: 169 / 214, frontAspect: 105 / 214, w: 0.068 },
  tiger: { aspect: 404 / 214, frontAspect: 148 / 214, w: 0.118 },
};
const BUILDING_IDX: Record<DefenseType, number> = { lantern: 0, fence: 1, hut: 2, shrine: 3, trap: 0 };
const BUILDING_W: Record<DefenseType, number> = { lantern: 0.082, fence: 0.108, hut: 0.140, shrine: 0.118, trap: 0.090 };
const DEFENSE_ORDER: DefenseType[] = ['lantern', 'fence', 'hut', 'shrine', 'trap'];
const BEST_KEY = 'myanrena_vd_best_night';

/* Bamboo snare drawn in code: rope ring, crossed bamboo spikes, leaf cover. */
const TrapArt: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => (
  <svg className={className} style={style} viewBox="0 0 100 92" aria-hidden="true">
    <ellipse cx="50" cy="78" rx="42" ry="11" fill="rgba(0,0,0,.45)" />
    <ellipse cx="50" cy="72" rx="38" ry="10" fill="#3f6212" opacity=".85" />
    <ellipse cx="50" cy="70" rx="30" ry="8" fill="#65a30d" opacity=".8" />
    {[18, 34, 50, 66, 82].map((x, i) => (
      <path key={x} d={`M${x - 5} 74 L${x} ${26 + (i % 2) * 8} L${x + 5} 74 Z`}
        fill={i % 2 ? '#d8b98a' : '#c9a86a'} stroke="#8a6f4d" strokeWidth="1.6" />
    ))}
    <ellipse cx="50" cy="66" rx="34" ry="9" fill="none" stroke="#a98a5f" strokeWidth="4" />
    <ellipse cx="50" cy="66" rx="34" ry="9" fill="none" stroke="#d8b98a" strokeWidth="1.6" strokeDasharray="5 4" />
    <path d="M16 66 Q50 44 84 66" fill="none" stroke="#8a6f4d" strokeWidth="3" />
    <circle cx="50" cy="52" r="5" fill="#f6b73c" stroke="#8a6f4d" strokeWidth="1.6" />
  </svg>
);
const BG_ASPECT = 1152 / 2016; /* v8 painted map (Yan design asset) */
/* v7: village world is larger than the phone screen; camera pans/zooms over it */
const WORLD_SCALE = 1.65;
const GATE_POS: Record<GateId, { x: number; y: number; w: number; labelMy: string; labelEn: string }> = {
  bottom: { x: 0.475, y: 0.965, w: 0.160, labelMy: 'တောင်ဂိတ်', labelEn: 'South Gate' },
  tl: { x: 0.125, y: 0.085, w: 0.140, labelMy: 'အနောက်မြောက်ဂိတ်', labelEn: 'NW Gate' },
  tr: { x: 0.885, y: 0.085, w: 0.140, labelMy: 'အရှေ့မြောက်ဂိတ်', labelEn: 'NE Gate' },
};

/* vd12: roads/slots/range geometry lives in games/villageDefense.ts —
   one source of truth shared by logic and rendering. */
type Pt = { x: number; y: number };
const EXPOSED_SLOTS: Record<number, number[]> = {
  0: [1, 3, 5], 1: [1, 3], 2: [2, 3, 4, 5, 6], 3: [0, 2, 4], 4: [2, 5, 6],
};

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
      lantern: u.lantern || 1, fence: u.fence || 1, hut: u.hut || 1, shrine: u.shrine || 1, trap: 1,
    } as Record<DefenseType, number>;
  }, []);
  const stateRef = React.useRef<VdState>(freshVdState(1, levels));
  const [phase, setPhase] = React.useState<Phase>('build');
  const [selected, setSelected] = React.useState<DefenseType | null>(null);
  const [noti, setNoti] = React.useState<DefenseType | null>(null); /* vd12 compact item tooltip, auto-hides */
  React.useEffect(() => {
    if (!noti) return undefined;
    const t = window.setTimeout(() => setNoti(null), 2600);
    return () => window.clearTimeout(t);
  }, [noti]);
  const [speed, setSpeed] = React.useState(1);
  const [paused, setPaused] = React.useState(false);
  const [showHelp, setShowHelp] = React.useState(false);
  const [woodShake, setWoodShake] = React.useState(0);
  const [, setTick] = React.useState(0);
  const rewardedRef = React.useRef(0);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [stage, setStage] = React.useState({ w: 390, h: 700 });
  const stageDims = React.useRef({ w: 390, h: 700 });
  /* camera: pinch/button zoom + drag pan, clamped; HUD stays fixed */
  const [cam, setCam] = React.useState({ s: 0.74, x: -40, y: -90 });
  const camRef = React.useRef(cam); camRef.current = cam;
  const pointersRef = React.useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = React.useRef<{ d: number; s: number; cx: number; cy: number } | null>(null);
  const dragRef = React.useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressTapRef = React.useRef(0);
  const camInitRef = React.useRef(false);
  const clampCam = React.useCallback((c: { s: number; x: number; y: number }) => {
    const { w, h } = stageDims.current;
    const s = Math.min(2.4, Math.max(0.6, c.s));
    const ww = w * WORLD_SCALE * s; const wh = h * WORLD_SCALE * s;
    const cx = ww <= w ? (w - ww) / 2 : Math.min(0, Math.max(w - ww, c.x));
    const cy = wh <= h ? (h - wh) / 2 : Math.min(0, Math.max(h - wh, c.y));
    return { s, x: cx, y: cy };
  }, []);
  const resetCam = React.useCallback(() => {
    const { w, h } = stageDims.current;
    setCam(clampCam({ s: 0.74, x: (w - w * WORLD_SCALE * 0.74) / 2, y: -h * 0.10 }));
  }, [clampCam]);
  const zoomBy = React.useCallback((factor: number, cx?: number, cy?: number) => {
    setCam((c) => {
      const { w, h } = stageDims.current;
      const px = cx ?? w / 2; const py = cy ?? h / 2;
      const s2 = Math.min(2.4, Math.max(0.6, c.s * factor));
      const k = s2 / c.s;
      return clampCam({ s: s2, x: px - (px - c.x) * k, y: py - (py - c.y) * k });
    });
  }, [clampCam]);
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      stageDims.current = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
      setStage(stageDims.current);
      if (!camInitRef.current) { camInitRef.current = true; resetCam(); }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* visual-only state: walk distance, deaths, guard attacks, battle clock */
  const clockRef = React.useRef(0);
  const enemyVis = React.useRef(new Map<number, { dist: number; lastX: number; age: number }>());
  const deathsRef = React.useRef<{ id: number; type: EnemyType; lane: number; x: number; frame: number; ttl: number }[]>([]);
  const guardAtk = React.useRef(new Map<number, number>());
  const [banner, setBanner] = React.useState<string | null>(null);
  const [floaters, setFloaters] = React.useState<{ id: number; x: number; y: number; text: string; kind: 'dmg' | 'wood' | 'hp' }[]>([]);
  const [justPlaced, setJustPlaced] = React.useState<number>(-1);
  const [preview, setPreview] = React.useState<{ lane: number; col: number } | null>(null);
  const [selDefense, setSelDefense] = React.useState<number | null>(null);
  const [moveFrom, setMoveFrom] = React.useState<number | null>(null);
  const [shakeSlot, setShakeSlot] = React.useState<string | null>(null);
  const [leakPulse, setLeakPulse] = React.useState(0);
  const [tutorialDone, setTutorialDone] = React.useState(() => localStorage.getItem('myanrena_vd_tutorial') === '1');
  interface Particle { id: number; x: number; y: number; vx: number; vy: number; ttl: number; life: number; color: string; size: number; grav: number }
  interface Projectile { id: number; x1: number; y1: number; x2: number; y2: number; t: number; dur: number; kind: DefenseType; damage: number }
  const particlesRef = React.useRef<Particle[]>([]);
  const projectilesRef = React.useRef<Projectile[]>([]);
  const defenseShake = React.useRef(new Map<number, number>());
  const lastHitSound = React.useRef(0);
  const spawnParticles = React.useCallback((x: number, y: number, n: number, colors: string[], speed = 46, size = 4, grav = 130) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2; const v = speed * (0.35 + Math.random() * 0.85);
      particlesRef.current.push({
        id: Math.random(), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.45,
        ttl: 0, life: 0.38 + Math.random() * 0.4, color: colors[i % colors.length],
        size: size * (0.6 + Math.random() * 0.9), grav,
      });
    }
    particlesRef.current = particlesRef.current.slice(-110);
  }, []);
  const addFloater = React.useCallback((x: number, y: number, text: string, kind: 'dmg' | 'wood' | 'hp') => {
    const f = { id: Math.random(), x: x + (Math.random() * 14 - 7), y, text, kind };
    setFloaters((prev) => [...prev.slice(-11), f]);
    window.setTimeout(() => setFloaters((prev) => prev.filter((o) => o.id !== f.id)), 950);
  }, []);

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

  /* ---- scene transform: painted bg cover-fills the stage ---- */
  const geom = () => {
    const w = stageDims.current.w * WORLD_SCALE;
    const h = stageDims.current.h * WORLD_SCALE;
    const scale = Math.max(w / 1152, h / 2016);
    const bw = 1152 * scale; const bh = 2016 * scale;
    return { w, h, bgW: bw, bgH: bh, offX: (w - bw) / 2, offY: (h - bh) / 2 };
  };
  const toPx = (pt: Pt) => { const g = geom(); return { x: g.offX + pt.x * g.bgW, y: g.offY + pt.y * g.bgH }; };
  const lanePos = (lane: number, x: number, lateral: number, exact = false) => {
    const g = geom();
    const { pt, dir } = vdPathPoint(LANE_GATES[lane], vdProgressOf(x));
    const dpx = { x: dir.x * g.bgW, y: dir.y * BG_ASPECT * g.bgH };
    const dl = Math.hypot(dpx.x, dpx.y) || 1;
    const perp = { x: -dpx.y / dl, y: dpx.x / dl };
    const base = toPx(pt);
    const off = (exact ? 0 : lateral) * g.bgW; /* feet on road centerline */
    return {
      x: base.x + perp.x * off, y: base.y + perp.y * off,
      dirX: dpx.x / dl, dirY: dpx.y / dl, bgY: pt.y,
    };
  };
  const slotPos = (lane: number, col: number) => {
    const g = geom();
    const raw = VD_SLOT_POS[lane][col];
    const pt = { x: raw.x, y: raw.y }; /* vd13: exact deck center, no offset */
    const pos = { ...toPx(pt), bgY: pt.y };
    pos.x = Math.min(g.w - 26, Math.max(26, pos.x));
    pos.y = Math.min(g.h - 40, Math.max(62, pos.y));
    return pos;
  };
  /* fences stand ON the path they block; other defenses beside it */
  const defPos = (type: DefenseType, lane: number, col: number) =>
    type === 'fence' || type === 'trap' ? lanePos(lane % 10, vdRoadCellX(col, lane), 0, true) : slotPos(lane, col);
  const pxPerCell = (lane: number) => vdPathLength(LANE_GATES[lane]) * geom().bgW / 8.05;
  const sheetStyle = (sheet: string, frame: number, frames: number, row = 0, rows = 1): React.CSSProperties => ({
    backgroundImage: `url(${sheet})`,
    backgroundSize: `${frames * 100}% ${rows * 100}%`,
    backgroundPosition: `${(frame * 100) / (frames - 1)}% ${rows > 1 ? (row * 100) / (rows - 1) : 0}%`,
    backgroundRepeat: 'no-repeat',
  });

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
      const g = geom();
      /* walk distance from real movement → stride-matched frames */
      for (const e of s.enemies) {
        const vis = enemyVis.current.get(e.id) || { dist: 0, lastX: e.x, age: 0 };
        vis.dist += Math.max(0, vis.lastX - e.x);
        vis.lastX = e.x;
        vis.age += dt;
        enemyVis.current.set(e.id, vis);
        if (!e.blocked && Math.random() < dt * 1.6) {
          const pos = lanePos(e.lane, e.x, (e.offset || 0) * 0.005);
          spawnParticles(pos.x, pos.y - 2, 1, ['#c9a877', '#a98a5f'], 12, 2.4, 6);
        }
        if (e.blocked && Math.random() < dt * 2.2) {
          const pos = lanePos(e.lane, e.x, (e.offset || 0) * 0.005);
          spawnParticles(pos.x + pos.dirX * 16, pos.y - 8, 3, ['#d8b98a', '#a98a5f', '#ffe9a8'], 34, 3);
        }
      }
      /* shots → arcing projectiles; damage number + burst on impact */
      for (const h of events.hits) {
        const a = defPos(h.kind, h.defLane, h.defCol);
        const b = lanePos(h.lane, h.x, 0);
        projectilesRef.current.push({
          id: Math.random(), x1: a.x, y1: a.y - 0.075 * g.bgW * depthScale(a.bgY),
          x2: b.x, y2: b.y - 0.038 * g.bgW * depthScale(b.bgY),
          t: 0, dur: h.kind === 'hut' ? 0.30 : 0.22, kind: h.kind, damage: h.damage,
        });
        spawnParticles(a.x, a.y - 0.075 * g.bgW * depthScale(a.bgY), 4,
          ['#ffe9a8', '#fff7e0'], 26, 2.8, 20);
        if (h.kind === 'hut') {
          const hut = s.defenses.find((d) => d.type === 'hut' && d.lane === h.defLane && d.col === h.defCol);
          if (hut) guardAtk.current.set(hut.id, clockRef.current);
        }
      }
      projectilesRef.current = projectilesRef.current.slice(-42);
      for (const pr of [...projectilesRef.current]) {
        pr.t += dt / pr.dur;
        if (pr.t >= 1) {
          projectilesRef.current.splice(projectilesRef.current.indexOf(pr), 1);
          spawnParticles(pr.x2, pr.y2, pr.kind === 'hut' ? 9 : 6,
            pr.kind === 'hut' ? ['#ffe9a8', '#f6b73c', '#fff7e0'] : ['#aee7ff', '#ffe9a8', '#ffffff'], 58, 3.6);
          addFloater(pr.x2, pr.y2 - 14, `-${pr.damage}`, 'dmg');
          if (clockRef.current - lastHitSound.current > 0.14) {
            lastHitSound.current = clockRef.current;
            soundEngine.playTilePlace?.();
          }
        }
      }
      for (const dh of events.defenseHits) {
        const d = s.defenses.find((x) => x.lane === dh.lane && x.col === dh.col);
        if (d) defenseShake.current.set(d.id, clockRef.current);
      }
      for (const k of events.kills) {
        const dead = [...before.values()].find((e) => e.type === k.type && e.lane === k.lane && Math.abs(e.x - k.x) < 0.6);
        const pos = lanePos(k.lane, k.x, 0);
        deathsRef.current.push({
          id: Math.random(), type: k.type, lane: k.lane, x: k.x,
          frame: dead ? Math.floor(((enemyVis.current.get(dead.id)?.dist || 0) * pxPerCell(k.lane)) / 5) % ENEMY_FRAMES : 0,
          ttl: 1.0, /* 24-tick death chart @24fps */
        });
        spawnParticles(pos.x, pos.y - 10, 10, ['#d8b98a', '#8a6f4d', '#ffe9a8'], 52, 4);
        addFloater(pos.x, pos.y - 44, `+${k.reward} 🪵`, 'wood');
      }
      deathsRef.current = deathsRef.current.filter((d) => (d.ttl -= dt) > 0);
      for (const th of events.trapHits) {
        const pos = lanePos(th.lane, th.x, 0);
        spawnParticles(pos.x, pos.y - 6, 12, ['#a3e635', '#65a30d', '#d8b98a'], 62, 4);
        addFloater(pos.x, pos.y - 48, `-${th.damage} 🪤`, 'dmg');
        soundEngine.playTilePlace?.();
        soundEngine.vibrate(24);
      }
      for (const cb of events.comboBonus) {
        const pos = lanePos(cb.lane, cb.x, 0);
        spawnParticles(pos.x, pos.y - 30, 16, ['#f6b73c', '#ffe9a8', '#fb923c'], 74, 4.6);
        addFloater(pos.x, pos.y - 72, `🔥 ×${cb.combo} +${cb.wood} 🪵`, 'wood');
        soundEngine.playCoin?.();
        soundEngine.vibrate([18, 30, 18]);
      }
      if (events.bossSpawned) {
        setBanner(isMy ? '⚠️ ကျားကြီး ဘုရင် လာနေပြီ!' : '⚠️ The Tiger King approaches!');
        soundEngine.playNotify?.();
        soundEngine.vibrate([60, 50, 60]);
        window.setTimeout(() => setBanner(null), 2400);
      }
      for (const leak of events.leaks) {
        const pos = toPx({ x: 0.500, y: 0.298 });
        spawnParticles(pos.x, pos.y - 60, 16, ['#4ade80', '#22c55e', '#a3e635', '#f6b73c'], 70, 4.2);
        addFloater(pos.x, pos.y - 52, `-${leak.damage} ❤️`, 'hp');
        spawnParticles(pos.x, pos.y - 16, 12, ['#fb7185', '#f43f5e', '#ffe9a8'], 66, 4.4);
        setLeakPulse((n) => n + 1);
        soundEngine.playQuizWrong?.();
        soundEngine.vibrate([30, 40, 30]);
      }
      for (const pt of particlesRef.current) {
        pt.ttl += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.grav * dt;
      }
      particlesRef.current = particlesRef.current.filter((pt) => pt.ttl < pt.life);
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
            soundEngine.playCoin(); soundEngine.playWin?.();
          }
          setPhase('won');
        } else {
          recordMission('play');
          soundEngine.playLose?.();
          setPhase('lost');
        }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused, speed, onWallet, addFloater, spawnParticles]);

  const press = () => { soundEngine.playClick?.(); soundEngine.vibrate(10); };

  const invalidTap = (lane: number, col: number) => {
    soundEngine.vibrate(28);
    setShakeSlot(`${lane}-${col}`);
    window.setTimeout(() => setShakeSlot(null), 450);
  };
  const tapCell = (lane: number, col: number) => {
    if (phase === 'won' || phase === 'lost') return;
    const existing = st.defenses.find((d) => d.lane === lane && d.col === col);
    if (moveFrom !== null) {
      const from = st.defenses.find((d) => d.id === moveFrom);
      if (from && !existing && moveDefense(st, from.lane, from.col, lane, col)) {
        press(); setMoveFrom(null); setSelDefense(null);
        const pos = defPos(from.type, lane, col);
        spawnParticles(pos.x, pos.y - 4, 8, ['#d8b98a', '#a98a5f'], 40, 3.6);
        setTick((t) => t + 1);
      } else {
        invalidTap(lane, col);
        onNotify?.('error', isMy ? 'အဲ့ဒီနေရာမှာ ဆောက်ထားပြီးသား ရှိပါတယ်' : 'That pad is already occupied');
      }
      return;
    }
    if (preview && preview.lane === lane && preview.col === col && !existing) {
      confirmPlace();
      return;
    }
    if (existing) {
      press(); setPreview(null);
      setSelDefense(selDefense === existing.id ? null : existing.id);
      return;
    }
    if (!selected) { press(); return; }
    if (st.wood < DEFENSES[selected].cost) {
      invalidTap(lane, col);
      setWoodShake((n) => n + 1);
      onNotify?.('error', isMy ? 'သစ်သား မလုံလောက်ပါ — ရန်သူ သတ်လျှင် သစ်သား ရမည်' : 'Not enough wood — defeat enemies to earn wood');
      return;
    }
    press(); setSelDefense(null);
    setPreview({ lane, col });
  };
  const confirmPlace = () => {
    if (!preview || !selected) return;
    const res = placeDefense(st, selected, preview.lane, preview.col);
    if (res === 'ok') {
      const placed = st.defenses[st.defenses.length - 1];
      setJustPlaced(placed?.id ?? -1);
      const pos = defPos(selected, preview.lane, preview.col);
      spawnParticles(pos.x, pos.y - 2, 14, ['#d8b98a', '#a98a5f', '#ffe9a8'], 54, 4.2);
      soundEngine.playTilePlace?.(); soundEngine.vibrate(16);
      if (!tutorialDone) { setTutorialDone(true); localStorage.setItem('myanrena_vd_tutorial', '1'); }
      setPreview(null);
      setTick((t) => t + 1);
    } else {
      invalidTap(preview.lane, preview.col);
      setPreview(null);
    }
  };
  const sellSelected = () => {
    const d = st.defenses.find((x) => x.id === selDefense);
    if (!d) return;
    const pos = defPos(d.type, d.lane, d.col);
    if (removeDefense(st, d.lane, d.col)) {
      spawnParticles(pos.x, pos.y - 12, 10, ['#ffe9a8', '#f6b73c'], 48, 3.8);
      soundEngine.playCoin?.();
      setSelDefense(null); setMoveFrom(null);
      setTick((t) => t + 1);
    }
  };

  const upgradeSelected = (branch?: 'power' | 'range') => {
    const d = st.defenses.find((x) => x.id === selDefense);
    if (!d) return;
    const res = upgradePlacedDefense(st, d.id, branch);
    if (res === 'ok') {
      const pos = defPos(d.type, d.lane, d.col);
      spawnParticles(pos.x, pos.y - 26, 18, ['#ffe9a8', '#f6b73c', '#fff7e0'], 70, 4.4);
      addFloater(pos.x, pos.y - 64, `Lv.${d.level} ⬆`, 'wood');
      soundEngine.playCoin?.(); soundEngine.vibrate(20);
      setSelDefense(null); setMoveFrom(null); /* vd11: sheet auto-closes, map unobstructed */
      setTick((t) => t + 1);
    } else if (res === 'no-wood') {
      setWoodShake((n) => n + 1);
      onNotify?.('error', isMy ? 'သစ်သား မလုံလောက်ပါ' : 'Not enough wood');
    }
  };

  const startBattle = () => {
    press(); setPaused(false); setPreview(null); setSelDefense(null); setMoveFrom(null); setSelected(null);
    st.spawnTimer = 1.6; /* banner + horn before first enemy leaves the jungle */
    setPhase('battle');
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
    next.defenses = s.defenses.map((d) => ({ ...d, hp: d.maxHp, cooldown: 0, charges: d.type === 'trap' ? TRAP_CHARGES + ((d.level || 1) - 1) * 2 : d.charges }));
    next.nextId = Math.max(1, ...next.defenses.map((d) => d.id + 1)); // carried ids must never collide with new placements
    next.villageHp = Math.min(20, s.villageHp + 5);
    stateRef.current = next;
    enemyVis.current.clear(); deathsRef.current = []; particlesRef.current = []; projectilesRef.current = []; setPreview(null); setSelDefense(null); setMoveFrom(null);
    setPhase('build');
    setTick((t) => t + 1);
  };
  const retry = () => {
    press();
    stateRef.current = freshVdState(st.night, levels);
    rewardedRef.current = 0;
    enemyVis.current.clear(); deathsRef.current = []; particlesRef.current = []; projectilesRef.current = []; setPreview(null); setSelDefense(null); setMoveFrom(null);
    setPhase('build');
    setTick((t) => t + 1);
  };

  const reward = nightReward(st.night, st.villageHp);
  const enemiesLeft = st.spawnQueue.length + st.enemies.length;

  const { bgW, bgH, offX, offY } = geom();
  const clock = clockRef.current;

  return (
    <section className="vd2-screen vd11-screen vd12-screen vd13-screen vd14-screen vd15-screen vd16-screen" data-vd-version="vd19-cinematic24" aria-label={isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'} data-vd-phase={phase}>
      <h1 className="vd2-sr">{isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'}</h1>
      <div className="vd2-backdrop" aria-hidden="true" />
      <div className="vd2-stage" ref={stageRef} data-vd-board data-vd-zoom={cam.s.toFixed(2)}
        onWheel={(e) => { zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - stageRef.current!.getBoundingClientRect().left, e.clientY - stageRef.current!.getBoundingClientRect().top); }}
        onPointerDown={(e) => {
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointersRef.current.size === 2) {
            const [a, b] = [...pointersRef.current.values()];
            pinchRef.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: camRef.current.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
            dragRef.current = null;
          } else if (pointersRef.current.size === 1) {
            dragRef.current = { x: e.clientX, y: e.clientY, moved: false };
          }
        }}
        onPointerMove={(e) => {
          if (!pointersRef.current.has(e.pointerId)) return;
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const rect = stageRef.current!.getBoundingClientRect();
          if (pinchRef.current && pointersRef.current.size === 2) {
            const [a, b] = [...pointersRef.current.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            const target = pinchRef.current.s * (d / Math.max(1, pinchRef.current.d));
            zoomBy(target / camRef.current.s, pinchRef.current.cx - rect.left, pinchRef.current.cy - rect.top);
            suppressTapRef.current = Date.now();
          } else if (dragRef.current) {
            const dx = e.clientX - dragRef.current.x; const dy = e.clientY - dragRef.current.y;
            if (Math.abs(dx) + Math.abs(dy) > 7) dragRef.current.moved = true;
            if (dragRef.current.moved) {
              setCam((c) => clampCam({ ...c, x: c.x + dx, y: c.y + dy }));
              dragRef.current = { x: e.clientX, y: e.clientY, moved: true };
              suppressTapRef.current = Date.now();
            }
          }
        }}
        onPointerUp={(e) => { pointersRef.current.delete(e.pointerId); if (pointersRef.current.size < 2) pinchRef.current = null; dragRef.current = null; }}
        onPointerCancel={(e) => { pointersRef.current.delete(e.pointerId); pinchRef.current = null; dragRef.current = null; }}>
        <div className="vd5-world" data-vd-world
          style={{ transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})` }}>
        <img className="vd2-bg" src={bgImg} alt="" draggable={false} aria-hidden="true"
          style={{ width: bgW, height: bgH, left: offX, top: offY }} />
        
        {/* v8: roads + platforms are painted into the map art */}
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="vd2-firefly" aria-hidden="true"
            style={{
              left: `${8 + ((i * 61) % 84)}%`, top: `${12 + ((i * 37) % 62)}%`,
              animationDelay: `${(i % 7) * 0.9}s`, animationDuration: `${5 + (i % 5)}s`,
            }} />
        ))}

        {/* central tree = core: enemies attack it, HP visible on the tree */}
        {(() => { const tp = toPx({ x: 0.500, y: 0.298 }); return (
          <span key={leakPulse} className={`vd8-tree-core ${leakPulse ? 'is-hit' : ''}`} data-vd-tree-core
            data-vd-tree-hp={st.villageHp} aria-hidden="true"
            style={{ left: tp.x, top: tp.y, zIndex: 300 }}>
            <span className="vd8-tree-bar vd11-tree-bar"><i style={{ width: `${Math.max(0, st.villageHp / 20) * 100}%` }} /></span>
          </span> ); })()}
        {/* village gates: open by night level, closed gates locked */}
        {(Object.keys(GATE_POS) as GateId[]).map((g) => {
          const gp = GATE_POS[g];
          const open = gatesForNight(st.night).includes(g);
          const pos = toPx(gp);
          const w = gp.w * bgW * depthScale(gp.y);
          return (
            <span key={g} className={`vd5-gate ${open ? 'is-open' : 'is-closed'}`} data-vd-gate={g}
              data-vd-gate-open={open ? '1' : '0'} aria-hidden="true"
              style={{ left: pos.x, top: pos.y, width: w, zIndex: 8 + Math.round(pos.y / 4) }}>
              {open && phase === 'build' && <span className="vd11-gate-dot" aria-hidden="true">!</span>}
            </span>
          );
        })}

        {/* vd10 route indication: flowing chevrons show incoming roads before the wave */}
        {(phase === 'build' || (phase === 'battle' && st.spawned === 0)) && (
          <svg className="vd10-routes" width={geom().w} height={geom().h} aria-hidden="true" data-vd-routes>
            {gatesForNight(st.night).map((g) => {
              const pts = Array.from({ length: 49 }, (_, i) => {
                const { pt } = vdPathPoint(g, i / 48);
                const px = toPx(pt);
                return `${px.x.toFixed(1)},${px.y.toFixed(1)}`;
              }).join(' ');
              return (
                <g key={g} data-vd-route={g}>
                  <polyline points={pts} className="vd10-route-glow" />
                  <polyline points={pts} className="vd10-route-flow" />
                </g>
              );
            })}
          </svg>
        )}

        {/* vd15 cell glow layer: whole-road diamond cells;: deck polygons use each deck's measured
            top corners (same corner angle as the deck); road cells are
            small diamonds aligned to the road, fully inside road width */}
        {(() => {
          const bt = moveFrom !== null
            ? st.defenses.find((x) => x.id === moveFrom)?.type ?? null
            : selected;
          if (bt === null || (phase !== 'build' && phase !== 'battle')) return null;
          const onRoad = isOnRoadType(bt);
          const cells: { lane: number; col: number }[] = onRoad
            ? [0, 1, 2].flatMap((gl) => Array.from({ length: vdRoadCellCount(10 + gl) }, (_, col) => ({ lane: 10 + gl, col })))
            : Object.entries(EXPOSED_SLOTS).flatMap(([laneS, cols]) => cols.map((col) => ({ lane: Number(laneS), col })));
          return (
            <svg className="vd14-polys" width={geom().w} height={geom().h} aria-hidden="true" data-vd-polys>
              {cells.map(({ lane, col }) => {
                const d = st.defenses.find((x) => x.lane === lane && x.col === col);
                const isPreview = preview?.lane === lane && preview?.col === col;
                const cantAfford = !d && st.wood < DEFENSES[bt].cost;
                let points: string;
                if (onRoad) {
                  const c = lanePos(lane % 10, vdRoadCellX(col, lane), 0, true);
                  const hl = 0.016 * bgW; const hw = 0.0105 * bgW; /* vd16: diamond fully inside painted dirt width */
                  const px = -c.dirY; const py = c.dirX;
                  points = [
                    [c.x + c.dirX * hl, c.y + c.dirY * hl],
                    [c.x + px * hw, c.y + py * hw],
                    [c.x - c.dirX * hl, c.y - c.dirY * hl],
                    [c.x - px * hw, c.y - py * hw],
                  ].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
                } else {
                  const poly = VD_DECK_POLY[`${lane}-${col}`];
                  if (!poly) return null;
                  const cx = poly.reduce((a, q) => a + q.x, 0) / 4;
                  const cy = poly.reduce((a, q) => a + q.y, 0) / 4;
                  points = poly.map((q) => {
                    const px2 = toPx({ x: cx + (q.x - cx) * 0.90, y: cy + (q.y - cy) * 0.90 });
                    return `${px2.x.toFixed(1)},${px2.y.toFixed(1)}`;
                  }).join(' ');
                }
                return (
                  <polygon key={`poly-${lane}-${col}`} points={points}
                    className={`vd14-poly ${onRoad ? 'is-road' : 'is-deck'} ${d ? 'is-occupied' : ''} ${isPreview ? 'is-preview' : ''} ${cantAfford ? 'cant-afford' : ''}`}
                    data-vd-poly={`${lane}-${col}`} data-vd-poly-kind={onRoad ? 'road' : 'deck'} />
                );
              })}
            </svg>
          );
        })()}

        {/* build slots: beside-road platforms / on-road obstacle spots.
            Idle map stays clean — empty slots appear only in build mode. */}
        {(() => {
          const buildType = moveFrom !== null
            ? st.defenses.find((d) => d.id === moveFrom)?.type ?? null
            : selected;
          return (phase === 'build' || phase === 'battle') && buildType !== null;
        })() &&
          (() => {
            const bt = moveFrom !== null
              ? st.defenses.find((x) => x.id === moveFrom)?.type ?? 'lantern'
              : selected ?? 'lantern';
            const onRoad = isOnRoadType(bt);
            /* vd14: fence/trap -> small road-aligned diamond cells on the road;
               lantern/hut/tower -> deck-corner polygon glow (SVG layer) */
            const cells: { lane: number; col: number }[] = onRoad
              ? [0, 1, 2].flatMap((gl) => Array.from({ length: vdRoadCellCount(10 + gl) }, (_, col) => ({ lane: 10 + gl, col })))
              : Object.entries(EXPOSED_SLOTS).flatMap(([laneS, cols]) => cols.map((col) => ({ lane: Number(laneS), col })));
            return cells.map(({ lane, col }) => {
              const d = st.defenses.find((x) => x.lane === lane && x.col === col);
              const pos = d ? defPos(d.type, lane, col) : defPos(bt, lane, col);
              const w = onRoad && !d
                ? Math.max(34, 0.052 * bgW * depthScale(pos.bgY))
                : Math.max(58, 0.108 * bgW * depthScale(pos.bgY));
              const isPreview = preview?.lane === lane && preview?.col === col;
              const roadAngle = onRoad ? Math.atan2(lanePos(lane % 10, vdRoadCellX(col, lane), 0, true).dirY, lanePos(lane % 10, vdRoadCellX(col, lane), 0, true).dirX) * 180 / Math.PI : 0;
              const cantAfford = !d && st.wood < DEFENSES[bt].cost;
              return (
                <button key={`${lane}-${col}`} type="button"
                  className={`vd2-slot vd5-slot vd10-slot vd13-cell ${onRoad && !d ? 'is-onroad vd13-road-cell' : 'is-beside vd13-deck-cell'} ${d ? 'has-defense is-occupied' : ''} ${cantAfford ? 'cant-afford' : ''} ${phase === 'battle' ? 'is-battle' : ''} ${isPreview ? 'is-preview' : ''} ${moveFrom !== null && !d ? 'is-move-target' : ''} ${shakeSlot === `${lane}-${col}` ? 'is-shake' : ''} ${selDefense !== null && d?.id === selDefense ? 'is-selected-def' : ''}`}
                  data-vd-cell={`${lane}-${col}`} data-vd-glow={d ? 'occupied' : onRoad ? 'road' : 'deck'} data-vd-slot-kind={onRoad ? 'road' : 'beside'}
                  style={{
                    left: pos.x, top: pos.y, width: w, height: onRoad && !d ? w : Math.max(48, w * 0.58),
                    zIndex: 320 + Math.round(pos.y / 10),
                  }}
                  aria-label={d
                    ? (isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn)
                    : (isMy ? 'တည်ဆောက်ရန် နေရာ' : 'Build spot')}
                  onPointerDown={(e) => { e.preventDefault(); if (Date.now() - suppressTapRef.current < 250) return; tapCell(lane, col); }}>
                  <span className={`vd2-pad vd5-pad vd10-pad ${d ? 'is-occupied' : onRoad ? 'is-road-seg' : 'is-deck'}`} aria-hidden="true">
                    <i style={onRoad && !d ? { transform: `translate(-50%,-50%) rotate(${roadAngle}deg)` } : undefined} />
                  </span>
                </button>
              );
            });
          })()}

        {/* occupied defenses stay tappable even when slots are hidden */}
        {selected === null && moveFrom === null && st.defenses.map((d) => {
          const pos = defPos(d.type, d.lane, d.col);
          const w = Math.max(62, 0.088 * bgW * depthScale(pos.bgY));
          return (
            <button key={`occ-${d.id}`} type="button" className="vd5-occ"
              data-vd-cell={`${d.lane}-${d.col}`}
              style={{ left: pos.x, top: pos.y, width: w, height: Math.max(52, w * 0.7), zIndex: 330 + Math.round(pos.y / 10) }}
              aria-label={isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn}
              onPointerDown={(e) => { e.preventDefault(); if (Date.now() - suppressTapRef.current < 250) return; tapCell(d.lane, d.col); }} />
          );
        })}

        {/* range ring + ghost preview / selected defense ring */}
        {(() => {
          const focus = preview && selected
            ? { type: selected, lane: preview.lane, col: preview.col, ghost: true }
            : (() => { const d = st.defenses.find((x) => x.id === selDefense); return d ? { type: d.type, lane: d.lane, col: d.col, ghost: false } : null; })();
          if (!focus) return null;
          const pos = defPos(focus.type, focus.lane, focus.col);
          const ds = depthScale(pos.bgY);
          const focusDef = st.defenses.find((x) => x.id === selDefense);
          const range = DEFENSES[focus.type].range + (focus.ghost || !focusDef ? 0 : placedRangeBonus(focusDef));
          const ringW = range > 0 ? range * 2 * bgW : 0; /* vd12: ring edge = damage edge, exact */
          const w = BUILDING_W[focus.type] * bgW * ds;
          return (
            <span key="focus" className="vd2-focus" aria-hidden="true"
              style={{ left: pos.x, top: pos.y, zIndex: 315 + Math.round(pos.y / 10) }}>
              {ringW > 0 && (
                <span className="vd2-range-ring vd10-range-ring" data-vd-range-ring style={{ width: ringW, height: ringW * VD_RANGE_ELLIPSE }} />
              )}
              <span className="vd2-focus-pad" style={{ width: w * 0.92, height: w * 0.4 }} />
              {focus.ghost && (focus.type === 'trap' ? (
                <TrapArt className="vd2-ghost vd4-trap-ghost" style={{ width: w, height: w * 0.92 }} />
              ) : (
                <span className="vd2-ghost" style={{
                  width: w, height: w * (262 / 283),
                  ...sheetStyle(buildingsSheet, BUILDING_IDX[focus.type], 4),
                }} />
              ))}
            </span>
          );
        })()}

        {/* defenses, depth-sorted by ground y */}
        {st.defenses.map((d) => {
          const pos = defPos(d.type, d.lane, d.col);
          const ds = depthScale(pos.bgY);
          const w = BUILDING_W[d.type] * bgW * ds;
          const h = w * (262 / 283);
          const atkStart = guardAtk.current.get(d.id);
          const atkT = atkStart !== undefined ? clock - atkStart : 99;
          const attacking = d.type === 'hut' && atkT < 0.67;
          const atkFrame = 16 + Math.min(15, Math.floor((atkT / 0.67) * 16)); /* guard attack: anticipation/strike/recover over 0.67s */
          const target = st.enemies.filter((e) => LANE_GATES[e.lane] === LANE_GATES[d.lane % 10]).sort((a, b) => a.x - b.x)[0];
          const patrol = Math.sin(clock * 0.55 + d.id * 1.7) * 9;
          const patrolDir = Math.cos(clock * 0.55 + d.id * 1.7);
          const guardFacingRight = attacking || target
            ? (target ? lanePos(target.lane, target.x, 0).x >= pos.x : patrolDir >= 0)
            : patrolDir >= 0;
          const guardFrame = attacking ? atkFrame
            : phase === 'battle' ? Math.floor(clock * 16 + d.id * 3) % 16 : 0; /* vd19 guard 16-frame walk */
          const shakeT = defenseShake.current.get(d.id);
          const shaking = shakeT !== undefined && clock - shakeT < 0.22;
          const auraOn = false; /* vd10: no roaming range ring; range shows fixed on select/preview only */
          return (
            <span key={d.id} className={`vd2-defense ${shaking ? 'is-shaking' : ''}`} aria-hidden="true"
              style={{ left: pos.x, top: pos.y, width: w, height: h, zIndex: 10 + Math.round(pos.y / 4) }}>
              <span className="vd2-shadow" />
              {auraOn && <span className="vd2-aura" style={{ width: vdDefenseRadius(d) * 2 * bgW, height: vdDefenseRadius(d) * 2 * bgW * VD_RANGE_ELLIPSE }} />}
              {(d.type === 'lantern' || d.type === 'shrine') && <span className="vd2-glow" />}
              {d.type === 'trap' ? (
                <TrapArt className={`vd2-sprite vd4-trap ${d.id === justPlaced ? 'vd-place-drop' : ''}`} />
              ) : (
                <span className={`vd2-sprite ${d.id === justPlaced ? 'vd-place-drop' : ''}`}
                  style={sheetStyle(buildingsSheet, BUILDING_IDX[d.type], 4)} />
              )}
              {d.type === 'trap' && (
                <span className="vd4-charges" aria-hidden="true">
                  {Array.from({ length: d.charges ?? 0 }, (_, i) => <i key={i} />)}
                </span>
              )}
              {d.type === 'hut' && (
                <span className="vd2-guard"
                  style={{
                    width: 0.058 * bgW * ds, height: 0.058 * bgW * ds * (294 / 230),
                    transform: `translate(calc(-50% + ${attacking ? patrol * 0.2 : patrol}px), -100%) scaleX(${guardFacingRight ? 1 : -1})`,
                    ...sheetStyle(guardSheet, guardFrame, 32),
                  }} />
              )}
              {d.hp < d.maxHp && (
                <span className="vd2-hpbar"><i style={{ width: `${(d.hp / d.maxHp) * 100}%` }} /></span>
              )}
              {(d.level || 1) > 1 && <span className="vd2-level vd4-level">Lv.{d.level}</span>}
            </span>
          );
        })}

        {/* arcing projectiles with trails */}
        <svg className="vd2-tracers" width={geom().w} height={geom().h} aria-hidden="true">
          {projectilesRef.current.map((pr) => {
            const t = Math.min(1, pr.t);
            const arc = Math.sin(t * Math.PI) * Math.min(46, Math.hypot(pr.x2 - pr.x1, pr.y2 - pr.y1) * 0.22);
            const hx = pr.x1 + (pr.x2 - pr.x1) * t;
            const hy = pr.y1 + (pr.y2 - pr.y1) * t - arc;
            const t0 = Math.max(0, t - 0.16);
            const tx = pr.x1 + (pr.x2 - pr.x1) * t0;
            const ty = pr.y1 + (pr.y2 - pr.y1) * t0 - Math.sin(t0 * Math.PI) * Math.min(46, Math.hypot(pr.x2 - pr.x1, pr.y2 - pr.y1) * 0.22);
            const spear = pr.kind === 'hut';
            return (
              <g key={pr.id}>
                <line x1={tx} y1={ty} x2={hx} y2={hy}
                  stroke={spear ? 'rgba(216,185,138,.9)' : 'rgba(255,220,140,.55)'}
                  strokeWidth={spear ? 2.6 : 4.5} strokeLinecap="round" />
                <line x1={tx} y1={ty} x2={hx} y2={hy} stroke="#fff7e0" strokeWidth={1.4} strokeLinecap="round" />
                <circle cx={hx} cy={hy} r={spear ? 2.4 : 4} fill={spear ? '#e8eef7' : 'rgba(255,233,168,.95)'} />
              </g>
            );
          })}
        </svg>

        {/* particles */}
        {particlesRef.current.map((pt) => (
          <span key={pt.id} className="vd2-particle" aria-hidden="true"
            style={{
              left: pt.x, top: pt.y, width: pt.size, height: pt.size,
              background: pt.color, opacity: 1 - pt.ttl / pt.life,
            }} />
        ))}

        {/* enemies walking the painted paths */}
        {st.enemies.map((e) => {
          const art = ENEMY_ART[e.type];
          const pos = lanePos(e.lane, e.x, (e.offset || 0) * 0.005);
          const ds = depthScale(pos.bgY);
          const w = art.w * bgW * ds * (e.elite ? 1.30 : 1);
          const vis = enemyVis.current.get(e.id);
          const distPx = (vis?.dist || 0) * pxPerCell(e.lane);
          /* 8-frame cycle tied to ground covered: feet plant, no skating */
          const stridePhase = distPx / Math.max(3, (w * 1.15) / ENEMY_FRAMES) + (e.id % ENEMY_FRAMES);
          /* cinematic attack: 12 drawn frames, 16-tick chart on ones
             (anticipation/strike/follow/recover), no lunge transform */
          const atkFrame = cinematicFrame('attack', Math.floor(clock * 24) + e.id * 5).col;
          const frame = e.blocked ? atkFrame : Math.floor(stridePhase) % ENEMY_FRAMES;
          /* directional facing along the curved road: back up-screen,
             front down-screen, side across */
          const view = pos.dirY < -0.42 ? 'back' : pos.dirY > 0.42 ? 'front' : 'side';
          const sheet = e.blocked ? ENEMY_ATKDEATH[e.type]
            : view === 'back' ? ENEMY_BACK[e.type] : view === 'front' ? ENEMY_FRONT[e.type] : ENEMY_SHEET[e.type];
          const h = e.blocked ? w / (288 / 216) : view === 'front' ? (w * 0.62) / art.frontAspect : w / art.aspect;
          const dispW = !e.blocked && view === 'front' ? w * 0.62 : w;
          const flip = (e.blocked || view === 'side') && pos.dirX > 0.06 ? -1 : 1; /* side sprites face left */
          const spawnFade = Math.min(1, (vis?.age || 0) / 0.85);
          return (
            <span key={e.id} className={`vd2-enemy ${e.flash > 0 ? 'is-hit' : ''} ${e.slowed ? 'is-slowed' : ''} ${e.elite ? 'is-elite' : ''}`}
              data-vd-enemy={e.type} data-vd-frame={frame} data-vd-view={view}
              data-vd-elite={e.elite ? '1' : undefined} aria-hidden="true"
              style={{
                left: pos.x, top: pos.y,
                width: dispW, height: h, zIndex: 10 + Math.round(pos.y / 4),
                opacity: 0.25 + 0.75 * spawnFade,
              }}>
              <span className="vd2-shadow" style={{ opacity: 0.85 }} />
              {e.slowed && <span className="vd2-slow-ring" />}
              {(e.rooted || 0) > 0 && <span className="vd4-root-ring" />}
              {e.elite && <span className="vd4-boss-chip">{isMy ? 'ကျားကြီး ဘုရင်' : 'TIGER KING'}</span>}
              <span className="vd2-sprite"
                style={{
                  ...(e.blocked ? sheetStyle(sheet, frame, 24, 0, 2) : sheetStyle(sheet, frame, ENEMY_FRAMES)),
                  transform: `scaleX(${flip})`,
                }} />
              {e.hp < e.maxHp && (
                <span className="vd2-hpbar vd2-enemy-hp">
                  <i style={{
                    width: `${Math.max(0, (e.hp / e.maxHp) * 100)}%`,
                    background: e.hp / e.maxHp > 0.5 ? '#34d399' : e.hp / e.maxHp > 0.25 ? '#fbbf24' : '#f43f5e',
                  }} />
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
          const t = 1 - d.ttl / 1.0;
          const deathFrame = cinematicFrame('death', Math.floor(t * 24)).col;
          return (
            <span key={d.id} className="vd2-enemy vd2-death" aria-hidden="true"
              style={{
                left: pos.x, top: pos.y, width: w, height: w / (288 / 216),
                zIndex: 10 + Math.round(pos.y / 4),
              }}>
              <span className="vd2-sprite"
                style={{
                  ...sheetStyle(ENEMY_ATKDEATH[d.type], deathFrame, 24, 1, 2),
                  transform: `scaleX(${pos.dirX > 0.06 ? -1 : 1})`,
                }} />
            </span>
          );
        })}

        {floaters.map((f) => (
          <span key={f.id} className={`vd-floater vd9-floater is-${f.kind}`} aria-hidden="true"
            style={{ left: f.x, top: f.y }}>{f.text}</span>
        ))}
        {leakPulse > 0 && <span key={leakPulse} className="vd9-leak-pulse" aria-hidden="true" />}
        </div>{/* /vd5-world camera */}

        {/* zoom controls — fixed, never zoomed */}
        <div className="vd5-zoom" role="group" aria-label={isMy ? 'မြေပုံ ချဲ့/ချုံ့' : 'Map zoom'}>
          <button type="button" data-vd-zoom-in aria-label={isMy ? 'ချဲ့ကြည့်မည်' : 'Zoom in'}
            onPointerDown={(e) => { e.preventDefault(); press(); zoomBy(1.35); }}>
            <Plus className="h-5 w-5" />
          </button>
          <button type="button" data-vd-zoom-out aria-label={isMy ? 'ချုံ့ကြည့်မည်' : 'Zoom out'}
            onPointerDown={(e) => { e.preventDefault(); press(); zoomBy(0.74); }}>
            <Minus className="h-5 w-5" />
          </button>
          <button type="button" data-vd-zoom-reset aria-label={isMy ? 'မြေပုံ အပြည့်ပြန်ပြမည်' : 'Reset view'}
            onPointerDown={(e) => { e.preventDefault(); press(); resetCam(); }}>
            <Maximize className="h-4 w-4" />
          </button>
        </div>

        {/* minimap: gates + camera viewport */}
        <div className="vd7-minimap vd11-minimap" aria-hidden="true" data-vd-minimap style={{ backgroundImage: `url(${bgImg})` }}>
          {(Object.keys(GATE_POS) as GateId[]).map((g) => (
            <span key={g} className={`vd7-mm-gate ${gatesForNight(st.night).includes(g) ? 'is-open' : 'is-closed'}`}
              style={{ left: `${GATE_POS[g].x * 100}%`, top: `${GATE_POS[g].y * 100}%` }} />
          ))}
          <span className="vd7-mm-tree" style={{ left: '52%', top: '30%' }} />
          <span className="vd7-mm-view" style={{
            left: `${Math.max(0, -cam.x / (stage.w * WORLD_SCALE * cam.s)) * 100}%`,
            top: `${Math.max(0, -cam.y / (stage.h * WORLD_SCALE * cam.s)) * 100}%`,
            width: `${Math.min(100, 100 / (WORLD_SCALE * cam.s))}%`,
            height: `${Math.min(100, 100 / (WORLD_SCALE * cam.s))}%`,
          }} />
        </div>

        {banner && (
          <div className="vd-wave-banner" data-vd-banner role="status">
            <Moon className="h-6 w-6 text-amber-200" aria-hidden="true" />
            <span>{banner}</span>
          </div>
        )}

        {/* ghost confirm bar */}
        {preview && selected && (() => {
          const pos = defPos(selected, preview.lane, preview.col);
          const x = Math.min(stage.w - 164, Math.max(164, pos.x));
          const y = Math.max(86, pos.y - BUILDING_W[selected] * bgW * depthScale(pos.bgY) * 1.25);
          return (
            <div className="vd9-confirm" style={{ left: '50%', top: 'auto', bottom: 'calc(8.9rem + env(safe-area-inset-bottom, 0px))' }} role="group"
              aria-label={isMy ? 'တည်ဆောက်မှု အတည်ပြုရန်' : 'Confirm build'}>
              <span className="vd9-confirm-label">
                {isMy ? DEFENSES[selected].nameMy : DEFENSES[selected].nameEn}
                <b><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {DEFENSES[selected].cost}</b>
              </span>
              <button type="button" className="vd9-confirm-yes" data-vd-confirm onPointerDown={(e) => { e.preventDefault(); confirmPlace(); }}>
                <Check className="h-4 w-4" aria-hidden="true" /> {isMy ? 'ဆောက်မည်' : 'Build'}
              </button>
              <button type="button" className="vd9-confirm-no" data-vd-cancel
                aria-label={isMy ? 'မဆောက်တော့ပါ' : 'Cancel'}
                onPointerDown={(e) => { e.preventDefault(); press(); setPreview(null); }}>
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })()}

        {/* vd12 selected-defense sheet: compact professional bottom sheet */}
        {selDefense !== null && !preview && (() => {
          const d = st.defenses.find((x) => x.id === selDefense);
          if (!d) return null;
          const def = DEFENSES[d.type];
          const refund = Math.floor((d.invested ?? def.cost) / 2);
          const upCost = placedUpgradeCost(d);
          const lvl = d.level || 1;
          const dmg = Math.round(def.damage * placedMultiplier(d));
          const rng = (vdDefenseRadius(d) * 10).toFixed(1);
          return (
            <div className="vd12-sheet" data-vd-sheet role="group"
              aria-label={isMy ? def.nameMy : def.nameEn}>
              <div className="vd12-sheet-head">
                {d.type === 'trap' ? <TrapArt className="vd12-sheet-img" /> : (
                  <span className="vd12-sheet-img" aria-hidden="true" style={sheetStyle(buildingsSheet, BUILDING_IDX[d.type], 4)} />
                )}
                <span className="vd12-sheet-title">
                  <b>{isMy ? def.nameMy : def.nameEn}</b>
                  <small aria-label={`Lv.${lvl}`}>{'★'.repeat(lvl)}{'☆'.repeat(3 - lvl)} Lv.{lvl}{d.branch ? (d.branch === 'power' ? ' ⚡' : ' 🎯') : ''}</small>
                </span>
                <span className="vd12-sheet-hp">
                  <i style={{ width: `${Math.max(0, (d.hp / d.maxHp) * 100)}%` }} />
                  <small>{Math.ceil(d.hp)}/{d.maxHp} ❤️</small>
                </span>
                <button type="button" className="vd12-sheet-close" aria-label={isMy ? 'ပိတ်မည်' : 'Close'}
                  onPointerDown={(e) => { e.preventDefault(); press(); setSelDefense(null); setMoveFrom(null); }}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="vd12-sheet-stats">
                {def.damage > 0 && <span>⚔️ {isMy ? 'ထိခိုက်မှု' : 'DMG'} <b>{dmg}</b></span>}
                {def.range > 0 && <span>◎ {isMy ? 'အကွာအဝေး' : 'RNG'} <b>{rng}</b></span>}
                {def.rate > 0 && <span>⏱ {(1 / def.rate).toFixed(1)}/s</span>}
                {d.type === 'trap' && <span>🪤 {isMy ? 'ကျန်အကြိမ်' : 'Charges'} <b>{d.charges ?? 0}</b></span>}
                {d.type === 'fence' && <span>🧱 {isMy ? 'ပိတ်ဆို့မှု' : 'Blocker'}</span>}
              </div>
              <div className="vd12-sheet-actions">
                {upCost !== null && lvl < 2 && (
                  <button type="button" className="vd12-btn vd12-btn-up" data-vd-upgrade
                    onPointerDown={(e) => { e.preventDefault(); upgradeSelected(); }}>
                    <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
                    {isMy ? `Lv.2 မြှင့်` : 'Upgrade Lv.2'} <b><TreePine className="h-3.5 w-3.5" aria-hidden="true" />{upCost}</b>
                  </button>
                )}
                {upCost !== null && lvl >= 2 && (
                  <>
                    <button type="button" className="vd12-btn vd12-btn-up" data-vd-upgrade-power
                      onPointerDown={(e) => { e.preventDefault(); upgradeSelected('power'); }}>
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      {isMy ? 'Lv.3 အားပြင်း' : 'Lv.3 Power'} <b><TreePine className="h-3.5 w-3.5" aria-hidden="true" />{upCost}</b>
                    </button>
                    <button type="button" className="vd12-btn vd12-btn-up" data-vd-upgrade-range
                      onPointerDown={(e) => { e.preventDefault(); upgradeSelected('range'); }}>
                      <Crosshair className="h-4 w-4" aria-hidden="true" />
                      {isMy ? 'Lv.3 အဝေးပစ်' : 'Lv.3 Range'} <b><TreePine className="h-3.5 w-3.5" aria-hidden="true" />{upCost}</b>
                    </button>
                  </>
                )}
                {phase === 'build' && (
                  <button type="button" className="vd12-btn" data-vd-move aria-label={isMy ? 'ရွှေ့မည်' : 'Move'}
                    onPointerDown={(e) => { e.preventDefault(); press(); setMoveFrom(moveFrom === d.id ? null : d.id); }}>
                    <Move className="h-4 w-4" aria-hidden="true" /> {isMy ? 'ရွှေ့' : 'Move'}
                  </button>
                )}
                <button type="button" className="vd12-btn vd12-btn-sell" data-vd-sell
                  onPointerDown={(e) => { e.preventDefault(); sellSelected(); }}>
                  <Coins className="h-4 w-4" aria-hidden="true" /> {isMy ? 'ရောင်း' : 'Sell'} +{refund}
                </button>
              </div>
            </div>
          );
        })()}

        {moveFrom !== null && (
          <div className="vd9-tutorial" role="status">
            {isMy ? 'ရွှေ့ချင်တဲ့ လင်းနေတဲ့နေရာကို နှိပ်ပါ' : 'Tap a glowing spot to move it there'}
          </div>
        )}

        {/* wave preview: open gates + incoming composition */}
        {phase === 'build' && (() => {
          const open = gatesForNight(st.night);
          const counts = st.spawnQueue.reduce<Record<string, number>>((m, t) => { m[t] = (m[t] || 0) + 1; return m; }, {});
          return (
            <div className="vd5-preview" data-vd-preview data-vd-open-gates={open.join(',')} role="status">
              <span className="vd5-preview-gates">
                {open.map((g) => (
                  <span key={g} className="is-open">🚪 {isMy ? GATE_POS[g].labelMy : GATE_POS[g].labelEn}</span>
                ))}
              </span>
              <span className="vd5-preview-enemies">
                {(Object.keys(counts) as EnemyType[]).map((t) => (
                  <span key={t}>{isMy ? ENEMIES[t].nameMy : ENEMIES[t].nameEn} ×{counts[t]}</span>
                ))}
                {st.night % 5 === 0 && <span className="is-boss">{isMy ? '👑 ကျားကြီး ဘုရင်' : '👑 Tiger King'}</span>}
              </span>
            </div>
          );
        })()}

        {/* HUD */}
        <div className="vd2-hud-top">
          <span className="vd2-pill" data-vd-hp
            aria-label={isMy ? `ည ${st.night}၊ အပင်ကြီး အသက် ${st.villageHp}` : `Night ${st.night}, Great Tree HP ${st.villageHp}`}>
            <Moon className="h-4 w-4 text-amber-200" aria-hidden="true" />
            <b className="tabular-nums">{st.night}</b>
            <span className="vd2-pill-sep" aria-hidden="true" />
            <span key={leakPulse} className={`vd-hearts ${leakPulse ? 'vd9-hearts-shake' : ''}`} aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <Heart key={i} className={`h-4 w-4 ${st.villageHp > i * 4 ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`} />
              ))}
            </span>
          </span>
          <span key={woodShake} className={`vd2-pill ${woodShake ? 'vd9-wood-shake' : ''}`} data-vd-wood aria-label={isMy ? `သစ်သား ${st.wood}` : `${st.wood} wood`}>
            <TreePine className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            <b className="tabular-nums">{st.wood}</b>
          </span>
          {phase === 'battle' && st.combo >= 2 && (
            <span className="vd2-pill vd4-combo" data-vd-combo={st.combo}
              aria-label={isMy ? `ဆက်တိုက် သတ်မှု ${st.combo}` : `${st.combo} kill combo`}>
              <Flame className="h-4 w-4 text-orange-300" aria-hidden="true" />
              <b className="tabular-nums">×{st.combo}</b>
            </span>
          )}
          {phase === 'battle' && (
            <span className="vd2-pill vd2-pill-enemies">
              <Shield className="h-4 w-4 text-amber-200" aria-hidden="true" />
              <b className="tabular-nums">{enemiesLeft}</b>
            </span>
          )}
          <span className="vd2-hud-spacer" />
          <button type="button" className="vd2-exit" data-vd-help
            aria-label={isMy ? 'ကစားနည်း' : 'How to play'}
            onClick={() => { press(); if (phase === 'battle') setPaused(true); setShowHelp(true); }}>
            <HelpCircle className="h-5 w-5" />
          </button>
          <button type="button" className="vd2-exit" onClick={() => { press(); onBack(); }}
            aria-label={isMy ? 'ထွက်မည်' : 'Exit'}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {phase === 'battle' && (() => {
          const total = st.killed + st.leaked + enemiesLeft;
          const done = total > 0 ? (st.killed + st.leaked) / total : 0;
          return (
            <div className="vd9-wave-progress" data-vd-progress aria-hidden="true">
              <i style={{ width: `${Math.round(done * 100)}%` }} />
            </div>
          );
        })()}

        {/* bottom dock: hint/controls row + build cards */}
        <div className="vd2-dock">
          <div className="vd2-dock-row">
            {noti && (
              <div className="vd12-noti" data-vd-noti role="status">
                {noti === 'trap' ? <TrapArt className="vd12-noti-img" /> : (
                  <span className="vd12-noti-img" aria-hidden="true" style={sheetStyle(buildingsSheet, BUILDING_IDX[noti], 4)} />
                )}
                <span className="vd12-noti-text">
                  <b>{isMy ? DEFENSES[noti].nameMy : DEFENSES[noti].nameEn}</b>
                  <small>{isMy
                    ? (isOnRoadType(noti) ? 'လင်းနေတဲ့ လမ်းပေါ်နေရာကို နှိပ်ပါ' : 'လင်းနေတဲ့ ပလက်ဖောင်းကို နှိပ်ပါ')
                    : (isOnRoadType(noti) ? 'Tap a glowing road spot' : 'Tap a glowing platform')}</small>
                </span>
                <span className="vd12-noti-cost"><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {DEFENSES[noti].cost}</span>
              </div>
            )}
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
                  onPointerDown={(e) => { e.preventDefault(); press(); setSelected(selected === type ? null : type); setNoti(selected === type ? null : type); setPreview(null); setSelDefense(null); setMoveFrom(null); }}>
                  {type === 'trap' ? (
                    <TrapArt className="vd2-card-img vd4-trap-card" />
                  ) : (
                    <span className="vd2-card-img" aria-hidden="true"
                      style={sheetStyle(buildingsSheet, BUILDING_IDX[type], 4)} />
                  )}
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

      {paused && phase === 'battle' && !showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-vd-pause-overlay
          aria-label={isMy ? 'ခဏရပ်ထားသည်' : 'Paused'}>
          <div className="vd-overlay-card aaa-frame">
            <h2 className="aaa-gold-text vd-overlay-title">{isMy ? 'ခဏရပ်ထားသည်' : 'Paused'}</h2>
            <p className="vd-overlay-detail">
              {isMy ? `ည ${st.night} · ရန်သူ ${enemiesLeft} ကောင် ကျန်သေးသည်` : `Night ${st.night} · ${enemiesLeft} enemies left`}
            </p>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-vd-resume
                onClick={() => { press(); setPaused(false); }}>
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                {isMy ? 'ဆက်ကစားမည်' : 'Resume'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" data-vd-pause-help
                onClick={() => { press(); setShowHelp(true); }}>
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ကစားနည်း' : 'How to Play'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" data-vd-pause-restart
                onClick={() => { setPaused(false); retry(); }}>
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ည အစက ပြန်စမည်' : 'Restart Night'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start"
                onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-vd-help-overlay
          aria-label={isMy ? 'ကစားနည်း' : 'How to play'}>
          <div className="vd-overlay-card aaa-frame vd9-help-card">
            <h2 className="aaa-gold-text vd-overlay-title">{isMy ? 'ကစားနည်း' : 'How to Play'}</h2>
            <ol className="vd9-help-steps">
              <li>{isMy ? 'အောက်က ကတ်တစ်ခုကို ရွေးပါ' : 'Pick a defense card below'}</li>
              <li>{isMy ? 'ချလို့ရတဲ့နေရာတွေ လင်းလာမည် — ပလက်ဖောင်းစင် သို့မဟုတ် လမ်းပေါ်နေရာကို နှိပ်ပါ၊ ပုံရိပ်နဲ့ ပစ်ခတ်နိုင်တဲ့ အကွာအဝေး ပေါ်လာမည်' : 'Buildable spots glow — tap a glowing platform deck or road spot for a ghost preview and its fixed range ring'}</li>
              <li>{isMy ? '“ဆောက်မည်” နှိပ်ပါ (နေရာကို ထပ်နှိပ်ရင်လည်း ဆောက်မည်)' : 'Tap Build (or tap the pad again)'}</li>
              <li>{isMy ? 'ဆောက်ထားတာကို နှိပ်ရင် ရောင်းလို့/ရွှေ့လို့ ရသည်' : 'Tap a built defense to sell or move it'}</li>
              <li>{isMy ? 'ရန်သူတွေ လမ်းအတိုင်း အလယ်အပင်ကြီးဆီ လာတိုက်မယ် — အပင်ဆီ မရောက်အောင် လမ်းပေါ် အတားအဆီးချပြီး ကာကွယ်ပါ။ အပင် အသက် ၀ ဖြစ်ရင် ရှုံးမည်' : 'Enemies follow roads to attack the Great Tree — block them before they reach it. Tree HP 0 = defeat'}</li>
            </ol>
            <ol className="vd9-help-steps">
              <li>{isMy ? 'ဆောက်ထားတာကို နှိပ်ပြီး သစ်သားနဲ့ အဆင့် ၃ အထိ မြှင့်နိုင်သည်' : 'Tap a built defense to upgrade it to Lv.3 with wood'}</li>
              <li>{isMy ? 'ရန်သူ ဆက်တိုက် သတ်ရင် 🔥 combo တက်ပြီး သစ်သား အပိုရသည်' : 'Chain kills for a 🔥 combo and bonus wood'}</li>
              <li>{isMy ? '၅ ညတိုင်းမှာ ကျားကြီး ဘုရင် ပေါ်လာမည် — ထောင်ချောက် မတိုးပါ' : 'Every 5th night the Tiger King comes — snares cannot root him'}</li>
              <li>{isMy ? 'ညများလာလေ ဝင်ပေါက် များလာမည် — ည ၁-၂: ၁ ပေါက်၊ ည ၃-၄: ၂ ပေါက်၊ ည ၅+: ၃ ပေါက်' : 'More gates open as nights rise — N1-2: 1 gate, N3-4: 2 gates, N5+: 3 gates'}</li>
              <li>{isMy ? 'ခြံစည်းရိုး/ထောင်ချောက်ကို လမ်းပေါ်၊ အခြားကာကွယ်မှုကို လမ်းဘေးမှာ ချပါ။ ကတ်မရွေးထားရင် နေရာတွေ မပေါ်ပါ' : 'Fences/snares go ON roads; other defenses beside roads. Spots hide until a card is picked'}</li>
              <li>{isMy ? 'လက်နှစ်ချောင်း ချဲ့/ချုံ့ သို့မဟုတ် +/− ခလုတ်နဲ့ မြေပုံကို အသေးစိတ် ကြည့်နိုင်သည်' : 'Pinch or use +/− to zoom the map for detailed planning'}</li>
              <li>{isMy ? 'Lv.3 မှာ အားပြင်း ⚡ သို့မဟုတ် အဝေးပစ် 🎯 ရွေးနိုင်သည်' : 'At Lv.3 choose Power ⚡ or Range 🎯 branch'}</li>
            </ol>
            <div className="vd9-help-list">
              {DEFENSE_ORDER.map((type) => (
                <div key={type} className="vd9-help-row">
                  {type === 'trap' ? (
                    <TrapArt className="vd9-help-img" />
                  ) : (
                    <span className="vd9-help-img" aria-hidden="true"
                      style={sheetStyle(buildingsSheet, BUILDING_IDX[type], 4)} />
                  )}
                  <span className="vd9-help-text">
                    <b>{isMy ? DEFENSES[type].nameMy : DEFENSES[type].nameEn}</b>
                    <small>{isMy ? DEFENSES[type].descMy : DEFENSES[type].descEn}</small>
                  </span>
                  <span className="vd9-help-cost"><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {DEFENSES[type].cost}</span>
                </div>
              ))}
              {(Object.keys(ENEMIES) as EnemyType[]).map((type) => (
                <div key={type} className="vd9-help-row">
                  <span className="vd9-help-img vd9-help-enemy" aria-hidden="true"
                    style={{
                      ...sheetStyle(ENEMY_SHEET[type], 0, ENEMY_FRAMES),
                      width: '2.9rem', height: `${2.9 / ENEMY_ART[type].aspect}rem`,
                    }} />
                  <span className="vd9-help-text">
                    <b>{isMy ? ENEMIES[type].nameMy : ENEMIES[type].nameEn}</b>
                    <small>{isMy
                      ? `အသက် ${ENEMIES[type].hp} · ဝင်လျှင် ရွာ -${ENEMIES[type].damage} ❤️`
                      : `HP ${ENEMIES[type].hp} · leak costs village -${ENEMIES[type].damage} ❤️`}</small>
                  </span>
                  <span className="vd9-help-cost"><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> +{ENEMIES[type].reward}</span>
                </div>
              ))}
            </div>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-vd-help-close
                onClick={() => { press(); setShowHelp(false); }}>
                <Check className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'နားလည်ပါပြီ' : 'Got It'}
              </button>
            </div>
          </div>
        </div>
      )}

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
