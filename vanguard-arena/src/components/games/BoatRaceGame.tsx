import { useEffect, useRef, useState } from 'react';
import './boatRaceGame.css';

// လှေလှော်ပြိုင်ပွဲ — immersive painted 2.5D + natural physics + items (?boat=1)
// Physics: buoyancy wave field (heave/pitch/roll spring-damper sampled at
// bow/stern/port/starboard), oar thrust vs quadratic water drag, splash
// particles under gravity, expanding wake foam, wind gusts (drift + flags),
// current zones, buoy/rival collision impulses, stamina.
// Items: floating pickups -> inventory -> use. Shop: skins/paddles/outfits.
type Phase = 'intro' | 'count' | 'race' | 'finish';
type ItemKey = 'wind' | 'drink' | 'coin' | 'shield' | 'drum';
interface Hud { phase: Phase; count: number; dist: number; speed: number; combo: number; stamina: number; pos: number; judge: string; judgeAt: number; coins: number; result: number; time: number; wind: number; current: string; inv: Record<ItemKey, number>; fx: string }
const GOAL = 600;
const UP = [
  { key: 'oar', name: 'လှော်တက်', desc: 'Perfect အား ပိုတက်' },
  { key: 'team', name: 'အသင်းသား', desc: 'အားအင် ပိုခံ' },
  { key: 'boat', name: 'လှေ', desc: 'အခြေခံ အမြန်နှုန်း တက်' },
] as const;
const ITEMS: { key: ItemKey; name: string; desc: string; color: string }[] = [
  { key: 'wind', name: 'လေအားမြှင့်', desc: '၅ စက္ကန့် အရှိန်မြှင့်', color: '#5dade2' },
  { key: 'drink', name: 'အားအင်သောက်', desc: 'အားအင် +45', color: '#2ecc71' },
  { key: 'coin', name: 'ရွှေဒင်္ဂါး', desc: '🪙 +30 ချက်ချင်း', color: '#f1c40f' },
  { key: 'shield', name: 'လှိုင်းကာ', desc: '၈ စက္ကန့် တိုက်မိမှု ကာ', color: '#af7ac5' },
  { key: 'drum', name: 'ဗုံအားမြှင့်', desc: '၆ စက္ကန့် လှော်အား ×1.6', color: '#e67e22' },
];
const SKINS = [
  { name: 'နဂါးနီ', hull: '#922b21', trim: '#f5b041', cost: 0 },
  { name: 'ကျောက်စိမ်း', hull: '#145a32', trim: '#82e0aa', cost: 250 },
  { name: 'ရွှေလှေ', hull: '#7d6608', trim: '#ffe27a', cost: 600 },
  { name: 'ခရမ်းည', hull: '#4a235a', trim: '#d2b4de', cost: 400 },
];
const PADDLES = [
  { name: 'သစ်သား', color: '#7a4a21', cost: 0, power: 1 },
  { name: 'ကျွန်းရွှေ', color: '#b7950b', cost: 200, power: 1.08 },
  { name: 'ကာဗွန်', color: '#2e4053', cost: 450, power: 1.16 },
];
const OUTFITS = [
  { name: 'အနီ', shirt: '#c0392b', cost: 0 },
  { name: 'အပြာ', shirt: '#2471a3', cost: 150 },
  { name: 'ရွှေ', shirt: '#b7950b', cost: 350 },
];
const CURRENTS = [
  { from: 110, to: 195, lane: -0.45, flow: 2.6, drift: 0.10, name: '🌊 အရှေ့ရေစီး (အရှိန်တက်)' },
  { from: 300, to: 385, lane: 0.45, flow: -2.2, drift: -0.12, name: '🌀 ဝဲရေစီး (အရှိန်ကျ)' },
  { from: 455, to: 535, lane: 0, flow: 3.0, drift: 0.06, name: '🌊 ပန်းတိုင်ရေစီး (အရှိန်တက်)' },
];
const waveH = (x: number, z: number, t: number) =>
  Math.sin(z * 0.55 - t * 2.1 + x * 1.7) * 0.55 + Math.sin(z * 1.15 - t * 3.3 - x * 2.6) * 0.30 + Math.sin(z * 2.4 - t * 5.1 + x * 4.2) * 0.15;

export default function BoatRaceGame() {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const emptyInv = (): Record<ItemKey, number> => ({ wind: 0, drink: 0, coin: 0, shield: 0, drum: 0 });
  const [hud, setHud] = useState<Hud>({ phase: 'intro', count: 3, dist: 0, speed: 0, combo: 0, stamina: 100, pos: 4, judge: '', judgeAt: 0, coins: 0, result: 0, time: 0, wind: 0, current: '', inv: emptyInv(), fx: '' });
  const [save, setSave] = useState<any>(() => {
    const d = { coins: 300, up: { oar: 1, team: 1, boat: 1 }, best: 0, skin: 0, paddle: 0, outfit: 0, owned: { skin: [0], paddle: [0], outfit: [0] } };
    try { const s = JSON.parse(localStorage.getItem('boat-race-save') || 'null'); return s ? { ...d, ...s, owned: { ...d.owned, ...(s.owned || {}) } } : d; } catch { return d; }
  });
  const G = useRef<any>(null);
  if (!G.current) G.current = {
    phase: 'intro', t: 0, dist: 0, speed: 0, combo: 0, stamina: 100, lane: 0, laneV: 0, beat: 0, beatInt: 0.82,
    judge: '', judgeAt: -9, count: 3, countT: 0, time: 0, scroll: 0, surge: 0, shake: 0,
    heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0, wind: 0, windTarget: 0, windT: 0,
    camZoom: 1, camX: 0, inv: emptyInv(), fx: { wind: 0, shield: 0, drum: 0 }, current: '', px: 0, py: 0, ps: 1, wakeT: 0, splashBeat: -1,
    rivals: [8, 14, 20].map((d, i) => ({ d, lane: [-0.62, 0.05, 0.66][i], laneV: 0, pace: [0.96, 1.0, 1.03][i], ph: i * 2.1, bump: 0 })),
    buoys: Array.from({ length: 14 }, (_, i) => ({ d: 60 + i * 42, lane: [-0.45, 0.4, -0.1, 0.55][i % 4], hit: false, spin: 0, vx: 0 })),
    pickups: [] as any[], parts: [] as any[], rings: [] as any[], wake: [] as any[], confetti: [] as any[],
    result: 0, earned: 0, save,
  };
  G.current.save = save;
  const persist = (s: any) => { setSave(s); localStorage.setItem('boat-race-save', JSON.stringify(s)); };
  const makePickups = () => {
    const kinds: ItemKey[] = ['wind', 'drink', 'coin', 'shield', 'drum', 'coin', 'wind', 'drink', 'drum', 'shield', 'coin', 'wind'];
    return kinds.map((k, i) => ({ d: 45 + i * 46 + (i % 3) * 7, lane: [-0.5, 0.35, 0, -0.3, 0.55, -0.55, 0.15, 0.5, -0.4, 0.25, -0.15, 0.45][i], kind: k, taken: false, ph: i * 1.37 }));
  };
  const start = () => {
    const g = G.current;
    Object.assign(g, { phase: 'count', count: 3, countT: 0, dist: 0, speed: 0, combo: 0, stamina: 100, lane: 0, laneV: 0, beat: 0, time: 0, surge: 0, result: 0, earned: 0, confetti: [], parts: [], rings: [], wake: [], camZoom: 1, camX: 0, inv: emptyInv(), fx: { wind: 0, shield: 0, drum: 0 }, wind: 0, windTarget: 0.4, windT: 3, current: '', heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0 });
    g.rivals = [6, 12, 18].map((d, i) => ({ d, lane: [-0.62, 0.05, 0.66][i], laneV: 0, pace: [0.95, 0.995, 1.025][i], ph: i * 2.1, bump: 0 }));
    g.buoys.forEach((b: any, i: number) => { b.d = 60 + i * 42; b.hit = false; b.spin = 0; b.vx = 0; });
    g.pickups = makePickups();
  };
  const useItem = (k: ItemKey) => {
    const g = G.current; if (g.phase !== 'race' || !g.inv[k]) return;
    g.inv[k]--;
    if (k === 'wind') { g.fx.wind = 5; g.judge = '💨 လေအားမြှင့်!'; }
    if (k === 'drink') { g.stamina = Math.min(100, g.stamina + 45); g.judge = '🥤 အားအင် +45'; }
    if (k === 'shield') { g.fx.shield = 8; g.judge = '🛡️ လှိုင်းကာ!'; }
    if (k === 'drum') { g.fx.drum = 6; g.judge = '🥁 ဗုံအားမြှင့်!'; }
    g.judgeAt = g.t;
    for (let i = 0; i < 26; i++) g.parts.push({ x: g.px + (Math.random() - 0.5) * 110, y: g.py - Math.random() * 130, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 80, life: 0.8, r: 3, c: ITEMS.find(i2 => i2.key === k)!.color });
    if (navigator.vibrate) navigator.vibrate(25);
  };
  const tap = () => {
    const g = G.current; if (g.phase !== 'race') return;
    const dtb = Math.abs(g.beat % g.beatInt); const err = Math.min(dtb, g.beatInt - dtb);
    const up = g.save.up; const stamF = 0.45 + 0.55 * (g.stamina / 100);
    const drumF = g.fx.drum > 0 ? 1.6 : 1; const padF = PADDLES[g.save.paddle].power;
    const win = g.fx.drum > 0 ? 0.13 : 0.09;
    if (err < win) { g.judge = 'PERFECT!'; g.combo++; g.speed += (1.15 + up.oar * 0.12) * stamF * drumF * padF; g.stamina = Math.min(100, g.stamina + 2.5); g.surge = 1; }
    else if (err < 0.19) { g.judge = 'GOOD'; g.combo++; g.speed += (0.65 + up.oar * 0.07) * stamF * drumF * padF; g.surge = 0.6; }
    else { g.judge = 'MISS'; g.combo = 0; g.speed = Math.max(2, g.speed - 1.4); g.stamina = Math.max(0, g.stamina - 6); g.shake = 0.5; g.rollV += (Math.random() - 0.5) * 0.5; }
    g.judgeAt = g.t; g.beat = Math.round(g.beat / g.beatInt) * g.beatInt;
    if (navigator.vibrate) navigator.vibrate(g.judge === 'PERFECT!' ? 18 : 8);
  };
  const steer = (dir: number) => { G.current.laneV += dir * 1.5; };

  useEffect(() => {
    const cv = cvRef.current!; const ctx = cv.getContext('2d')!;
    let raf = 0; let last = performance.now(); let W = 390, H = 844;
    const resize = () => { const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); addEventListener('resize', resize);
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); tap(); }
      if (e.key === 'ArrowLeft') steer(-1); if (e.key === 'ArrowRight') steer(1);
      const idx = ['1', '2', '3', '4', '5'].indexOf(e.key); if (idx >= 0) useItem(ITEMS[idx].key);
    };
    addEventListener('keydown', key);
    let seed = 987654; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const crowd = Array.from({ length: 300 }, () => ({ z: rnd(), side: rnd() < 0.5 ? -1 : 1, off: rnd(), c: ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#fd79a8', '#ecf0f1', '#e67e22'][Math.floor(rnd() * 7)], p: rnd() * 6.28 }));
    const streaks = Array.from({ length: 130 }, () => ({ x: rnd() * 2 - 1, z: rnd(), l: 0.5 + rnd() }));
    const palms = Array.from({ length: 26 }, (_, i) => ({ z: i / 26, side: i % 2 ? 1 : -1, s: 0.7 + rnd() * 0.7 }));
    const birds = Array.from({ length: 9 }, (_, i) => ({ x: rnd(), y: 0.05 + rnd() * 0.16, v: 0.008 + rnd() * 0.014, p: i }));

    const drawItemIcon = (k: ItemKey, x: number, y: number, s: number) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      const col = ITEMS.find(i => i.key === k)!.color;
      ctx.fillStyle = 'rgba(20,12,45,.55)'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.stroke();
      if (k === 'wind') { ctx.strokeStyle = '#aed6f1'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-13, i * 7); ctx.quadraticCurveTo(2, i * 7 - 5, 12, i * 7); ctx.stroke(); } }
      else if (k === 'drink') { ctx.fillStyle = '#2ecc71'; ctx.fillRect(-6, -9, 12, 21); ctx.fillStyle = '#f9e79f'; ctx.fillRect(-6, -2, 12, 7); ctx.fillStyle = '#1e8449'; ctx.fillRect(-3.5, -15, 7, 6); }
      else if (k === 'coin') { const cg = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15); cg.addColorStop(0, '#fff3b0'); cg.addColorStop(1, '#d4ac0d'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill(); ctx.strokeStyle = '#9a7d0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.stroke(); ctx.fillStyle = '#7d6608'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('K', 0, 5); }
      else if (k === 'shield') { ctx.fillStyle = '#af7ac5'; ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(13, -11, 13, -2); ctx.quadraticCurveTo(13, 10, 0, 16); ctx.quadraticCurveTo(-13, 10, -13, -2); ctx.quadraticCurveTo(-13, -11, 0, -15); ctx.fill(); ctx.fillStyle = '#e8daef'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(8, -7, 8, -1); ctx.quadraticCurveTo(8, 7, 0, 11); ctx.quadraticCurveTo(-8, 7, -8, -1); ctx.quadraticCurveTo(-8, -7, 0, -10); ctx.fill(); }
      else { ctx.fillStyle = '#935116'; ctx.beginPath(); ctx.ellipse(0, 3, 14, 11, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f5e6c8'; ctx.beginPath(); ctx.ellipse(0, -5, 14, 6, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(-4, -7); ctx.moveTo(11, -16); ctx.lineTo(4, -7); ctx.stroke(); }
      ctx.restore();
    };

    const drawBoat = (x: number, y: number, s: number, ph: number, hull: string, trim: string, shirt: string, isPlayer: boolean, rock: number, pitch: number, heave: number, paddle: string) => {
      const g = G.current;
      const f = Math.floor(ph * 12) / 12;
      const lean = Math.sin(f * Math.PI * 2) * 0.16;
      const dip = Math.max(0, Math.sin(f * Math.PI * 2 + 0.6));
      // reflection (mirrored, squashed, translucent)
      ctx.save(); ctx.translate(x, y + 74 * s); ctx.scale(s, -s * 0.32); ctx.globalAlpha = 0.20;
      ctx.fillStyle = hull; ctx.beginPath(); ctx.moveTo(0, -118); ctx.quadraticCurveTo(30, -70, 42, 10); ctx.quadraticCurveTo(46, 48, 34, 66); ctx.lineTo(-34, 66); ctx.quadraticCurveTo(-46, 48, -42, 10); ctx.quadraticCurveTo(-30, -70, 0, -118); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(x, y + heave * 7 * s); ctx.rotate(rock); ctx.scale(s, s * (1 + pitch * 0.35));
      // oars both sides, 5 pairs — blade entry splash handled by particles
      for (let i = 0; i < 5; i++) {
        const oy = -58 + i * 26, spread = 34 + i * 7;
        for (const dir of [-1, 1]) {
          const sweep = Math.sin(f * Math.PI * 2) * 14;
          const tipX = dir * (spread + 52), tipY = oy + 16 + dip * 10 - sweep * 0.4;
          ctx.strokeStyle = paddle; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(dir * spread * 0.55, oy); ctx.lineTo(tipX, tipY); ctx.stroke();
          ctx.fillStyle = trim; ctx.beginPath(); ctx.ellipse(tipX, tipY, 10, 5, dir * 0.5, 0, 7); ctx.fill();
          if (dip > 0.55) { ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(tipX + (k - 1) * 6, tipY + 3 - Math.abs(k - 1) * 2, 2.4, 0, 7); ctx.fill(); } }
        }
      }
      // hull with painted shading + rim light
      const hg = ctx.createLinearGradient(-46, 0, 46, 0); hg.addColorStop(0, hull); hg.addColorStop(0.42, trim); hg.addColorStop(0.58, hull); hg.addColorStop(1, '#2c1408');
      ctx.fillStyle = hg; ctx.beginPath();
      ctx.moveTo(0, -118); ctx.quadraticCurveTo(30, -70, 42, 10); ctx.quadraticCurveTo(46, 48, 34, 66);
      ctx.lineTo(-34, 66); ctx.quadraticCurveTo(-46, 48, -42, 10); ctx.quadraticCurveTo(-30, -70, 0, -118); ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,110,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -118); ctx.quadraticCurveTo(30, -70, 42, 10); ctx.quadraticCurveTo(46, 48, 34, 66); ctx.stroke();
      ctx.strokeStyle = 'rgba(60,30,5,.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -118); ctx.quadraticCurveTo(-30, -70, -42, 10); ctx.quadraticCurveTo(-46, 48, -34, 66); ctx.stroke();
      // plank lines + gold trim stripe
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1.6;
      for (const px of [-24, -12, 12, 24]) { ctx.beginPath(); ctx.moveTo(px * 0.35, -100); ctx.quadraticCurveTo(px, -20, px * 1.12, 58); ctx.stroke(); }
      ctx.fillStyle = '#5d3a17'; ctx.beginPath(); ctx.moveTo(0, -104); ctx.quadraticCurveTo(22, -62, 31, 8); ctx.quadraticCurveTo(33, 42, 26, 56); ctx.lineTo(-26, 56); ctx.quadraticCurveTo(-33, 42, -31, 8); ctx.quadraticCurveTo(-22, -62, 0, -104); ctx.fill();
      // dragon bow
      ctx.fillStyle = trim; ctx.beginPath(); ctx.ellipse(0, -120, 8.5, 12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(-3.5, -132); ctx.lineTo(0, -145); ctx.lineTo(4, -132); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -126, 2.6, 0, 7); ctx.arc(4, -126, 2.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#1a1a2e'; ctx.beginPath(); ctx.arc(-4, -126, 1.2, 0, 7); ctx.arc(4, -126, 1.2, 0, 7); ctx.fill();
      // rowers
      for (let i = 0; i < 5; i++) {
        const ry = -52 + i * 26, rw = 15 + i * 1.6;
        for (const dir of [-1, 1]) {
          const squash = 1 + Math.cos(f * Math.PI * 2) * 0.10; // squash & stretch with stroke
          ctx.save(); ctx.translate(dir * rw, ry); ctx.rotate(lean); ctx.scale(2 - squash > 1.12 ? 1.12 : 2 - squash, squash);
          ctx.strokeStyle = '#b97a4e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(dir * 6, -4); ctx.lineTo(dir * (20 + dip * 4), 6 - dip * 5); ctx.stroke();
          const sg = ctx.createLinearGradient(-10, 0, 10, 0); sg.addColorStop(0, shirt); sg.addColorStop(0.5, '#ffffff55'); sg.addColorStop(0.52, shirt); sg.addColorStop(1, '#00000044');
          ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(0, 2, 10.5, 13, 0, 0, 7); ctx.fill();
          ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 2, 10.5, 13, 0, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 9, 10.5, 6, 0, 0, Math.PI); ctx.fill();
          ctx.fillStyle = '#c98a5a'; ctx.beginPath(); ctx.arc(0, -15, 7.5, 0, 7); ctx.fill();
          ctx.fillStyle = '#241407'; ctx.beginPath(); ctx.arc(0, -18, 7, Math.PI, 0); ctx.fill();
          ctx.fillStyle = trim; ctx.fillRect(-7.5, -19, 15, 3.4);
          // ear + cheek blush (cartoon softness) + warm rim light on shoulder
          ctx.fillStyle = '#d99a68'; ctx.beginPath(); ctx.arc(dir * 7.2, -14, 2.6, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,150,130,.55)'; ctx.beginPath(); ctx.arc(dir * 5.5, -11, 2.8, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(255,205,130,.9)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 2, 10.5, -0.9, 0.55); ctx.stroke();
          ctx.restore();
        }
      }
      // drummer
      const beatA = Math.sin(f * Math.PI * 2) * (g.fx.drum > 0 && isPlayer ? 1.25 : 0.7);
      ctx.fillStyle = '#8e44ad'; ctx.beginPath(); ctx.ellipse(0, -88, 10, 12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c98a5a'; ctx.beginPath(); ctx.arc(0, -103, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#241407'; ctx.beginPath(); ctx.arc(0, -106, 6.6, Math.PI, 0); ctx.fill();
      const blink = (g.t % 3.4) > 3.28;
      ctx.fillStyle = '#241407';
      if (blink) { ctx.fillRect(-4.6, -102.6, 3.4, 1.2); ctx.fillRect(1.4, -102.6, 3.4, 1.2); }
      else { ctx.beginPath(); ctx.arc(-3, -102, 1.5, 0, 7); ctx.arc(3, -102, 1.5, 0, 7); ctx.fill();
             ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-2.5, -102.6, 0.55, 0, 7); ctx.arc(3.5, -102.6, 0.55, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,140,120,.6)'; ctx.beginPath(); ctx.arc(-5.2, -99, 2.2, 0, 7); ctx.arc(5.2, -99, 2.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#7a2e1d'; const mouthOpen = 1 + Math.max(0, Math.sin(f * Math.PI * 2)) * 2.2;
      ctx.beginPath(); ctx.ellipse(0, -98.2, 2.1, mouthOpen, 0, 0, 7); ctx.fill(); // shouting the beat
      ctx.fillStyle = '#f5e6c8'; ctx.beginPath(); ctx.ellipse(0, -76, 13, 7, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, -92); ctx.lineTo(-13, -80 - Math.max(0, beatA) * 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -92); ctx.lineTo(13, -80 - Math.max(0, -beatA) * 9); ctx.stroke();
      // stern flag — flutter amplitude/direction from wind physics
      ctx.strokeStyle = '#5d3a17'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 62); ctx.lineTo(0, 26); ctx.stroke();
      ctx.fillStyle = trim;
      const wdir = g.wind >= 0 ? 1 : -1, wamp = 2 + Math.abs(g.wind) * 7;
      const wav = Math.sin(g.t * (5 + Math.abs(g.wind) * 6) + x) * wamp;
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(wdir * 16, 30 + wav, wdir * (26 + Math.abs(g.wind) * 12), 36 + wav); ctx.quadraticCurveTo(wdir * 14, 40 + wav, 0, 44); ctx.fill();
      if (isPlayer) { ctx.fillStyle = 'rgba(255,215,90,.95)'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillText('▼ ကိုယ့်လှေ', 0, -152); }
      ctx.restore();
      // shield bubble
      if (isPlayer && g.fx.shield > 0) {
        ctx.save(); ctx.translate(x, y - 30 * s); ctx.strokeStyle = 'rgba(175,122,197,.85)'; ctx.lineWidth = 3;
        ctx.setLineDash([10, 7]); ctx.lineDashOffset = -g.t * 40;
        ctx.beginPath(); ctx.ellipse(0, 0, 105 * s, 150 * s, 0, 0, 7); ctx.stroke(); ctx.restore();
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const g = G.current; g.t += dt;
      const up = g.save.up;
      // ---------- physics ----------
      // wind gusts: target changes, smooth approach (gust front)
      g.windT -= dt;
      if (g.windT <= 0) { g.windT = 3.5 + Math.random() * 4; g.windTarget = (Math.random() * 2 - 1) * (Math.random() < 0.3 ? 1 : 0.55); }
      g.wind += (g.windTarget - g.wind) * Math.min(1, dt * 0.7);
      for (const k of ['wind', 'shield', 'drum'] as const) g.fx[k] = Math.max(0, g.fx[k] - dt);
      // buoyancy: sample wave field at 4 hull points, spring-damper toward it
      const bx = g.lane * 2.2, bz = g.dist;
      const hBow = waveH(bx, bz + 6, g.t), hStern = waveH(bx, bz - 6, g.t);
      const hPort = waveH(bx - 1.4, bz, g.t), hStar = waveH(bx + 1.4, bz, g.t);
      const waveAmp = 0.55 + Math.abs(g.wind) * 0.5 + Math.min(0.5, g.speed * 0.02);
      const tHeave = (hBow + hStern + hPort + hStar) / 4 * waveAmp;
      const tPitch = Math.atan2(hBow - hStern, 12) * waveAmp;
      const tRoll = Math.atan2(hStar - hPort, 2.8) * waveAmp * 0.55;
      const spring = (pos: number, vel: number, target: number, k: number, c: number) => {
        const a = k * (target - pos) - c * vel; const v = vel + a * dt; return [pos + v * dt, v] as const;
      };
      [g.heave, g.heaveV] = spring(g.heave, g.heaveV, tHeave, 14, 4.2);
      [g.pitch, g.pitchV] = spring(g.pitch, g.pitchV, tPitch, 18, 4.6);
      [g.roll, g.rollV] = spring(g.roll, g.rollV, tRoll - g.laneV * 0.05, 20, 4.4);

      if (g.phase === 'count') { g.countT += dt; g.count = 3 - Math.floor(g.countT); if (g.countT >= 3) { g.phase = 'race'; g.beat = 0; } }
      if (g.phase === 'race') {
        g.time += dt; g.beat += dt;
        // thrust vs quadratic water drag + wind boost + current
        const base = 7.0 + up.boat * 0.45 + (g.fx.wind > 0 ? 3.4 : 0);
        const drag = 0.016 * g.speed * g.speed;
        g.speed += ((base - g.speed) * 0.38 - drag * 0.35) * dt * 2.2;
        g.current = '';
        for (const c of CURRENTS) {
          if (g.dist > c.from && g.dist < c.to && Math.abs(g.lane - c.lane) < 0.55) {
            g.speed += c.flow * dt; g.laneV += c.drift * dt * 2; g.current = c.name;
          }
        }
        g.speed = Math.max(2.5, Math.min(19, g.speed));
        g.stamina = Math.max(0, g.stamina - dt * (1.35 - up.team * 0.1) * (g.speed > 11 ? 1.7 : 1));
        if (g.stamina <= 0) g.speed = Math.max(3, g.speed - dt * 3);
        g.dist += g.speed * dt; g.scroll += g.speed * dt;
        // lateral: steering + wind drift (shield halves it), water resistance
        g.laneV += g.wind * dt * 0.16 * (g.fx.shield > 0 ? 0.4 : 1);
        g.lane += g.laneV * dt; g.laneV *= Math.pow(0.03, dt);
        if (g.lane < -0.85 || g.lane > 0.85) { g.lane = Math.max(-0.85, Math.min(0.85, g.lane)); g.laneV *= -0.35; }
        // rivals with simple lane physics + rubber-band
        for (const r of g.rivals) {
          const target = (5.5 + r.pace * 1.95) * (1 + Math.sin(g.t * 0.4 + r.ph) * 0.05);
          r.d += target * dt * (r.d > g.dist + 55 ? 0.92 : r.d < g.dist - 55 ? 1.08 : 1);
          r.lane += r.laneV * dt; r.laneV *= Math.pow(0.05, dt);
          r.lane += Math.sin(g.t * 0.35 + r.ph) * dt * 0.03 + g.wind * dt * 0.05;
          r.lane = Math.max(-0.8, Math.min(0.8, r.lane)); r.bump = Math.max(0, r.bump - dt);
          // rival collision: circle impulse, both pushed apart
          if (Math.abs(r.d - g.dist) < 7 && Math.abs(r.lane - g.lane) < 0.30 && r.bump <= 0) {
            r.bump = 1.2;
            const dir = g.lane >= r.lane ? 1 : -1;
            if (g.fx.shield > 0) { r.laneV -= dir * 1.6; g.judge = '🛡️ ကာပြီး တွန်းထုတ်!'; }
            else { g.laneV += dir * 1.5; r.laneV -= dir * 1.1; g.speed = Math.max(2.5, g.speed - 2.2); g.combo = 0; g.shake = 0.8; g.rollV += dir * 0.9; g.judge = '💥 လှေချင်း တိုက်မိ!'; }
            g.judgeAt = g.t;
            for (let i = 0; i < 22; i++) g.parts.push({ x: g.px + dir * 60, y: g.py - 40, vx: dir * (40 + Math.random() * 90), vy: -60 - Math.random() * 110, life: 0.7, r: 3, c: '#ffffff' });
          }
        }
        // buoy collision: bounce + buoy spins away
        for (const b of g.buoys) {
          b.spin *= Math.pow(0.1, dt); b.lane += b.vx * dt; b.vx *= Math.pow(0.05, dt);
          if (!b.hit && Math.abs(b.d - g.dist) < 3.2 && Math.abs(b.lane - g.lane) < 0.22) {
            b.hit = true; b.spin = 9; b.vx = (b.lane >= g.lane ? 1 : -1) * 0.8;
            if (g.fx.shield > 0) { g.judge = '🛡️ ဗော်ယာ ကာသွား!'; }
            else { g.speed = Math.max(2.5, g.speed - 3.2); g.combo = 0; g.shake = 0.9; g.laneV += (g.lane >= b.lane ? 1 : -1) * 1.2; g.rollV += 0.8; g.judge = 'ဗော်ယာ ထိတယ်!'; }
            g.judgeAt = g.t;
            for (let i = 0; i < 26; i++) g.parts.push({ x: g.px, y: g.py - 70, vx: (Math.random() - 0.5) * 220, vy: -80 - Math.random() * 150, life: 0.8, r: 3, c: '#ffffff' });
          }
        }
        // pickups
        for (const p of g.pickups) {
          if (!p.taken && Math.abs(p.d - g.dist) < 4 && Math.abs(p.lane - g.lane) < 0.30) {
            p.taken = true;
            if (p.kind === 'coin') {
              const s = { ...g.save, coins: g.save.coins + 30 }; setTimeout(() => persist(s), 0);
              g.judge = '🪙 ရွှေဒင်္ဂါး +30';
            } else { g.inv[p.kind] = Math.min(3, g.inv[p.kind] + 1); g.judge = `🎁 ${ITEMS.find(i => i.key === p.kind)!.name} ရပြီ!`; }
            g.judgeAt = g.t;
            for (let i = 0; i < 24; i++) g.parts.push({ x: g.px + (Math.random() - 0.5) * 90, y: g.py - 60 - Math.random() * 60, vx: (Math.random() - 0.5) * 80, vy: -50 - Math.random() * 90, life: 0.75, r: 3.2, c: ITEMS.find(i => i.key === p.kind)!.color });
            if (navigator.vibrate) navigator.vibrate(20);
          }
        }
        // oar splash particles at blade entry each beat (gravity + drag)
        const beatIdx = Math.floor(g.beat / g.beatInt + 0.72);
        if (beatIdx !== g.splashBeat) {
          g.splashBeat = beatIdx;
          for (const dir of [-1, 1]) for (let i = 0; i < 5; i++) {
            const oy = -58 + i * 26, spread = 34 + i * 7;
            for (let k = 0; k < 3; k++) g.parts.push({
              x: g.px + dir * (spread + 52) * g.ps, y: g.py + (oy + 26) * g.ps,
              vx: dir * (30 + Math.random() * 70) + g.wind * 26, vy: -70 - Math.random() * 110 - g.speed * 4,
              life: 0.55 + Math.random() * 0.3, r: 2 + Math.random() * 2, c: '#eaf6ff',
            });
          }
          g.rings.push({ x: g.px, y: g.py + 62 * g.ps, r: 30 * g.ps, vr: 130, life: 0.9 });
        }
        // wake trail emission (rate by speed)
        g.wakeT -= dt;
        if (g.wakeT <= 0) { g.wakeT = 0.09; g.wake.push({ x: g.px, y: g.py + 66 * g.ps, r: 26 * g.ps, life: 1.6, vx: -g.laneV * 22 }); }
        if (g.dist >= GOAL) {
          g.phase = 'finish'; g.result = 1 + g.rivals.filter((r: any) => r.d >= GOAL).length;
          const coins = [0, 300, 200, 140, 90][g.result];
          const s = { ...g.save, coins: g.save.coins + coins, best: Math.max(g.save.best || 0, g.result === 1 ? 1 : 0) };
          g.earned = coins; setTimeout(() => persist(s), 0);
          for (let i = 0; i < 160; i++) g.confetti.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vy: 90 + Math.random() * 140, vx: -30 + Math.random() * 60, c: ['#f1c40f', '#e74c3c', '#2ecc71', '#3498db', '#fd79a8'][i % 5], r: Math.random() * 6.28 });
        }
      }
      g.surge = Math.max(0, g.surge - dt * 2.2); g.shake = Math.max(0, g.shake - dt * 2);
      // particles: gravity + air drag + wind advection
      g.parts = g.parts.filter((p: any) => (p.life -= dt) > 0);
      for (const p of g.parts) { p.vy += 540 * dt; p.vx *= Math.pow(0.25, dt); p.vx += g.wind * 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      g.rings = g.rings.filter((r: any) => (r.life -= dt) > 0);
      for (const r of g.rings) r.r += r.vr * dt;
      g.wake = g.wake.filter((w: any) => (w.life -= dt) > 0);
      for (const w of g.wake) { w.r += 46 * dt; w.y += (26 + g.speed * 7) * dt; w.x += w.vx * dt; }
      const pos = 1 + g.rivals.filter((r: any) => r.d > g.dist).length;
      const fxTxt = [g.fx.wind > 0 ? `💨${g.fx.wind.toFixed(0)}s` : '', g.fx.shield > 0 ? `🛡️${g.fx.shield.toFixed(0)}s` : '', g.fx.drum > 0 ? `🥁${g.fx.drum.toFixed(0)}s` : ''].filter(Boolean).join(' ');
      setHud({ phase: g.phase, count: Math.max(0, g.count), dist: g.dist, speed: g.speed, combo: g.combo, stamina: g.stamina, pos, judge: g.t - g.judgeAt < 0.85 ? g.judge : '', judgeAt: g.judgeAt, coins: g.earned || 0, result: g.result, time: g.time, wind: g.wind, current: g.current, inv: { ...g.inv }, fx: fxTxt });

      // ---------- scene ----------
      const horizon = H * 0.335, cx = W / 2;
      const shakeX = g.shake > 0 ? Math.sin(g.t * 55) * 5 * g.shake : 0;
      // cinematic camera: dolly-in on combo/surge/finish, pan lags behind lane
      const zoomTarget = g.phase === 'finish' ? 1.16 : 1 + Math.min(0.07, g.combo * 0.006) + g.surge * 0.035;
      g.camZoom += (zoomTarget - g.camZoom) * Math.min(1, dt * 2.4);
      g.camX += ((g.lane * -W * 0.045) - g.camX) * Math.min(1, dt * 1.8);
      ctx.save();
      ctx.translate(cx + shakeX + g.camX, H * 0.62); ctx.scale(g.camZoom, g.camZoom); ctx.translate(-cx, -H * 0.62);
      let gr = ctx.createLinearGradient(0, 0, 0, horizon + 40);
      gr.addColorStop(0, '#2c1458'); gr.addColorStop(0.42, '#8e3a7d'); gr.addColorStop(0.72, '#e85d4f'); gr.addColorStop(1, '#ffc46b');
      ctx.fillStyle = gr; ctx.fillRect(-10, 0, W + 20, horizon + 42);
      const sunX = cx + W * 0.16, sunY = horizon - 26;
      gr = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, W * 0.55) as any;
      (gr as CanvasGradient).addColorStop(0, 'rgba(255,240,190,.95)'); (gr as CanvasGradient).addColorStop(0.3, 'rgba(255,180,90,.45)'); (gr as CanvasGradient).addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, horizon + 60);
      // god rays
      ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffe9b0';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(sunX, sunY); ctx.lineTo(sunX + (i - 2) * W * 0.34 + Math.sin(g.t * 0.3 + i) * 12, horizon + 130); ctx.lineTo(sunX + (i - 2) * W * 0.34 + 46, horizon + 130); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#fff0bc'; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 7); ctx.fill();
      // clouds drift with wind
      ctx.fillStyle = 'rgba(255,190,160,.5)';
      for (let i = 0; i < 6; i++) { const cxx = ((i * 173 + g.t * (4 + i + g.wind * 26)) % (W + 180) + W + 180) % (W + 180) - 90, cyy = 40 + i * 26; ctx.beginPath(); ctx.ellipse(cxx, cyy, 52, 13, 0, 0, 7); ctx.ellipse(cxx + 34, cyy + 5, 36, 10, 0, 0, 7); ctx.fill(); }
      // birds
      ctx.strokeStyle = 'rgba(40,20,60,.8)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const b of birds) {
        const bx2 = ((b.x + g.t * b.v * (1 + g.wind)) % 1.15) * W, by2 = b.y * H + Math.sin(g.t * 2 + b.p) * 6;
        const flap = Math.sin(g.t * 9 + b.p * 2) * 5;
        ctx.beginPath(); ctx.moveTo(bx2 - 9, by2 + flap); ctx.quadraticCurveTo(bx2, by2 - 3, bx2 + 1, by2); ctx.quadraticCurveTo(bx2 + 3, by2 - 3, bx2 + 11, by2 + flap); ctx.stroke();
      }
      ctx.fillStyle = '#4a2560'; ctx.beginPath(); ctx.moveTo(0, horizon);
      for (let i = 0; i <= 8; i++) ctx.lineTo((W / 8) * i, horizon - 26 - Math.abs(Math.sin(i * 2.4)) * 52);
      ctx.lineTo(W, horizon); ctx.fill();
      ctx.fillStyle = '#5d2f52'; ctx.fillRect(0, horizon - 8, W, 14);
      gr = ctx.createLinearGradient(0, horizon, 0, H);
      gr.addColorStop(0, '#f2a65a'); gr.addColorStop(0.25, '#c95f63'); gr.addColorStop(0.6, '#5b4a8a'); gr.addColorStop(1, '#27356e');
      ctx.fillStyle = gr; ctx.fillRect(-10, horizon, W + 20, H - horizon);
      ctx.fillStyle = 'rgba(255,205,110,.22)';
      for (let i = 0; i < 26; i++) { const yy = horizon + 8 + i * ((H - horizon) / 26); const ww = 10 + i * 2.6 + Math.sin(g.t * 3 + i * 2) * 8; ctx.fillRect(sunX - ww / 2 + Math.sin(g.t * 2 + i) * 5, yy, ww, 3.2); }
      const proj = (lane: number, z: number) => ({ x: cx + lane * (W * 0.07 + z * W * 0.60), y: horizon + Math.pow(z, 1.65) * (H - horizon), s: 0.14 + Math.pow(z, 1.5) * 1.25 });
      const scrollZ = (g.scroll % 30) / 30;
      // current zone tint + swirls
      for (const c of CURRENTS) {
        const rel0 = c.from - g.dist, rel1 = c.to - g.dist;
        if (rel1 < 0 || rel0 > 140) continue;
        const z1 = Math.pow(1 - Math.max(0, rel0) / 145, 0.8), z0 = Math.pow(1 - Math.max(0, rel1) / 145, 0.8);
        const a = proj(c.lane - 0.55, z0), b = proj(c.lane + 0.55, z0), d2 = proj(c.lane + 0.55, z1), e = proj(c.lane - 0.55, z1);
        ctx.fillStyle = c.flow > 0 ? 'rgba(93,173,226,.20)' : 'rgba(175,122,197,.22)';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d2.x, d2.y); ctx.lineTo(e.x, e.y); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const zz = z0 + (z1 - z0) * ((i / 4 + (g.t * 0.14) % 0.25));
          const pr = proj(c.lane + Math.sin(i * 2.4) * 0.25, zz);
          ctx.beginPath(); ctx.arc(pr.x, pr.y, 15 * pr.s, g.t * 2.4 + i, g.t * 2.4 + i + 4.2); ctx.stroke();
        }
      }
      for (const side of [-1, 1]) {
        const bg2 = ctx.createLinearGradient(0, horizon, 0, H); bg2.addColorStop(0, '#6d8a3f'); bg2.addColorStop(0.5, '#3f6b35'); bg2.addColorStop(1, '#274a26'); ctx.fillStyle = bg2;
        ctx.beginPath();
        const a = proj(side * 1.16, 0), b = proj(side * 1.16, 1);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(side < 0 ? -20 : W + 20, H); ctx.lineTo(side < 0 ? -20 : W + 20, horizon - 4); ctx.fill();
        ctx.fillStyle = 'rgba(255,220,150,.5)';
        ctx.beginPath(); const a2 = proj(side * 1.10, 0), b2 = proj(side * 1.10, 1);
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(a2.x, a2.y); ctx.fill();
      }
      const items = [...crowd.map(c => ({ ...c, kind: 'c' })), ...palms.map(p => ({ z: p.z, side: p.side, off: 0.35, c: '', p: p.s, kind: 'p' }))].sort((a, b) => a.z - b.z);
      for (const it of items) {
        const z = (it.z + scrollZ * 0.55) % 1; const pr = proj(it.side * (1.22 + it.off * 0.4), z);
        if (pr.y < horizon + 4) continue;
        if (it.kind === 'p') {
          const hgt = 46 * pr.s * it.p, sway = g.wind * 9 * pr.s + Math.sin(g.t * 1.6 + pr.x) * 2 * pr.s;
          ctx.strokeStyle = '#4a3319'; ctx.lineWidth = Math.max(1.5, 4 * pr.s); ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.quadraticCurveTo(pr.x + it.side * 8 * pr.s + sway * 0.4, pr.y - hgt * 0.6, pr.x + it.side * 14 * pr.s + sway, pr.y - hgt); ctx.stroke();
          ctx.strokeStyle = '#2e6b2e'; ctx.lineWidth = Math.max(1.2, 3 * pr.s);
          for (let k = 0; k < 6; k++) { const ang = -0.4 - k * 0.42; ctx.beginPath(); ctx.moveTo(pr.x + it.side * 14 * pr.s + sway, pr.y - hgt); ctx.quadraticCurveTo(pr.x + it.side * 14 * pr.s + sway + Math.cos(ang) * 26 * pr.s, pr.y - hgt + Math.sin(ang) * 16 * pr.s - 6, pr.x + it.side * 14 * pr.s + sway + Math.cos(ang) * 40 * pr.s + g.wind * 14 * pr.s, pr.y - hgt + Math.sin(ang) * 26 * pr.s + 10 * pr.s); ctx.stroke(); }
        } else {
          const bobC = Math.abs(Math.sin(g.t * 5 + it.p)) * 4 * pr.s;
          ctx.fillStyle = it.c; ctx.beginPath(); ctx.arc(pr.x, pr.y - 7 * pr.s - bobC, Math.max(1.4, 4.6 * pr.s), 0, 7); ctx.fill();
          ctx.fillRect(pr.x - 3.4 * pr.s, pr.y - 5 * pr.s - bobC, 6.8 * pr.s, 8 * pr.s);
        }
      }
      for (let i = 0; i < 22; i++) { const z = ((i / 22) + scrollZ * 0.55) % 1; for (const side of [-1, 1]) { const pr = proj(side * (1.42 + (i % 3) * 0.16), z); if (pr.y < horizon + 6) continue; ctx.fillStyle = i % 2 ? '#2c5527' : '#35682e'; ctx.beginPath(); ctx.arc(pr.x, pr.y - 16 * pr.s, 20 * pr.s, 0, 7); ctx.arc(pr.x + 14 * pr.s, pr.y - 8 * pr.s, 14 * pr.s, 0, 7); ctx.fill(); ctx.fillStyle = '#4a3319'; ctx.fillRect(pr.x - 2 * pr.s, pr.y - 8 * pr.s, 4 * pr.s, 10 * pr.s); } }
      for (let i = 0; i < 5; i++) {
        const z = ((i / 5) + scrollZ * 0.55) % 1; const L = proj(-1.24, z), R = proj(1.24, z);
        if (L.y < horizon + 30) continue;
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(L.x, L.y - 60 * L.s); ctx.quadraticCurveTo(cx + g.wind * 22 * L.s, Math.min(L.y, R.y) - 26 * L.s, R.x, R.y - 60 * R.s); ctx.stroke();
        for (let k = 1; k < 12; k++) { const u = k / 12; const fx = L.x + (R.x - L.x) * u + Math.sin(u * Math.PI) * g.wind * 20 * L.s, fy = (L.y - 60 * L.s) * (1 - u) + (R.y - 60 * R.s) * u + Math.sin(u * Math.PI) * 30 * L.s + Math.sin(g.t * 6 + k) * (1 + Math.abs(g.wind) * 4) * L.s; ctx.fillStyle = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#fd79a8'][k % 5]; const fs = 9 * L.s; ctx.beginPath(); ctx.moveTo(fx - fs / 2, fy); ctx.lineTo(fx + fs / 2, fy); ctx.lineTo(fx + g.wind * 7 * L.s, fy + fs * 1.25); ctx.fill(); }
      }
      // water streaks + sparkle caustics
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineCap = 'round';
      for (const st of streaks) {
        const z = (st.z + scrollZ * 1.5) % 1; const pr = proj(st.x * 0.92, z);
        ctx.lineWidth = Math.max(1, 3.4 * pr.s); ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x + st.x * 14 * pr.s + g.wind * 9 * pr.s, pr.y + 16 * st.l * pr.s); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,240,200,.75)';
      for (let i = 0; i < 34; i++) {
        const z = ((i * 0.618) + scrollZ * 1.3) % 1; const pr = proj(Math.sin(i * 12.9) * 0.9, z);
        const tw = 0.5 + 0.5 * Math.sin(g.t * 5 + i * 2.7);
        ctx.globalAlpha = tw * 0.8; ctx.fillRect(pr.x - 4 * pr.s, pr.y, 8 * pr.s, 1.8);
      }
      ctx.globalAlpha = 1;
      // wake foam trail (expanding, fading)
      for (const w of g.wake) {
        ctx.fillStyle = `rgba(255,255,255,${0.30 * (w.life / 1.6)})`;
        ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r, w.r * 0.24, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(w.x - w.r * 0.85, w.y + 6, w.r * 0.5, w.r * 0.15, 0.4, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(w.x + w.r * 0.85, w.y + 6, w.r * 0.5, w.r * 0.15, -0.4, 0, 7); ctx.fill();
      }
      for (const r of g.rings) { ctx.strokeStyle = `rgba(255,255,255,${0.5 * r.life})`; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, 7); ctx.stroke(); }
      // buoys bob on wave field
      for (const b of g.buoys) {
        const rel = b.d - g.dist; if (rel < -8 || rel > 130) continue;
        const z = 1 - Math.max(0, rel) / 135; const pr = proj(b.lane, Math.pow(z, 0.8));
        const bobY = waveH(b.lane * 2.2, b.d, g.t) * 6 * pr.s;
        ctx.save(); ctx.translate(pr.x, pr.y + bobY); ctx.rotate(b.spin * 0.4 + waveH(b.lane * 2.2 + 1, b.d, g.t) * 0.14);
        ctx.fillStyle = b.hit ? '#888' : '#e74c3c'; ctx.beginPath(); ctx.ellipse(0, 0, 13 * pr.s, 9 * pr.s, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-13 * pr.s, -3 * pr.s, 26 * pr.s, 5 * pr.s);
        ctx.fillStyle = '#f1c40f'; const fw = Math.sin(g.t * 7 + b.d) * (2 + Math.abs(g.wind) * 5) * pr.s;
        ctx.beginPath(); ctx.moveTo(0, -26 * pr.s); ctx.lineTo((14 + g.wind * 8) * pr.s, -19 * pr.s + fw); ctx.lineTo(0, -12 * pr.s); ctx.fill();
        ctx.restore();
      }
      // pickups floating on waves with glow
      for (const p of g.pickups) {
        if (p.taken) continue;
        const rel = p.d - g.dist; if (rel < -6 || rel > 135) continue;
        const z = 1 - Math.max(0, rel) / 140; const pr = proj(p.lane, Math.pow(z, 0.8));
        const bobY = waveH(p.lane * 2.2, p.d, g.t) * 7 * pr.s - 16 * pr.s + Math.sin(g.t * 2.6 + p.ph) * 4 * pr.s;
        const pulse = 1 + Math.sin(g.t * 4 + p.ph) * 0.12;
        ctx.fillStyle = 'rgba(255,215,90,.30)'; ctx.beginPath(); ctx.ellipse(pr.x, pr.y + 4, 30 * pr.s * pulse, 9 * pr.s, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(pr.x, pr.y + 4, 34 * pr.s * pulse, 10 * pr.s, 0, 0, 7); ctx.stroke();
        drawItemIcon(p.kind, pr.x, pr.y + bobY, Math.max(0.35, pr.s * 1.15) * pulse);
      }
      const finRel = GOAL - g.dist;
      if (finRel > -10 && finRel < 150) {
        const z = 1 - Math.max(0, finRel) / 155; const L = proj(-0.95, Math.pow(z, 0.8)), R = proj(0.95, Math.pow(z, 0.8));
        ctx.fillStyle = '#8e44ad'; ctx.fillRect(L.x - 7 * L.s, L.y - 150 * L.s, 14 * L.s, 150 * L.s); ctx.fillRect(R.x - 7 * R.s, R.y - 150 * R.s, 14 * R.s, 150 * R.s);
        ctx.fillStyle = '#6c3483'; ctx.fillRect(L.x - 10 * L.s, L.y - 172 * L.s, (R.x - L.x) + 20 * L.s, 30 * L.s);
        ctx.fillStyle = '#ffd75a'; ctx.font = `bold ${Math.max(11, 21 * L.s)}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText('🏁 ပန်းတိုင် FINISH', cx, L.y - 150 * L.s);
      }
      const rivalStyle = [['#2471a3', '#5dade2', '#2471a3'], ['#1e8449', '#82e0aa', '#1e8449'], ['#935116', '#f5b041', '#935116']];
      const sorted = g.rivals.map((r: any, i: number) => ({ r, i })).sort((a: any, b: any) => b.r.d - a.r.d);
      for (const { r, i } of sorted) {
        const rel = r.d - g.dist; const z = Math.max(0.06, Math.min(0.97, 0.78 - rel / 90));
        const pr = proj(r.lane, z);
        const ph = ((g.t / g.beatInt) + r.ph) % 1;
        const rh = waveH(r.lane * 2.2, r.d, g.t), rp = Math.atan2(waveH(r.lane * 2.2, r.d + 6, g.t) - waveH(r.lane * 2.2, r.d - 6, g.t), 12);
        const rr = Math.atan2(waveH(r.lane * 2.2 + 1.4, r.d, g.t) - waveH(r.lane * 2.2 - 1.4, r.d, g.t), 2.8) * 0.5;
        drawBoat(pr.x, pr.y, pr.s * 0.92, ph, rivalStyle[i][0], rivalStyle[i][1], rivalStyle[i][2], false, rr, rp, rh, '#7a4a21');
      }
      // player boat — buoyancy heave/pitch/roll + surge
      const pPr = proj(g.lane * 0.82, 0.79);
      g.px = pPr.x; g.py = pPr.y; g.ps = pPr.s;
      const zoom = g.phase === 'finish' ? 1.22 : 1;
      const rowPh = g.phase === 'race' || g.phase === 'count' ? (g.beat / g.beatInt) % 1 : (g.t * 0.55) % 1;
      if (g.surge > 0.25 && Math.random() < 0.7) g.parts.push({ x: pPr.x + (Math.random() - 0.5) * 90, y: pPr.y - 90 + Math.random() * 60, vx: (Math.random() - 0.5) * 90 + g.wind * 40, vy: -40 - Math.random() * 70, life: 0.55, r: 2.6, c: '#ffffff' });
      // wind boost speed lines
      if (g.fx.wind > 0) {
        ctx.strokeStyle = 'rgba(174,214,241,.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 9; i++) {
          const lx = cx + Math.sin(i * 7.3 + Math.floor(g.t * 7)) * W * 0.42, ly = horizon + ((i * 97 + g.t * 620) % (H - horizon));
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + g.wind * 16, ly + 52); ctx.stroke();
        }
      }
      const skin = SKINS[g.save.skin], outfit = OUTFITS[g.save.outfit], paddle = PADDLES[g.save.paddle];
      drawBoat(pPr.x, pPr.y + g.surge * -7, pPr.s * 0.98 * zoom, rowPh, skin.hull, skin.trim, outfit.shirt, true, g.roll, g.pitch, g.heave, paddle.color);
      for (const p of g.parts) { ctx.globalAlpha = Math.min(1, p.life * 1.8); ctx.fillStyle = p.c || '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 2.6, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      // depth-of-field foreground: blurred reeds/water at frame edges + bokeh
      ctx.save();
      ctx.fillStyle = 'rgba(24,52,34,.38)';
      for (const side of [-1, 1]) {
        const baseX = side < 0 ? -14 : W + 14;
        for (let i = 0; i < 7; i++) {
          const rx = baseX + side * -i * 13 + Math.sin(g.t * 1.3 + i * 1.7) * 5 + g.wind * 12;
          ctx.beginPath(); ctx.ellipse(rx, H + 26, 9, 120 + i * 22, side * 0.16, 0, 7); ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(24,52,34,.30)';
      for (const side of [-1, 1]) { const baseX = side < 0 ? -6 : W + 6;
        for (let i = 0; i < 7; i++) { const rx = baseX + side * -i * 13 + Math.sin(g.t * 1.3 + i * 1.7) * 5 + g.wind * 12;
          ctx.beginPath(); ctx.ellipse(rx, H + 26, 15, 126 + i * 22, side * 0.16, 0, 7); ctx.fill(); } }
      const dofG = ctx.createLinearGradient(0, H * 0.86, 0, H);
      dofG.addColorStop(0, 'rgba(30,40,90,0)'); dofG.addColorStop(1, 'rgba(30,40,90,.5)');
      ctx.fillStyle = dofG; ctx.fillRect(0, H * 0.86, W, H * 0.14);
      for (let i = 0; i < 14; i++) {
        const bx3 = ((i * 0.37 + g.t * 0.012 * (1 + g.wind)) % 1) * W;
        const by3 = H * (0.55 + (i % 5) * 0.1) + Math.sin(g.t + i * 2.2) * 9;
        const br = 7 + (i % 4) * 6;
        const bg3 = ctx.createRadialGradient(bx3, by3, 1, bx3, by3, br);
        bg3.addColorStop(0, 'rgba(255,220,160,.20)'); bg3.addColorStop(1, 'rgba(255,220,160,0)');
        ctx.fillStyle = bg3; ctx.beginPath(); ctx.arc(bx3, by3, br, 0, 7); ctx.fill();
      }
      ctx.restore();
      // warm lighting grade + vignette
      gr = ctx.createLinearGradient(0, 0, 0, H) as any;
      (gr as CanvasGradient).addColorStop(0, 'rgba(255,160,80,.10)'); (gr as CanvasGradient).addColorStop(0.55, 'rgba(0,0,0,0)'); (gr as CanvasGradient).addColorStop(1, 'rgba(16,10,50,.20)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      gr = ctx.createRadialGradient(cx, H * 0.55, H * 0.32, cx, H * 0.55, H * 0.78) as any;
      (gr as CanvasGradient).addColorStop(0, 'rgba(0,0,0,0)'); (gr as CanvasGradient).addColorStop(1, 'rgba(10,5,30,.42)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      for (const c of g.confetti) { c.y += c.vy * dt; c.x += c.vx * dt + g.wind * 46 * dt + Math.sin(g.t * 4 + c.r) * 1.4; c.r += dt * 5; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore(); }
      ctx.restore();
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', key); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buy = (k: string) => { const lv = save.up[k]; const cost = 80 * lv; if (lv >= 10 || save.coins < cost) return; persist({ ...save, coins: save.coins - cost, up: { ...save.up, [k]: lv + 1 } }); };
  const buyShop = (kind: 'skin' | 'paddle' | 'outfit', idx: number, cost: number) => {
    if (save.owned[kind].includes(idx)) { persist({ ...save, [kind]: idx }); return; }
    if (save.coins < cost) return;
    persist({ ...save, coins: save.coins - cost, [kind]: idx, owned: { ...save.owned, [kind]: [...save.owned[kind], idx] } });
  };
  const beatFrac = () => { const g = G.current; return g.phase === 'race' ? 1 - ((g.beat % g.beatInt) / g.beatInt) : 0; };
  const [, force] = useState(0);
  useEffect(() => { const id = setInterval(() => force(v => v + 1), 50); return () => clearInterval(id); }, []);
  const windTxt = Math.abs(hud.wind) < 0.18 ? '🍃 လေငြိမ်' : hud.wind > 0 ? `💨 လေ ▶ ${(Math.abs(hud.wind) * 10).toFixed(0)}` : `💨 လေ ◀ ${(Math.abs(hud.wind) * 10).toFixed(0)}`;

  return (
    <div className="boat-root">
      <canvas ref={cvRef} className="boat-cv" onPointerDown={e => { const g = G.current; g.dragX = e.clientX; }} onPointerMove={e => { const g = G.current; if (g.dragX != null && g.phase === 'race') { g.laneV += (e.clientX - g.dragX) * 0.004; g.dragX = e.clientX; } }} onPointerUp={() => { G.current.dragX = null; }} />
      <div className="boat-top">
        <div className="boat-pill">🪙 {save.coins}</div>
        <div className="boat-title">လှေလှော်ပြိုင်ပွဲ</div>
        <div className="boat-pill">{hud.phase === 'race' || hud.phase === 'finish' ? `${hud.pos} နေရာ` : '600m'}</div>
      </div>
      {(hud.phase === 'race' || hud.phase === 'count') && (
        <>
          <div className="boat-progress"><div style={{ width: `${Math.min(100, hud.dist / GOAL * 100)}%` }} /><span>🏁</span></div>
          <div className="boat-gauges">
            <label>အမြန်နှုန်း <b>{hud.speed.toFixed(1)}</b></label>
            <div className="boat-bar"><i style={{ width: `${hud.speed / 19 * 100}%` }} /></div>
            <label>အားအင်</label>
            <div className="boat-bar stam"><i style={{ width: `${hud.stamina}%` }} /></div>
            <div className="boat-wind">{windTxt}</div>
            {hud.current && <div className="boat-current">{hud.current}</div>}
            {hud.fx && <div className="boat-fx">{hud.fx}</div>}
            {hud.combo > 1 && <div className="boat-combo">🔥 COMBO ×{hud.combo}</div>}
          </div>
          {hud.judge && <div key={hud.judgeAt} className={`boat-judge ${hud.judge.startsWith('PERFECT') ? 'perfect' : hud.judge === 'GOOD' ? 'good' : 'miss'}`}>{hud.judge}</div>}
          <div className="boat-items">
            {ITEMS.filter(i => i.key !== 'coin').map(i => (
              <button key={i.key} className="boat-item" disabled={!hud.inv[i.key]} onPointerDown={() => useItem(i.key)} title={`${i.name} — ${i.desc}`}>
                <span>{i.key === 'wind' ? '💨' : i.key === 'drink' ? '🥤' : i.key === 'shield' ? '🛡️' : '🥁'}</span>
                <small>{i.name}</small><b>×{hud.inv[i.key]}</b>
              </button>
            ))}
          </div>
          <button className="boat-steer left" onPointerDown={() => steer(-1)}>◀</button>
          <button className="boat-steer right" onPointerDown={() => steer(1)}>▶</button>
          <button className="boat-row" onPointerDown={tap}>
            <span className="boat-ring" style={{ transform: `scale(${0.55 + beatFrac() * 0.85})`, opacity: 0.35 + (1 - beatFrac()) * 0.65 }} />
            လှော်!
          </button>
          <div className="boat-hint">ကွင်းဝိုင်း ထိချိန် နှိပ် · item ကောက်ပြီး သုံး</div>
        </>
      )}
      {hud.phase === 'count' && <div className="boat-count">{hud.count > 0 ? hud.count : 'GO!'}</div>}
      {hud.phase === 'intro' && (
        <div className="boat-panel">
          <h1>🚣 လှေလှော်ပြိုင်ပွဲ</h1>
          <p>ကိုယ့်လှေ နောက်ကနေ ကပ်လိုက်ကြည့်ရမယ် — လှိုင်းပေါ် လှေယိမ်း၊ လေပြင်း၊ ရေစီးတွေကြားက ပန်းတိုင် <b>600m</b> ကို အရင် ရောက်အောင် လုပ်။</p>
          <ol>
            <li>ကွင်းဝိုင်း ခလုတ်နဲ့ ထိချိန်မှာ <b>“လှော်!”</b> နှိပ် — PERFECT ဆို အရှိန် အတက်ဆုံး</li>
            <li>ရေပေါ် မျောနေတဲ့ <b>item တွေ ကောက်</b> — လေအားမြှင့် / အားအင်သောက် / ရွှေဒင်္ဂါး / လှိုင်းကာ / ဗုံအားမြှင့်၊ အောက်ခလုတ်နဲ့ သုံး</li>
            <li><b>လေပြင်း</b>က လှေကို ဘေးတွန်းမယ်၊ <b>ရေစီးဇုန်</b>က အရှိန် တက်/ကျ စေမယ်</li>
            <li>ဗော်ယာနဲ့ ပြိုင်ဘက်လှေ <b>တိုက်မိရင်</b> အရှိန်ကျ + လှေယိမ်း — လှိုင်းကာနဲ့ ကာလို့ရ</li>
          </ol>
          <div className="boat-ups">
            {UP.map(u => <button key={u.key} onClick={() => buy(u.key)} disabled={save.up[u.key] >= 10 || save.coins < 80 * save.up[u.key]}>
              <b>{u.name}</b> Lv.{save.up[u.key]}<small>{u.desc}</small><span>{save.up[u.key] >= 10 ? 'MAX' : `🪙 ${80 * save.up[u.key]}`}</span>
            </button>)}
          </div>
          <details className="boat-shop"><summary>🛒 ဆိုင် — လှေအရောင် / လှော်တက် / ဝတ်စုံ (နှိပ်ဖွင့်)</summary>
            <h3>🎨 လှေအရောင်</h3>
            <div className="boat-shoprow">{SKINS.map((s, i) => <button key={s.name} className={save.skin === i ? 'sel' : ''} onClick={() => buyShop('skin', i, s.cost)}><i style={{ background: `linear-gradient(135deg,${s.trim},${s.hull})` }} />{s.name}<span>{save.owned.skin.includes(i) ? (save.skin === i ? 'သုံးနေ' : 'ရွေးမယ်') : `🪙${s.cost}`}</span></button>)}</div>
            <h3>🏏 လှော်တက်အမျိုးအစား</h3>
            <div className="boat-shoprow">{PADDLES.map((s, i) => <button key={s.name} className={save.paddle === i ? 'sel' : ''} onClick={() => buyShop('paddle', i, s.cost)}><i style={{ background: s.color }} />{s.name}<span>{save.owned.paddle.includes(i) ? (save.paddle === i ? 'သုံးနေ' : 'ရွေးမယ်') : `🪙${s.cost}`}</span></button>)}</div>
            <h3>👕 အသင်းဝတ်စုံ</h3>
            <div className="boat-shoprow">{OUTFITS.map((s, i) => <button key={s.name} className={save.outfit === i ? 'sel' : ''} onClick={() => buyShop('outfit', i, s.cost)}><i style={{ background: s.shirt }} />{s.name}<span>{save.owned.outfit.includes(i) ? (save.outfit === i ? 'သုံးနေ' : 'ရွေးမယ်') : `🪙${s.cost}`}</span></button>)}</div>
          </details>
          <button className="boat-start" onClick={start}>ပြိုင်ပွဲ စမယ် ▶</button>
        </div>
      )}
      {hud.phase === 'finish' && (
        <div className="boat-panel finish">
          <h1>{hud.result === 1 ? '🏆 ၁ နေရာ — ချန်ပီယံ!' : `🏁 ${hud.result} နေရာ`}</h1>
          <p>အချိန် {hud.time.toFixed(1)} စက္ကန့် · ဆု 🪙 +{hud.coins}</p>
          <p className="boat-note">ပန်းတိုင် ရောက်လို့ ပြိုင်ပွဲ ပြီးတာပါ။</p>
          <button className="boat-start" onClick={start}>နောက်တစ်ပွဲ ▶</button>
          <button className="boat-ghost" onClick={() => { G.current.phase = 'intro'; }}>ပင်မသို့</button>
        </div>
      )}
    </div>
  );
}
