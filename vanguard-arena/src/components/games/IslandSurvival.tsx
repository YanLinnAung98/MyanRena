/* ကျွန်းပေါ် ရှင်သန်ရေး Island Survival — Stage 1.
   Painted island fills the screen; tap ground to walk (4-frame walk cycle),
   tap a resource node to walk there and gather with action poses.
   Day/night cycle, food/water/energy gauges, eat/drink/rest, daily reward.
   Full-screen: hub bars hidden by App via LobbyView. No pagoda. */
import React from 'react';
import {
  ChevronLeft, ChevronRight, Coins, Droplets, Flame, MessageCircle, Moon,
  Send, Sun, UtensilsCrossed, X, Zap,
} from 'lucide-react';
import type { Language } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';
import { grantItem } from '../../utils/bag.ts';
import {
  ACTION_SEC, DAY_LENGTH_SEC, ISLAND_NODES, NODE_YIELD, dayReward, drainGauges,
  drink, eat, fainted, freshGauges, freshInventory, isNight, nightAmount,
  type Gauges, type Inventory, type IslandNode, type ResourceKind,
} from '../../games/islandSurvival.ts';
import bgImg from '../../assets/characters/is-bg.svg';
import { useEquippedCharacter } from '../CharacterSprites.tsx';
import charTaikpon from '../../assets/characters/is-char-taikpon-boy.svg';
import charAcheik from '../../assets/characters/is-char-acheik-girl.svg';
import charShan from '../../assets/characters/is-char-shan-girl.svg';
import charFootball from '../../assets/characters/is-char-football-boy.svg';
import charThingyan from '../../assets/characters/is-char-thingyan-girl.svg';
import charPrince from '../../assets/characters/is-char-royal-prince.svg';
import walkTaikpon from '../../assets/characters/is-walk-taikpon-boy.svg';
import walkAcheik from '../../assets/characters/is-walk-acheik-girl.svg';
import walkShan from '../../assets/characters/is-walk-shan-girl.svg';
import walkFootball from '../../assets/characters/is-walk-football-boy.svg';
import walkThingyan from '../../assets/characters/is-walk-thingyan-girl.svg';
import walkPrince from '../../assets/characters/is-walk-royal-prince.svg';
import palmCanopy from '../../assets/characters/is-palm-canopy.svg';

/* Equipped shop character -> island frame sheet (walk/chop/fish/idle+fire,
   4 frames each, real frame animation — no PNG-transform motion). */
const CHAR_SHEETS: Record<string, string> = {
  'taikpon-boy': charTaikpon, 'acheik-girl': charAcheik, 'shan-girl': charShan,
  'football-boy': charFootball, 'thingyan-girl': charThingyan, 'royal-prince': charPrince,
};
/* 8-frame walk cycles (film-like with 50ms crossfade between frames) */
const WALK_SHEETS: Record<string, string> = {
  'taikpon-boy': walkTaikpon, 'acheik-girl': walkAcheik, 'shan-girl': walkShan,
  'football-boy': walkFootball, 'thingyan-girl': walkThingyan, 'royal-prince': walkPrince,
};
const BG_ASPECT = 1152 / 2016;
/* keep the character on the painted island (ellipse around grass/sand) */
const clampIsland = (x: number, y: number) => {
  const cx = 0.50, cy = 0.43, rx = 0.43, ry = 0.295;
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  const d = Math.hypot(dx, dy);
  if (d <= 1) return { x, y };
  return { x: cx + (dx / d) * rx, y: cy + (dy / d) * ry };
};
const SAVE_KEY = 'myanrena_island_stage1';
const RES_META: Record<ResourceKind, { icon: string; my: string; en: string }> = {
  wood: { icon: '🪵', my: 'သစ်သား', en: 'Wood' },
  coconut: { icon: '🥥', my: 'အုန်းသီး', en: 'Coconut' },
  berry: { icon: '🍒', my: 'ဘယ်ရီ', en: 'Berries' },
  fish: { icon: '🐟', my: 'ငါး', en: 'Fish' },
  water: { icon: '💧', my: 'ရေ', en: 'Water' },
};
const NODE_LABEL: Record<string, { my: string; en: string }> = {
  palm: { my: 'အုန်းပင် ခုတ်မည်', en: 'Chop palm' },
  berry: { my: 'ဘယ်ရီ ခူးမည်', en: 'Pick berries' },
  pond: { my: 'ရေ ခပ်မည်', en: 'Collect water' },
  fish: { my: 'ငါး မျှားမည်', en: 'Fish here' },
  campfire: { my: 'မီးဖိုနား အနားယူမည်', en: 'Rest by the fire' },
};

interface SaveShape {
  day: number; t: number; gauges: Gauges; inv: Inventory; x: number; y: number;
}
function loadSave(): SaveShape {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as SaveShape | null;
    if (raw && raw.day >= 1 && raw.gauges && raw.inv) return raw;
  } catch { /* fresh */ }
  return { day: 1, t: 0.32, gauges: freshGauges(), inv: freshInventory(), x: 0.46, y: 0.50 };
}

type Mode = 'idle' | 'walk' | 'action' | 'rest';

export const IslandSurvival: React.FC<{
  lang: Language;
  onBack: () => void;
  onWallet?: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}> = ({ lang, onBack, onWallet, onNotify }) => {
  const isMy = lang === 'my';
  const equippedCharacter = useEquippedCharacter();
  const charSheet = CHAR_SHEETS[equippedCharacter] || charTaikpon;
  const walkSheet = WALK_SHEETS[equippedCharacter] || walkTaikpon;
  const [save, setSave] = React.useState<SaveShape>(loadSave);
  const stateRef = React.useRef(save);
  stateRef.current = save;
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [stage, setStage] = React.useState({ w: 390, h: 700 });
  const geomRef = React.useRef({ w: 390, h: 700, bgW: 800, bgH: 1400 });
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
  /* world is ~2.1x screen: camera follows the boy, clamped to island */
  const WORLD_ZOOM = 2.1;
  const bgW = Math.max(stage.w, stage.h * BG_ASPECT) * WORLD_ZOOM;
  const bgH = bgW / BG_ASPECT;
  const camRef = React.useRef({ x: save.x, y: save.y });
  const camX = Math.max(0, Math.min(1, camRef.current.x));
  const camY = Math.max(0, Math.min(1, camRef.current.y));
  const bgX = Math.max(stage.w - bgW, Math.min(0, stage.w / 2 - camX * bgW));
  const bgY = Math.max(stage.h - bgH, Math.min(0, stage.h / 2 - camY * bgH));
  geomRef.current = { w: stage.w, h: stage.h, bgW, bgH };
  const px = (fx: number) => fx * bgW;
  const py = (fy: number) => fy * bgH;

  const boy = React.useRef({ x: save.x, y: save.y, tx: save.x, ty: save.y, face: 1, dist: 0 });
  const modeRef = React.useRef<Mode>('idle');
  const [mode, setModeState] = React.useState<Mode>('idle');
  const setMode = (m: Mode) => { modeRef.current = m; setModeState(m); };
  const pendingNode = React.useRef<IslandNode | null>(null);
  const actionRef = React.useRef<{ node: IslandNode; elapsed: number } | null>(null);
  const depleted = React.useRef<Record<string, number>>({});
  const [floaters, setFloaters] = React.useState<{ id: number; x: number; y: number; text: string }[]>([]);
  const [banner, setBanner] = React.useState<string | null>(null);
  const [faint, setFaint] = React.useState(false);
  const faintRef = React.useRef(false);
  const lastSave = React.useRef(0);
  const joyRef = React.useRef<{ x: number; y: number; id: number } | null>(null);
  const fogRef = React.useRef<HTMLCanvasElement>(null);
  const fxRef = React.useRef<HTMLCanvasElement>(null);
  type Particle = { x:number;y:number;vx:number;vy:number;life:number;max:number;size:number;color:string;grav:number;shape:string };
  const particles = React.useRef<Particle[]>([]);
  const spawnFx = React.useCallback((x:number,y:number,n:number,colors:string[],shape:string,spread=0.02,up=0.05,size=3,grav=0.12)=>{
    for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2, sp=(0.3+Math.random()*0.7)*spread;
      particles.current.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*0.5-up*Math.random(),life:0,max:0.7+Math.random()*0.8,size:size*(0.6+Math.random()*0.9),color:colors[i%colors.length],grav,shape}); }
    if(particles.current.length>260) particles.current.splice(0,particles.current.length-260);
  },[]);
  const exploredRef = React.useRef<HTMLCanvasElement | null>(null);
  /* transform-only render refs: rAF updates DOM directly, no React re-render per frame */
  const worldRef = React.useRef<HTMLDivElement>(null);
  const boyElRef = React.useRef<HTMLSpanElement>(null);
  const boyLayerA = React.useRef<HTMLSpanElement>(null);
  const boyLayerB = React.useRef<HTMLSpanElement>(null);
  const shadowRef = React.useRef<HTMLSpanElement>(null);
  const canopyRef = React.useRef<HTMLImageElement>(null);
  const nightRef = React.useRef<HTMLSpanElement>(null);
  const mmBoyRef = React.useRef<HTMLSpanElement>(null);
  const knobRef = React.useRef<HTMLSpanElement>(null);
  const velRef = React.useRef({ x: 0, y: 0 });
  const frameState = React.useRef({ key: '', prevKey: '', changedAt: 0 });
  const perfRef = React.useRef<{ dts: number[]; frames: string[] }>({ dts: [], frames: [] });
  const hudAt = React.useRef(0);
  const fogTick = React.useRef(0);

  const addFloater = React.useCallback((x: number, y: number, text: string) => {
    const f = { id: Math.random(), x, y, text };
    setFloaters((p) => [...p.slice(-9), f]);
    window.setTimeout(() => setFloaters((p) => p.filter((o) => o.id !== f.id)), 1500);
  }, []);
  const showBanner = React.useCallback((text: string) => {
    setBanner(text);
    window.setTimeout(() => setBanner(null), 3200);
  }, []);

  /* chat (edge arrow + badge, closed by default) */
  const [chatOpen, setChatOpen] = React.useState(false);
  const [chatUnread, setChatUnread] = React.useState(0);
  const [chatInput, setChatInput] = React.useState('');
  const [chatMsgs, setChatMsgs] = React.useState<{ id: number; from: string; my: string; en: string }[]>([]);
  const chatId = React.useRef(0);
  const chatOpenRef = React.useRef(false);
  chatOpenRef.current = chatOpen;
  const pushChat = React.useCallback((from: string, my: string, en: string) => {
    chatId.current += 1;
    setChatMsgs((p) => [...p.slice(-29), { id: chatId.current, from, my, en }]);
    if (!chatOpenRef.current && from !== 'you') setChatUnread((u) => u + 1);
  }, []);
  React.useEffect(() => {
    const t1 = window.setTimeout(() => pushChat('owl',
      'ကျွန်းပေါ် ရောက်နေပြီ! အုန်းပင်၊ ဘယ်ရီချုံ၊ ရေကန်တွေကို နှိပ်ပြီး စုဆောင်းပါ။',
      'You are on the island! Tap palms, berry bushes and the pond to gather.'), 900);
    const t2 = window.setTimeout(() => pushChat('phothar',
      'ညကျရင် မီးဖိုနားမှာ အနားယူပါ။ တစ်ရက် ရှင်သန်တိုင်း ဆုရမယ်!',
      'Rest by the campfire at night. Survive each day for a reward!'), 6000);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [pushChat]);
  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    pushChat('you', text, text);
    window.setTimeout(() => pushChat('owl',
      'ကောင်းပါတယ်! ရေ မကုန်အောင် သတိထားပါ။',
      'Good! Keep an eye on your water.'), 900);
  };

  const finishAction = React.useCallback((node: IslandNode) => {
    const s = stateRef.current;
    if (node.kind === 'campfire') {
      setMode('idle');
      addFloater(boy.current.x, boy.current.y - 0.06, isMy ? '💤 အားပြည့်ပြီ' : '💤 Rested');
      return;
    }
    const gain = NODE_YIELD[node.kind];
    const inv = { ...s.inv };
    const parts: string[] = [];
    (Object.keys(gain) as ResourceKind[]).forEach((k) => {
      inv[k] += gain[k] || 0;
      parts.push(`+${gain[k]} ${RES_META[k].icon}`);
    });
    depleted.current[node.id] = node.respawnSec;
    stateRef.current = { ...stateRef.current, inv };
    setSave(stateRef.current);
    addFloater(node.x, node.y - 0.045, parts.join('  '));
    soundEngine.playNotify();
    soundEngine.vibrate(18);
    setMode('idle');
  }, [addFloater, isMy]);

  const advanceDay = React.useCallback((s: SaveShape): SaveShape => {
    const reward = dayReward(s.day);
    onWallet?.(reward.coins, reward.xp);
    let bagNote = '';
    if ((s.day + 1) % 3 === 0) {
      grantItem(s.day % 2 === 0 ? 'coin-pack' : 'xp-boost', 1);
      bagNote = isMy ? ' 🎒 အိတ်ထဲ ပစ္စည်းတစ်ခု ထည့်ပြီး' : ' 🎒 An item went to your bag';
    }
    showBanner(isMy
      ? `🌅 ${s.day + 1} ရက်မြောက် — ဆု 🪙${reward.coins} · XP ${reward.xp}${bagNote}`
      : `🌅 Day ${s.day + 1} — reward 🪙${reward.coins} · XP ${reward.xp}${bagNote}`);
    pushChat('owl',
      `${s.day} ရက် ရှင်သန်နိုင်ခဲ့ပြီ! ဆု ဒင်္ဂါး ${reward.coins} ရပါတယ်။`,
      `You survived day ${s.day}! Reward: ${reward.coins} coins.`);
    soundEngine.playKidHappy();
    return { ...s, day: s.day + 1 };
  }, [isMy, onWallet, pushChat, showBanner]);


  /* rAF-locked DOM rendering: transform/opacity/background-position only.
     Frame crossfade (50ms) applies to ALL actions: walk/chop/fish/fire/idle/turn. */
  const drawDom = React.useCallback((now: number, dt: number) => {
    const g = geomRef.current;
    const b = boy.current;
    const camXv = Math.max(g.w - g.bgW, Math.min(0, g.w / 2 - camRef.current.x * g.bgW));
    const camYv = Math.max(g.h - g.bgH, Math.min(0, g.h / 2 - camRef.current.y * g.bgH));
    if (worldRef.current)
      worldRef.current.style.transform = `translate3d(${camXv}px,${camYv}px,0)`;
    const depth = 0.78 + b.y * 0.5;
    const boyH = Math.min(g.h * 0.165, 150) * depth;
    const bx = b.x * g.bgW; const by = b.y * g.bgH;
    if (boyElRef.current) {
      /* walk cell 200x544 vs action cell 200x448: match element aspect per sheet
         so one frame exactly fills the element (no neighbour bleed) */
      boyElRef.current.style.width = `${boyH * (modeRef.current === 'walk' ? 0.368 : 0.446)}px`;
      boyElRef.current.style.height = `${boyH}px`;
      boyElRef.current.style.transform =
        `translate3d(${bx}px,${by}px,0) translate(-50%,-100%) scaleX(${b.face})`;
      boyElRef.current.style.zIndex = String(20 + Math.round(b.y * 40));
    }
    if (shadowRef.current) {
      shadowRef.current.style.width = `${boyH * 0.5}px`;
      shadowRef.current.style.height = `${boyH * 0.12}px`;
      shadowRef.current.style.transform = `translate3d(${bx}px,${by}px,0) translate(-50%,-50%)`;
      shadowRef.current.style.zIndex = String(19 + Math.round(b.y * 40));
    }
    if (canopyRef.current)
      canopyRef.current.style.zIndex = b.y < 0.30 ? '45' : '14';
    if (mmBoyRef.current) {
      mmBoyRef.current.style.left = `${b.x * 100}%`;
      mmBoyRef.current.style.top = `${b.y * 100}%`;
    }
    if (nightRef.current)
      nightRef.current.style.opacity = String(nightAmount(stateRef.current.t) * 0.52);
    /* current animation frame key from rAF clock / distance (no timers) */
    const m = modeRef.current;
    let sheet = 'act'; let row = 3; let frame = 0;
    if (m === 'walk') { sheet = 'walk'; row = 0; frame = Math.floor(b.dist / 0.005) % 12; }
    else if (m === 'action' && actionRef.current) {
      const { node, elapsed } = actionRef.current;
      if (node.kind === 'palm') { row = 0; frame = Math.floor(elapsed * 12) % 8; }
      else if (node.kind === 'fish') { row = 1; frame = Math.min(7, Math.floor(elapsed / ACTION_SEC.fish * 8)); }
      else if (node.kind === 'berry') { row = 0; frame = Math.floor(elapsed * 12) % 8; }
      else { row = 2; frame = Math.floor(elapsed * 12) % 8; }
    } else if (m === 'rest') { row = 2; frame = Math.floor(now / 83) % 8; }
    else { row = 3; frame = Math.floor(now / 83) % 8; } /* idle breathing/blink 8 frames */
    const key = `${sheet}-${row}-${frame}-${b.face}`;
    const fs = frameState.current;
    if (key !== fs.key) {
      fs.prevKey = fs.key; fs.key = key; fs.changedAt = now;
      perfRef.current.frames.push(key);
      if (perfRef.current.frames.length > 240) perfRef.current.frames.shift();
      if (boyElRef.current) {
        boyElRef.current.dataset.islandFrame = `${row}-${frame}`;
        boyElRef.current.dataset.islandMode = m;
      }
    }
    const applyLayer = (el: HTMLSpanElement | null, k: string) => {
      if (!el || !k) return;
      const [sh, r, f] = k.split('-');
      if (sh === 'walk') {
        el.style.backgroundImage = `url(${walkSheet})`;
        el.style.backgroundSize = '1200% 100%';
        el.style.backgroundPosition = `${(Number(f) * 100) / 11}% 50%`;
      } else {
        el.style.backgroundImage = `url(${charSheet})`;
        el.style.backgroundSize = '800% 400%';
        el.style.backgroundPosition = `${(Number(f) * 100) / 7}% ${(Number(r) * 100) / 3}%`;
      }
    };
    /* crossfade only when frames are flowing; on slow frames snap to avoid ghost doubles */
    const fade = dt > 0.025 ? 1 : Math.min(1, (now - fs.changedAt) / 40);
    applyLayer(boyLayerA.current, fs.prevKey || fs.key);
    applyLayer(boyLayerB.current, fs.key);
    if (boyLayerA.current) boyLayerA.current.style.opacity = String(1 - fade);
    if (boyLayerB.current) boyLayerB.current.style.opacity = String(fade);
    /* fog + fx canvases (screen space) */
    drawFogFx(camXv, camYv, dt);
  }, [charSheet, walkSheet]);

  const drawFogFx = React.useCallback((camXv: number, camYv: number, dt: number) => {
    const g = geomRef.current;
    const cv = fogRef.current;
    fogTick.current += 1;
    if (cv && fogTick.current % 3 === 0) {
      if (!exploredRef.current) {
        exploredRef.current = document.createElement('canvas');
        exploredRef.current.width = 450; exploredRef.current.height = 800;
      }
      const ex = exploredRef.current.getContext('2d');
      if (ex) {
        const gr = ex.createRadialGradient(boy.current.x * 450, boy.current.y * 800, 8,
          boy.current.x * 450, boy.current.y * 800, 118);
        gr.addColorStop(0, 'rgba(0,0,0,1)');
        gr.addColorStop(0.45, 'rgba(0,0,0,0.85)');
        gr.addColorStop(0.72, 'rgba(0,0,0,0.45)');
        gr.addColorStop(0.9, 'rgba(0,0,0,0.15)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ex.fillStyle = gr;
        ex.beginPath(); ex.arc(boy.current.x * 450, boy.current.y * 800, 118, 0, 7); ex.fill();
      }
      if (cv.width !== Math.round(g.w / 2)) { cv.width = Math.round(g.w / 2); cv.height = Math.round(g.h / 2); }
      const ctx = cv.getContext('2d');
      if (ctx) {
        ctx.setTransform(0.5, 0, 0, 0.5, 0, 0);
        ctx.clearRect(0, 0, g.w, g.h);
        ctx.fillStyle = 'rgba(4,14,32,0.74)';
        ctx.fillRect(0, 0, g.w, g.h);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = 0.58;
        ctx.drawImage(exploredRef.current, camXv, camYv, g.bgW, g.bgH);
        ctx.globalAlpha = 1;
        const bx = camXv + boy.current.x * g.bgW; const by = camYv + boy.current.y * g.bgH;
        const r = Math.min(g.w, g.h) * 0.82;
        const g2 = ctx.createRadialGradient(bx, by, r * 0.1, bx, by, r);
        g2.addColorStop(0, 'rgba(0,0,0,1)');
        g2.addColorStop(0.38, 'rgba(0,0,0,0.94)');
        g2.addColorStop(0.62, 'rgba(0,0,0,0.62)');
        g2.addColorStop(0.82, 'rgba(0,0,0,0.28)');
        g2.addColorStop(0.94, 'rgba(0,0,0,0.08)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    const fx = fxRef.current;
    if (fx) {
      if (fx.width !== Math.round(g.w)) { fx.width = Math.round(g.w); fx.height = Math.round(g.h); }
      const ctx = fx.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, g.w, g.h);
        particles.current = particles.current.filter((pt) => (pt.life += dt) < pt.max);
        for (const pt of particles.current) {
          pt.vy += pt.grav * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
          const a = 1 - pt.life / pt.max;
          ctx.globalAlpha = Math.max(0, a);
          ctx.fillStyle = pt.color;
          const X = camXv + pt.x * g.bgW; const Y = camYv + pt.y * g.bgH;
          if (pt.shape === 'dust') { ctx.beginPath(); ctx.ellipse(X, Y, pt.size * (1 + pt.life * 2.2), pt.size * 0.55 * (1 + pt.life * 2.2), 0, 0, 7); ctx.fill(); }
          else if (pt.shape === 'leaf' || pt.shape === 'chip') { ctx.save(); ctx.translate(X, Y); ctx.rotate(pt.life * 7 + pt.x * 40); ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2); ctx.restore(); }
          else { ctx.beginPath(); ctx.arc(X, Y, pt.size * (pt.shape === 'ember' ? a : 1), 0, 7); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
        if (modeRef.current === 'action' && actionRef.current?.node.kind === 'fish') {
          const ph = (performance.now() / 900) % 1;
          ctx.strokeStyle = `rgba(210,240,255,${0.75 * (1 - ph)})`; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(camXv + 0.815 * g.bgW, camYv + 0.665 * g.bgH, 8 + ph * 30, (8 + ph * 30) * 0.36, 0, 0, 7);
          ctx.stroke();
        }
      }
    }
  }, []);

  /* main loop */
  React.useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (faintRef.current) return;
      let s = stateRef.current;
      /* time + gauges */
      let t = s.t + dt / DAY_LENGTH_SEC;
      if (t >= 1) { t -= 1; s = advanceDay(s); }
      const gauges = drainGauges(s.gauges, dt, t, modeRef.current === 'rest');
      s = { ...s, t, gauges, x: boy.current.x, y: boy.current.y };
      if (fainted(gauges)) {
        faintRef.current = true;
        setFaint(true);
        setSave(s);
        return;
      }
      /* respawn timers */
      Object.keys(depleted.current).forEach((id) => {
        depleted.current[id] -= dt;
        if (depleted.current[id] <= 0) delete depleted.current[id];
      });
      /* movement */
      const b = boy.current;
      if (modeRef.current === 'walk') {
        const dx = (b.tx - b.x) * BG_ASPECT;
        const dy = b.ty - b.y;
        const d = Math.hypot(dx, dy);
        const speed = 0.105 * Math.max(0.35, Math.min(1, d / 0.055)); // ease-out arrival
        if (d < 0.006) {
          b.x = b.tx; b.y = b.ty;
          const node = pendingNode.current;
          pendingNode.current = null;
          if (node) {
            b.face = node.x >= b.x ? 1 : -1;
            if (node.kind === 'campfire') setMode('rest');
            else { actionRef.current = { node, elapsed: 0 }; setMode('action'); }
          } else setMode('idle');
        } else {
          const move = Math.min(d, speed * dt);
          const prevFrame = Math.floor(b.dist / 0.005);
          b.x += (dx / d) * move / BG_ASPECT;
          b.y += (dy / d) * move;
          b.dist += move;
          if (Math.floor(b.dist / 0.005) !== prevFrame)
            spawnFx(b.x, b.y, 2, ['rgba(232,214,170,0.8)','rgba(200,190,150,0.7)'], 'dust', 0.012, 0.008, 2.6, -0.01);
          if (Math.abs(dx) > 0.004) b.face = dx > 0 ? 1 : -1;
        }
      } else if (modeRef.current === 'action' && actionRef.current) {
        const prevE = actionRef.current.elapsed;
        actionRef.current.elapsed += dt;
        const an = actionRef.current.node;
        const hitAt = (period:number, offset:number) => Math.floor((prevE-offset)/period) !== Math.floor((actionRef.current!.elapsed-offset)/period);
        if (an.kind === 'palm' && hitAt(1.28, 0.72)) {
          spawnFx(an.x, an.y + 0.03, 10, ['#c98d4b','#8a5a2b','#7fae4c','#a8c66a'], 'chip', 0.045, 0.05, 3, 0.16);
          soundEngine.playClick?.(); soundEngine.vibrate(12);
        }
        if (an.kind === 'berry' && hitAt(0.8, 0.4))
          spawnFx(an.x, an.y, 6, ['#7fae4c','#c0392b','#e86a92'], 'leaf', 0.03, 0.03, 2.6, 0.08);
        if (an.kind === 'pond' && hitAt(0.8, 0.3))
          spawnFx(an.x, an.y + 0.02, 8, ['rgba(160,220,255,0.9)','rgba(255,255,255,0.9)'], 'drop', 0.03, 0.045, 2.4, 0.14);
        if (an.kind === 'fish' && hitAt(1.1, 0.55))
          spawnFx(0.815, 0.665, 7, ['rgba(190,235,255,0.95)','rgba(255,255,255,0.95)'], 'drop', 0.028, 0.04, 2.4, 0.13);
        if (actionRef.current.elapsed >= ACTION_SEC[actionRef.current.node.kind]) {
          const node = actionRef.current.node;
          actionRef.current = null;
          finishAction(node);
        }
      } else if (modeRef.current === 'rest') {
        if (gauges.energy >= 99) finishAction(ISLAND_NODES.find((n) => n.kind === 'campfire')!);
      }
      /* joystick: analog speed by tilt, small deadzone, accel/decel smoothing */
      {
        const joy = joyRef.current;
        const mag = joy ? Math.hypot(joy.x, joy.y) : 0;
        const active = !!joy && mag > 0.08;
        const txv = active ? (joy!.x / Math.max(mag, 0.001)) * 0.105 * Math.min(1, mag) : 0;
        const tyv = active ? (joy!.y / Math.max(mag, 0.001)) * 0.105 * Math.min(1, mag) : 0;
        const k = Math.min(1, dt * (active ? 14 : 10));
        velRef.current.x += (txv - velRef.current.x) * k;
        velRef.current.y += (tyv - velRef.current.y) * k;
        const vmag = Math.hypot(velRef.current.x, velRef.current.y);
        if (pendingNode.current && !active) { velRef.current.x = 0; velRef.current.y = 0; }
        else if (vmag > 0.004) {
          const b2 = boy.current;
          const prevF = Math.floor(b2.dist / 0.005);
          const cl = clampIsland(b2.x + (velRef.current.x * dt) / BG_ASPECT, b2.y + velRef.current.y * dt);
          b2.x = cl.x; b2.y = cl.y;
          b2.dist += vmag * dt;
          if (Math.floor(b2.dist / 0.005) !== prevF)
            spawnFx(b2.x, b2.y, 1, ['rgba(232,214,170,0.8)'], 'dust', 0.012, 0.008, 2.6, -0.01);
          if (Math.abs(velRef.current.x) > 0.012) b2.face = velRef.current.x > 0 ? 1 : -1;
          if (modeRef.current !== 'walk') setMode('walk');
          if (active) { pendingNode.current = null; actionRef.current = null; }
          b2.tx = b2.x; b2.ty = b2.y;
        } else if (!active && modeRef.current === 'walk' && !pendingNode.current
          && Math.hypot((boy.current.tx - boy.current.x) * BG_ASPECT, boy.current.ty - boy.current.y) < 0.006) {
          setMode('idle');
        }
      }
      if (Math.random() < dt * 7)
        spawnFx(0.630 + (Math.random()-0.5)*0.012, 0.435, 1, ['#ffb347','#ff7b2e','#ffd97a'], 'ember', 0.004, 0.028, 2.2, -0.02);
      /* camera eases after boy with slight lookahead */
      const lookX = modeRef.current === 'walk' ? (boy.current.tx - boy.current.x) * 0.16 : 0;
      const lookY = modeRef.current === 'walk' ? (boy.current.ty - boy.current.y) * 0.16 : 0;
      camRef.current.x += (boy.current.x + lookX - camRef.current.x) * Math.min(1, dt * 3.2);
      camRef.current.y += (boy.current.y + lookY - camRef.current.y) * Math.min(1, dt * 3.2);
      stateRef.current = { ...stateRef.current, day: s.day, t: s.t, gauges: s.gauges, x: boy.current.x, y: boy.current.y };
      if (now - lastSave.current > 4000) {
        lastSave.current = now;
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(stateRef.current)); } catch { /* ignore */ }
      }
      if (now - hudAt.current > 250) { hudAt.current = now; setSave(stateRef.current); }
      perfRef.current.dts.push(dt * 1000);
      if (perfRef.current.dts.length > 600) perfRef.current.dts.shift();
      drawDom(now, dt);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advanceDay, finishAction, spawnFx, drawDom]);

  /* headless test hook */
  React.useEffect(() => {
    (window as unknown as { __islandTest?: unknown }).__islandTest = {
      state: () => ({
        day: stateRef.current.day, t: stateRef.current.t, mode: modeRef.current,
        gauges: stateRef.current.gauges, inv: stateRef.current.inv,
        boy: { x: boy.current.x, y: boy.current.y },
        depleted: { ...depleted.current },
      }),
      setTime: (t: number) => setSave({ ...stateRef.current, t }),
      setGauges: (g: Gauges) => setSave({ ...stateRef.current, gauges: g }),
      perf: () => {
        const d = [...perfRef.current.dts].sort((a, b2) => a - b2);
        return { n: d.length, avg: d.reduce((a, b2) => a + b2, 0) / Math.max(1, d.length),
          p95: d[Math.floor(d.length * 0.95)] || 0, max: d[d.length - 1] || 0,
          frames: [...perfRef.current.frames] };
      },
    };
  }, []);

  const nearNode = ISLAND_NODES
    .filter((n) => !(depleted.current[n.id] > 0))
    .sort((a, b2) => Math.hypot(a.sx - boy.current.x, a.sy - boy.current.y) - Math.hypot(b2.sx - boy.current.x, b2.sy - boy.current.y))[0];
  const nearDist = nearNode ? Math.hypot((nearNode.sx - boy.current.x) * BG_ASPECT, nearNode.sy - boy.current.y) : 9;
  const walkTo = (x: number, y: number, node: IslandNode | null) => {
    if (faintRef.current) return;
    const cl = clampIsland(x, y);
    boy.current.tx = cl.x; boy.current.ty = cl.y;
    pendingNode.current = node;
    actionRef.current = null;
    setMode('walk');
    soundEngine.playClick?.();
  };
  const onStageTap = (e: React.PointerEvent) => {
    const r = stageRef.current?.getBoundingClientRect();
    if (!r) return;
    const g = geomRef.current;
    const cx = Math.max(g.w - g.bgW, Math.min(0, g.w / 2 - camRef.current.x * g.bgW));
    const cy = Math.max(g.h - g.bgH, Math.min(0, g.h / 2 - camRef.current.y * g.bgH));
    const fx = (e.clientX - r.left - cx) / g.bgW;
    const fy = (e.clientY - r.top - cy) / g.bgH;
    walkTo(fx, fy, null);
  };
  const tapNode = (node: IslandNode) => {
    if ((depleted.current[node.id] || 0) > 0) {
      onNotify?.('info', isMy ? 'ပြန်ပေါက်လာအောင် စောင့်ပါ…' : 'Wait for it to regrow…');
      return;
    }
    walkTo(node.sx, node.sy, node);
  };
  const doEat = () => {
    const r = eat(save.inv, save.gauges);
    if (!r) { onNotify?.('info', isMy ? 'အစာ မရှိပါ — ဘယ်ရီ/ငါး စုပါ' : 'No food — gather berries or fish'); return; }
    setSave({ ...save, inv: r.inv, gauges: r.gauges });
    addFloater(boy.current.x, boy.current.y - 0.06, `${RES_META[r.used].icon} ${isMy ? 'စားပြီး' : 'Yum'}`);
    soundEngine.playNotify();
  };
  const doDrink = () => {
    const r = drink(save.inv, save.gauges);
    if (!r) { onNotify?.('info', isMy ? 'ရေ မရှိပါ — ရေကန်မှာ ခပ်ပါ' : 'No water — collect from the pond'); return; }
    setSave({ ...save, inv: r.inv, gauges: r.gauges });
    addFloater(boy.current.x, boy.current.y - 0.06, `${RES_META[r.used].icon} ${isMy ? 'သောက်ပြီး' : 'Refreshing'}`);
    soundEngine.playNotify();
  };
  const wakeUp = () => {
    const s = stateRef.current;
    faintRef.current = false;
    setFaint(false);
    setMode('idle');
    boy.current.x = 0.46; boy.current.y = 0.50;
    setSave({
      ...s, t: 0.30,
      gauges: { food: Math.max(s.gauges.food, 45), water: Math.max(s.gauges.water, 45), energy: 70 },
    });
    showBanner(isMy ? '🌅 နောက်တစ်မနက် နိုးလာပြီ — ဒီနေ့ ပိုဂရုစိုက်ပါ' : '🌅 You wake next morning — take better care today');
  };

  const night = nightAmount(save.t);
  const b = boy.current;
  const depthScale = 0.78 + b.y * 0.5;
  const boyH = Math.min(stage.h * 0.165, 150) * depthScale;
  const gauge = (label: string, value: number, icon: React.ReactNode, cls: string) => (
    <span className={`is-gauge ${value < 28 ? 'is-low' : ''}`} role="img" aria-label={`${label} ${Math.round(value)}%`} data-island-gauge={cls}>
      <span className="is-gauge-icon">{icon}</span>
      <span className="is-gauge-bar"><i className={cls} style={{ width: `${value}%` }} /></span>
    </span>
  );
  const nearestNode = (kind: string) => {
    const cands = ISLAND_NODES.filter((n) => n.kind === kind && !(depleted.current[n.id] > 0));
    const pool = cands.length ? cands : ISLAND_NODES.filter((n) => n.kind === kind);
    return pool.sort((a, b2) =>
      Math.hypot(a.sx - boy.current.x, a.sy - boy.current.y)
      - Math.hypot(b2.sx - boy.current.x, b2.sy - boy.current.y))[0];
  };

  return (
    <section className="is-screen" data-island-screen aria-label={isMy ? 'ကျွန်းပေါ် ရှင်သန်ရေး' : 'Island Survival'}>
      <div className="is-stage" ref={stageRef} onPointerDown={onStageTap} data-island-stage>
        <div className="is-world" ref={worldRef}
          style={{ width: bgW, height: bgH, transform: `translate3d(${bgX}px,${bgY}px,0)` }}>
        <img className="is-bg" src={bgImg} alt="" draggable={false}
          style={{ left: 0, top: 0, width: bgW, height: bgH }} />
        <img className="is-canopy" ref={canopyRef} src={palmCanopy} alt="" draggable={false} aria-hidden="true"
          style={{ left: (10 / 900) * bgW, top: (80 / 1575) * bgH, width: (440 / 900) * bgW }} />
        {/* resource node markers (tap targets over painted features) */}
        {ISLAND_NODES.map((node) => {
          const left = depleted.current[node.id] || 0;
          return (
            <React.Fragment key={node.id}>
              <button type="button" className={`is-node ${left > 0 ? 'is-depleted' : ''}`}
                data-island-node={node.id}
                aria-label={isMy ? NODE_LABEL[node.kind].my : NODE_LABEL[node.kind].en}
                style={{
                  left: px(node.x), top: py(node.y),
                  width: Math.max(56, bgW * 0.17), height: Math.max(56, bgW * 0.17),
                  zIndex: 30 + Math.round(node.y * 40),
                }}
                onPointerDown={(e) => { e.stopPropagation(); tapNode(node); }}>
                <span className="is-node-ring" aria-hidden="true" />
                {(left > 0 || Math.hypot((node.x-b.x)*BG_ASPECT, node.y-b.y) < 0.20) && (
                <span className="is-node-tag" aria-hidden="true">
                  {left > 0 ? `${Math.ceil(left)}s`
                    : node.kind === 'palm' ? '🪵🥥'
                    : node.kind === 'berry' ? '🍒'
                    : node.kind === 'pond' ? '💧'
                    : node.kind === 'fish' ? '🐟' : '🔥'}
                </span>)}
              </button>
            </React.Fragment>
          );
        })}
        {/* campfire glow, stronger at night */}
        <span className="is-fire-glow" aria-hidden="true" style={{
          left: px(0.630), top: py(0.440), width: bgW * 0.40, height: bgW * 0.40,
          opacity: 0.25 + night * 0.75,
        }} />
        {/* boy shadow + crossfaded frame layers */}
        <span className="is-boy-shadow" ref={shadowRef} aria-hidden="true" style={{
          left: 0, top: 0, width: boyH * 0.5, height: boyH * 0.12,
          transform: `translate3d(${px(b.x)}px,${py(b.y)}px,0) translate(-50%,-50%)`,
          zIndex: 19 + Math.round(b.y * 40),
        }} />
        <span className={`is-boy ${mode === 'rest' ? 'is-rest' : ''}`} ref={boyElRef} data-island-boy
          data-island-character={equippedCharacter}
          data-island-mode={mode} data-island-frame="3-0"
          style={{
            width: boyH * 0.446, height: boyH, left: 0, top: 0,
            transform: `translate3d(${px(b.x)}px,${py(b.y)}px,0) translate(-50%,-100%) scaleX(${b.face})`,
            zIndex: 20 + Math.round(b.y * 40),
          }} aria-hidden="true">
          <span className="is-boy-layer" ref={boyLayerA} />
          <span className="is-boy-layer" ref={boyLayerB} />
        </span>
        {mode === 'rest' && (
          <span className="is-zzz" aria-hidden="true"
            style={{ left: px(b.x) + boyH * 0.3, top: py(b.y) - boyH }}>💤</span>
        )}
        <span className="is-foam" aria-hidden="true" style={{ left: 0, top: 0, width: bgW, height: bgH }} />
        </div>
        <canvas ref={fxRef} className="is-fx" data-island-fx aria-hidden="true" />
        <canvas ref={fogRef} className="is-fog" data-island-fog aria-hidden="true" />
        {/* night overlay */}
        <span className="is-night" ref={nightRef} aria-hidden="true" style={{ opacity: night * 0.52 }} />
        {floaters.map((f) => (
          <span key={f.id} className="is-floater" data-island-floater
            style={{ left: bgX + px(f.x), top: bgY + py(f.y) }}>{f.text}</span>
        ))}
        {banner && <div className="is-banner" data-island-banner role="status">{banner}</div>}
        {faint && (
          <div className="is-faint" data-island-faint>
            <p>{isMy ? '😵 အားကုန်ပြီး လဲကျသွားပြီ…' : '😵 You collapsed from exhaustion…'}</p>
            <button type="button" className="aaa-btn-gold is-wake" onClick={wakeUp}>
              {isMy ? 'နောက်မနက် နိုးမည်' : 'Wake next morning'}
            </button>
          </div>
        )}
      </div>

      {/* HUD */}
      <header className="is-hud">
        <span className="is-gauges">
          {gauge(isMy ? 'အစာ' : 'Food', save.gauges.food, <span aria-hidden="true">🍗</span>, 'is-food')}
          {gauge(isMy ? 'ရေ' : 'Water', save.gauges.water, <Droplets className="h-4 w-4" />, 'is-water')}
          {gauge(isMy ? 'အား' : 'Energy', save.gauges.energy, <Zap className="h-4 w-4" />, 'is-energy')}
        </span>
        <span className="is-chip is-day" data-island-day>
          {isNight(save.t) ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          {isMy ? `${save.day} ရက်` : `Day ${save.day}`}
        </span>
        <button type="button" className="is-exit" data-island-exit
          aria-label={isMy ? 'Survival သို့ ပြန်မည်' : 'Back to Survival'}
          onClick={() => {
            try { localStorage.setItem(SAVE_KEY, JSON.stringify(stateRef.current)); } catch { /* ignore */ }
            onBack();
          }}>
          <ChevronLeft className="h-6 w-6" />
        </button>
      </header>

      <div className="is-minimap" data-island-minimap aria-hidden="true">
        {ISLAND_NODES.map((n) => (
          <span key={n.id} className="is-mm-dot" style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }} />
        ))}
        <span className="is-mm-boy" ref={mmBoyRef} style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%` }} />
      </div>
      {/* inventory + actions dock */}
      <footer className="is-dock">
        <span className="is-inv" data-island-inv>
          {(Object.keys(RES_META) as ResourceKind[]).map((k) => (
            <button key={k} type="button" className="is-inv-item"
              title={isMy ? RES_META[k].my : RES_META[k].en}
              aria-label={k === 'water' ? (isMy ? 'သောက်မည်' : 'Drink')
                : (k === 'berry' || k === 'fish' || k === 'coconut') ? (isMy ? 'စားမည်' : 'Eat')
                : (isMy ? RES_META[k].my : RES_META[k].en)}
              data-island-inv-item={k}
              onClick={() => { if (k === 'water') doDrink(); else if (k !== 'wood') doEat(); }}>
              {RES_META[k].icon}<b>{save.inv[k]}</b>
            </button>
          ))}
        </span>
        <div className="is-joy" data-island-joystick role="img"
          aria-label={isMy ? 'လှုပ်ရှားရန် joystick' : 'Movement joystick'}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
            const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
            joyRef.current = { x: dx, y: dy, id: e.pointerId };
            if (knobRef.current) knobRef.current.style.transform = `translate(calc(-50% + ${Math.max(-1,Math.min(1,dx)) * 34}px), calc(-50% + ${Math.max(-1,Math.min(1,dy)) * 34}px))`;
          }}
          onPointerMove={(e) => {
            if (!joyRef.current || joyRef.current.id !== e.pointerId) return;
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
            const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
            const m = Math.hypot(dx, dy) || 1;
            const cl = Math.min(1, m);
            joyRef.current = { x: (dx / m) * cl, y: (dy / m) * cl, id: e.pointerId };
            if (knobRef.current) knobRef.current.style.transform = `translate(calc(-50% + ${(dx / m) * cl * 34}px), calc(-50% + ${(dy / m) * cl * 34}px))`;
          }}
          onPointerUp={() => { joyRef.current = null; if (knobRef.current) knobRef.current.style.transform = 'translate(-50%,-50%)'; if (modeRef.current === 'walk' && !pendingNode.current) setMode('idle'); }}
          onPointerCancel={() => { joyRef.current = null; if (knobRef.current) knobRef.current.style.transform = 'translate(-50%,-50%)'; }}>
          <span className="is-joy-knob" ref={knobRef} style={{ transform: 'translate(-50%,-50%)' }} />
        </div>
        <div className="is-cluster">
          <button type="button" className={`is-interact ${nearDist < 0.10 ? 'is-lit' : ''}`}
            data-island-interact
            aria-label={nearNode ? (isMy ? NODE_LABEL[nearNode.kind].my : NODE_LABEL[nearNode.kind].en) : (isMy ? 'သုံးမည်' : 'Interact')}
            onPointerDown={(e) => { e.stopPropagation(); if (nearNode) tapNode(nearNode); }}>
            <span aria-hidden="true">👆</span>
            <small>{nearNode && nearDist < 0.16
              ? (isMy ? NODE_LABEL[nearNode.kind].my.split(' ')[0] : nearNode.kind)
              : (isMy ? 'သုံး' : 'Use')}</small>
          </button>
          <span className="is-actions">
            <button type="button" className="is-round" data-island-chop
              aria-label={isMy ? 'အုန်းပင် ခုတ်မည်' : 'Chop palm'}
              onPointerDown={(e) => { e.stopPropagation(); tapNode(nearestNode('palm')); }}><span aria-hidden="true">🪓</span><small>{isMy ? 'ခုတ်' : 'Chop'}</small></button>
            <button type="button" className="is-round" data-island-fish
              aria-label={isMy ? 'ငါး မျှားမည်' : 'Fish'}
              onPointerDown={(e) => { e.stopPropagation(); tapNode(nearestNode('fish')); }}><span aria-hidden="true">🐟</span><small>{isMy ? 'မျှား' : 'Fish'}</small></button>
            <button type="button" className="is-round" data-island-build
              aria-label={isMy ? 'တည်ဆောက်မည် — အဆင့် ၂' : 'Build — Stage 2'}
              onClick={() => onNotify?.('info', isMy
                ? `🏕️ တဲ ဆောက်ခြင်းက အဆင့် ၂ မှာ လာမယ် — သစ်သား ${save.inv.wood} စုထားပါ`
                : `🏕️ Tent building comes in Stage 2 — you have ${save.inv.wood} wood`)}>
              <span aria-hidden="true">🔨</span><small>{isMy ? 'ဆောက်' : 'Build'}</small></button>
            <button type="button" className="is-round" data-island-rest
              aria-label={isMy ? 'မီးဖိုနား အနားယူမည်' : 'Rest by fire'}
              onPointerDown={(e) => { e.stopPropagation(); tapNode(ISLAND_NODES.find((n) => n.kind === 'campfire')!); }}><span aria-hidden="true">🔥</span><small>{isMy ? 'အနားယူ' : 'Rest'}</small></button>
          </span>
        </div>
      </footer>

      {/* chat edge arrow */}
      <button type="button" className="vd-chat-arrow is-chat-arrow" data-island-chat-arrow
        aria-label={chatOpen ? (isMy ? 'စကားပြောခန်း ပိတ်မည်' : 'Close chat') : (isMy ? 'စကားပြောခန်း ဖွင့်မည်' : 'Open chat')}
        aria-expanded={chatOpen}
        onClick={() => { setChatOpen((o) => !o); setChatUnread(0); }}>
        {chatOpen ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {!chatOpen && chatUnread > 0 && <span className="vd-chat-badge" data-island-chat-badge>{chatUnread}</span>}
      </button>
      {chatOpen && (
        <aside className="vd-chat-panel" data-island-chat-panel aria-label={isMy ? 'မိတ်ဆွေများ စကားပြောခန်း' : 'Friends chat'}>
          <header className="vd-chat-head">
            <strong>{isMy ? 'မိတ်ဆွေများ' : 'Friends'}</strong>
            <button type="button" className="vd-chat-close" aria-label={isMy ? 'ပိတ်မည်' : 'Close'}
              onClick={() => setChatOpen(false)}>
              <X className="h-4 w-4" />
            </button>
          </header>
          <div className="vd-chat-msgs">
            {chatMsgs.map((m) => (
              <div key={m.id} className={`vd-chat-msg ${m.from === 'you' ? 'is-you' : ''}`}>
                <span className="vd-chat-from">
                  {m.from === 'you' ? (isMy ? 'သင်' : 'You')
                    : m.from === 'owl' ? (isMy ? 'ပညာရှိ ဇီးကွက်' : 'Wise Owl')
                    : (isMy ? 'ဖိုးသား' : 'Phothar')}
                </span>
                <span>{isMy ? m.my : m.en}</span>
              </div>
            ))}
          </div>
          <div className="vd-chat-input-row">
            <input className="vd-chat-input" value={chatInput} data-island-chat-input
              placeholder={isMy ? 'စာရေးပါ…' : 'Type a message…'}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendChat(); }} />
            <button type="button" className="vd-chat-send" data-island-chat-send
              aria-label={isMy ? 'ပို့မည်' : 'Send'} onClick={sendChat}>
              <Send className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}
    </section>
  );
};
