/* မီးပုံးပျံ ကာကွယ်ရေး Lantern Festival Defense — Stage 1 prototype.
   Everything on screen is drawn by this code (canvas scene + DOM HUD):
   navy Tazaungdaing night, festival ground with stalls / lantern strings /
   crowd silhouettes, glowing hot-air lantern balloons the player drags to
   dodge storm clouds and wind gusts. No pagoda/religious structures. */
import React from 'react';
import {
  Check, ChevronLeft, ChevronRight, Coins, Fan, Flame, Heart, HelpCircle,
  MessageCircle, Pause, Play, RotateCcw, Send, Shield, Trophy, Wind, Wrench, X,
} from 'lucide-react';
import type { Language } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';
import { recordMission } from '../../utils/daily.ts';
import {
  LF_COSTS, LF_GROUND_Y, LF_H, LF_MAX_ENERGY, LF_W, freshLfState, launchBalloon,
  launchFree, lostReward, mulberry, stepLf, useFan, useRepair, useShield, waveReward,
  type Balloon, type LfState,
} from '../../games/lanternDefense.ts';

const BALLOON_COLORS = [
  { main: '#f6b73c', dark: '#c47b12', light: '#ffe9a8' },
  { main: '#e5484d', dark: '#a11f2b', light: '#ffb3ab' },
  { main: '#2dd4bf', dark: '#0f766e', light: '#a7f3ea' },
  { main: '#a78bfa', dark: '#6d28d9', light: '#ddd6fe' },
  { main: '#fb923c', dark: '#c2410c', light: '#fed7aa' },
];

interface Particle {
  x: number; y: number; vx: number; vy: number;
  ttl: number; life: number; color: string; size: number; grav: number;
}
interface Floater { id: number; x: number; y: number; text: string; kind: 'good' | 'bad' | 'info' }

interface Props {
  lang: Language;
  onBack: () => void;
  onWallet?: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}

export const LanternDefense: React.FC<Props> = ({ lang, onBack, onWallet, onNotify }) => {
  const isMy = lang === 'my';
  const stateRef = React.useRef<LfState>(freshLfState(1));
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const particlesRef = React.useRef<Particle[]>([]);
  const dragRef = React.useRef<{ id: number; dx: number; dy: number; pointerId: number } | null>(null);
  const [hud, setHud] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const [showHelp, setShowHelp] = React.useState(false);
  const [banner, setBanner] = React.useState<string | null>(null);
  const [floaters, setFloaters] = React.useState<Floater[]>([]);
  const bannerTimer = React.useRef<number>(0);
  const st = stateRef.current;
  void hud;

  const syncHud = React.useCallback(() => setHud((n) => n + 1), []);
  const showBanner = React.useCallback((text: string, ms = 1900) => {
    setBanner(text);
    window.clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(null), ms);
  }, []);
  const addFloater = React.useCallback((x: number, y: number, text: string, kind: Floater['kind']) => {
    const f = { id: Math.random(), x, y, text, kind };
    setFloaters((prev) => [...prev.slice(-7), f]);
    window.setTimeout(() => setFloaters((prev) => prev.filter((o) => o.id !== f.id)), 1250);
  }, []);
  const burst = React.useCallback((x: number, y: number, n: number, colors: string[], speed = 90) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      particlesRef.current.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 34,
        ttl: 0, life: 0.5 + Math.random() * 0.6,
        color: colors[i % colors.length], size: 2 + Math.random() * 3.4, grav: 60,
      });
    }
    particlesRef.current = particlesRef.current.slice(-180);
  }, []);

  /* ---- collapsible villager chat (same pattern as Village Defense) ---- */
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
  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    pushChat('you', text, text);
    window.setTimeout(() => {
      pushChat('maputu', 'မီးပုံးပျံတွေ ကောင်းကင်ရောက်အောင် ကူညီပေးပါ။', 'Help the lanterns reach the sky.');
    }, 1100);
  };

  const press = () => { soundEngine.playClick?.(); soundEngine.vibrate(10); };

  const startWave = React.useCallback((wave: number, carry?: Partial<LfState>) => {
    const s = freshLfState(wave, carry);
    s.phase = 'playing';
    stateRef.current = s;
    launchFree(s);
    launchFree(s);
    particlesRef.current = [];
    showBanner(isMy ? `လှိုင်း ${wave} — မီးပုံးပျံတွေ လွှတ်တင်ပြီ!` : `Wave ${wave} — lanterns away!`);
    soundEngine.playNotify?.();
    pushChat('phothar',
      'မီးပုံးပျံကို လက်နဲ့ ဆွဲပြီး မိုးတိမ်တွေကို ရှောင်ပါ။ လေပြင်းလာရင် သတိပေးချက် ပေါ်လာမယ်။',
      'Drag balloons to dodge the storm clouds. Watch for the wind warning.');
    syncHud();
  }, [isMy, pushChat, showBanner, syncHud]);

  /* ---------------- canvas scene ---------------- */
  const draw = React.useCallback((ctx: CanvasRenderingContext2D, t: number) => {
    const s = stateRef.current;
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, LF_H);
    sky.addColorStop(0, '#04091f');
    sky.addColorStop(0.45, '#0a1738');
    sky.addColorStop(0.78, '#16264f');
    sky.addColorStop(1, '#2a2a4a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LF_W, LF_H);
    // stars
    const starRand = mulberry(4242);
    for (let i = 0; i < 150; i++) {
      const x = starRand() * LF_W;
      const y = starRand() * 640;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + starRand()) + i));
      ctx.globalAlpha = tw * (y > 480 ? 0.4 : 0.9);
      ctx.fillStyle = i % 9 === 0 ? '#ffe9a8' : '#dbeafe';
      const r = i % 11 === 0 ? 1.9 : 1.1;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // moon
    const mx = LF_W - 78; const my = 92;
    const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 92);
    moonGlow.addColorStop(0, 'rgba(255,240,200,.5)');
    moonGlow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath(); ctx.arc(mx, my, 92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7ead0';
    ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a1738';
    ctx.beginPath(); ctx.arc(mx + 14, my - 7, 26, 0, Math.PI * 2); ctx.fill();
    // distant hills
    ctx.fillStyle = '#0c1a3a';
    ctx.beginPath();
    ctx.moveTo(0, 760);
    ctx.quadraticCurveTo(120, 690, 260, 742);
    ctx.quadraticCurveTo(400, 792, LF_W, 724);
    ctx.lineTo(LF_W, LF_H); ctx.lineTo(0, LF_H);
    ctx.closePath(); ctx.fill();
    // tiny distant lanterns drifting
    const farRand = mulberry(777);
    for (let i = 0; i < 16; i++) {
      const fx = (farRand() * LF_W + t * (3 + farRand() * 5)) % (LF_W + 30) - 15;
      const fy = 240 + farRand() * 420 + Math.sin(t * 0.5 + i * 1.7) * 7;
      const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 13);
      fg.addColorStop(0, 'rgba(255,214,130,.85)');
      fg.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(fx, fy, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.ellipse(fx, fy, 2.6, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    }

    /* festival ground */
    const ground = ctx.createLinearGradient(0, LF_GROUND_Y - 30, 0, LF_H);
    ground.addColorStop(0, '#1c2340');
    ground.addColorStop(0.25, '#141b33');
    ground.addColorStop(1, '#0a1024');
    ctx.fillStyle = ground;
    ctx.fillRect(0, LF_GROUND_Y - 6, LF_W, LF_H - LF_GROUND_Y + 6);
    // warm light pools on the ground
    for (const px of [70, 200, 340, 470]) {
      const pool = ctx.createRadialGradient(px, LF_GROUND_Y + 44, 4, px, LF_GROUND_Y + 44, 96);
      pool.addColorStop(0, 'rgba(255,190,90,.20)');
      pool.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = pool;
      ctx.beginPath(); ctx.ellipse(px, LF_GROUND_Y + 44, 96, 30, 0, 0, Math.PI * 2); ctx.fill();
    }
    // stalls with striped awnings
    const stall = (x: number, w: number, c1: string, c2: string) => {
      const top = LF_GROUND_Y - 64;
      ctx.fillStyle = '#0d1530';
      ctx.fillRect(x, top + 26, w, 72);
      ctx.fillStyle = 'rgba(255,205,120,.85)';
      ctx.fillRect(x + 6, top + 40, w - 12, 30); // lit interior
      ctx.fillStyle = 'rgba(60,32,10,.9)';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 10 + i * ((w - 20) / 4), top + 56, 9, 12); // jars
      for (let i = 0; i < 6; i++) { // awning stripes
        ctx.fillStyle = i % 2 ? c1 : c2;
        ctx.beginPath();
        ctx.moveTo(x - 6 + i * ((w + 12) / 6), top + 26);
        ctx.lineTo(x + 2 + i * ((w + 12) / 6), top);
        ctx.lineTo(x + 2 + (i + 1) * ((w + 12) / 6), top);
        ctx.lineTo(x - 6 + (i + 1) * ((w + 12) / 6), top + 26);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#0a1128';
      ctx.fillRect(x + 2, top + 24, 4, 74);
      ctx.fillRect(x + w - 6, top + 24, 4, 74);
    };
    stall(14, 104, '#b45309', '#f6b73c');
    stall(150, 92, '#0f766e', '#2dd4bf');
    stall(300, 92, '#a11f2b', '#e5484d');
    stall(424, 104, '#6d28d9', '#a78bfa');
    // lantern strings between poles
    const stringLights = (x1: number, x2: number, y: number, sag: number, n: number) => {
      ctx.strokeStyle = 'rgba(10,16,38,.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.quadraticCurveTo((x1 + x2) / 2, y + sag * 2, x2, y);
      ctx.stroke();
      const cols = ['#ffd98a', '#ffb3ab', '#a7f3ea', '#ddd6fe', '#fed7aa'];
      for (let i = 1; i < n; i++) {
        const u = i / n;
        const px = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
        const py = (1 - u) * (1 - u) * y + 2 * (1 - u) * u * (y + sag * 2) + u * u * y;
        const flick = 0.8 + 0.2 * Math.sin(t * 3 + i * 1.3 + x1);
        const g = ctx.createRadialGradient(px, py + 7, 0, px, py + 7, 15);
        g.addColorStop(0, `rgba(255,214,130,${0.75 * flick})`);
        g.addColorStop(1, 'rgba(255,180,80,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py + 7, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath(); ctx.ellipse(px, py + 7, 4.4, 6, 0, 0, Math.PI * 2); ctx.fill();
      }
    };
    ctx.fillStyle = '#0a1128';
    for (const px of [8, 138, 272, 406, 528]) ctx.fillRect(px, LF_GROUND_Y - 118, 5, 122);
    stringLights(10, 140, LF_GROUND_Y - 116, 17, 7);
    stringLights(140, 274, LF_GROUND_Y - 116, 19, 7);
    stringLights(274, 408, LF_GROUND_Y - 116, 19, 7);
    stringLights(408, 530, LF_GROUND_Y - 116, 17, 7);
    // crowd silhouettes
    const crowdRand = mulberry(99);
    ctx.fillStyle = '#070d20';
    for (let row = 0; row < 2; row++) {
      const baseY = LF_GROUND_Y - 16 - row * 25;
      for (let i = 0; i < 17; i++) {
        const cx = 14 + i * 31 + crowdRand() * 12;
        /* cinematic crowd: stepped 12fps frame sway (on twos), feet planted,
           some raise arms to launch lanterns in alternating frames */
        const frame12 = Math.floor(t * 12);
        const sway = Math.sin((frame12 / 12) * 1.6 + i * 1.31 + row * 2);
        const bob = Math.round(sway * 1.8);
        const hr = 8.5 - row * 1.4;
        ctx.beginPath(); ctx.arc(cx + Math.round(sway), baseY - 26 + bob, hr, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx, baseY + 6, hr + 5.5, 17, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        if ((i + row) % 3 === 0) {
          const armUp = Math.floor(frame12 / 6 + i) % 2 === 0;
          ctx.strokeStyle = '#070d20'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - hr - 2, baseY - 8);
          ctx.lineTo(cx - hr - 8, baseY - (armUp ? 30 : 16));
          ctx.moveTo(cx + hr + 2, baseY - 8);
          ctx.lineTo(cx + hr + 8, baseY - (armUp ? 16 : 30));
          ctx.stroke();
        }
      }
    }

    /* storm clouds */
    for (const c of s.clouds) {
      const puff = mulberry(Math.floor(c.seed * 1000));
      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.rain && Math.sin(t * 2.1 + c.seed) > 0.965) {
        ctx.fillStyle = 'rgba(255,244,190,.28)';
        ctx.beginPath(); ctx.ellipse(0, 0, c.r * 1.25, c.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      }
      // dark base mass with flatter underside
      const base = ctx.createRadialGradient(0, -c.r * 0.22, c.r * 0.1, 0, 0, c.r * 1.18);
      base.addColorStop(0, c.rain ? '#33415f' : '#3d4e74');
      base.addColorStop(0.72, c.rain ? '#1f2a47' : '#27365a');
      base.addColorStop(1, 'rgba(22,32,58,0)');
      ctx.fillStyle = base;
      ctx.beginPath(); ctx.ellipse(0, 0, c.r * 1.18, c.r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 9; i++) {
        const ox = (puff() - 0.5) * c.r * 1.55;
        const oy = -c.r * 0.16 + (puff() - 0.5) * c.r * 0.34;
        const rr = c.r * (0.34 + puff() * 0.3);
        const cg = ctx.createRadialGradient(ox, oy - rr * 0.45, rr * 0.08, ox, oy, rr);
        cg.addColorStop(0, c.rain ? '#46557c' : '#52648e');
        cg.addColorStop(0.65, c.rain ? '#2a3857' : '#33456e');
        cg.addColorStop(1, 'rgba(28,40,70,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.fill();
      }
      // moonlit top highlight
      ctx.fillStyle = 'rgba(190,210,255,.08)';
      ctx.beginPath(); ctx.ellipse(-c.r * 0.12, -c.r * 0.34, c.r * 0.6, c.r * 0.13, -0.06, 0, Math.PI * 2); ctx.fill();
      if (c.rain) {
        ctx.strokeStyle = 'rgba(165,205,255,.55)';
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        const rainRand = mulberry(Math.floor(c.seed * 77));
        for (let i = 0; i < 22; i++) {
          const rx = (rainRand() - 0.5) * c.r * 1.5;
          const ry = ((rainRand() * 170 + t * 330) % 170) + c.r * 0.32;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 3.5, ry + 13);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    /* wind streaks */
    const gustActive = s.gust && s.clock >= s.gust.warnUntil && s.clock < s.gust.until;
    if (gustActive && s.gust) {
      ctx.strokeStyle = 'rgba(205,228,255,.5)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      const wr = mulberry(31);
      for (let i = 0; i < 26; i++) {
        const baseX = wr() * (LF_W + 240) - 120;
        const x = ((baseX + t * s.gust.dir * 430) % (LF_W + 240) + LF_W + 240) % (LF_W + 240) - 120;
        const y = 90 + wr() * 640;
        const len = 34 + wr() * 46;
        ctx.globalAlpha = 0.16 + wr() * 0.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + s.gust.dir * len * 0.5, y - 6, x + s.gust.dir * len, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    /* balloons */
    const drawBalloon = (b: Balloon) => {
      const col = BALLOON_COLORS[b.hue % BALLOON_COLORS.length];
      const sway = Math.sin(t * 1.15 + b.wobble) * 0.045 + b.vx * 0.0009;
      const flick = 0.86 + 0.14 * Math.sin(t * 11 + b.wobble * 3) + 0.06 * Math.sin(t * 23 + b.wobble);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(sway);
      // glow
      const glowR = 86 * flick * (0.55 + 0.45 * (b.hp / b.maxHp));
      const glow = ctx.createRadialGradient(0, -34, 4, 0, -34, glowR);
      glow.addColorStop(0, 'rgba(255,214,130,.55)');
      glow.addColorStop(0.55, 'rgba(255,180,80,.16)');
      glow.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -34, glowR, 0, Math.PI * 2); ctx.fill();
      // envelope
      const env = new Path2D();
      env.moveTo(0, -92);
      env.bezierCurveTo(34, -92, 46, -66, 42, -40);
      env.bezierCurveTo(38, -16, 22, -4, 13, 2);
      env.lineTo(-13, 2);
      env.bezierCurveTo(-22, -4, -38, -16, -42, -40);
      env.bezierCurveTo(-46, -66, -34, -92, 0, -92);
      const eg = ctx.createRadialGradient(-13, -66, 6, 0, -44, 58);
      eg.addColorStop(0, col.light);
      eg.addColorStop(0.45, col.main);
      eg.addColorStop(1, col.dark);
      ctx.fillStyle = eg;
      ctx.fill(env);
      ctx.save();
      ctx.clip(env);
      // ribs
      ctx.strokeStyle = 'rgba(90,40,5,.34)';
      ctx.lineWidth = 2;
      for (const rx of [-30, -18, -7, 7, 18, 30]) {
        ctx.beginPath();
        ctx.moveTo(rx * 0.32, -92);
        ctx.quadraticCurveTo(rx * 1.18, -48, rx * 0.42, 2);
        ctx.stroke();
      }
      // inner flame light
      const inner = ctx.createRadialGradient(0, -16, 2, 0, -16, 44 * flick);
      inner.addColorStop(0, 'rgba(255,246,200,.95)');
      inner.addColorStop(0.5, 'rgba(255,205,110,.45)');
      inner.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = inner;
      ctx.fillRect(-46, -92, 92, 96);
      if (b.flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(0.75, b.flash * 5)})`;
        ctx.fillRect(-46, -92, 92, 96);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(70,32,4,.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke(env);
      // mouth + flame
      ctx.fillStyle = '#5b3410';
      ctx.fillRect(-13, 0, 26, 5);
      const fh = 15 * flick * (0.45 + 0.55 * (b.hp / b.maxHp));
      const flame = ctx.createRadialGradient(0, 12, 1, 0, 12, fh);
      flame.addColorStop(0, 'rgba(255,250,220,1)');
      flame.addColorStop(0.45, 'rgba(255,196,86,.95)');
      flame.addColorStop(1, 'rgba(240,110,30,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(0, 12, 6.5, fh * 0.72, Math.sin(t * 9 + b.wobble) * 0.16, 0, Math.PI * 2);
      ctx.fill();
      // ropes + basket
      ctx.strokeStyle = 'rgba(40,24,10,.85)';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-11, 4); ctx.lineTo(-9, 24);
      ctx.moveTo(11, 4); ctx.lineTo(9, 24);
      ctx.stroke();
      const basket = ctx.createLinearGradient(0, 24, 0, 42);
      basket.addColorStop(0, '#9a6224');
      basket.addColorStop(1, '#5f3a12');
      ctx.fillStyle = basket;
      ctx.beginPath();
      ctx.moveTo(-11, 24); ctx.lineTo(11, 24); ctx.lineTo(8.5, 42); ctx.lineTo(-8.5, 42);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,24,10,.6)';
      ctx.lineWidth = 1.2;
      for (const ly of [29, 34, 39]) {
        ctx.beginPath(); ctx.moveTo(-10.4 + (ly - 24) * 0.14, ly); ctx.lineTo(10.4 - (ly - 24) * 0.14, ly); ctx.stroke();
      }
      // shield ring
      if (s.clock < b.shieldUntil) {
        ctx.strokeStyle = 'rgba(125,230,255,.9)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -t * 42;
        ctx.beginPath(); ctx.ellipse(0, -30, 58, 74, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(125,230,255,.08)';
        ctx.beginPath(); ctx.ellipse(0, -30, 58, 74, 0, 0, Math.PI * 2); ctx.fill();
      }
      // drag ring
      if (b.dragX !== null) {
        ctx.strokeStyle = 'rgba(255,233,168,.95)';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, -30, 54, 70, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      // hp bar
      if (b.hp < b.maxHp) {
        const w = 54;
        ctx.fillStyle = 'rgba(4,8,20,.72)';
        ctx.beginPath(); ctx.roundRect(b.x - w / 2, b.y - 112, w, 6, 3); ctx.fill();
        ctx.fillStyle = b.hp > 50 ? '#34d399' : b.hp > 25 ? '#fbbf24' : '#f43f5e';
        ctx.beginPath(); ctx.roundRect(b.x - w / 2 + 1, b.y - 111, (w - 2) * Math.max(0, b.hp / b.maxHp), 4, 2); ctx.fill();
      }
    };
    for (const b of s.balloons) drawBalloon(b);

    /* particles */
    for (const p of particlesRef.current) {
      ctx.globalAlpha = Math.max(0, 1 - p.ttl / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // rising embers from the festival
    const emberRand = mulberry(5150);
    for (let i = 0; i < 22; i++) {
      const ex = emberRand() * LF_W + Math.sin(t * 0.8 + i * 2.2) * 12;
      const ey = LF_GROUND_Y - ((t * (14 + emberRand() * 16) + emberRand() * 300) % 300);
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = '#ffcf87';
      ctx.beginPath(); ctx.arc(ex, ey, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // vignette
    const vig = ctx.createRadialGradient(LF_W / 2, LF_H * 0.44, LF_H * 0.34, LF_W / 2, LF_H * 0.5, LF_H * 0.78);
    vig.addColorStop(0, 'rgba(2,6,16,0)');
    vig.addColorStop(1, 'rgba(2,6,16,.5)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LF_W, LF_H);
  }, []);

  /* ---------------- main loop ---------------- */
  React.useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;
      if (!paused && !showHelp) {
        const events = stepLf(s, dt);
        for (const b of events.saved) {
          burst(b.x, 84, 22, ['#ffe9a8', '#f6b73c', '#fff7e0'], 120);
          addFloater(b.x / LF_W, 0.1, isMy ? 'ကယ်တင်ပြီး +100' : 'Saved +100', 'good');
          soundEngine.playCoin?.();
        }
        for (const b of events.destroyed) {
          burst(b.x, b.y - 34, 30, ['#fb923c', '#e5484d', '#57534e'], 130);
          addFloater(b.x / LF_W, Math.max(0.08, (b.y - 70) / LF_H),
            isMy ? 'မီးပုံးပျံ ပျက်စီး −12' : 'Lantern lost −12', 'bad');
          soundEngine.playQuizWrong?.();
          soundEngine.vibrate([30, 40, 30]);
        }
        for (const b of events.blownAway) {
          addFloater(Math.min(0.9, Math.max(0.1, b.x / LF_W)), Math.max(0.08, (b.y - 70) / LF_H),
            isMy ? 'လေတိုက်သွား −12' : 'Blown away −12', 'bad');
          soundEngine.vibrate(28);
        }
        if (events.gustWarning !== null) {
          showBanner(events.gustWarning > 0
            ? (isMy ? '🌬️ လေပြင်း ဘယ်ဘက်မှ လာမည်!' : '🌬️ Wind gust from the left!')
            : (isMy ? '🌬️ လေပြင်း ညာဘက်မှ လာမည်!' : '🌬️ Wind gust from the right!'), 1650);
          soundEngine.playNotify?.();
        }
        if (events.waveCleared && s.rewardedWave !== s.wave) {
          s.rewardedWave = s.wave;
          const reward = waveReward(s.wave, s.saved, s.lost);
          onWallet?.(Math.max(0, reward.coins), reward.xp);
          recordMission('play'); recordMission('win');
          soundEngine.playWin?.();
          pushChat('owl', `လှိုင်း ${s.wave} ပြီးပြီ။ မီးပုံးပျံ ${s.saved} လုံး ကယ်တင်နိုင်ခဲ့တယ်။`,
            `Wave ${s.wave} clear. ${s.saved} lanterns saved.`);
        }
        if (events.festivalLost && s.rewardedWave !== -s.wave) {
          s.rewardedWave = -s.wave;
          const reward = lostReward(s.savedTotal);
          if (reward.coins > 0) onWallet?.(reward.coins, reward.xp);
          recordMission('play');
          soundEngine.playLose?.();
        }
        for (const p of particlesRef.current) {
          p.ttl += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt;
        }
        particlesRef.current = particlesRef.current.filter((p) => p.ttl < p.life);
        hudTimer += dt;
        if (hudTimer > 0.12 || events.saved.length || events.destroyed.length || events.waveCleared) {
          hudTimer = 0;
          syncHud();
        }
      }
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        const rect = stage.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = Math.round(rect.width * dpr);
        const ch = Math.round(rect.height * dpr);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(cw / LF_W, 0, 0, ch / LF_H, 0, 0);
          draw(ctx, now / 1000);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused, showHelp, draw, burst, addFloater, isMy, onWallet, pushChat, showBanner, syncHud]);

  /* ---------------- drag ---------------- */
  const toLogical = (e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: ((e.clientX - rect.left) / rect.width) * LF_W,
      y: ((e.clientY - rect.top) / rect.height) * LF_H,
    };
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (st.phase !== 'playing' || paused || showHelp) return;
    if (dragRef.current) return; // second finger must not orphan the first balloon
    const p = toLogical(e);
    let best: Balloon | null = null;
    let bestDist = 86;
    for (const b of st.balloons) {
      const d = Math.hypot(b.x - p.x, (b.y - 34) - p.y);
      if (d < bestDist) { bestDist = d; best = b; }
    }
    if (best) {
      dragRef.current = { id: best.id, dx: best.x - p.x, dy: best.y - p.y, pointerId: e.pointerId };
      best.dragX = best.x;
      best.dragY = best.y;
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      soundEngine.vibrate(8);
      syncHud();
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const b = st.balloons.find((x) => x.id === drag.id);
    if (!b) { dragRef.current = null; return; }
    const p = toLogical(e);
    b.dragX = Math.min(LF_W - 30, Math.max(30, p.x + drag.dx));
    b.dragY = Math.min(LF_GROUND_Y - 40, Math.max(96, p.y + drag.dy));
  };
  const endDrag = (e?: React.PointerEvent) => {
    const drag = dragRef.current;
    if (drag && e && e.pointerId !== drag.pointerId) return;
    if (drag) {
      const b = st.balloons.find((x) => x.id === drag.id);
      if (b) { b.dragX = null; b.dragY = null; }
      dragRef.current = null;
      syncHud();
    }
  };

  /* ---------------- actions ---------------- */
  const doLaunch = () => {
    if (launchBalloon(st)) {
      const b = st.balloons[st.balloons.length - 1];
      if (b) burst(b.x, LF_GROUND_Y - 8, 12, ['#ffd98a', '#f6b73c'], 60);
      soundEngine.playNotify?.();
    } else {
      soundEngine.vibrate(24);
      onNotify?.('error', st.launched >= st.quota
        ? (isMy ? 'ဒီလှိုင်းအတွက် မီးပုံးပျံ ကုန်ပြီ' : 'No lanterns left this wave')
        : (isMy ? 'စွမ်းအင် မလုံလောက်ပါ' : 'Not enough energy'));
    }
    syncHud();
  };
  const doShield = () => {
    if (useShield(st)) { soundEngine.playQuizCorrect?.(); }
    else soundEngine.vibrate(24);
    syncHud();
  };
  const doFan = () => {
    if (useFan(st)) {
      soundEngine.playNotify?.();
      for (let i = 0; i < 16; i++) {
        particlesRef.current.push({
          x: LF_W / 2, y: 180 + Math.random() * 480,
          vx: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 160), vy: -12,
          ttl: 0, life: 0.7, color: 'rgba(205,228,255,.9)', size: 2.4, grav: 0,
        });
      }
    } else soundEngine.vibrate(24);
    syncHud();
  };
  const doRepair = () => {
    const target = useRepair(st);
    if (target) {
      burst(target.x, target.y - 30, 14, ['#a7f3d0', '#34d399', '#ffe9a8'], 70);
      addFloater(target.x / LF_W, Math.max(0.08, (target.y - 110) / LF_H),
        isMy ? 'ပြင်ပြီး +45' : 'Repaired +45', 'good');
      soundEngine.playCoin?.();
    } else {
      soundEngine.vibrate(24);
      onNotify?.('info', isMy ? 'ပြင်စရာ မီးပုံးပျံ မရှိသေးပါ' : 'No damaged lantern to repair');
    }
    syncHud();
  };

  const reward = waveReward(st.wave, st.saved, st.lost);
  const actionBtn = (
    key: 'shield' | 'fan' | 'repair' | 'launch',
    icon: React.ReactNode, labelMy: string, labelEn: string, onClick: () => void,
    extra?: string,
  ) => {
    const cost = LF_COSTS[key];
    const cd = st.cooldowns[key];
    const afford = st.energy >= cost;
    const disabled = st.phase !== 'playing' || cd > 0 || !afford;
    return (
      <button type="button" data-lf-action={key}
        className={`lf-action ${disabled ? 'is-disabled' : ''}`}
        aria-label={isMy ? labelMy : labelEn}
        onPointerDown={(e) => { e.preventDefault(); onClick(); }}>
        {cd > 0 && (
          <span className="lf-cd" aria-hidden="true"
            style={{ background: `conic-gradient(rgba(4,8,20,.78) ${(cd / (key === 'shield' ? 12 : key === 'fan' ? 8 : key === 'repair' ? 6 : 2.5)) * 360}deg, transparent 0deg)` }} />
        )}
        <span className="lf-action-icon" aria-hidden="true">{icon}</span>
        <span className="lf-action-name">{isMy ? labelMy : labelEn}</span>
        <span className="lf-action-cost"><Flame className="h-3 w-3" aria-hidden="true" /> {cost}{extra ? ` · ${extra}` : ''}</span>
      </button>
    );
  };

  return (
    <section className="lf-screen" aria-label={isMy ? 'မီးပုံးပျံ ကာကွယ်ရေး' : 'Lantern Festival Defense'} data-lf-phase={st.phase}>
      <h1 className="vd2-sr">{isMy ? 'မီးပုံးပျံ ကာကွယ်ရေး' : 'Lantern Festival Defense'}</h1>
      <div className="lf-stage" ref={stageRef} data-lf-board>
        <canvas ref={canvasRef} className="lf-canvas"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove}
          onPointerUp={endDrag} onPointerCancel={endDrag} />
        {floaters.map((f) => (
          <span key={f.id} className={`lf-floater is-${f.kind}`} aria-hidden="true"
            style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%` }}>{f.text}</span>
        ))}
        {banner && (
          <div className="vd-wave-banner" data-lf-banner role="status"><span>{banner}</span></div>
        )}

        {/* HUD */}
        <div className="vd2-hud-top">
          <span className="vd2-pill" data-lf-wave
            aria-label={isMy ? `လှိုင်း ${st.wave}` : `Wave ${st.wave}`}>
            <Wind className="h-4 w-4 text-sky-200" aria-hidden="true" />
            <b className="tabular-nums">{st.wave}</b>
            <span className="vd2-pill-sep" aria-hidden="true" />
            <span aria-hidden="true">🏮</span>
            <b className="tabular-nums" data-lf-saved>{st.saved}/{st.quota}</b>
          </span>
          <span className="vd2-pill" data-lf-score aria-label={isMy ? `အမှတ် ${st.score}` : `Score ${st.score}`}>
            <Trophy className="h-4 w-4 text-amber-200" aria-hidden="true" />
            <b className="tabular-nums">{st.score}</b>
          </span>
          <span className="vd2-hud-spacer" />
          <button type="button" className="vd2-exit" data-lf-help
            aria-label={isMy ? 'ကစားနည်း' : 'How to play'}
            onClick={() => { press(); if (st.phase === 'playing') setPaused(true); setShowHelp(true); }}>
            <HelpCircle className="h-5 w-5" />
          </button>
          <button type="button" className="vd2-exit" onClick={() => { press(); onBack(); }}
            aria-label={isMy ? 'ထွက်မည်' : 'Exit'}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="lf-festival" data-lf-festival
          aria-label={isMy ? `ပွဲတော် အသက် ${Math.ceil(st.festivalHp)}` : `Festival HP ${Math.ceil(st.festivalHp)}`}>
          <Heart className="h-3.5 w-3.5 text-rose-400 fill-rose-400" aria-hidden="true" />
          <span className="lf-festival-bar">
            <i style={{
              width: `${Math.max(0, st.festivalHp)}%`,
              background: st.festivalHp > 50 ? 'linear-gradient(90deg,#f43f5e,#fb7185)'
                : st.festivalHp > 25 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : '#ef4444',
            }} />
          </span>
          <b className="tabular-nums">{Math.ceil(st.festivalHp)}</b>
        </div>

        {/* bottom dock */}
        <div className="lf-dock">
          <div className="lf-dock-row">
            <p className="vd2-hint">
              {st.phase === 'playing'
                ? (isMy ? 'မီးပုံးပျံကို ဆွဲပြီး မိုးတိမ်နဲ့ လေပြင်းကို ရှောင်ပါ' : 'Drag lanterns to dodge clouds and gusts')
                : ''}
            </p>
            {st.phase === 'playing' && (
              <button type="button" className="vd2-ctl" data-lf-pause
                aria-label={paused ? (isMy ? 'ဆက်ကစားမည်' : 'Resume') : (isMy ? 'ခဏရပ်မည်' : 'Pause')}
                onClick={() => { press(); setPaused((p) => !p); }}>
                {paused ? <Play className="h-5 w-5 fill-current" /> : <Pause className="h-5 w-5" />}
              </button>
            )}
          </div>
          <div className="lf-energy" data-lf-energy
            aria-label={isMy ? `စွမ်းအင် ${Math.floor(st.energy)}` : `Energy ${Math.floor(st.energy)}`}>
            <Flame className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span className="lf-energy-bar">
              <i style={{ width: `${(st.energy / LF_MAX_ENERGY) * 100}%` }} />
            </span>
            <b className="tabular-nums">{Math.floor(st.energy)}</b>
          </div>
          <div className="lf-actions" role="group" aria-label={isMy ? 'အကူအညီ ခလုတ်များ' : 'Actions'}>
            {actionBtn('shield', <Shield className="h-6 w-6" />, 'အကာအကွယ်', 'Shield', doShield)}
            {actionBtn('fan', <Fan className="h-6 w-6" />, 'လေမှုတ်စက်', 'Fan', doFan)}
            {actionBtn('repair', <Wrench className="h-6 w-6" />, 'ပြင်မည်', 'Repair', doRepair)}
            {actionBtn('launch', <Flame className="h-6 w-6" />, 'လွှတ်တင်မည်', 'Launch', doLaunch,
              `${st.quota - st.launched}`)}
          </div>
        </div>
      </div>

      {st.phase === 'ready' && !showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-lf-ready
          aria-label={isMy ? 'မီးပုံးပျံ ကာကွယ်ရေး' : 'Lantern Festival Defense'}>
          <div className="vd-overlay-card aaa-frame">
            <span className="s2-sparkles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</span>
            <h2 className="aaa-gold-text vd-overlay-title">
              {isMy ? 'မီးပုံးပျံ ကာကွယ်ရေး' : 'Lantern Festival Defense'}
            </h2>
            <p className="vd-overlay-detail">
              {isMy
                ? 'တန်ဆောင်တိုင် ညမှာ မီးပုံးပျံတွေ ကောင်းကင်သို့ လွှတ်တင်ပါ။ လက်နဲ့ ဆွဲပြီး မိုးတိမ်၊ မိုးရွာနဲ့ လေပြင်းတွေကို ရှောင်ကာ အပေါ်ဆုံးအထိ ရောက်အောင် ကာကွယ်ပါ။'
                : 'Launch hot-air lanterns into the Tazaungdaing night sky. Drag them to dodge storm clouds, rain and wind gusts, and guide them to the top.'}
            </p>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-lf-start
                onClick={() => { press(); startWave(1); }}>
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                {isMy ? 'လှိုင်း ၁ စတင်မည်' : 'Start Wave 1'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" data-lf-ready-help
                onClick={() => { press(); setShowHelp(true); }}>
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ကစားနည်း' : 'How to Play'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}

      {st.phase === 'wave-clear' && !showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-lf-clear
          aria-label={isMy ? 'လှိုင်း ပြီးပါပြီ' : 'Wave clear'}>
          <div className="vd-overlay-card aaa-frame is-sunrise">
            <span className="vd-stars" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className={st.saved >= [1, Math.ceil(st.quota / 2), st.quota][i] ? 'is-on' : ''}>★</span>
              ))}
            </span>
            <h2 className="aaa-gold-text vd-overlay-title">
              {isMy ? `လှိုင်း ${st.wave} ပြီးပါပြီ!` : `Wave ${st.wave} clear!`}
            </h2>
            <p className="vd-overlay-detail">
              {isMy
                ? `မီးပုံးပျံ ${st.saved} လုံး ကယ်တင်ပြီး · ${st.lost} လုံး ဆုံးရှုံး · အမှတ် ${st.score}`
                : `${st.saved} lanterns saved · ${st.lost} lost · Score ${st.score}`}
            </p>
            <p className="vd-rewards" data-lf-rewards>
              <span><Coins className="h-4 w-4" aria-hidden="true" /> +{Math.max(0, reward.coins)}</span>
              <span>+{reward.xp} XP</span>
            </p>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-lf-next
                onClick={() => {
                  press();
                  startWave(st.wave + 1, {
                    score: st.score, energy: Math.min(LF_MAX_ENERGY, st.energy + 25),
                    festivalHp: Math.min(100, st.festivalHp + 10),
                    savedTotal: st.savedTotal, nextId: st.nextId, rewardedWave: st.rewardedWave,
                  });
                }}>
                <Trophy className="h-5 w-5" aria-hidden="true" />
                {isMy ? `လှိုင်း ${st.wave + 1} သို့ ဆက်မည်` : `Continue to Wave ${st.wave + 1}`}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}

      {st.phase === 'lost' && !showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-lf-lost
          aria-label={isMy ? 'ပွဲတော် ပျက်သွားပြီ' : 'Festival over'}>
          <div className="vd-overlay-card aaa-frame">
            <h2 className="aaa-gold-text vd-overlay-title">
              {isMy ? 'မိုးတိမ်တွေ နိုင်သွားပြီ…' : 'The storm wins…'}
            </h2>
            <p className="vd-overlay-detail">
              {isMy
                ? `လှိုင်း ${st.wave} အထိ ရောက်ပြီး မီးပုံးပျံ ${st.savedTotal} လုံး ကယ်တင်ခဲ့သည် · အမှတ် ${st.score}`
                : `Reached wave ${st.wave}, saved ${st.savedTotal} lanterns · Score ${st.score}`}
            </p>
            <p className="vd-rewards">
              <span><Coins className="h-4 w-4" aria-hidden="true" /> +{lostReward(st.savedTotal).coins}</span>
              <span>+{lostReward(st.savedTotal).xp} XP</span>
            </p>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-lf-retry
                onClick={() => { press(); startWave(1); }}>
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'အစက ပြန်ကစားမည်' : 'Play Again'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}

      {paused && st.phase === 'playing' && !showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-lf-pause-overlay
          aria-label={isMy ? 'ခဏရပ်ထားသည်' : 'Paused'}>
          <div className="vd-overlay-card aaa-frame">
            <h2 className="aaa-gold-text vd-overlay-title">{isMy ? 'ခဏရပ်ထားသည်' : 'Paused'}</h2>
            <p className="vd-overlay-detail">
              {isMy ? `လှိုင်း ${st.wave} · ကယ်တင်ပြီး ${st.saved}/${st.quota}` : `Wave ${st.wave} · Saved ${st.saved}/${st.quota}`}
            </p>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-lf-resume
                onClick={() => { press(); setPaused(false); }}>
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                {isMy ? 'ဆက်ကစားမည်' : 'Resume'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" data-lf-pause-help
                onClick={() => { press(); setShowHelp(true); }}>
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ကစားနည်း' : 'How to Play'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" data-lf-pause-restart
                onClick={() => { press(); setPaused(false); startWave(1); }}>
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'အစက ပြန်စမည်' : 'Restart'}
              </button>
              <button type="button" className="aaa-btn-navy vd-start" onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showHelp && (
        <div className="vd-overlay" role="dialog" aria-modal="true" data-lf-help-overlay
          aria-label={isMy ? 'ကစားနည်း' : 'How to play'}>
          <div className="vd-overlay-card aaa-frame vd3-help-card">
            <h2 className="aaa-gold-text vd-overlay-title">{isMy ? 'ကစားနည်း' : 'How to Play'}</h2>
            <ol className="vd3-help-steps">
              <li>{isMy ? 'မီးပုံးပျံတွေ အလိုလို အပေါ်တက်မည် — အပေါ်ဆုံးရောက်ရင် ကယ်တင်ပြီး ဖြစ်မည်' : 'Lanterns rise on their own — reach the top to be saved'}</li>
              <li>{isMy ? 'မီးပုံးပျံကို လက်နဲ့ ဆွဲပြီး မိုးတိမ်၊ မိုးရွာနဲ့ လေပြင်းကို ရှောင်ပါ' : 'Drag lanterns to dodge storm clouds, rain and gusts'}</li>
              <li>{isMy ? 'မိုးတိမ်ထဲ ဝင်ရင် မီးပုံးပျံ ပျက်စီးမည်။ လေပြင်းတိုက်ထုတ်ရင်လည်း ဆုံးရှုံးမည်' : 'Clouds damage lanterns; gusts can blow them away'}</li>
              <li>{isMy ? 'စွမ်းအင်သုံးပြီး အကာအကွယ်၊ လေမှုတ်စက်၊ ပြင်ဆင်မှုနဲ့ မီးပုံးပျံအသစ် လွှတ်တင်ပါ' : 'Spend energy on shield, fan, repair and new launches'}</li>
              <li>{isMy ? 'ပွဲတော် အသက် ကုန်ရင် ရှုံးမည်။ လှိုင်းတိုင်း မိုးတိမ်နဲ့ လေ ပိုပြင်းလာမည်' : 'If festival HP runs out you lose. Each wave brings stronger storms'}</li>
            </ol>
            <div className="vd-overlay-btns">
              <button type="button" className="aaa-btn-gold vd-start" data-lf-help-close
                onClick={() => { press(); setShowHelp(false); }}>
                <Check className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'နားလည်ပါပြီ' : 'Got It'}
              </button>
            </div>
          </div>
        </div>
      )}

      <button type="button" className="vd-chat-arrow" data-lf-chat-arrow
        aria-label={chatOpen
          ? (isMy ? 'စကားပြောခန်း ပိတ်မည်' : 'Close chat')
          : (isMy ? 'စကားပြောခန်း ဖွင့်မည်' : 'Open chat')}
        aria-expanded={chatOpen}
        onClick={() => { press(); setChatOpen((o) => !o); setChatUnread(0); }}>
        {chatOpen ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {!chatOpen && chatUnread > 0 && (
          <span className="vd-chat-badge" data-lf-chat-badge>{chatUnread}</span>
        )}
      </button>
      {chatOpen && (
        <aside className="vd-chat-panel" data-lf-chat-panel aria-label={isMy ? 'ရွာသားများ စကားပြောခန်း' : 'Villager chat'}>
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
            <input className="vd-chat-input" value={chatInput} data-lf-chat-input
              placeholder={isMy ? 'စာရေးပါ…' : 'Type a message…'}
              aria-label={isMy ? 'စာရေးပါ' : 'Type a message'}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendChat(); }} />
            <button type="button" className="vd-chat-send" data-lf-chat-send
              aria-label={isMy ? 'ပို့မည်' : 'Send'} onClick={sendChat}>
              <Send className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}
    </section>
  );
};
