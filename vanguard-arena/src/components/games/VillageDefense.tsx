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
  DEFENSES, ENEMIES, TRAP_CHARGES, VD_COLS, VD_LANES, battleOver, freshVdState, gatesForNight,
  isOnRoadType, moveDefense, nightReward, placeDefense, placedMultiplier, placedRangeBonus, placedUpgradeCost,
  removeDefense, stepVd, upgradePlacedDefense,
  type DefenseType, type EnemyType, type GateId, type VdState,
} from '../../games/villageDefense.ts';
import { MotionCharacter, PlayerCharacter } from '../CharacterSprites.tsx';
import bgImg from '../../assets/characters/vd2-bg.svg';
import boarSheet from '../../assets/characters/vd3-boar-walk.svg';
import monkeySheet from '../../assets/characters/vd3-monkey-walk.svg';
import thiefSheet from '../../assets/characters/vd3-thief-walk.svg';
import tigerSheet from '../../assets/characters/vd3-tiger-walk.svg';
import boarBack from '../../assets/characters/vd3-boar-back.svg';
import monkeyBack from '../../assets/characters/vd3-monkey-back.svg';
import thiefBack from '../../assets/characters/vd3-thief-back.svg';
import tigerBack from '../../assets/characters/vd3-tiger-back.svg';
import buildingsSheet from '../../assets/characters/vd2-buildings.svg';
import guardSheet from '../../assets/characters/vd2-guard.svg';

const ENEMY_SHEET: Record<EnemyType, string> = {
  boar: boarSheet, monkey: monkeySheet, thief: thiefSheet, tiger: tigerSheet,
};
/* back-view cycles for enemies walking up-screen away from camera */
const ENEMY_BACK: Record<EnemyType, string> = {
  boar: boarBack, monkey: monkeyBack, thief: thiefBack, tiger: tigerBack,
};
const ENEMY_FRAMES = 8;
/* frame canvas aspect (w/h) + display width as fraction of painted-bg width */
const ENEMY_ART: Record<EnemyType, { aspect: number; w: number }> = {
  boar: { aspect: 322 / 214, w: 0.132 },
  monkey: { aspect: 186 / 214, w: 0.094 },
  thief: { aspect: 169 / 214, w: 0.089 },
  tiger: { aspect: 404 / 214, w: 0.162 },
};
const BUILDING_IDX: Record<DefenseType, number> = { lantern: 0, fence: 1, hut: 2, shrine: 3, trap: 0 };
const BUILDING_W: Record<DefenseType, number> = { lantern: 0.102, fence: 0.158, hut: 0.172, shrine: 0.146, trap: 0.118 };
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
const BG_ASPECT = 960 / 1680;
/* v7: village world is larger than the phone screen; camera pans/zooms over it */
const WORLD_SCALE = 1.5;
/* wooden village gate drawn in code: posts, roof, doors open/closed */
const GateArt: React.FC<{ open: boolean; className?: string; style?: React.CSSProperties }> = ({ open, className, style }) => (
  <svg className={className} style={style} viewBox="0 0 120 104" aria-hidden="true">
    <ellipse cx="60" cy="98" rx="52" ry="7" fill="rgba(0,0,0,.5)" />
    <path d="M6 34 L60 8 L114 34 L104 42 L60 20 L16 42 Z" fill="#5b3a22" stroke="#3d2716" strokeWidth="2" />
    <path d="M14 40 L60 18 L106 40" fill="none" stroke="#d8b98a" strokeWidth="2.4" />
    <rect x="16" y="38" width="9" height="58" rx="2" fill="#6f4a2c" stroke="#45301c" strokeWidth="1.6" />
    <rect x="95" y="38" width="9" height="58" rx="2" fill="#6f4a2c" stroke="#45301c" strokeWidth="1.6" />
    <rect x="14" y="50" width="92" height="7" fill="#7c5636" stroke="#45301c" strokeWidth="1.4" />
    {open ? (
      <>
        <path d="M25 57 L8 66 L8 96 L25 96 Z" fill="#8a6238" stroke="#45301c" strokeWidth="1.6" />
        <path d="M95 57 L112 66 L112 96 L95 96 Z" fill="#8a6238" stroke="#45301c" strokeWidth="1.6" />
        <circle cx="20" cy="46" r="4.5" fill="#ffd98a" /><circle cx="100" cy="46" r="4.5" fill="#ffd98a" />
      </>
    ) : (
      <>
        {[27, 40, 53, 66, 79].map((x) => (
          <rect key={x} x={x} y="57" width="11" height="39" fill="#7c5636" stroke="#45301c" strokeWidth="1.4" />
        ))}
        <rect x="25" y="70" width="70" height="7" fill="#5b3a22" stroke="#3d2716" strokeWidth="1.4" />
        <rect x="52" y="76" width="16" height="13" rx="3" fill="#3a3f4a" stroke="#c9a86a" strokeWidth="1.8" />
        <circle cx="60" cy="82" r="3" fill="#c9a86a" />
      </>
    )}
  </svg>
);
const GATE_POS: Record<GateId, { x: number; y: number; w: number; labelMy: string; labelEn: string }> = {
  bottom: { x: 0.330, y: 0.850, w: 0.175, labelMy: 'တောင်ဂိတ်', labelEn: 'South Gate' },
  tl: { x: 0.175, y: 0.155, w: 0.150, labelMy: 'အနောက်မြောက်ဂိတ်', labelEn: 'NW Gate' },
  tr: { x: 0.825, y: 0.170, w: 0.150, labelMy: 'အရှေ့မြောက်ဂိတ်', labelEn: 'NE Gate' },
};

/* Painted paths in bg fractions (x right, y down), spawn → village center. */
type Pt = { x: number; y: number };
const PATHS: Record<string, Pt[]> = {
  tl: [
    { x: -0.02, y: 0.085 }, { x: 0.06, y: 0.115 }, { x: 0.145, y: 0.135 },
    { x: 0.205, y: 0.175 }, { x: 0.185, y: 0.235 }, { x: 0.235, y: 0.290 },
    { x: 0.205, y: 0.355 }, { x: 0.275, y: 0.410 }, { x: 0.365, y: 0.445 },
    { x: 0.425, y: 0.458 },
  ],
  tr: [
    { x: 1.02, y: 0.095 }, { x: 0.94, y: 0.125 }, { x: 0.855, y: 0.150 },
    { x: 0.795, y: 0.195 }, { x: 0.825, y: 0.255 }, { x: 0.765, y: 0.315 },
    { x: 0.805, y: 0.375 }, { x: 0.700, y: 0.425 }, { x: 0.598, y: 0.449 },
    { x: 0.512, y: 0.458 },
  ],
  bottom: [
    { x: 0.255, y: 1.01 }, { x: 0.285, y: 0.925 }, { x: 0.360, y: 0.845 },
    { x: 0.330, y: 0.765 }, { x: 0.420, y: 0.705 }, { x: 0.395, y: 0.625 },
    { x: 0.475, y: 0.560 }, { x: 0.445, y: 0.500 }, { x: 0.454, y: 0.464 },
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
  /* lane 0 — TL path west: plaza / dirt / path-edge grass */
  [
    { x: 0.325, y: 0.452 }, { x: 0.245, y: 0.420 }, { x: 0.205, y: 0.365 },
    { x: 0.215, y: 0.315 }, { x: 0.200, y: 0.238 }, { x: 0.150, y: 0.185 },
    { x: 0.150, y: 0.185 },
  ],
  /* lane 1 — TR path east: plaza / dirt corridor / grass */
  [
    { x: 0.578, y: 0.464 }, { x: 0.678, y: 0.448 }, { x: 0.775, y: 0.395 },
    { x: 0.845, y: 0.360 }, { x: 0.830, y: 0.270 }, { x: 0.855, y: 0.210 },
    { x: 0.855, y: 0.210 },
  ],
  /* lane 2 — bottom path west: plaza / dirt / gate grass */
  [
    { x: 0.395, y: 0.490 }, { x: 0.405, y: 0.560 }, { x: 0.395, y: 0.630 },
    { x: 0.335, y: 0.710 }, { x: 0.315, y: 0.750 }, { x: 0.315, y: 0.750 },
    { x: 0.315, y: 0.750 },
  ],
  /* lane 3 — TL inner only (outer ground is banyan canopy / hall roof) */
  [
    { x: 0.470, y: 0.450 }, { x: 0.380, y: 0.408 }, { x: 0.325, y: 0.350 },
    { x: 0.325, y: 0.350 }, { x: 0.325, y: 0.350 }, { x: 0.325, y: 0.350 },
    { x: 0.325, y: 0.350 },
  ],
  /* lane 4 — bottom path east: dirt / grass inside fence */
  [
    { x: 0.535, y: 0.500 }, { x: 0.545, y: 0.565 }, { x: 0.540, y: 0.635 },
    { x: 0.505, y: 0.695 }, { x: 0.465, y: 0.750 }, { x: 0.465, y: 0.750 },
    { x: 0.465, y: 0.750 },
  ],
];
/* only these pads exist on screen — every one hand-checked on painted
   ground (never roof / canopy / water / under the dock) */
const EXPOSED_SLOTS: Record<number, number[]> = {
  0: [0, 1, 2, 3, 4, 5], 1: [0, 1, 2, 3, 4, 5], 2: [0, 1, 2, 3, 4],
  3: [0, 1, 2], 4: [0, 1, 2, 3, 4],
};

/* Catmull-Rom spline through the painted-path waypoints, arclength
   sampled once — enemies follow smooth curves, no corner snapping. */
const splineCache = new Map<string, { pts: Pt[]; cum: number[]; total: number }>();
function splineOf(key: string) {
  const hit = splineCache.get(key);
  if (hit) return hit;
  const path = PATHS[key];
  const ext = [path[0], ...path, path[path.length - 1]];
  const pts: Pt[] = [];
  for (let i = 1; i < ext.length - 2; i++) {
    const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
    for (let j = 0; j < 24; j++) {
      const t = j / 24; const t2 = t * t; const t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  pts.push(path[path.length - 1]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot((pts[i].x - pts[i - 1].x) * BG_ASPECT, pts[i].y - pts[i - 1].y));
  }
  const entry = { pts, cum, total: cum[cum.length - 1] };
  splineCache.set(key, entry);
  return entry;
}
function pathPoint(key: string, p: number): { pt: Pt; dir: Pt } {
  const { pts, cum, total } = splineOf(key);
  const d = Math.min(1, Math.max(0, p)) * total;
  let lo = 0; let hi = cum.length - 1;
  while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
  const seg = cum[hi] - cum[lo] || 1;
  const t = (d - cum[lo]) / seg;
  const a = pts[lo]; const b = pts[hi];
  const dir = { x: b.x - a.x, y: b.y - a.y };
  const dl = Math.hypot(dir.x, dir.y) || 1;
  return { pt: { x: a.x + dir.x * t, y: a.y + dir.y * t }, dir: { x: dir.x / dl, y: dir.y / dl } };
}
const pathLenFrac = (key: string) => splineOf(key).total;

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
      lantern: u.lantern || 1, fence: u.fence || 1, hut: u.hut || 1, shrine: u.shrine || 1, trap: 1,
    } as Record<DefenseType, number>;
  }, []);
  const stateRef = React.useRef<VdState>(freshVdState(1, levels));
  const [phase, setPhase] = React.useState<Phase>('build');
  const [selected, setSelected] = React.useState<DefenseType | null>(null);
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
    setCam(clampCam({ s: 0.74, x: (w - w * WORLD_SCALE * 0.74) / 2, y: (h - h * WORLD_SCALE * 0.74) / 2 }));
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
    const scale = Math.max(w / 960, h / 1680);
    const bw = 960 * scale; const bh = 1680 * scale;
    return { w, h, bgW: bw, bgH: bh, offX: (w - bw) / 2, offY: (h - bh) / 2 };
  };
  const toPx = (pt: Pt) => { const g = geom(); return { x: g.offX + pt.x * g.bgW, y: g.offY + pt.y * g.bgH }; };
  const lanePos = (lane: number, x: number, lateral: number) => {
    const g = geom();
    const def = LANES[lane];
    const { pt, dir } = pathPoint(def.path, progressOf(x));
    const dpx = { x: dir.x * g.bgW, y: dir.y * g.bgH };
    const dl = Math.hypot(dpx.x, dpx.y) || 1;
    const perp = { x: -dpx.y / dl, y: dpx.x / dl };
    const base = toPx(pt);
    const off = (def.side * 0.011 + lateral) * g.bgW;
    return {
      x: base.x + perp.x * off, y: base.y + perp.y * off,
      dirX: dpx.x / dl, dirY: dpx.y / dl, bgY: pt.y,
    };
  };
  const slotPos = (lane: number, col: number) => {
    const g = geom();
    const pt = SLOT_POS[lane][col];
    const pos = { ...toPx(pt), bgY: pt.y };
    pos.x = Math.min(g.w - 26, Math.max(26, pos.x));
    pos.y = Math.min(g.h - 40, Math.max(62, pos.y));
    return pos;
  };
  /* fences stand ON the path they block; other defenses beside it */
  const defPos = (type: DefenseType, lane: number, col: number) =>
    type === 'fence' || type === 'trap' ? lanePos(lane, col + 0.55, 0) : slotPos(lane, col);
  const pxPerCell = (lane: number) => (pathLenFrac(LANES[lane].path) / BG_ASPECT) * geom().bgW / 8.05;
  const sheetStyle = (sheet: string, frame: number, frames: number): React.CSSProperties => ({
    backgroundImage: `url(${sheet})`,
    backgroundSize: `${frames * 100}% 100%`,
    backgroundPosition: `${(frame * 100) / (frames - 1)}% 0`,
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
        if (e.blocked && Math.random() < dt * 2.2) {
          const pos = lanePos(e.lane, e.x, (e.offset || 0) * 0.014);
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
          ttl: 0.7,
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
        const pos = lanePos(leak.lane, 0.3, 0);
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
        press(); setMoveFrom(null); setSelDefense(from.id);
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
    <section className="vd2-screen" aria-label={isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'} data-vd-phase={phase}>
      <h1 className="vd2-sr">{isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'}</h1>
      <div className="vd2-backdrop" aria-hidden="true" style={{ backgroundImage: `url(${bgImg})` }} />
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
        <span className="vd2-vignette" aria-hidden="true" />
        {/* v7 curved village roads: warm dirt ribbons, distinct from decks */}
        <svg className="vd7-roads" width={geom().w} height={geom().h} aria-hidden="true" data-vd-roads>
          {(['tl', 'tr', 'bottom'] as const).map((key) => {
            const d = splineOf(key).pts.map((pt, i) => {
              const px = toPx(pt);
              return `${i === 0 ? 'M' : 'L'}${px.x.toFixed(1)} ${px.y.toFixed(1)}`;
            }).join(' ');
            return (
              <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d={d} stroke="rgba(30,20,12,.9)" strokeWidth={bgW * 0.078} />
                <path d={d} stroke="#6e5136" strokeWidth={bgW * 0.068} />
                <path d={d} stroke="#856243" strokeWidth={bgW * 0.054} />
                <path d={d} stroke="#9c764e" strokeWidth={bgW * 0.030} opacity=".8" />
                <path d={d} stroke="rgba(255,233,190,.5)" strokeWidth={3}
                  strokeDasharray="2 16" />
              </g>
            );
          })}
        </svg>
        {/* v7 roadside wooden platforms: raised decks, empty space reserved.
            No slot shapes here — square grid appears only in build mode. */}
        {Object.entries(EXPOSED_SLOTS).flatMap(([laneS, cols]) => {
          const lane = Number(laneS);
          return cols.map((col) => {
            const pos = slotPos(lane, col);
            const w = 0.096 * bgW * depthScale(pos.bgY);
            return (
              <span key={`deck-${lane}-${col}`} className="vd7-deck" aria-hidden="true" data-vd-deck
                style={{ left: pos.x, top: pos.y, width: w, height: w * 0.62,
                  zIndex: 6 + Math.round(pos.y / 4) }}>
                <i /><i /><i /><i />
              </span>
            );
          });
        })}
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="vd2-firefly" aria-hidden="true"
            style={{
              left: `${8 + ((i * 61) % 84)}%`, top: `${12 + ((i * 37) % 62)}%`,
              animationDelay: `${(i % 7) * 0.9}s`, animationDuration: `${5 + (i % 5)}s`,
            }} />
        ))}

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
              <GateArt open={open} className="vd5-gate-art" />
              <span className="vd5-gate-label">
                {open ? (isMy ? gp.labelMy : gp.labelEn) : <><Lock className="h-3 w-3" aria-hidden="true" /> {isMy ? gp.labelMy : gp.labelEn}</>}
              </span>
            </span>
          );
        })}

        {/* build slots: beside-road platforms / on-road obstacle spots.
            Idle map stays clean — empty slots appear only in build mode. */}
        {(() => {
          const buildType = moveFrom !== null
            ? st.defenses.find((d) => d.id === moveFrom)?.type ?? null
            : selected;
          return (phase === 'build' || phase === 'battle') && buildType !== null;
        })() &&
          Object.entries(EXPOSED_SLOTS).flatMap(([laneS, cols]) => {
            const lane = Number(laneS);
            return cols.map((col) => {
              const d = st.defenses.find((x) => x.lane === lane && x.col === col);
              const bt0 = moveFrom !== null ? st.defenses.find((x) => x.id === moveFrom)?.type : selected;
              if (!d && bt0 && isOnRoadType(bt0) && lane > 2) return null;
              const buildType = moveFrom !== null
                ? st.defenses.find((x) => x.id === moveFrom)?.type ?? 'lantern'
                : selected ?? 'lantern';
              const onRoad = isOnRoadType(buildType);
              const pos = d ? defPos(d.type, lane, col) : defPos(buildType, lane, col);
              const w = Math.max(62, 0.088 * bgW * depthScale(pos.bgY));
              const isPreview = preview?.lane === lane && preview?.col === col;
              return (
                <button key={`${lane}-${col}`} type="button"
                  className={`vd2-slot vd5-slot ${onRoad && !d ? 'is-onroad' : 'is-beside'} ${d ? 'has-defense' : ''} ${phase === 'battle' ? 'is-battle' : ''} ${isPreview ? 'is-preview' : ''} ${moveFrom !== null && !d ? 'is-move-target' : ''} ${shakeSlot === `${lane}-${col}` ? 'is-shake' : ''} ${selDefense !== null && d?.id === selDefense ? 'is-selected-def' : ''}`}
                  data-vd-cell={`${lane}-${col}`} data-vd-grid={d ? undefined : '1'} data-vd-slot-kind={d ? (isOnRoadType(d.type) ? 'road' : 'beside') : onRoad ? 'road' : 'beside'}
                  style={{
                    left: pos.x, top: pos.y, width: w, height: Math.max(48, w * 0.58),
                    zIndex: 320 + Math.round(pos.y / 10),
                  }}
                  aria-label={d
                    ? (isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn)
                    : (isMy ? 'တည်ဆောက်ရန် နေရာ' : 'Build spot')}
                  onPointerDown={(e) => { e.preventDefault(); if (Date.now() - suppressTapRef.current < 250) return; tapCell(lane, col); }}>
                  {!d && <span className="vd2-pad vd5-pad" aria-hidden="true"><i /></span>}
                </button>
              );
            });
          })}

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
          const range = DEFENSES[focus.type].range + (focus.ghost ? 0 : placedRangeBonus(st.defenses.find((x) => x.id === selDefense) ?? { level: 1 } as never));
          const ringW = range > 0 ? range * pxPerCell(focus.lane) * 0.95 : 0;
          const w = BUILDING_W[focus.type] * bgW * ds;
          return (
            <span key="focus" className="vd2-focus" aria-hidden="true"
              style={{ left: pos.x, top: pos.y, zIndex: 315 + Math.round(pos.y / 10) }}>
              {ringW > 0 && (
                <span className="vd2-range-ring" style={{ width: ringW, height: ringW * 0.44 }} />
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
          const attacking = d.type === 'hut' && atkT < 0.48;
          const atkFrame = [4, 5, 6, 7][Math.min(3, Math.floor(atkT / 0.12))];
          const target = st.enemies.filter((e) => e.lane === d.lane).sort((a, b) => a.x - b.x)[0];
          const patrol = Math.sin(clock * 0.55 + d.id * 1.7) * 9;
          const patrolDir = Math.cos(clock * 0.55 + d.id * 1.7);
          const guardFacingRight = attacking || target
            ? (target ? lanePos(d.lane, target.x, 0).x >= pos.x : patrolDir >= 0)
            : patrolDir >= 0;
          const guardFrame = attacking ? atkFrame
            : phase === 'battle' ? Math.floor(clock * 6.4 + d.id) % 4 : 0;
          const guardBob = attacking || phase !== 'battle' ? 0 : Math.abs(Math.sin(clock * 5.2 * Math.PI / 2 + d.id)) * 1.6;
          const shakeT = defenseShake.current.get(d.id);
          const shaking = shakeT !== undefined && clock - shakeT < 0.22;
          const auraOn = (d.type === 'lantern' || d.type === 'shrine')
            && st.enemies.some((e) => e.slowed && Math.abs(e.lane - d.lane) <= 1 && Math.abs(e.x - (d.col + 0.5)) <= DEFENSES[d.type].range);
          return (
            <span key={d.id} className={`vd2-defense ${shaking ? 'is-shaking' : ''}`} aria-hidden="true"
              style={{ left: pos.x, top: pos.y, width: w, height: h, zIndex: 10 + Math.round(pos.y / 4) }}>
              <span className="vd2-shadow" />
              {auraOn && <span className="vd2-aura" style={{ width: DEFENSES[d.type].range * pxPerCell(d.lane) * 0.95, height: DEFENSES[d.type].range * pxPerCell(d.lane) * 0.42 }} />}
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
                    width: 0.070 * bgW * ds, height: 0.070 * bgW * ds * (294 / 230),
                    transform: `translate(calc(-50% + ${attacking ? patrol * 0.2 : patrol}px), calc(-100% - ${guardBob}px)) scaleX(${guardFacingRight ? 1 : -1})`,
                    ...sheetStyle(guardSheet, guardFrame, 8),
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
          const pos = lanePos(e.lane, e.x, (e.offset || 0) * 0.014);
          const ds = depthScale(pos.bgY);
          const w = art.w * bgW * ds * (e.elite ? 1.38 : 1);
          const h = w / art.aspect;
          const vis = enemyVis.current.get(e.id);
          const distPx = (vis?.dist || 0) * pxPerCell(e.lane);
          /* 8-frame cycle tied to ground covered: feet plant, no skating */
          const stridePhase = distPx / Math.max(4, w * 0.078) + (e.id % ENEMY_FRAMES);
          const attackCycle = (clock * 1.15 + e.id * 0.37) % 1;
          const frame = e.blocked
            ? (attackCycle < 0.55 ? 2 : 5)
            : Math.floor(stridePhase) % ENEMY_FRAMES;
          const frameFrac = stridePhase - Math.floor(stridePhase);
          const prevFrame = (frame + ENEMY_FRAMES - 1) % ENEMY_FRAMES;
          /* walking up-screen = back view; otherwise side view */
          const backView = pos.dirY < -0.42;
          const sheet = backView ? ENEMY_BACK[e.type] : ENEMY_SHEET[e.type];
          const bob = e.blocked ? 0 : Math.abs(Math.sin(stridePhase * Math.PI / 4)) * h * 0.035;
          const flip = backView ? 1 : pos.dirX > 0.06 ? -1 : 1; /* side sprites face left */
          const tilt = Math.max(-5, Math.min(5, pos.dirY * 5)) * flip;
          const knock = e.flash > 0 ? -pos.dirX * 3.5 : 0;
          const lunge = e.blocked ? Math.sin(attackCycle * Math.PI * 2) * 4.5 : 0;
          const spawnFade = Math.min(1, (vis?.age || 0) / 0.85);
          return (
            <span key={e.id} className={`vd2-enemy ${e.flash > 0 ? 'is-hit' : ''} ${e.slowed ? 'is-slowed' : ''} ${e.elite ? 'is-elite' : ''}`}
              data-vd-enemy={e.type} data-vd-frame={frame} data-vd-view={backView ? 'back' : 'side'}
              data-vd-elite={e.elite ? '1' : undefined} aria-hidden="true"
              style={{
                left: pos.x + knock + pos.dirX * lunge, top: pos.y,
                width: w, height: h, zIndex: 10 + Math.round(pos.y / 4),
                opacity: 0.25 + 0.75 * spawnFade,
              }}>
              <span className="vd2-shadow" style={{ transform: `scaleX(${1 - bob / Math.max(1, h) * 0.7})`, opacity: 0.75 }} />
              {e.slowed && <span className="vd2-slow-ring" />}
              {(e.rooted || 0) > 0 && <span className="vd4-root-ring" />}
              {e.elite && <span className="vd4-boss-chip">{isMy ? 'ကျားကြီး ဘုရင်' : 'TIGER KING'}</span>}
              {!e.blocked && (
                <span className="vd2-sprite" aria-hidden="true"
                  style={{
                    ...sheetStyle(sheet, prevFrame, ENEMY_FRAMES),
                    transform: `translateY(${-bob}px) rotate(${backView ? 0 : tilt}deg) scaleX(${flip})`,
                    opacity: 1 - Math.min(1, frameFrac * 1.7),
                  }} />
              )}
              <span className="vd2-sprite"
                style={{
                  ...sheetStyle(sheet, frame, ENEMY_FRAMES),
                  transform: `translateY(${-bob}px) rotate(${backView ? 0 : tilt}deg) scaleX(${flip})`,
                  opacity: e.blocked ? 1 : Math.min(1, 0.25 + frameFrac * 1.4),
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
          const t = 1 - d.ttl / 0.7;
          return (
            <span key={d.id} className="vd2-enemy vd2-death" aria-hidden="true"
              style={{
                left: pos.x, top: pos.y, width: w, height: w / art.aspect,
                zIndex: 10 + Math.round(pos.y / 4), opacity: 1 - t,
              }}>
              <span className="vd2-sprite"
                style={{
                  ...sheetStyle(ENEMY_SHEET[d.type], d.frame, ENEMY_FRAMES),
                  transform: `rotate(${(pos.dirX > 0.06 ? 1 : -1) * t * 62}deg) translateY(${t * 5}px) scaleX(${pos.dirX > 0.06 ? -1 : 1})`,
                  transformOrigin: '50% 100%',
                }} />
            </span>
          );
        })}

        {floaters.map((f) => (
          <span key={f.id} className={`vd-floater vd3-floater is-${f.kind}`} aria-hidden="true"
            style={{ left: f.x, top: f.y }}>{f.text}</span>
        ))}
        {leakPulse > 0 && <span key={leakPulse} className="vd3-leak-pulse" aria-hidden="true" />}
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
        <div className="vd7-minimap" aria-hidden="true" data-vd-minimap>
          {(Object.keys(GATE_POS) as GateId[]).map((g) => (
            <span key={g} className={`vd7-mm-gate ${gatesForNight(st.night).includes(g) ? 'is-open' : 'is-closed'}`}
              style={{ left: `${GATE_POS[g].x * 100}%`, top: `${GATE_POS[g].y * 100}%` }} />
          ))}
          <span className="vd7-mm-tree" style={{ left: '47%', top: '46%' }} />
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
            <div className="vd3-confirm" style={{ left: '50%', top: 'calc(60px + env(safe-area-inset-top, 0px))', bottom: 'auto' }} role="group"
              aria-label={isMy ? 'တည်ဆောက်မှု အတည်ပြုရန်' : 'Confirm build'}>
              <span className="vd3-confirm-label">
                {isMy ? DEFENSES[selected].nameMy : DEFENSES[selected].nameEn}
                <b><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {DEFENSES[selected].cost}</b>
              </span>
              <button type="button" className="vd3-confirm-yes" data-vd-confirm onPointerDown={(e) => { e.preventDefault(); confirmPlace(); }}>
                <Check className="h-4 w-4" aria-hidden="true" /> {isMy ? 'ဆောက်မည်' : 'Build'}
              </button>
              <button type="button" className="vd3-confirm-no" data-vd-cancel
                aria-label={isMy ? 'မဆောက်တော့ပါ' : 'Cancel'}
                onPointerDown={(e) => { e.preventDefault(); press(); setPreview(null); }}>
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })()}

        {/* selected defense actions: sell / move */}
        {selDefense !== null && !preview && (() => {
          const d = st.defenses.find((x) => x.id === selDefense);
          if (!d) return null;
          const pos = defPos(d.type, d.lane, d.col);
          const x = Math.min(stage.w - 164, Math.max(164, pos.x));
          const y = Math.max(86, pos.y - BUILDING_W[d.type] * bgW * depthScale(pos.bgY) * 1.3);
          const refund = Math.floor((d.invested ?? DEFENSES[d.type].cost) / 2);
          const upCost = placedUpgradeCost(d);
          return (
            <div className="vd3-confirm" style={{ left: '50%', top: 'calc(60px + env(safe-area-inset-top, 0px))', bottom: 'auto' }} role="group"
              aria-label={isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn}>
              <span className="vd3-confirm-label">
                {isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn}
                <b>{Math.ceil(d.hp)}/{d.maxHp} ❤️</b>
              </span>
              <span className="vd5-statline">
                {DEFENSES[d.type].damage > 0
                  ? `${isMy ? 'ထိခိုက်မှု' : 'DMG'} ${Math.round(DEFENSES[d.type].damage * placedMultiplier(d))} · ${isMy ? 'အကွာအဝေး' : 'RNG'} ${(DEFENSES[d.type].range + placedRangeBonus(d)).toFixed(1)}${d.branch ? ` · ${d.branch === 'power' ? '⚡' : '🎯'}` : ''}`
                  : (isMy ? `အသက် ${Math.ceil(d.hp)}/${d.maxHp}` : `HP ${Math.ceil(d.hp)}/${d.maxHp}`)}
              </span>
              {upCost !== null && (d.level || 1) < 2 && (
                <button type="button" className="vd3-confirm-yes vd4-upgrade" data-vd-upgrade
                  onPointerDown={(e) => { e.preventDefault(); upgradeSelected(); }}>
                  <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
                  {isMy ? `Lv.2 မြှင့် ${upCost}` : `Upgrade Lv.2 · ${upCost}`}
                </button>
              )}
              {upCost !== null && (d.level || 1) >= 2 && (
                <>
                  <button type="button" className="vd3-confirm-yes vd4-upgrade" data-vd-upgrade-power
                    onPointerDown={(e) => { e.preventDefault(); upgradeSelected('power'); }}>
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    {isMy ? `Lv.3 အားပြင်း ${upCost}` : `Lv.3 Power ${upCost}`}
                  </button>
                  <button type="button" className="vd3-confirm-yes vd4-upgrade" data-vd-upgrade-range
                    onPointerDown={(e) => { e.preventDefault(); upgradeSelected('range'); }}>
                    <Crosshair className="h-4 w-4" aria-hidden="true" />
                    {isMy ? `Lv.3 အဝေးပစ် ${upCost}` : `Lv.3 Range ${upCost}`}
                  </button>
                </>
              )}
              {phase === 'build' && (
                <button type="button" className="vd3-confirm-yes" data-vd-move
                  onPointerDown={(e) => { e.preventDefault(); press(); setMoveFrom(moveFrom === d.id ? null : d.id); }}>
                  <Move className="h-4 w-4" aria-hidden="true" /> {isMy ? 'ရွှေ့မည်' : 'Move'}
                </button>
              )}
              <button type="button" className="vd3-sell" data-vd-sell onPointerDown={(e) => { e.preventDefault(); sellSelected(); }}>
                <Coins className="h-4 w-4" aria-hidden="true" /> {isMy ? `ရောင်းမည် +${refund}` : `Sell +${refund}`}
              </button>
              <button type="button" className="vd3-confirm-no" aria-label={isMy ? 'ပိတ်မည်' : 'Close'}
                onPointerDown={(e) => { e.preventDefault(); press(); setSelDefense(null); setMoveFrom(null); }}>
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })()}

        {phase === 'build' && !tutorialDone && st.defenses.length === 0 && !preview && (
          <div className="vd3-tutorial" role="status">
            {isMy
              ? '① ကတ်ရွေးပါ ② လေးထောင့်အကွက်ကို နှိပ်ပါ ③ ဆောက်မည် နှိပ်ပါ'
              : '① Pick a card ② Tap a square cell ③ Tap Build'}
          </div>
        )}
        {moveFrom !== null && (
          <div className="vd3-tutorial" role="status">
            {isMy ? 'ရွှေ့ချင်တဲ့ လေးထောင့်အကွက်ကို နှိပ်ပါ' : 'Tap an empty square cell to move it there'}
          </div>
        )}

        {/* wave preview: open gates + incoming composition */}
        {phase === 'build' && (() => {
          const open = gatesForNight(st.night);
          const counts = st.spawnQueue.reduce<Record<string, number>>((m, t) => { m[t] = (m[t] || 0) + 1; return m; }, {});
          return (
            <div className="vd5-preview" data-vd-preview data-vd-open-gates={open.join(',')} role="status">
              <span className="vd5-preview-gates">
                {(Object.keys(GATE_POS) as GateId[]).map((g) => (
                  <span key={g} className={open.includes(g) ? 'is-open' : 'is-closed'}>
                    {open.includes(g) ? '🚪' : '🔒'} {isMy ? GATE_POS[g].labelMy : GATE_POS[g].labelEn}
                  </span>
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
            aria-label={isMy ? `ည ${st.night}၊ ရွာ အသက် ${st.villageHp}` : `Night ${st.night}, village HP ${st.villageHp}`}>
            <Moon className="h-4 w-4 text-amber-200" aria-hidden="true" />
            <b className="tabular-nums">{st.night}</b>
            <span className="vd2-pill-sep" aria-hidden="true" />
            <span key={leakPulse} className={`vd-hearts ${leakPulse ? 'vd3-hearts-shake' : ''}`} aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <Heart key={i} className={`h-4 w-4 ${st.villageHp > i * 4 ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`} />
              ))}
            </span>
          </span>
          <span key={woodShake} className={`vd2-pill ${woodShake ? 'vd3-wood-shake' : ''}`} data-vd-wood aria-label={isMy ? `သစ်သား ${st.wood}` : `${st.wood} wood`}>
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
            <div className="vd3-wave-progress" data-vd-progress aria-hidden="true">
              <i style={{ width: `${Math.round(done * 100)}%` }} />
            </div>
          );
        })()}

        {/* bottom dock: hint/controls row + build cards */}
        <div className="vd2-dock">
          <div className="vd2-dock-row">
            <p className="vd2-hint">
              {phase === 'build'
                ? selected
                  ? (isMy
                    ? `${DEFENSES[selected].nameMy} — ${DEFENSES[selected].descMy} ${isOnRoadType(selected) ? '(လမ်းပေါ် ချပါ)' : '(လမ်းဘေး ချပါ)'}`
                    : `${DEFENSES[selected].nameEn} — ${DEFENSES[selected].descEn} ${isOnRoadType(selected) ? '(place ON road)' : '(place beside road)'}`)
                  : (isMy ? 'ကတ်ရွေးပါ · မြေပုံ ချဲ့ကြည့်နိုင်သည်' : 'Pick a card · pinch to zoom')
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
                  onPointerDown={(e) => { e.preventDefault(); press(); setSelected(selected === type ? null : type); setPreview(null); setSelDefense(null); setMoveFrom(null); }}>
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
          <div className="vd-overlay-card aaa-frame vd3-help-card">
            <h2 className="aaa-gold-text vd-overlay-title">{isMy ? 'ကစားနည်း' : 'How to Play'}</h2>
            <ol className="vd3-help-steps">
              <li>{isMy ? 'အောက်က ကတ်တစ်ခုကို ရွေးပါ' : 'Pick a defense card below'}</li>
              <li>{isMy ? 'လေးထောင့်အကွက်တွေ ပေါ်လာမည် — အကွက်တစ်ခုကို နှိပ်ပါ၊ ပုံရိပ်နဲ့ ပစ်ခတ်နိုင်တဲ့ အကွာအဝေး ပေါ်လာမည်' : 'Square grid cells appear — tap a cell for a ghost preview and its range ring'}</li>
              <li>{isMy ? '“ဆောက်မည်” နှိပ်ပါ (နေရာကို ထပ်နှိပ်ရင်လည်း ဆောက်မည်)' : 'Tap Build (or tap the pad again)'}</li>
              <li>{isMy ? 'ဆောက်ထားတာကို နှိပ်ရင် ရောင်းလို့/ရွှေ့လို့ ရသည်' : 'Tap a built defense to sell or move it'}</li>
              <li>{isMy ? 'ည စတင်ပြီး ရန်သူတွေ ရွာထဲ မဝင်အောင် ကာကွယ်ပါ။ ရန်သူ သတ်တိုင်း သစ်သား ရသည်' : 'Start the night and stop enemies reaching the village. Kills earn wood'}</li>
            </ol>
            <ol className="vd3-help-steps">
              <li>{isMy ? 'ဆောက်ထားတာကို နှိပ်ပြီး သစ်သားနဲ့ အဆင့် ၃ အထိ မြှင့်နိုင်သည်' : 'Tap a built defense to upgrade it to Lv.3 with wood'}</li>
              <li>{isMy ? 'ရန်သူ ဆက်တိုက် သတ်ရင် 🔥 combo တက်ပြီး သစ်သား အပိုရသည်' : 'Chain kills for a 🔥 combo and bonus wood'}</li>
              <li>{isMy ? '၅ ညတိုင်းမှာ ကျားကြီး ဘုရင် ပေါ်လာမည် — ထောင်ချောက် မတိုးပါ' : 'Every 5th night the Tiger King comes — snares cannot root him'}</li>
              <li>{isMy ? 'ညများလာလေ ဝင်ပေါက် များလာမည် — ည ၁-၂: ၁ ပေါက်၊ ည ၃-၄: ၂ ပေါက်၊ ည ၅+: ၃ ပေါက်' : 'More gates open as nights rise — N1-2: 1 gate, N3-4: 2 gates, N5+: 3 gates'}</li>
              <li>{isMy ? 'ခြံစည်းရိုး/ထောင်ချောက်ကို လမ်းပေါ်၊ အခြားကာကွယ်မှုကို လမ်းဘေးမှာ ချပါ။ ကတ်မရွေးထားရင် နေရာတွေ မပေါ်ပါ' : 'Fences/snares go ON roads; other defenses beside roads. Spots hide until a card is picked'}</li>
              <li>{isMy ? 'လက်နှစ်ချောင်း ချဲ့/ချုံ့ သို့မဟုတ် +/− ခလုတ်နဲ့ မြေပုံကို အသေးစိတ် ကြည့်နိုင်သည်' : 'Pinch or use +/− to zoom the map for detailed planning'}</li>
              <li>{isMy ? 'Lv.3 မှာ အားပြင်း ⚡ သို့မဟုတ် အဝေးပစ် 🎯 ရွေးနိုင်သည်' : 'At Lv.3 choose Power ⚡ or Range 🎯 branch'}</li>
            </ol>
            <div className="vd3-help-list">
              {DEFENSE_ORDER.map((type) => (
                <div key={type} className="vd3-help-row">
                  {type === 'trap' ? (
                    <TrapArt className="vd3-help-img" />
                  ) : (
                    <span className="vd3-help-img" aria-hidden="true"
                      style={sheetStyle(buildingsSheet, BUILDING_IDX[type], 4)} />
                  )}
                  <span className="vd3-help-text">
                    <b>{isMy ? DEFENSES[type].nameMy : DEFENSES[type].nameEn}</b>
                    <small>{isMy ? DEFENSES[type].descMy : DEFENSES[type].descEn}</small>
                  </span>
                  <span className="vd3-help-cost"><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {DEFENSES[type].cost}</span>
                </div>
              ))}
              {(Object.keys(ENEMIES) as EnemyType[]).map((type) => (
                <div key={type} className="vd3-help-row">
                  <span className="vd3-help-img vd3-help-enemy" aria-hidden="true"
                    style={{
                      ...sheetStyle(ENEMY_SHEET[type], 0, ENEMY_FRAMES),
                      width: '2.9rem', height: `${2.9 / ENEMY_ART[type].aspect}rem`,
                    }} />
                  <span className="vd3-help-text">
                    <b>{isMy ? ENEMIES[type].nameMy : ENEMIES[type].nameEn}</b>
                    <small>{isMy
                      ? `အသက် ${ENEMIES[type].hp} · ဝင်လျှင် ရွာ -${ENEMIES[type].damage} ❤️`
                      : `HP ${ENEMIES[type].hp} · leak costs village -${ENEMIES[type].damage} ❤️`}</small>
                  </span>
                  <span className="vd3-help-cost"><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> +{ENEMIES[type].reward}</span>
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
