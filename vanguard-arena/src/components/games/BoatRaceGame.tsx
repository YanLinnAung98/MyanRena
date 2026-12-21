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
    camZoom: 1, camX: 0, strokeL: -9, strokeR: -9, lastTap: -9, steer: 0, dragId: null, dragX: 0, inv: emptyInv(), fx: { wind: 0, shield: 0, drum: 0 }, current: '', px: 0, py: 0, ps: 1, wakeT: 0, splashBeat: -1,
    rivals: [8, 14, 20].map((d, i) => ({ d, lane: [-0.62, 0.05, 0.66][i], laneV: 0, pace: [0.96, 1.0, 1.03][i], ph: i * 2.1, bump: 0 })),
    buoys: Array.from({ length: 14 }, (_, i) => ({ d: 60 + i * 42, lane: [-0.45, 0.4, -0.1, 0.55][i % 4], hit: false, spin: 0, vx: 0 })),
    pickups: [] as any[], parts: [] as any[], rings: [] as any[], wake: [] as any[], confetti: [] as any[], lens: [] as any[],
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
    Object.assign(g, { phase: 'count', count: 3, countT: 0, dist: 0, speed: 0, combo: 0, stamina: 100, lane: 0, laneV: 0, beat: 0, time: 0, surge: 0, result: 0, earned: 0, confetti: [], parts: [], rings: [], wake: [], lens: [], camZoom: 1, camX: 0, strokeL: -9, strokeR: -9, lastTap: -9, steer: 0, dragId: null, inv: emptyInv(), fx: { wind: 0, shield: 0, drum: 0 }, wind: 0, windTarget: 0.4, windT: 3, current: '', heave: 0, heaveV: 0, pitch: 0, pitchV: 0, roll: 0, rollV: 0 });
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
  const rhythmJudge = (power: number) => {
    const g = G.current;
    const dtb = Math.abs(g.beat % g.beatInt); const err = Math.min(dtb, g.beatInt - dtb);
    const up = g.save.up; const stamF = 0.45 + 0.55 * (g.stamina / 100);
    const drumF = g.fx.drum > 0 ? 1.6 : 1; const padF = PADDLES[g.save.paddle].power;
    const win = g.fx.drum > 0 ? 0.15 : 0.11;
    if (err < win) { g.judge = 'PERFECT!'; g.combo++; g.speed += power * (1.35 + up.oar * 0.14) * stamF * drumF * padF; g.stamina = Math.min(100, g.stamina + 2.5); g.surge = 1; }
    else if (err < 0.23) { g.judge = 'GOOD'; g.combo++; g.speed += power * (0.8 + up.oar * 0.08) * stamF * drumF * padF; g.surge = 0.65; }
    else { g.judge = 'MISS'; g.combo = 0; g.speed = Math.max(2, g.speed - 1.1 * power); g.stamina = Math.max(0, g.stamina - 5); g.shake = 0.45; }
    g.judgeAt = g.t; g.beat = Math.round(g.beat / g.beatInt) * g.beatInt;
  };
  const sideSplash = (dir: number) => {
    const g = G.current;
    for (let i = 0; i < 16; i++) g.parts.push({ x: g.px + dir * (46 + Math.random() * 55) * g.ps, y: g.py - (10 + Math.random() * 95) * g.ps, vx: dir * (30 + Math.random() * 70) + g.wind * 30, vy: -50 - Math.random() * 90, life: 0.6, r: 2.6, c: '#ffffff' });
  };
  // ONE rhythm button: tap when the shrinking ring touches the button edge ->
  // BOTH sides row together (PERFECT/GOOD/MISS). Steering = drag anywhere.
  const tapRow = () => {
    const g = G.current; if (g.phase !== 'race') return;
    if (g.t - g.lastTap < 0.32) return; // anti-spam: one stroke per beat-ish
    g.lastTap = g.t;
    g.strokeL = g.t; g.strokeR = g.t;
    sideSplash(-1); sideSplash(1);
    rhythmJudge(1.2);
    if (navigator.vibrate) navigator.vibrate(18);
  };
  useEffect(() => {
    const cv = cvRef.current!; const ctx = cv.getContext('2d')!;
    let raf = 0; let last = performance.now(); let W = 390, H = 844;
    const resize = () => { const dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); addEventListener('resize', resize);
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); if (!e.repeat) tapRow(); }
      if (e.key === 'ArrowLeft') G.current.steer = -1;
      if (e.key === 'ArrowRight') G.current.steer = 1;
      const idx = ['1', '2', '3', '4', '5'].indexOf(e.key); if (idx >= 0) useItem(ITEMS[idx].key);
    };
    const keyUp = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowLeft' && G.current.steer < 0) || (e.key === 'ArrowRight' && G.current.steer > 0)) G.current.steer = 0;
    };
    addEventListener('keydown', key); addEventListener('keyup', keyUp);
    let seed = 987654; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const crowd = Array.from({ length: 300 }, () => ({ z: rnd(), side: rnd() < 0.5 ? -1 : 1, off: rnd(), c: ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#fd79a8', '#ecf0f1', '#e67e22'][Math.floor(rnd() * 7)], p: rnd() * 6.28 }));
    const streaks = Array.from({ length: 130 }, () => ({ x: rnd() * 2 - 1, z: rnd(), l: 0.5 + rnd() }));
    const palms = Array.from({ length: 26 }, (_, i) => ({ z: i / 26, side: i % 2 ? 1 : -1, s: 0.7 + rnd() * 0.7 }));
    // riverbank village props, both banks, staggered so villages pass naturally
    const VKINDS = ['house','toddy','banana','jetty','laundry','buffalo','stall','house','waving','toddy','house','banana'] as const;
    const village = Array.from({ length: 44 }, (_, i) => ({ z: i / 44, side: i % 2 ? 1 : -1, kind: VKINDS[i % VKINDS.length], s: 0.85 + rnd() * 0.5, hue: Math.floor(rnd() * 5), p: rnd() * 6.28 }));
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

    const drawBoat = (x: number, y: number, s: number, ph: number, hull: string, trim: string, shirt: string, isPlayer: boolean, rock: number, pitch: number, heave: number, paddle: string, strokes?: { l: number; r: number }) => {
      const g = G.current;
      // bow leader funny motivating dance: bigger on PERFECT / combo / drum boost
      const perfectFresh = isPlayer && g.judge === 'PERFECT!' && g.t - g.judgeAt < 1.4;
      const danceBig = isPlayer && (perfectFresh || g.combo >= 4 || g.fx.drum > 0);
      const danceAmp = isPlayer ? (danceBig ? 1.7 : 1) : 0.55;
      const danceT = g.t * (danceBig ? 7.2 : 5.2) + (isPlayer ? 0 : x * 0.05);
      // ---- true stroke cycle: catch(0-.12) pull(.12-.45) exit(.45-.58) recovery(.58-1)
      const stroke = (p: number) => {
        p = ((p % 1) + 1) % 1;
        const ease = (a: number, b: number, t: number) => a + (b - a) * (t * t * (3 - 2 * t));
        let sweep: number, lift: number, sub: number; // sweep -1 fwd..+1 back, lift 0 in water..1 raised, sub submersion
        if (p < 0.12) { const t = p / 0.12; sweep = -1; lift = 1 - t; sub = t; }
        else if (p < 0.45) { const t = (p - 0.12) / 0.33; sweep = ease(-1, 1, t); lift = 0; sub = 1; }
        else if (p < 0.58) { const t = (p - 0.45) / 0.13; sweep = 1; lift = t; sub = 1 - t; }
        else { const t = (p - 0.58) / 0.42; sweep = ease(1, -1, t); lift = 1 - Math.sin(t * Math.PI) * 0.25; sub = 0; }
        return { p, sweep, lift, sub, lean: -sweep * 0.20, reach: -sweep };
      };
      const ROWS = 5, rowY = (i: number) => -58 + i * 28, rowW = (i: number) => 10.5 + i * 1.35;
      // ---- wavy reflection: horizontal slices of hull silhouette, offset by ripple
      ctx.save(); ctx.globalAlpha = 0.20;
      for (let k = 0; k < 9; k++) {
        const ry = y + (66 + k * 9) * s, rw = (30 - k * 2.2) * s, off = Math.sin(g.t * 3.1 + k * 1.7 + x * 0.01) * 4.5 * s;
        ctx.fillStyle = k % 2 ? hull : trim;
        ctx.beginPath(); ctx.ellipse(x + off, ry, Math.max(3, rw), 3.4 * s, 0, 0, 7); ctx.fill();
      }
      ctx.restore();
      ctx.save(); ctx.translate(x, y + heave * 7 * s); ctx.rotate(rock); ctx.scale(s, s * (1 + pitch * 0.35));
      // waterline foam hugging hull sides
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const yy = -96 + i * 27, xx = dir * (17 + i * 3.1) + Math.sin(g.t * 4 + i * 1.9 + dir) * 1.8; i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke();
      }
      // ---- paddles (behind hull for far side rows drawn first) with full stroke phases
      const drawPaddle = (i: number, dir: number) => {
        const base = strokes ? (dir < 0 ? strokes.l : strokes.r) : ph;
        const st = stroke(base + i * 0.014); // slight phase stagger down the boat, still in unison
        const oy = rowY(i), handX = dir * (rowW(i) + 6), handY = oy - 4 + st.lean * 14;
        const bladeX = dir * (rowW(i) + 38 + i * 3.2), bladeY = oy + st.sweep * 21 - st.lift * 13 + 12;
        // blade shadow / entry ring on water
        ctx.fillStyle = `rgba(8,20,50,${0.16 + st.sub * 0.2})`;
        ctx.beginPath(); ctx.ellipse(bladeX, oy + st.sweep * 21 + 17, 12, 4, dir * 0.3, 0, 7); ctx.fill();
        if (st.p < 0.16) { // CATCH splash crown
          const a = 1 - st.p / 0.16;
          ctx.strokeStyle = `rgba(255,255,255,${0.85 * a})`; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
          for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(bladeX, bladeY + 4); ctx.quadraticCurveTo(bladeX + k * 6, bladeY - 9 * a, bladeX + k * 10, bladeY + 3); ctx.stroke(); }
          ctx.beginPath(); ctx.ellipse(bladeX, bladeY + 6, 13 * (1 - a * 0.4), 4.4, 0, 0, 7); ctx.stroke();
        }
        if (st.p >= 0.12 && st.p < 0.48) { // PULL vortex + white water trail behind blade
          const t = (st.p - 0.12) / 0.36;
          ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(bladeX - dir * 4, bladeY + 6, 6 + t * 9, g.t * 7 + i, g.t * 7 + i + 4.4); ctx.stroke();
          ctx.strokeStyle = 'rgba(230,246,255,.5)'; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.moveTo(bladeX, bladeY + 7); ctx.quadraticCurveTo(bladeX - dir * 8, bladeY - 8, bladeX - dir * 5, bladeY - 30 * t); ctx.stroke();
        }
        // shaft (tapered, wood grain) handle->blade
        const grad = ctx.createLinearGradient(handX, handY, bladeX, bladeY);
        grad.addColorStop(0, paddle); grad.addColorStop(1, '#5d3a17');
        ctx.strokeStyle = grad; ctx.lineCap = 'round'; ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(handX - dir * 7, handY - 7); ctx.lineTo(bladeX, bladeY); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,160,.55)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(handX - dir * 7, handY - 8.4); ctx.lineTo(bladeX, bladeY - 1.4); ctx.stroke();
        // leaf blade, feathered on recovery (flat), square on pull
        const feather = st.lift * 0.75;
        ctx.save(); ctx.translate(bladeX, bladeY); ctx.rotate(dir * (0.55 - st.sweep * 0.28) + feather * dir * 0.5);
        const bg = ctx.createLinearGradient(0, -13, 0, 15); bg.addColorStop(0, trim); bg.addColorStop(0.55, paddle); bg.addColorStop(1, '#4a2a0e');
        ctx.fillStyle = bg; ctx.beginPath();
        ctx.moveTo(0, -10); ctx.quadraticCurveTo(5.6, -3, 4.6, 5.5); ctx.quadraticCurveTo(3, 11, 0, 12.5);
        ctx.quadraticCurveTo(-3, 11, -4.6, 5.5); ctx.quadraticCurveTo(-5.6, -3, 0, -10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,226,150,.8)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 14); ctx.stroke();
        ctx.restore();
        if (st.p >= 0.45 && st.p < 0.78) { // EXIT dripping off blade tip
          const a = 1 - (st.p - 0.45) / 0.33;
          ctx.fillStyle = `rgba(215,240,255,${0.9 * a})`;
          for (let k = 0; k < 4; k++) { const dy = ((g.t * 130 + k * 9 + i * 5) % 22); ctx.beginPath(); ctx.ellipse(bladeX + (k - 1.5) * 3.4, bladeY + 13 + dy, 1.5, 2.6, 0, 0, 7); ctx.fill(); }
        }
        return st;
      };
      const sts: any[] = [];
      for (let i = 0; i < ROWS; i++) for (const dir of [-1, 1]) sts.push({ i, dir, st: drawPaddle(i, dir) });
      // ---- HULL: Myanmar long racing boat, long & narrow, raised bow/stern
      const hullPath = () => { ctx.beginPath();
        ctx.moveTo(0, -138);
        ctx.quadraticCurveTo(15, -104, 24, -52); ctx.quadraticCurveTo(31, -6, 32, 34);
        ctx.quadraticCurveTo(32, 58, 24, 74); ctx.quadraticCurveTo(12, 82, 0, 82);
        ctx.quadraticCurveTo(-12, 82, -24, 74); ctx.quadraticCurveTo(-32, 58, -32, 34);
        ctx.quadraticCurveTo(-31, -6, -24, -52); ctx.quadraticCurveTo(-15, -104, 0, -138); ctx.closePath(); };
      const hg = ctx.createLinearGradient(-34, 0, 34, 0);
      hg.addColorStop(0, '#2c1408'); hg.addColorStop(0.22, hull); hg.addColorStop(0.5, trim); hg.addColorStop(0.62, hull); hg.addColorStop(1, '#1d0d04');
      ctx.fillStyle = hg; hullPath(); ctx.fill();
      // plank bands + wood grain + caulk seams, clipped to hull
      ctx.save(); hullPath(); ctx.clip();
      for (let b = 0; b < 7; b++) {
        const yy = -104 + b * 27;
        ctx.fillStyle = b % 2 ? 'rgba(255,205,130,.13)' : 'rgba(0,0,0,.16)';
        ctx.fillRect(-36, yy, 72, 13);
        ctx.strokeStyle = 'rgba(30,16,4,.65)'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(-36, yy + 13); ctx.quadraticCurveTo(0, yy + 19, 36, yy + 13); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,220,165,.28)'; ctx.lineWidth = 1;
        for (let k = 0; k < 4; k++) { const gy = yy + 3 + k * 3.1; ctx.beginPath(); ctx.moveTo(-30, gy); ctx.bezierCurveTo(-12, gy + Math.sin(k * 2.3 + b) * 2, 12, gy - Math.sin(k * 1.7 + b) * 2, 30, gy); ctx.stroke(); }
      }
      // painted gold wave motif along the strake
      ctx.strokeStyle = 'rgba(255,215,90,.85)'; ctx.lineWidth = 2.4;
      for (const dir of [-1, 1]) { ctx.beginPath();
        for (let i2 = 0; i2 <= 8; i2++) { const yy = -84 + i2 * 19, xx = dir * (21 + i2 * 1.15) + Math.sin(i2 * 1.9) * 2.2; i2 ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke(); }
      // rivets / pegs
      ctx.fillStyle = 'rgba(20,10,2,.7)';
      for (let i2 = 0; i2 < 9; i2++) for (const dir of [-1, 1]) { ctx.beginPath(); ctx.arc(dir * (20 + i2 * 1.2), -92 + i2 * 20, 1.5, 0, 7); ctx.fill(); }
      ctx.restore();
      // interior: dark floor boards + thwart seats
      ctx.fillStyle = '#3d2410'; ctx.beginPath();
      ctx.moveTo(0, -116); ctx.quadraticCurveTo(14, -74, 20, -18); ctx.quadraticCurveTo(23, 30, 18, 64);
      ctx.lineTo(-18, 64); ctx.quadraticCurveTo(-23, 30, -20, -18); ctx.quadraticCurveTo(-14, -74, 0, -116); ctx.fill();
      ctx.strokeStyle = 'rgba(210,160,95,.35)'; ctx.lineWidth = 1.2;
      for (const fx of [-12, -6, 0, 6, 12]) { ctx.beginPath(); ctx.moveTo(fx * 0.3, -104); ctx.quadraticCurveTo(fx, -10, fx * 1.25, 60); ctx.stroke(); }
      for (let i = 0; i < ROWS; i++) {
        const yy = rowY(i) + 11, ww = 19 + i * 1.1;
        const sg2 = ctx.createLinearGradient(-ww, yy, ww, yy); sg2.addColorStop(0, '#6d4520'); sg2.addColorStop(0.5, '#a5763f'); sg2.addColorStop(1, '#54340f');
        ctx.fillStyle = sg2; ctx.fillRect(-ww, yy, ww * 2, 6.5);
        ctx.fillStyle = 'rgba(255,226,150,.5)'; ctx.fillRect(-ww, yy, ww * 2, 1.6);
      }
      // gunwale rails (both sides) with gold cap + warm rim light
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = '#4a2a0e'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(dir * 3, -132); ctx.quadraticCurveTo(dir * 20, -88, dir * 28, -34); ctx.quadraticCurveTo(dir * 33, 18, dir * 29, 62); ctx.quadraticCurveTo(dir * 26, 74, dir * 14, 79); ctx.stroke();
        ctx.strokeStyle = trim; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(dir * 3, -134); ctx.quadraticCurveTo(dir * 20, -90, dir * 28, -36); ctx.quadraticCurveTo(dir * 33, 16, dir * 29, 60); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,214,140,.9)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(dir * 4.5, -133); ctx.quadraticCurveTo(dir * 21, -90, dir * 29, -37); ctx.stroke();
      }
      // ---- raised bow: carved dragon head (လှေဦး နဂါးခေါင်း)
      ctx.save(); ctx.translate(0, -128);
      const dg = ctx.createLinearGradient(-12, 0, 12, 0); dg.addColorStop(0, hull); dg.addColorStop(0.5, trim); dg.addColorStop(1, '#2c1408');
      ctx.fillStyle = dg; ctx.beginPath(); // neck rising from bow
      ctx.moveTo(-8, 16); ctx.quadraticCurveTo(-10, -8, -5, -22); ctx.lineTo(5, -22); ctx.quadraticCurveTo(10, -8, 8, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c0392b'; // mane fins down the neck
      for (let i2 = 0; i2 < 4; i2++) { ctx.beginPath(); ctx.moveTo(0, -20 + i2 * 9); ctx.lineTo(-11 + i2, -12 + i2 * 9); ctx.lineTo(0, -7 + i2 * 9); ctx.lineTo(11 - i2, -12 + i2 * 9); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(0, -30, 8.6, 11, 0, 0, 7); ctx.fill(); // skull
      ctx.beginPath(); ctx.ellipse(0, -40, 7, 8.5, 0, 0, 7); ctx.fill(); // snout
      ctx.fillStyle = '#8e2f22'; ctx.beginPath(); ctx.ellipse(0, -34.5, 5.6, 3.6, 0, 0, 7); ctx.fill(); // open mouth
      ctx.fillStyle = '#fff8e6'; // teeth + fangs
      for (const tx of [-4, -1.4, 1.4, 4]) { ctx.beginPath(); ctx.moveTo(tx - 1.1, -36.5); ctx.lineTo(tx, -32.8); ctx.lineTo(tx + 1.1, -36.5); ctx.fill(); }
      ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; // horns sweeping back
      for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(dir * 6, -40); ctx.quadraticCurveTo(dir * 15, -44, dir * 16, -32); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dir * 6, -40); ctx.quadraticCurveTo(dir * 12, -50, dir * 9, -55); ctx.stroke(); }
      ctx.fillStyle = '#ffd75a'; ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-4.5, -41); ctx.lineTo(4.5, -41); ctx.fill(); // crest jewel spike
      for (const dir of [-1, 1]) { // eyes with brow ridge
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(dir * 4.6, -33, 2.5, 0, 7); ctx.fill();
        ctx.fillStyle = '#14102a'; ctx.beginPath(); ctx.arc(dir * 4.6, -33.6, 1.3, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(dir * 4.8, -34.4, 0.7, 0, 7); ctx.fill();
        ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(dir * 5.4, -35, 4.6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
        ctx.strokeStyle = 'rgba(245,230,200,.95)'; ctx.lineWidth = 1.7; // whiskers
        ctx.beginPath(); ctx.moveTo(dir * 5, -38); ctx.quadraticCurveTo(dir * 17, -40 + Math.sin(g.t * 3 + dir) * 2, dir * 21, -31 + Math.sin(g.t * 3.4) * 2.5); ctx.stroke();
        ctx.fillStyle = '#2c1408'; ctx.beginPath(); ctx.arc(dir * 2.6, -44.5, 1.4, 0, 7); ctx.fill(); // nostrils
      }
      ctx.restore();
      // ---- raised stern tail carving (လှေပဲ့ အမြီး)
      ctx.save(); ctx.translate(0, 74);
      ctx.fillStyle = dg; ctx.beginPath();
      ctx.moveTo(-7, 6); ctx.quadraticCurveTo(-6, -16, 0, -30); ctx.quadraticCurveTo(6, -16, 7, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c0392b';
      for (let i2 = 0; i2 < 3; i2++) { ctx.beginPath(); ctx.moveTo(0, -28 + i2 * 10); ctx.lineTo(-9 + i2 * 1.5, -18 + i2 * 10); ctx.lineTo(0, -14 + i2 * 10); ctx.lineTo(9 - i2 * 1.5, -18 + i2 * 10); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#ffd75a'; ctx.beginPath(); ctx.arc(0, -31, 3.2, 0, 7); ctx.fill();
      ctx.restore();
      // ---- rowers: VOLUMETRIC 3D-look people (rounded forms, soft shading, rim light,
      // cast shadows, depth occlusion bow->stern, clothing folds) — rendered 2.5D, not rigged 3D
      for (const { i, dir, st } of sts) {
        const ry = rowY(i), rw = rowW(i), depthShade = (ROWS - 1 - i) * 0.055; // far rows hazier/darker
        // cast shadow of rower onto seat/floor (offset away from sun, right side)
        ctx.fillStyle = 'rgba(10,6,20,.38)';
        ctx.beginPath(); ctx.ellipse(dir * rw + 4, ry + 13, 12.5, 4.6, 0.25, 0, 7); ctx.fill();
        ctx.save(); ctx.translate(dir * rw, ry);
        const squash = 1 + st.sub * 0.06 - st.lift * 0.04;
        ctx.rotate(st.lean * 0.55); ctx.scale(2 - squash > 1.08 ? 1.08 : 2 - squash, squash);
        // seated legs: thighs in longyi either side, knees up, feet braced
        for (const ld of [-1, 1]) {
          const lg = ctx.createLinearGradient(ld * 2, 6, ld * 13, 15);
          lg.addColorStop(0, trim); lg.addColorStop(0.55, shirt); lg.addColorStop(1, '#00000066');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(ld * 7.5, 11.5, 6.4, 4.6, ld * 0.5, 0, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(ld * 7.5, 11.5, 4.6, 0.3, 2.6); ctx.stroke(); // longyi fold
          ctx.fillStyle = '#b97a4e'; ctx.beginPath(); ctx.ellipse(ld * 12.5, 15.5, 3.4, 2, ld * 0.4, 0, 7); ctx.fill(); // foot
        }
        // arms: thick tapered forms, dark underside + skin + top highlight, elbows bent to shaft
        const hx = dir * (14 + st.reach * 5), hy = -6 + st.lean * 16;
        const arm = (sx: number, sy: number, ex: number, ey: number, tx: number, ty: number, wdt: number) => {
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#8a5527'; ctx.lineWidth = wdt + 1.6;
          ctx.beginPath(); ctx.moveTo(sx, sy + 1.2); ctx.quadraticCurveTo(ex, ey + 1.2, tx, ty + 1.2); ctx.stroke();
          ctx.strokeStyle = '#c98a5a'; ctx.lineWidth = wdt;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, tx, ty); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,214,160,.75)'; ctx.lineWidth = wdt * 0.38;
          ctx.beginPath(); ctx.moveTo(sx, sy - wdt * 0.28); ctx.quadraticCurveTo(ex, ey - wdt * 0.28, tx, ty - wdt * 0.28); ctx.stroke();
          // sleeve cuff at shoulder
          ctx.strokeStyle = shirt; ctx.lineWidth = wdt + 2.2;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (ex - sx) * 0.34, sy + (ey - sy) * 0.34); ctx.stroke();
        };
        arm(dir * 5, -5, dir * 12, 3 + st.lift * 3, hx, hy, 5.6);       // near arm
        arm(-dir * 5, -5, dir * 5, 6, hx - dir * 4.5, hy + 5.5, 5);    // far arm across body
        ctx.fillStyle = '#d99a68'; ctx.beginPath(); ctx.arc(hx, hy, 3.4, 0, 7); ctx.arc(hx - dir * 4.5, hy + 5.5, 3.1, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,230,190,.8)'; ctx.beginPath(); ctx.arc(hx - 1, hy - 1.2, 1.3, 0, 7); ctx.fill();
        // torso: rounded volumetric form, radial light from upper-right sun
        const tg = ctx.createRadialGradient(4.5, -6, 2, 0, 2, 15);
        tg.addColorStop(0, '#ffffff88'); tg.addColorStop(0.32, shirt); tg.addColorStop(0.78, shirt); tg.addColorStop(1, '#00000077');
        ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(0, 2, 10, 12.6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(0, 2, 10, 12.6, 0, 0, 7); ctx.fill();
        // shoulder caps (deltoids) + clothing folds
        for (const sd of [-1, 1]) {
          const shg = ctx.createRadialGradient(sd * 7 - 2, -8, 1, sd * 7, -5, 7);
          shg.addColorStop(0, '#ffffff77'); shg.addColorStop(0.5, shirt); shg.addColorStop(1, '#00000066');
          ctx.fillStyle = shg; ctx.beginPath(); ctx.ellipse(sd * 7.4, -4.6, 5, 5.6, sd * 0.4, 0, 7); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(0,0,0,.30)'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-2 + k * 2.4, 1 + k * 3.4, 6.4 - k, 0.5, 2.5); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(1.5, -2, 7.4, -0.4, 1.1); ctx.stroke();
        // waist sash with knot
        ctx.fillStyle = trim; ctx.fillRect(-9.4, 8.6, 18.8, 4);
        ctx.fillStyle = 'rgba(255,226,150,.65)'; ctx.fillRect(-9.4, 8.6, 18.8, 1.3);
        ctx.fillStyle = trim; ctx.beginPath(); ctx.ellipse(dir * 8.6, 10.6, 3, 2.4, dir * 0.5, 0, 7); ctx.fill();
        // neck + rounded head, radial skin shading, hair volume, ears
        ctx.fillStyle = '#a86a40'; ctx.fillRect(-3, -9.5, 6, 5);
        const hgr = ctx.createRadialGradient(2.6, -17, 1.5, 0, -13.5, 9.5);
        hgr.addColorStop(0, '#f0bc8a'); hgr.addColorStop(0.55, '#c98a5a'); hgr.addColorStop(1, '#7c4a24');
        ctx.fillStyle = hgr; ctx.beginPath(); ctx.arc(0, -13.5, 7.1, 0, 7); ctx.fill();
        const hairG = ctx.createRadialGradient(2.4, -19.5, 1.5, 0, -16, 9);
        hairG.addColorStop(0, '#5a3a1e'); hairG.addColorStop(0.55, '#241407'); hairG.addColorStop(1, '#0e0602');
        ctx.fillStyle = hairG; ctx.beginPath(); ctx.arc(0, -16.2, 6.7, Math.PI * 0.92, Math.PI * 2.08); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, -19.6, 4.6, 2.6, 0, Math.PI, 0); ctx.fill(); // hair volume top
        ctx.fillStyle = trim; ctx.fillRect(-7.1, -17.8, 14.2, 3.4); // headband
        ctx.fillStyle = 'rgba(255,226,150,.7)'; ctx.fillRect(-7.1, -17.8, 14.2, 1.1);
        ctx.strokeStyle = trim; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        const fl = Math.sin(g.t * 6 + i * 1.4 + dir) * 2.4 + g.wind * 4;
        ctx.beginPath(); ctx.moveTo(-dir * 6, -16); ctx.quadraticCurveTo(-dir * 11.5, -9 + fl, -dir * 9, -1 + fl); ctx.stroke();
        ctx.fillStyle = '#d99a68'; ctx.beginPath(); ctx.arc(dir * 6.9, -12.6, 2.4, 0, 7); ctx.arc(-dir * 6.9, -12.6, 2.2, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,150,130,.45)'; ctx.beginPath(); ctx.arc(dir * 5.2, -10, 2.4, 0, 7); ctx.fill();
        if (isPlayer && danceBig) { // rowers grin / laugh at the leader's dance
          ctx.strokeStyle = '#5d2c12'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(dir * 4.6, -11.2, 2.7, dir > 0 ? 0.25 : Math.PI - 1.15, dir > 0 ? 1.35 : Math.PI - 0.1); ctx.stroke();
          ctx.fillStyle = 'rgba(255,120,110,.65)'; ctx.beginPath(); ctx.arc(dir * 5.6, -9.4, 2.6, 0, 7); ctx.fill();
        }
        // warm rim light down sun side of head+torso
        ctx.strokeStyle = 'rgba(255,210,140,.95)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, -13.5, 7.1, -1.15, 0.35); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 2, 10, -1.05, 0.45); ctx.stroke();
        if (depthShade > 0) { ctx.fillStyle = `rgba(40,30,80,${depthShade})`; ctx.beginPath(); ctx.ellipse(0, -2, 12.5, 19, 0, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      // ---- drummer on raised bow platform + laced drum
      const beatA = Math.sin(ph * Math.PI * 2) * (g.fx.drum > 0 && isPlayer ? 1.25 : 0.7);
      ctx.fillStyle = '#6d4520'; ctx.fillRect(-15, -84, 30, 7);
      ctx.fillStyle = '#a5763f'; ctx.fillRect(-15, -84, 30, 2);
      ctx.strokeStyle = '#4a2a0e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-12, -77); ctx.lineTo(-12, -68); ctx.moveTo(12, -77); ctx.lineTo(12, -68); ctx.stroke();
      ctx.fillStyle = 'rgba(10,6,20,.4)'; ctx.beginPath(); ctx.ellipse(3, -82, 15, 5, 0.2, 0, 7); ctx.fill(); // cast shadow on platform (stays grounded = balance)
      // --- funny dance transform: hip sway + small jumps + counter-lean, feet stay near platform
      const hipSway = Math.sin(danceT) * 3.4 * danceAmp;
      const jump = -Math.abs(Math.sin(danceT * 0.5)) * (danceBig ? 7.5 : 3.2) * (isPlayer ? 1 : 0.5);
      const squashD = 1 - Math.max(0, Math.sin(danceT)) * 0.045 * danceAmp;
      ctx.save(); ctx.translate(hipSway, -84 + jump); ctx.rotate(Math.sin(danceT) * 0.085 * danceAmp); ctx.scale(2 - squashD > 1.05 ? 1.05 : 2 - squashD, squashD); ctx.translate(0, 84);
      for (const ld of [-1, 1]) { const lg2 = ctx.createLinearGradient(ld * 2, -88, ld * 13, -80);
        lg2.addColorStop(0, '#a569bd'); lg2.addColorStop(1, '#4a235a'); ctx.fillStyle = lg2;
        ctx.beginPath(); ctx.ellipse(ld * 8, -84.5, 7.4, 4.4, ld * 0.45, 0, 7); ctx.fill(); } // crossed legs
      const dtg = ctx.createRadialGradient(4.5, -104, 2, 0, -96, 16);
      dtg.addColorStop(0, '#ffffff88'); dtg.addColorStop(0.35, '#8e44ad'); dtg.addColorStop(1, '#2e1042');
      ctx.fillStyle = '#8e44ad'; ctx.beginPath(); ctx.ellipse(0, -96, 10.2, 12.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = dtg; ctx.beginPath(); ctx.ellipse(0, -96, 10.2, 12.8, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-2 + k * 2.4, -96 + k * 3.4, 7 - k, 0.5, 2.5); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,208,135,.9)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -96, 10.2, -1.05, 0.45); ctx.stroke();
      const dhg = ctx.createRadialGradient(3, -109, 1.5, 0, -105, 10);
      dhg.addColorStop(0, '#f0bc8a'); dhg.addColorStop(0.55, '#c98a5a'); dhg.addColorStop(1, '#7c4a24');
      ctx.fillStyle = dhg; ctx.beginPath(); ctx.arc(0, -105, 8.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#d99a68'; ctx.beginPath(); ctx.arc(-8, -104, 2.5, 0, 7); ctx.arc(8, -104, 2.5, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,210,140,.95)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, -105, 8.2, -1.15, 0.35); ctx.stroke();
      ctx.fillStyle = '#1e0f04'; ctx.beginPath(); ctx.arc(0, -108.4, 6.7, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f1c40f'; ctx.fillRect(-6.7, -109.5, 13.4, 2.8);
      // funny faces cycle: grin -> wink+tongue -> wide shout -> raised-brow laugh
      const faceMode = Math.floor(g.t / 1.15) % 4;
      const blink = (g.t % 3.4) > 3.28;
      ctx.strokeStyle = '#1e0f04'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      const browY = faceMode === 3 ? -108.6 : -107.4;
      ctx.beginPath(); ctx.moveTo(-4.8, browY); ctx.quadraticCurveTo(-3, browY - 1.6, -1.2, browY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(1.2, browY); ctx.quadraticCurveTo(3, browY - 1.6, 4.8, browY); ctx.stroke();
      ctx.fillStyle = '#1e0f04';
      if (blink || faceMode === 3) { // happy closed-arc eyes when laughing
        ctx.beginPath(); ctx.arc(-3, -103.6, 1.9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        ctx.beginPath(); ctx.arc(3, -103.6, 1.9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      } else if (faceMode === 1) { // wink
        ctx.beginPath(); ctx.moveTo(-4.7, -104); ctx.quadraticCurveTo(-3, -102.8, -1.3, -104); ctx.stroke();
        ctx.beginPath(); ctx.arc(3, -104, 1.6, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3.5, -104.6, 0.55, 0, 7); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(-3, -104, faceMode === 2 ? 1.9 : 1.5, 0, 7); ctx.arc(3, -104, faceMode === 2 ? 1.9 : 1.5, 0, 7); ctx.fill();
             ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-2.5, -104.6, 0.55, 0, 7); ctx.arc(3.5, -104.6, 0.55, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,140,120,.65)'; ctx.beginPath(); ctx.arc(-5.4, -100.6, 2.4, 0, 7); ctx.arc(5.4, -100.6, 2.4, 0, 7); ctx.fill();
      if (faceMode === 1) { // tongue-out grin
        ctx.strokeStyle = '#7a2e1d'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, -101.4, 3.4, 0.15, Math.PI - 0.15); ctx.stroke();
        ctx.fillStyle = '#e56b7a'; ctx.beginPath(); ctx.ellipse(1.4, -98.2, 1.7, 2.4, 0.25, 0, 7); ctx.fill();
      } else if (faceMode === 2) { // big shout O mouth
        ctx.fillStyle = '#7a2e1d'; ctx.beginPath(); ctx.ellipse(0, -99.8, 2.9, 3.6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#e56b7a'; ctx.beginPath(); ctx.ellipse(0, -97.8, 1.8, 1.3, 0, 0, 7); ctx.fill();
      } else { // wide toothy grin
        ctx.fillStyle = '#7a2e1d'; ctx.beginPath(); ctx.ellipse(0, -100.4, 3.6, 2.5, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#fff8e6'; ctx.fillRect(-3.1, -100.4, 6.2, 1.7);
        ctx.strokeStyle = 'rgba(122,46,29,.7)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(-1, -100.4); ctx.lineTo(-1, -98.8); ctx.moveTo(1, -100.4); ctx.lineTo(1, -98.8); ctx.stroke();
      }
      ctx.restore();
      // drum barrel with rope lacing (drum stays planted while leader dances around it)
      const drg = ctx.createLinearGradient(-14, 0, 14, 0); drg.addColorStop(0, '#5d3410'); drg.addColorStop(0.5, '#a5632a'); drg.addColorStop(1, '#3d2008');
      ctx.fillStyle = drg; ctx.beginPath(); ctx.ellipse(0, -74, 14, 8.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f5e6c8'; ctx.beginPath(); ctx.ellipse(0, -79, 14, 6.4, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(122,74,33,.85)'; ctx.lineWidth = 1.5;
      for (let i2 = -3; i2 <= 3; i2++) { ctx.beginPath(); ctx.moveTo(i2 * 4, -84); ctx.lineTo(i2 * 4 + 3, -69); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i2 * 4 + 3, -84); ctx.lineTo(i2 * 4, -69); ctx.stroke(); }
      // dance arms: alternate drum-hit <-> big air wave; both-up cheer on big dance, then double hit
      const waveSide = Math.sin(danceT * 0.5) > 0 ? 1 : -1;
      const bothUp = danceBig && Math.sin(danceT * 0.5) > 0.72;
      const armDance = (dir: number) => {
        const sx = hipSway + dir * 8, sy = -94 + jump;
        const waving = bothUp || dir === waveSide;
        const hit = Math.max(0, dir < 0 ? beatA : -beatA);
        const hx2 = waving ? hipSway + dir * (19 + Math.sin(danceT * 2 + dir) * 4.5) : dir * 13;
        const hy2 = waving ? -112 + jump + Math.cos(danceT * 2 + dir) * 4 : -82 - hit * 11;
        const ex = (sx + hx2) / 2 + dir * 4, ey = (sy + hy2) / 2 + (waving ? -3 : 4);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#8a5527'; ctx.lineWidth = 6.4;
        ctx.beginPath(); ctx.moveTo(sx, sy + 1.2); ctx.quadraticCurveTo(ex, ey + 1.2, hx2, hy2 + 1.2); ctx.stroke();
        ctx.strokeStyle = '#c98a5a'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(ex, ey, hx2, hy2); ctx.stroke();
        ctx.strokeStyle = '#8e44ad'; ctx.lineWidth = 7; // sleeve
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + (ex - sx) * 0.4, sy + (ey - sy) * 0.4); ctx.stroke();
        // drumstick in hand
        ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(hx2, hy2); ctx.lineTo(hx2 + dir * 3, hy2 - 9); ctx.stroke();
        ctx.fillStyle = '#f5e6c8'; ctx.beginPath(); ctx.arc(hx2 + dir * 3, hy2 - 10, 2.9, 0, 7); ctx.fill();
        ctx.fillStyle = '#d99a68'; ctx.beginPath(); ctx.arc(hx2, hy2, 3.4, 0, 7); ctx.fill();
        if (!waving && hit > 0.82) { // drum-hit impact starburst
          ctx.strokeStyle = 'rgba(255,215,90,.95)'; ctx.lineWidth = 2;
          for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + g.t * 3; ctx.beginPath(); ctx.moveTo(dir * 13 + Math.cos(a) * 4, -80 + Math.sin(a) * 3); ctx.lineTo(dir * 13 + Math.cos(a) * 9, -80 + Math.sin(a) * 6.5); ctx.stroke(); }
        }
      };
      armDance(-1); armDance(1);
      // musical notes floating from drum when dancing big
      if (danceBig) { ctx.fillStyle = 'rgba(255,215,90,.95)'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
        for (let k = 0; k < 3; k++) { const np = (g.t * 0.55 + k / 3) % 1;
          ctx.globalAlpha = 1 - np; ctx.fillText(k % 2 ? '♪' : '♫', Math.sin((g.t + k * 2.1) * 2.4) * 20, -92 - np * 42); }
        ctx.globalAlpha = 1; }
      // shout bubble: Burmese encouragement (player boat, racing)
      if (isPlayer && (g.phase === 'race' || g.phase === 'count')) {
        const phrases = ['လှော်ကြ! လှော်ကြ!', 'အားထည့်ဟေ့!', 'မလျှော့နဲ့နော်!', 'ဟေး! ဟေး! ဟေး!', 'ပန်းတိုင် နီးပြီ!', 'စည်းချက်ညီညီ!'];
        const txt = perfectFresh ? 'PERFECT! မိုက်တယ်!' : g.combo >= 5 ? `Combo ×${g.combo} မပြတ်စေနဲ့!` : phrases[Math.floor(g.t / 2.3) % phrases.length];
        const pop = 1 + Math.max(0, Math.sin(g.t * 5.2)) * 0.05;
        ctx.save(); ctx.translate(hipSway, -140 + jump); ctx.rotate(Math.sin(danceT) * 0.05); ctx.scale(pop, pop);
        ctx.font = 'bold 12.5px system-ui';
        const tw = ctx.measureText(txt).width + 18;
        ctx.fillStyle = 'rgba(255,251,238,.96)'; ctx.strokeStyle = '#b7950b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-tw / 2, -15, tw, 27, 13); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-5, 11); ctx.lineTo(0, 21); ctx.lineTo(7, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#5d3410'; ctx.textAlign = 'center'; ctx.fillText(txt, 0, 3.5);
        ctx.restore();
      }
      // stern flag pole + pennant fluttering with wind
      ctx.strokeStyle = '#4a2a0e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 66); ctx.lineTo(0, 22); ctx.stroke();
      ctx.fillStyle = '#ffd75a'; ctx.beginPath(); ctx.arc(0, 20, 3, 0, 7); ctx.fill();
      const wdir = g.wind >= 0 ? 1 : -1, wamp = 2 + Math.abs(g.wind) * 7;
      const wav = Math.sin(g.t * (5 + Math.abs(g.wind) * 6) + x) * wamp;
      const fg2 = ctx.createLinearGradient(0, 22, wdir * 34, 40); fg2.addColorStop(0, trim); fg2.addColorStop(1, hull);
      ctx.fillStyle = fg2; ctx.beginPath();
      ctx.moveTo(0, 22); ctx.quadraticCurveTo(wdir * 17, 26 + wav, wdir * (30 + Math.abs(g.wind) * 12), 33 + wav);
      ctx.quadraticCurveTo(wdir * 15, 38 + wav, 0, 42); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,226,150,.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, 22); ctx.quadraticCurveTo(wdir * 17, 26 + wav, wdir * (30 + Math.abs(g.wind) * 12), 33 + wav); ctx.stroke();
      if (isPlayer) { ctx.fillStyle = 'rgba(255,215,90,.95)'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('▼', 0, -192); }
      ctx.restore();
      if (isPlayer && g.fx.shield > 0) {
        ctx.save(); ctx.translate(x, y - 40 * s); ctx.strokeStyle = 'rgba(175,122,197,.85)'; ctx.lineWidth = 3;
        ctx.setLineDash([10, 7]); ctx.lineDashOffset = -g.t * 40;
        ctx.beginPath(); ctx.ellipse(0, 0, 118 * s, 172 * s, 0, 0, 7); ctx.stroke(); ctx.restore();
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
      [g.roll, g.rollV] = spring(g.roll, g.rollV, tRoll - g.laneV * 0.12, 20, 4.4); // lean into steer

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
        // lateral: drag-steer (smooth lane shift) + wind drift, water resistance
        g.laneV += ((g.steer || 0) * 1.05 - g.laneV) * Math.min(1, dt * 5.5);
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
            const oy = -66 + i * 29, spread = 26 + i * 5;
            for (let k = 0; k < 6; k++) g.parts.push({
              x: g.px + dir * (spread + 52) * g.ps, y: g.py + (oy + 26) * g.ps,
              vx: dir * (50 + Math.random() * 150) + g.wind * 30, vy: -110 - Math.random() * 190 - g.speed * 6,
              life: 0.65 + Math.random() * 0.35, r: 2 + Math.random() * 2.8, c: '#eaf6ff',
            });
          }
          // spray reaches the low camera: droplets land on the lens
          if (g.speed > 5) for (let k = 0; k < 4; k++) g.lens.push({ x: 0.12 + Math.random() * 0.76, y: 0.45 + Math.random() * 0.5, r: 3 + Math.random() * 9, life: 1.6 + Math.random() * 1.6, vy: 0.012 + Math.random() * 0.05 });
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
      g.lens = (g.lens || []).filter((d: any) => (d.life -= dt) > 0);
      for (const d of g.lens) { d.y += d.vy * dt * (d.r / 7); d.x += g.wind * 0.008 * dt; }
      for (const p of g.parts) { p.vy += 540 * dt; p.vx *= Math.pow(0.25, dt); p.vx += g.wind * 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      g.rings = g.rings.filter((r: any) => (r.life -= dt) > 0);
      for (const r of g.rings) r.r += r.vr * dt;
      g.wake = g.wake.filter((w: any) => (w.life -= dt) > 0);
      for (const w of g.wake) { w.r += 46 * dt; w.y += (26 + g.speed * 7) * dt; w.x += w.vx * dt; }
      const pos = 1 + g.rivals.filter((r: any) => r.d > g.dist).length;
      const fxTxt = [g.fx.wind > 0 ? `💨${g.fx.wind.toFixed(0)}s` : '', g.fx.shield > 0 ? `🛡️${g.fx.shield.toFixed(0)}s` : '', g.fx.drum > 0 ? `🥁${g.fx.drum.toFixed(0)}s` : ''].filter(Boolean).join(' ');
      setHud({ phase: g.phase, count: Math.max(0, g.count), dist: g.dist, speed: g.speed, combo: g.combo, stamina: g.stamina, pos, judge: g.t - g.judgeAt < 0.85 ? g.judge : '', judgeAt: g.judgeAt, coins: g.earned || 0, result: g.result, time: g.time, wind: g.wind, current: g.current, inv: { ...g.inv }, fx: fxTxt });

      // ---------- scene ----------
      const horizon = H * 0.165, cx = W / 2; // CLOSE over-stern camera, low at water level, looking forward
      const shakeX = g.shake > 0 ? Math.sin(g.t * 55) * 5 * g.shake : 0;
      // cinematic camera: dolly-in on combo/surge/finish, pan lags behind lane
      const zoomTarget = g.phase === 'finish' ? 1.16 : 1 + Math.min(0.07, g.combo * 0.006) + g.surge * 0.035;
      g.camZoom += (zoomTarget - g.camZoom) * Math.min(1, dt * 2.4);
      g.camX += ((g.lane * -W * 0.045) - g.camX) * Math.min(1, dt * 1.8);
      ctx.save();
      ctx.translate(cx + shakeX + g.camX, H * 0.82); ctx.scale(g.camZoom, g.camZoom); ctx.translate(-cx, -H * 0.82);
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
      ctx.fillStyle = 'rgba(214,150,170,.35)'; ctx.beginPath(); ctx.moveTo(0, horizon); // haze-softened far ridge (atmospheric depth)
      for (let i = 0; i <= 10; i++) ctx.lineTo((W / 10) * i, horizon - 12 - Math.abs(Math.sin(i * 1.9 + 2)) * 34);
      ctx.lineTo(W, horizon); ctx.fill();
      ctx.fillStyle = '#5d2f52'; ctx.fillRect(0, horizon - 8, W, 14);
      // distant tree line silhouette + mist band on the water
      ctx.fillStyle = 'rgba(46,74,52,.85)';
      for (let i = 0; i < 42; i++) { const tx = (i / 42) * W + Math.sin(i * 7.7) * 8, th = 9 + Math.abs(Math.sin(i * 3.1)) * 15;
        ctx.beginPath(); ctx.ellipse(tx, horizon - 6, 13, th, 0, Math.PI, 0); ctx.fill(); }
      const mist = ctx.createLinearGradient(0, horizon - 16, 0, horizon + 44);
      mist.addColorStop(0, 'rgba(255,214,170,0)'); mist.addColorStop(0.5, 'rgba(255,214,170,.34)'); mist.addColorStop(1, 'rgba(255,214,170,0)');
      ctx.fillStyle = mist; ctx.fillRect(0, horizon - 16, W, 60);
      gr = ctx.createLinearGradient(0, horizon, 0, H);
      gr.addColorStop(0, '#e09a68'); gr.addColorStop(0.16, '#8a6a80'); gr.addColorStop(0.45, '#33507e'); gr.addColorStop(1, '#17305c');
      ctx.fillStyle = gr; ctx.fillRect(-10, horizon, W + 20, H - horizon);
      const depthG = ctx.createLinearGradient(0, 0, W, 0);
      depthG.addColorStop(0, 'rgba(196,154,96,.30)'); depthG.addColorStop(0.22, 'rgba(20,50,90,.12)');
      depthG.addColorStop(0.5, 'rgba(8,26,64,.34)'); depthG.addColorStop(0.78, 'rgba(20,50,90,.12)'); depthG.addColorStop(1, 'rgba(196,154,96,.30)');
      ctx.fillStyle = depthG; ctx.fillRect(-10, horizon, W + 20, H - horizon);
      ctx.fillStyle = 'rgba(255,205,110,.22)';
      for (let i = 0; i < 26; i++) { const yy = horizon + 8 + i * ((H - horizon) / 26); const ww = 10 + i * 2.6 + Math.sin(g.t * 3 + i * 2) * 8; ctx.fillRect(sunX - ww / 2 + Math.sin(g.t * 2 + i) * 5, yy, ww, 3.2); }
      const scrollZ = (g.scroll % 30) / 30;
      // bank reflections: dark green-brown vertical smears under both banks
      for (const side of [-1, 1]) for (let i = 0; i < 30; i++) {
        const zz = i / 30, yy = horizon + Math.pow(zz, 1.88) * (H - horizon);
        const ex = cx + side * (W * 0.04 + Math.pow(zz, 1.22) * W * 0.82);
        ctx.fillStyle = `rgba(34,64,40,${0.10 + zz * 0.22})`;
        ctx.fillRect(side < 0 ? ex - W * 0.10 * zz : ex, yy, W * 0.10 * zz + 4, 3 + zz * 9);
        ctx.fillStyle = `rgba(255,190,120,${0.05 + zz * 0.10})`;
        ctx.fillRect(ex - side * 6, yy + 2, 5 + zz * 14, 2.4);
      }
      // TREE SHADOWS cast onto the river: sun low at right -> shadows stretch left/down-left,
      // dappled (broken canopy holes), scrolling with flow and wobbling on ripples
      for (const side of [-1, 1]) for (let i = 0; i < 15; i++) {
        const zz = ((i / 15) + scrollZ * 0.55) % 1;
        const yy = horizon + Math.pow(zz, 1.88) * (H - horizon);
        const edgeX2 = cx + side * (W * 0.04 + Math.pow(zz, 1.22) * W * 0.82);
        const reach = (side > 0 ? 0.34 : 0.20) * W * zz; // right-bank trees cast further (sun behind them)
        const shX = edgeX2 - reach * 0.55 + Math.sin(g.t * 1.7 + i * 2.3) * 5 * zz;
        const shY = yy + reach * 0.16;
        for (let k = 0; k < 7; k++) {
          const dx = (Math.sin(i * 12.9 + k * 4.7) * 0.5) * reach, dy = (Math.cos(i * 7.3 + k * 3.1) * 0.5) * reach * 0.34;
          const rr = (7 + ((i * 7 + k * 13) % 10)) * (0.25 + zz * 1.15);
          const wob = Math.sin(g.t * 2.6 + i * 3 + k * 1.8) * 2.4 * zz;
          ctx.fillStyle = `rgba(16,38,52,${0.10 + zz * 0.20})`;
          ctx.beginPath(); ctx.ellipse(shX + dx + wob, shY + dy, rr * 1.7, rr * 0.52, -0.32, 0, 7); ctx.fill();
        }
        // bright dapple holes where sun breaks through canopy
        ctx.fillStyle = `rgba(255,214,140,${0.05 + zz * 0.13})`;
        for (let k = 0; k < 3; k++) { const dx = Math.sin(i * 9.1 + k * 5.3) * reach * 0.4;
          ctx.beginPath(); ctx.ellipse(shX + dx, shY + Math.cos(i * 5.7 + k * 2.9) * reach * 0.14, 9 * zz + 2, 3 * zz + 1, -0.3, 0, 7); ctx.fill(); }
      }
      // river flow: current chevrons + expanding ripple rings drifting toward camera
      ctx.strokeStyle = 'rgba(220,242,255,.34)'; ctx.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const zz = ((i / 26) + scrollZ * 1.45) % 1;
        const yy = horizon + Math.pow(zz, 1.88) * (H - horizon);
        const xx = cx + Math.sin(i * 12.9) * (W * 0.04 + Math.pow(zz, 1.22) * W * 0.62);
        const ww = 6 + zz * 30;
        ctx.lineWidth = Math.max(1, 2.6 * zz);
        ctx.beginPath(); ctx.moveTo(xx - ww, yy); ctx.quadraticCurveTo(xx, yy + ww * 0.34, xx + ww, yy); ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const zz = ((i / 12) + scrollZ * 1.2) % 1;
        const yy = horizon + Math.pow(zz, 1.88) * (H - horizon);
        const xx = cx + Math.cos(i * 8.7) * (W * 0.05 + Math.pow(zz, 1.22) * W * 0.58);
        const ph2 = (g.t * 0.55 + i * 0.37) % 1, rr = (4 + ph2 * 30) * (0.3 + zz);
        ctx.strokeStyle = `rgba(255,255,255,${0.4 * (1 - ph2) * (0.3 + zz)})`; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(xx, yy, rr, rr * 0.3, 0, 0, 7); ctx.stroke();
      }
      // foam patches collecting along both edges
      for (const side of [-1, 1]) for (let i = 0; i < 18; i++) {
        const zz = ((i / 18) + scrollZ * 1.1) % 1;
        const yy = horizon + Math.pow(zz, 1.88) * (H - horizon);
        const ex = cx + side * (W * 0.04 + Math.pow(zz, 1.22) * W * 0.76) + Math.sin(g.t * 2.2 + i * 2.7) * 4 * zz;
        ctx.fillStyle = `rgba(255,255,255,${0.12 + zz * 0.3})`;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(ex + (k - 1.5) * 7 * zz, yy + Math.sin(k * 2.1 + i) * 3 * zz, (3 + k) * zz + 1.5, 1.8 * zz + 0.8, 0, 0, 7); ctx.fill(); }
      }
      const proj = (lane: number, z: number) => ({ x: cx + lane * (W * 0.04 + Math.pow(z, 1.22) * W * 0.80), y: horizon + Math.pow(z, 1.88) * (H - horizon), s: 0.09 + Math.pow(z, 1.58) * 2.08 }); // wide FOV: river vanishes ahead, banks rise up both sides
      // ELEVATED BANK: river sits BELOW the bank plateau — looking UP at the bank
      const bankH = (z: number) => 12 + Math.pow(z, 1.45) * H * 0.34;
      const waterEdge = (side: number, z: number) => proj(side * 1.02, z);
      const bankTop = (side: number, z: number) => { const q = proj(side * 1.14, z); return { x: q.x, y: q.y - bankH(z), s: q.s }; };
      const plateau = (side: number, lane: number, z: number) => { const q = proj(side * lane, z); return { x: q.x, y: q.y - bankH(z) - Math.max(0, lane - 1.14) * H * 0.10 * z, s: q.s }; };
      const ROOFS = ['#8a4a2b','#6d3b8a','#2e6b8a','#a03a2e','#3f6b35'];
      const drawVillage = (kind: string, x: number, y: number, sc: number, side: number, hue: number, ph: number) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(side * sc, sc);
        // water reflection
        ctx.globalAlpha = 0.16; ctx.fillStyle = '#1d2b55';
        ctx.beginPath(); ctx.ellipse(0, 10, 34, 7, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        if (kind === 'house' || kind === 'stall') {
          // stilt house / market stall
          ctx.strokeStyle = '#4a3319'; ctx.lineWidth = 3;
          for (const lx of [-20,-7,7,20]) { ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx * 1.12, 20); ctx.stroke(); }
          const wg = ctx.createLinearGradient(0,-46,0,0); wg.addColorStop(0,'#c9a06a'); wg.addColorStop(1,'#8a6538');
          ctx.fillStyle = wg; ctx.fillRect(-27, -44, 54, 44);
          ctx.strokeStyle = 'rgba(90,55,20,.5)'; ctx.lineWidth = 1.4;
          for (let i=1;i<5;i++){ ctx.beginPath(); ctx.moveTo(-27,-44+i*9); ctx.lineTo(27,-44+i*9); ctx.stroke(); }
          ctx.fillStyle = '#3a2410'; ctx.fillRect(-8,-32,16,32); // door
          ctx.fillStyle = '#ffe9a8'; ctx.fillRect(12,-36,11,11); ctx.fillRect(-23,-36,11,11); // warm windows
          ctx.strokeStyle = '#5d3a17'; ctx.lineWidth = 2; ctx.strokeRect(12,-36,11,11); ctx.strokeRect(-23,-36,11,11);
          const rg = ctx.createLinearGradient(0,-78,0,-42); rg.addColorStop(0,ROOFS[hue]); rg.addColorStop(1,'#3a2410');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(-36,-42); ctx.lineTo(0,-76); ctx.lineTo(36,-42); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,205,130,.8)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0,-76); ctx.lineTo(36,-42); ctx.stroke();
          ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.3;
          for (let i=1;i<5;i++){ ctx.beginPath(); ctx.moveTo(-36+i*7.2,-42-i*6.8); ctx.lineTo(36-i*7.2,-42-i*6.8); ctx.stroke(); }
          ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(14,-44,13,44);
          if (kind === 'stall') {
            ctx.fillStyle = ['#e74c3c','#f1c40f','#2ecc71','#fd79a8'][hue % 4];
            for (let i=0;i<6;i++){ ctx.beginPath(); ctx.moveTo(-34+i*12,-40); ctx.lineTo(-28+i*12,-40); ctx.lineTo(-31+i*12,-28); ctx.fill(); } // awning scallops
            for (let i=0;i<8;i++){ ctx.fillStyle = ['#f39c12','#e74c3c','#2ecc71','#f1c40f'][i%4]; ctx.beginPath(); ctx.arc(-22+i*6.4,-16+((i*7)%3)*3,3.4,0,7); ctx.fill(); } // produce
          }
        } else if (kind === 'toddy') {
          const sway = g.wind * 7 + Math.sin(g.t * 1.4 + ph) * 2;
          ctx.strokeStyle = '#5d4020'; ctx.lineWidth = 6; ctx.lineCap='round';
          ctx.beginPath(); ctx.moveTo(0, 16); ctx.quadraticCurveTo(7, -70, 14 + sway, -148); ctx.stroke();
          ctx.strokeStyle = 'rgba(60,40,15,.6)'; ctx.lineWidth = 1.6;
          for (let i=0;i<7;i++){ ctx.beginPath(); ctx.moveTo(-2+i*1.6, 6-i*15); ctx.lineTo(5+i*1.6, 2-i*15); ctx.stroke(); }
          ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.ellipse(9+sway,-134,5,8,0.4,0,7); ctx.ellipse(20+sway,-132,5,8,-0.4,0,7); ctx.fill(); // toddy pots
          ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 4;
          for (let k=0;k<9;k++){ const a=-2.7+k*0.36; ctx.beginPath(); ctx.moveTo(14+sway,-148);
            ctx.quadraticCurveTo(14+sway+Math.cos(a)*38, -148+Math.sin(a)*28-13, 14+sway+Math.cos(a)*60+g.wind*12, -148+Math.sin(a)*44+18); ctx.stroke(); }
        } else if (kind === 'banana') {
          ctx.fillStyle = '#4e7a2e'; ctx.fillRect(-3,-34,6,50);
          for (let k=0;k<7;k++){ const a=-2.8+k*0.46, sway=g.wind*8+Math.sin(g.t*1.8+ph+k)*2.5;
            ctx.fillStyle = k%2?'#43a047':'#66bb4a';
            ctx.save(); ctx.translate(0,-34); ctx.rotate(a+1.35);
            ctx.beginPath(); ctx.ellipse(26+sway*0.3,0,28,7.5,0.25,0,7); ctx.fill(); ctx.restore(); }
          ctx.fillStyle = '#f1c40f'; for(let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(6,-26+i*4,2.6,0,7); ctx.fill(); } // banana bunch
        } else if (kind === 'jetty') {
          // earthen stairs climbing from jetty up the bank slope to the village plateau
          for (let i2=0;i2<7;i2++){ ctx.fillStyle = i2%2?'#8a6538':'#75522c'; ctx.fillRect(38+i2*7, -10-i2*8, 9, 6); }
          ctx.strokeStyle='#4a3319'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(40,-16); ctx.lineTo(88,-68); ctx.stroke();
          ctx.fillStyle = '#7a5a33'; ctx.fillRect(-6,-8,52,6);
          ctx.strokeStyle='rgba(60,40,15,.55)'; ctx.lineWidth=1.4;
          for(let i=0;i<6;i++){ ctx.beginPath(); ctx.moveTo(2+i*8,-8); ctx.lineTo(2+i*8,-2); ctx.stroke(); }
          ctx.strokeStyle='#4a3319'; ctx.lineWidth=3.4;
          for (const lx of [2,20,40]){ ctx.beginPath(); ctx.moveTo(lx,-2); ctx.lineTo(lx,18); ctx.stroke(); }
          // moored small boat bobbing
          const bob = Math.sin(g.t*2.2+ph)*2.2;
          ctx.fillStyle='#8a4a2b'; ctx.beginPath(); ctx.moveTo(16,8+bob); ctx.quadraticCurveTo(34,15+bob,52,7+bob); ctx.quadraticCurveTo(36,11+bob,18,12+bob); ctx.fill();
          ctx.strokeStyle='#5d3a17'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(44,-2); ctx.quadraticCurveTo(40,4+bob,46,8+bob); ctx.stroke();
          // fisher with rod
          ctx.fillStyle='#2471a3'; ctx.beginPath(); ctx.ellipse(8,-20,5.5,8,0,0,7); ctx.fill();
          ctx.fillStyle='#c98a5a'; ctx.beginPath(); ctx.arc(8,-31,4.4,0,7); ctx.fill();
          ctx.fillStyle='#d9b96a'; ctx.beginPath(); ctx.ellipse(8,-34,8,2.6,0,0,7); ctx.fill();
          ctx.strokeStyle='#3a2410'; ctx.lineWidth=1.8; ctx.beginPath(); ctx.moveTo(12,-24); ctx.lineTo(38,-38); ctx.stroke();
          ctx.strokeStyle='rgba(255,255,255,.7)'; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(38,-38); ctx.lineTo(38,10+bob); ctx.stroke();
        } else if (kind === 'laundry') {
          ctx.strokeStyle='#4a3319'; ctx.lineWidth=3.4;
          ctx.beginPath(); ctx.moveTo(-30,14); ctx.lineTo(-30,-44); ctx.moveTo(30,14); ctx.lineTo(30,-44); ctx.stroke();
          ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=1.6;
          ctx.beginPath(); ctx.moveTo(-30,-42); ctx.quadraticCurveTo(0,-34+g.wind*4,30,-42); ctx.stroke();
          const cols=['#e74c3c','#3498db','#f1c40f','#2ecc71','#fd79a8'];
          for(let i=0;i<5;i++){ const cx2=-24+i*12, fl=Math.sin(g.t*3.4+ph+i*1.3)*(2+Math.abs(g.wind)*5);
            ctx.fillStyle=cols[(i+hue)%5]; ctx.beginPath();
            ctx.moveTo(cx2-5,-40+Math.abs(i-2)*-1.4); ctx.lineTo(cx2+5,-40+Math.abs(i-2)*-1.4);
            ctx.quadraticCurveTo(cx2+5+g.wind*7,-24, cx2+fl,-18); ctx.quadraticCurveTo(cx2-5+g.wind*5,-24,cx2-5,-40); ctx.fill(); }
        } else if (kind === 'buffalo') {
          const graze = Math.sin(g.t*0.7+ph)*0.14;
          ctx.strokeStyle='#3d2c22'; ctx.lineWidth=5; ctx.lineCap='round';
          for (const lx of [-16,-8,12,20]){ ctx.beginPath(); ctx.moveTo(lx,-16); ctx.lineTo(lx,10); ctx.stroke(); }
          const bgd=ctx.createLinearGradient(0,-44,0,-12); bgd.addColorStop(0,'#6d5240'); bgd.addColorStop(1,'#3d2c22');
          ctx.fillStyle=bgd; ctx.beginPath(); ctx.ellipse(2,-30,27,15,0,0,7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-14,-42,10,7,0,0,7); ctx.fill(); // hump
          ctx.save(); ctx.translate(28,-34); ctx.rotate(0.5+graze);
          ctx.fillStyle='#54402f'; ctx.beginPath(); ctx.ellipse(8,4,11,7,0.5,0,7); ctx.fill();
          ctx.strokeStyle='#d9cbb0'; ctx.lineWidth=3.4;
          ctx.beginPath(); ctx.arc(2,-2,9,2.6,5.4); ctx.stroke();
          ctx.beginPath(); ctx.arc(12,-4,8,3.4,6.1); ctx.stroke(); ctx.restore();
          ctx.strokeStyle='#3d2c22'; ctx.lineWidth=3;
          const sw=Math.sin(g.t*2.6+ph)*7;
          ctx.beginPath(); ctx.moveTo(-24,-38); ctx.quadraticCurveTo(-32,-22+sw,-28,-6+sw); ctx.stroke(); // tail
        } else { // waving villagers
          for(let i=0;i<3;i++){ const vx=-18+i*18, bob=Math.abs(Math.sin(g.t*4.6+ph+i))*3;
            ctx.fillStyle=['#e74c3c','#f1c40f','#2ecc71'][(i+hue)%3];
            ctx.beginPath(); ctx.ellipse(vx,-14-bob,6,9.5,0,0,7); ctx.fill();
            ctx.fillStyle='#c98a5a'; ctx.beginPath(); ctx.arc(vx,-28-bob,4.8,0,7); ctx.fill();
            ctx.fillStyle='#241407'; ctx.beginPath(); ctx.arc(vx,-30-bob,4.6,Math.PI,0); ctx.fill();
            const wa=Math.sin(g.t*7+ph+i*1.6)*0.7;
            ctx.strokeStyle='#c98a5a'; ctx.lineWidth=3.4; ctx.lineCap='round';
            ctx.beginPath(); ctx.moveTo(vx+5,-20-bob); ctx.lineTo(vx+12,-32-bob+wa*6); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(vx-5,-20-bob); ctx.lineTo(vx-10,-10-bob); ctx.stroke(); }
        }
        ctx.restore();
      };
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
        const edgeX = side < 0 ? -30 : W + 30;
        // --- plateau top (grass village ground, ABOVE the river) ---
        const pg = ctx.createLinearGradient(0, horizon - 30, 0, H);
        pg.addColorStop(0, '#7d9a45'); pg.addColorStop(0.45, '#4c7a36'); pg.addColorStop(1, '#2c5227');
        ctx.fillStyle = pg; ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const t = bankTop(side, i / 24); i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y); }
        ctx.lineTo(edgeX, H + 10); ctx.lineTo(edgeX, horizon - 34); ctx.closePath(); ctx.fill();
        // plateau texture: grass speckles + dirt path along the lip, scrolling past
        for (let i = 0; i < 80; i++) {
          const z = ((i / 80) + scrollZ * 0.55) % 1; const q = plateau(side, 1.15 + (i % 6) * 0.12, z);
          if (q.y < horizon - 20) continue;
          ctx.fillStyle = i % 3 ? 'rgba(30,70,26,.5)' : 'rgba(190,220,120,.4)';
          ctx.beginPath(); ctx.ellipse(q.x, q.y, 15 * q.s, 4.4 * q.s, 0, 0, 7); ctx.fill();
          if (i % 4 === 0) { ctx.strokeStyle = 'rgba(140,200,90,.75)'; ctx.lineWidth = Math.max(1, 1.8 * q.s);
            for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(q.x + k * 4 * q.s, q.y); ctx.quadraticCurveTo(q.x + k * 6 * q.s + g.wind * 4 * q.s, q.y - 8 * q.s, q.x + k * 8 * q.s + g.wind * 7 * q.s, q.y - 13 * q.s); ctx.stroke(); } }
        }
        ctx.strokeStyle = 'rgba(196,154,96,.55)'; ctx.lineCap = 'round';
        for (let i = 0; i < 16; i++) {
          const z = ((i / 16) + scrollZ * 0.55) % 1; const q = plateau(side, 1.20, z);
          ctx.lineWidth = Math.max(1.4, 7 * q.s); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + side * 12 * q.s, q.y + 15 * q.s); ctx.stroke();
        }
        // --- earthen slope face: from plateau lip DOWN to the waterline ---
        for (let i = 0; i < 24; i++) {
          const z0 = i / 24, z1 = (i + 1) / 24;
          const t0 = bankTop(side, z0), t1 = bankTop(side, z1), w0 = waterEdge(side, z0), w1 = waterEdge(side, z1);
          const sg = ctx.createLinearGradient(0, t0.y, 0, w0.y + 6);
          sg.addColorStop(0, i % 2 ? '#9a6b3a' : '#a5763f'); sg.addColorStop(0.55, '#7a5228'); sg.addColorStop(1, '#4c3016');
          ctx.fillStyle = sg; ctx.beginPath();
          ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(w1.x, w1.y); ctx.lineTo(w0.x, w0.y); ctx.closePath(); ctx.fill();
          // strata bands + roots/rocks on the slope
          ctx.strokeStyle = 'rgba(60,38,16,.45)'; ctx.lineWidth = Math.max(1, 2.2 * t0.s);
          for (const f of [0.3, 0.58, 0.82]) {
            ctx.beginPath();
            ctx.moveTo(t0.x + (w0.x - t0.x) * f, t0.y + (w0.y - t0.y) * f);
            ctx.lineTo(t1.x + (w1.x - t1.x) * f, t1.y + (w1.y - t1.y) * f); ctx.stroke();
          }
          if (i % 3 === 0) { ctx.fillStyle = 'rgba(70,58,48,.8)'; const rx = t0.x + (w0.x - t0.x) * 0.62, ry = t0.y + (w0.y - t0.y) * 0.62;
            ctx.beginPath(); ctx.ellipse(rx, ry, 7 * t0.s, 4.4 * t0.s, 0.4, 0, 7); ctx.fill(); }
          if (i % 4 === 1) { ctx.strokeStyle = 'rgba(52,34,14,.7)'; ctx.lineWidth = Math.max(1, 2.6 * t0.s);
            ctx.beginPath(); ctx.moveTo(t0.x + side * 4 * t0.s, t0.y + 2);
            ctx.quadraticCurveTo(t0.x + (w0.x - t0.x) * 0.4, t0.y + (w0.y - t0.y) * 0.45, t0.x + (w0.x - t0.x) * 0.55, t0.y + (w0.y - t0.y) * 0.72); ctx.stroke(); }
          // retaining posts at the waterline
          if (i % 2 === 0) { ctx.fillStyle = '#3d2812'; ctx.fillRect(w0.x - 2.4 * w0.s, w0.y - 15 * w0.s, 4.8 * w0.s, 17 * w0.s); }
        }
        // grass lip overhanging the slope top (occludes prop bases)
        ctx.strokeStyle = '#5d8f3a'; ctx.lineCap = 'round';
        for (let i = 0; i < 24; i++) { const t0 = bankTop(side, i / 24), t1 = bankTop(side, (i + 1) / 24);
          ctx.lineWidth = Math.max(2, 11 * t0.s); ctx.beginPath(); ctx.moveTo(t0.x, t0.y + 2); ctx.lineTo(t1.x, t1.y + 2); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,226,150,.75)';
        for (let i = 0; i < 24; i++) { const t0 = bankTop(side, i / 24), t1 = bankTop(side, (i + 1) / 24);
          ctx.lineWidth = Math.max(1, 2.6 * t0.s); ctx.beginPath(); ctx.moveTo(t0.x, t0.y - 3 * t0.s); ctx.lineTo(t1.x, t1.y - 3 * t1.s); ctx.stroke(); }
        // waterline shadow under the bank edge + lapping foam
        ctx.strokeStyle = 'rgba(10,22,52,.5)'; ctx.lineCap = 'round';
        for (let i = 0; i < 24; i++) { const w0 = waterEdge(side, i / 24), w1 = waterEdge(side, (i + 1) / 24);
          ctx.lineWidth = Math.max(2, 13 * w0.s); ctx.beginPath(); ctx.moveTo(w0.x - side * 5 * w0.s, w0.y + 3); ctx.lineTo(w1.x - side * 5 * w1.s, w1.y + 3); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        for (let i = 0; i < 18; i++) { const z = ((i / 18) + scrollZ * 0.8) % 1; const w0 = waterEdge(side, z);
          ctx.lineWidth = Math.max(1, 2.6 * w0.s); ctx.beginPath();
          ctx.moveTo(w0.x - side * 14 * w0.s, w0.y + 4 + Math.sin(g.t * 3 + i) * 2);
          ctx.lineTo(w0.x - side * 2 * w0.s, w0.y + 7 + Math.sin(g.t * 3 + i) * 2); ctx.stroke(); }
      }
      for (const v of [...village].sort((a,b)=>a.z-b.z)) {
        const z = (v.z + scrollZ * 0.55) % 1;
        const pr = v.kind === 'jetty' ? waterEdge(v.side, z) : plateau(v.side, 1.24, z);
        if (pr.y < horizon - 26) continue;
        const vScale = v.kind === 'house' || v.kind === 'stall' ? 2.0 : v.kind === 'buffalo' ? 1.85 : v.kind === 'waving' ? 1.25 : 1.55;
        drawVillage(v.kind, pr.x, pr.y + (v.kind === 'jetty' ? 0 : 7 * pr.s), Math.max(0.2, pr.s * vScale) * v.s, v.side, v.hue, v.p);
      }
      const items = [...crowd.map(c => ({ ...c, kind: 'c' })), ...palms.map(p => ({ z: p.z, side: p.side, off: 0.35, c: '', p: p.s, kind: 'p' }))].sort((a, b) => a.z - b.z);
      for (const it of items) {
        const z = (it.z + scrollZ * 0.55) % 1; const pr = plateau(it.side, 1.36 + it.off * 0.4, z);
        if (pr.y < horizon - 20) continue;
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
      for (let i = 0; i < 22; i++) { const z = ((i / 22) + scrollZ * 0.55) % 1; for (const side of [-1, 1]) { const pr = plateau(side, 1.30 + (i % 3) * 0.14, z); if (pr.y < horizon - 16) continue; ctx.fillStyle = i % 2 ? '#2c5527' : '#35682e'; ctx.beginPath(); ctx.arc(pr.x, pr.y - 16 * pr.s, 20 * pr.s, 0, 7); ctx.arc(pr.x + 14 * pr.s, pr.y - 8 * pr.s, 14 * pr.s, 0, 7); ctx.fill(); ctx.fillStyle = '#4a3319'; ctx.fillRect(pr.x - 2 * pr.s, pr.y - 8 * pr.s, 4 * pr.s, 10 * pr.s);
        const cg2 = ctx.createRadialGradient(pr.x + 7 * pr.s, pr.y - 24 * pr.s, 2, pr.x, pr.y - 16 * pr.s, 24 * pr.s);
        cg2.addColorStop(0, 'rgba(255,226,150,.5)'); cg2.addColorStop(0.55, 'rgba(120,190,90,.18)'); cg2.addColorStop(1, 'rgba(10,40,20,.35)');
        ctx.fillStyle = cg2; ctx.beginPath(); ctx.arc(pr.x, pr.y - 16 * pr.s, 20 * pr.s, 0, 7); ctx.fill(); } }
      for (let i = 0; i < 5; i++) {
        const z = ((i / 5) + scrollZ * 0.55) % 1; const L = bankTop(-1, z), R = bankTop(1, z);
        if (L.y < horizon + 6) continue;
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
        ctx.fillStyle = b.hit ? '#888' : '#e74c3c'; ctx.beginPath(); ctx.ellipse(0, 0, 9 * pr.s, 6.4 * pr.s, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-9 * pr.s, -2.2 * pr.s, 18 * pr.s, 3.8 * pr.s);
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
        drawItemIcon(p.kind, pr.x, pr.y + bobY, Math.max(0.3, pr.s * 0.85) * pulse);
      }
      const finRel = GOAL - g.dist;
      if (finRel > -10 && finRel < 150) {
        const z = 1 - Math.max(0, finRel) / 155; const L = bankTop(-1, Math.pow(z, 0.8)), R = bankTop(1, Math.pow(z, 0.8));
        ctx.fillStyle = '#8e44ad'; ctx.fillRect(L.x - 7 * L.s, L.y - 150 * L.s, 14 * L.s, 150 * L.s); ctx.fillRect(R.x - 7 * R.s, R.y - 150 * R.s, 14 * R.s, 150 * R.s);
        ctx.fillStyle = '#6c3483'; ctx.fillRect(L.x - 10 * L.s, L.y - 172 * L.s, (R.x - L.x) + 20 * L.s, 30 * L.s);
        ctx.fillStyle = '#ffd75a'; ctx.font = `bold ${Math.max(11, 21 * L.s)}px system-ui`; ctx.textAlign = 'center';
        ctx.fillText('🏁 ပန်းတိုင် FINISH', cx, L.y - 150 * L.s);
      }
      const rivalStyle = [['#2471a3', '#5dade2', '#2471a3'], ['#1e8449', '#82e0aa', '#1e8449'], ['#935116', '#f5b041', '#935116']];
      const sorted = g.rivals.map((r: any, i: number) => ({ r, i })).sort((a: any, b: any) => b.r.d - a.r.d);
      for (const { r, i } of sorted) {
        const rel = r.d - g.dist; const z = Math.max(0.05, Math.min(0.96, 0.80 - rel / 115));
        const pr = proj(r.lane, z);
        const ph = ((g.t / g.beatInt) + r.ph) % 1;
        const rh = waveH(r.lane * 2.2, r.d, g.t), rp = Math.atan2(waveH(r.lane * 2.2, r.d + 6, g.t) - waveH(r.lane * 2.2, r.d - 6, g.t), 12);
        const rr = Math.atan2(waveH(r.lane * 2.2 + 1.4, r.d, g.t) - waveH(r.lane * 2.2 - 1.4, r.d, g.t), 2.8) * 0.5;
        drawBoat(pr.x, pr.y, pr.s * 0.64, ph, rivalStyle[i][0], rivalStyle[i][1], rivalStyle[i][2], false, rr, rp, rh, '#7a4a21');
      }
      // player boat — buoyancy heave/pitch/roll + surge
      const pPr = proj(g.lane * 0.80, 0.868); // boat large in frame, camera just behind stern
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
      const strokePh = (at: number) => { const e = (g.t - at) / 0.6; return e < 1 ? e : rowPh * 0.35; };
      drawBoat(pPr.x, pPr.y + g.surge * -7, pPr.s * 0.83 * zoom, rowPh, skin.hull, skin.trim, outfit.shirt, true, g.roll, g.pitch, g.heave, paddle.color, { l: strokePh(g.strokeL), r: strokePh(g.strokeR) });
      for (const p of g.parts) { ctx.globalAlpha = Math.min(1, p.life * 1.8); ctx.fillStyle = p.c || '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r || 2.6, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      // low-camera foreground water: big wave crests sweeping past the lens
      for (let i = 0; i < 4; i++) {
        const wz = ((i / 4) + scrollZ * 1.9) % 1;
        const wy = horizon + Math.pow(0.72 + wz * 0.3, 2.05) * (H - horizon);
        ctx.strokeStyle = `rgba(255,255,255,${0.10 + wz * 0.30})`; ctx.lineWidth = 2 + wz * 7; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let xx = -20; xx <= W + 20; xx += 26) {
          const yy = wy + Math.sin(xx * 0.02 + g.t * 3.2 + i * 2.1) * (3 + wz * 9) + waveH(xx / 90, g.dist + i * 3, g.t) * 5 * wz;
          if (xx === -20) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
      }
      // bow spray sheets either side of the hull at speed
      if (g.speed > 6) for (const dir of [-1, 1]) {
        ctx.fillStyle = 'rgba(240,250,255,.34)';
        ctx.beginPath();
        const bx4 = g.px + dir * 66 * g.ps, by4 = g.py - 96 * g.ps;
        ctx.moveTo(bx4, by4);
        ctx.quadraticCurveTo(bx4 + dir * (50 + g.speed * 5) * g.ps, by4 - 26 * g.ps, bx4 + dir * (86 + g.speed * 7) * g.ps, by4 + 58 * g.ps);
        ctx.quadraticCurveTo(bx4 + dir * 30 * g.ps, by4 + 44 * g.ps, bx4, by4 + 30 * g.ps);
        ctx.fill();
      }
      // foreground bank edge occluding bottom corners (nearest elevated bank rushing past)
      for (const side of [-1, 1]) {
        const ex = side < 0 ? -10 : W + 10, ix = side < 0 ? W * 0.20 : W * 0.80;
        const fg = ctx.createLinearGradient(0, H * 0.72, 0, H);
        fg.addColorStop(0, '#8a5f30'); fg.addColorStop(0.5, '#6b4520'); fg.addColorStop(1, '#3d2812');
        ctx.fillStyle = fg; ctx.beginPath();
        ctx.moveTo(ex, H * 0.70); ctx.quadraticCurveTo(ix, H * 0.86, ix - side * W * 0.03, H + 6);
        ctx.lineTo(ex, H + 6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(60,38,16,.6)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (const f of [0.35, 0.62]) { ctx.beginPath();
          ctx.moveTo(ex, H * (0.70 + f * 0.3)); ctx.quadraticCurveTo(ix - side * W * 0.02, H * (0.84 + f * 0.14), ix - side * W * 0.035, H + 4); ctx.stroke(); }
        ctx.strokeStyle = '#4c7a36'; ctx.lineWidth = 15;
        ctx.beginPath(); ctx.moveTo(ex, H * 0.695); ctx.quadraticCurveTo(ix, H * 0.855, ix - side * W * 0.03, H + 4); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,226,150,.6)'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(ex, H * 0.685); ctx.quadraticCurveTo(ix, H * 0.845, ix - side * W * 0.032, H); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ix - side * W * 0.015, H * 0.90 + Math.sin(g.t * 3.4 + side) * 3);
        ctx.quadraticCurveTo(ix - side * W * 0.05, H * 0.96, ix - side * W * 0.06, H + 2); ctx.stroke();
      }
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
      // water droplets on the camera lens (screen space, refracting highlights)
      for (const d of (g.lens || [])) {
        const dx = d.x * W, dy = d.y * H, a = Math.min(0.85, d.life * 0.6);
        const dg = ctx.createRadialGradient(dx - d.r * 0.35, dy - d.r * 0.4, 1, dx, dy, d.r);
        dg.addColorStop(0, `rgba(255,255,255,${0.75 * a})`); dg.addColorStop(0.45, `rgba(190,225,255,${0.28 * a})`); dg.addColorStop(1, `rgba(120,170,230,${0.10 * a})`);
        ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(dx, dy, d.r, 0, 7); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.5 * a})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(dx, dy, d.r * 0.92, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
        ctx.beginPath(); ctx.arc(dx - d.r * 0.38, dy - d.r * 0.42, Math.max(1, d.r * 0.18), 0, 7); ctx.fill();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', key); removeEventListener('keyup', keyUp); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buy = (k: string) => { const lv = save.up[k]; const cost = 80 * lv; if (lv >= 10 || save.coins < cost) return; persist({ ...save, coins: save.coins - cost, up: { ...save.up, [k]: lv + 1 } }); };
  const buyShop = (kind: 'skin' | 'paddle' | 'outfit', idx: number, cost: number) => {
    if (save.owned[kind].includes(idx)) { persist({ ...save, [kind]: idx }); return; }
    if (save.coins < cost) return;
    persist({ ...save, coins: save.coins - cost, [kind]: idx, owned: { ...save.owned, [kind]: [...save.owned[kind], idx] } });
  };
  const ringScale = () => { const g = G.current; if (g.phase !== 'race') return 1.45; const ph = (g.beat % g.beatInt) / g.beatInt; return 1 + (1 - ph) * 0.55; };
  const [, force] = useState(0);
  useEffect(() => { const id = setInterval(() => force(v => v + 1), 50); return () => clearInterval(id); }, []);
  const windTxt = Math.abs(hud.wind) < 0.18 ? '🍃 လေငြိမ်' : hud.wind > 0 ? `💨 လေ ▶ ${(Math.abs(hud.wind) * 10).toFixed(0)}` : `💨 လေ ◀ ${(Math.abs(hud.wind) * 10).toFixed(0)}`;

  return (
    <div className="boat-root">
      <canvas ref={cvRef} className="boat-cv"
        onPointerDown={e => { const g = G.current; g.dragId = e.pointerId; g.dragX = e.clientX; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
        onPointerMove={e => { const g = G.current; if (g.dragId === e.pointerId && g.phase === 'race') g.steer = Math.max(-1, Math.min(1, (e.clientX - g.dragX) / 105)); }}
        onPointerUp={e => { const g = G.current; if (g.dragId === e.pointerId) { g.dragId = null; g.steer = 0; } }}
        onPointerCancel={() => { const g = G.current; g.dragId = null; g.steer = 0; }} />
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
          <div className="boat-draghint left"><span>◀</span>ဆွဲ</div>
          <div className="boat-draghint right">ဆွဲ<span>▶</span></div>
          <button className="boat-row" onPointerDown={e => { e.preventDefault(); tapRow(); }}>
            <span className="boat-ring" style={{ transform: `scale(${ringScale()})` }} />
            လှော်!<small>စည်းချက်ထိ နှိပ်</small>
          </button>
          <div className="boat-hint">ကွင်းဝိုင်း ခလုတ်အနား ထိချိန် «လှော်!» နှိပ် · screen ကို ဘယ်/ညာ ဆွဲပြီး ထိန်း</div>
        </>
      )}
      {hud.phase === 'count' && <div className="boat-count">{hud.count > 0 ? hud.count : 'GO!'}</div>}
      {hud.phase === 'intro' && (
        <div className="boat-panel">
          <h1>🚣 လှေလှော်ပြိုင်ပွဲ</h1>
          <p>ကိုယ့်လှေ နောက်ကနေ ကပ်လိုက်ကြည့်ရမယ် — လှိုင်းပေါ် လှေယိမ်း၊ လေပြင်း၊ ရေစီးတွေကြားက ပန်းတိုင် <b>600m</b> ကို အရင် ရောက်အောင် လုပ်။</p>
          <ol>
            <li>အောက်က <b>«လှော်!» ခလုတ်ကြီး</b> ကို နှိပ် — နှစ်ဖက်လုံး တပြိုင်တည်း လှော်မယ်</li>
            <li>ကျဉ်းလာတဲ့ <b>ကွင်းဝိုင်း ခလုတ်အနား ထိတဲ့ အချိန်</b> နှိပ်ရင် <b>PERFECT!</b> အရှိန်အပြင်းဆုံး</li>
            <li>လှေထိန်းဖို့ <b>screen ကို ဘယ်/ညာ ဆွဲ</b> — ဆွဲတဲ့ဘက် လှေယိမ်းပြီး လမ်းကြောင်း ရွေ့မယ်</li>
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
