import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { equippedCharacterId, playerCharacter } from '../../utils/bag';

/* နွားလှည်း ပြိုင်ပွဲ — full true-3D (Three.js/WebGL) bullock-cart race, ?cart3d=1 preview.
   Procedural low-poly models + canvas textures, real shadows, ACES tone mapping.
   Intro → decoration shop → countdown → race vs 3 rivals → finish report. */

type Equip = { bells: string; garland: string; flags: string; wheel: string; cart: string };
type Parts = { wheels: string; body: string; yoke: string };
type Save = { coins: number; owned: string[]; equip: Equip; up: { speed: number; stamina: number; grip: number }; best: number | null; ox: string; parts: Parts };
const DEF: Save = { coins: 650, owned: ['bells-gold', 'garland-sunset', 'flags-green', 'wheel-red', 'cart-red', 'ox-shwe', 'pw-wood', 'pb-wood', 'py-wood'], equip: { bells: 'bells-gold', garland: 'garland-sunset', flags: 'flags-green', wheel: 'wheel-red', cart: 'cart-red' }, up: { speed: 0, stamina: 0, grip: 0 }, best: null, ox: 'ox-shwe', parts: { wheels: 'pw-wood', body: 'pb-wood', yoke: 'py-wood' } };
const loadSave = (): Save => { try { const s = JSON.parse(localStorage.getItem('cart3d-save') || 'null'); if (!s) return DEF;
  const out: Save = { ...DEF, ...s, equip: { ...DEF.equip, ...s.equip }, up: { ...DEF.up, ...s.up }, parts: { ...DEF.parts, ...s.parts } };
  out.coins = Math.max(0, Math.floor(+out.coins) || 0);
  out.owned = Array.isArray(out.owned) ? [...new Set([...DEF.owned, ...out.owned.filter((x: unknown) => typeof x === 'string')])] : DEF.owned;
  (Object.keys(out.up) as (keyof Save['up'])[]).forEach(k => { out.up[k] = Math.min(5, Math.max(0, Math.floor(+out.up[k]) || 0)); });
  if (!OXEN.some(o => o.id === out.ox)) out.ox = DEF.ox;
  (Object.keys(PARTS) as (keyof Parts)[]).forEach(k => { if (!PARTS[k].items.some(i => i.id === out.parts[k])) out.parts[k] = DEF.parts[k]; });
  (Object.keys(CATALOG) as (keyof Equip)[]).forEach(k => { if (!CATALOG[k].items.some(i => i.id === out.equip[k])) out.equip[k] = DEF.equip[k]; });
  out.best = typeof out.best === 'number' && out.best > 0 ? out.best : null;
  return out; } catch { return DEF; } };

/* ox breeds: strengths/weaknesses — spd cruise, sta stamina, str pull/accel+whip, tmp temper (whip cost/steer calm) */
const OXEN = [
  { id: 'ox-shwe', name: 'ရွှေနွား', price: 0, c1: 0xf0e6d8, c2: 0xb98a63, scale: 1.0, spd: 5, sta: 5, str: 5, tmp: 5, desc: 'မျှတ — အစပြုရန် အကောင်းဆုံး' },
  { id: 'ox-lay', name: 'လေနွား', price: 300, c1: 0xd9c8ae, c2: 0xc4a882, scale: 0.94, spd: 8, sta: 3, str: 4, tmp: 4, desc: 'အမြန်ဆုံး · အားခံနည်း' },
  { id: 'ox-taung', name: 'တောင်နွား', price: 380, c1: 0x8a6a4e, c2: 0x6e5138, scale: 1.12, spd: 4, sta: 7, str: 9, tmp: 6, desc: 'အားအကြီးဆုံး · ချိုင့်ခွက် မမှုဘူး · နှေး' },
  { id: 'ox-mee', name: 'မီးနွား', price: 520, c1: 0xa85a38, c2: 0x8c4a2e, scale: 1.02, spd: 7, sta: 6, str: 7, tmp: 2, desc: 'ကြိမ်တို့ရင် အရှိန်ပေါက် · စိတ်ဆတ် အားကုန်မြန်' },
  { id: 'ox-yin', name: 'ယဉ်နွား', price: 450, c1: 0x9c7a56, c2: 0xe8dcc0, scale: 1.0, spd: 5, sta: 9, str: 5, tmp: 9, desc: 'အေးဆေး · အားခံအကောင်းဆုံး · ထိန်းရလွယ်' },
  { id: 'ox-shwe2', name: 'ရွှေချိုနွား', price: 900, c1: 0xe8c877, c2: 0xc9920e, scale: 1.06, spd: 8, sta: 8, str: 8, tmp: 7, desc: 'အကုန်ကောင်း — ချန်ပီယံနွား' },
];
const PARTS: Record<keyof Parts, { label: string; items: { id: string; name: string; price: number; c1: number; scale: number; spd: number; grip: number; sta: number; desc: string }[] }> = {
  wheels: { label: '🛞 ဘီး (အစိတ်အပိုင်း)', items: [
    { id: 'pw-wood', name: 'သစ်သားဘီး', price: 0, c1: 0xb8352a, scale: 1.0, spd: 0, grip: 0, sta: 0, desc: 'ပုံမှန်' },
    { id: 'pw-big', name: 'ဘီးကြီး', price: 260, c1: 0x7a4a22, scale: 1.16, spd: 0.4, grip: -0.4, sta: 0.5, desc: 'ချိုင့်ကျော် ကောင်း · ထိန်းရလေး' },
    { id: 'pw-iron', name: 'သံခွေဘီး', price: 340, c1: 0x5a6068, scale: 1.02, spd: 0.2, grip: 1.2, sta: 0, desc: 'လမ်းချောမှာ ထိန်းကောင်း' },
    { id: 'pw-gold', name: 'ရွှေဘီး', price: 620, c1: 0xd9a441, scale: 1.08, spd: 0.8, grip: 0.8, sta: 0.4, desc: 'ပေါ့ပြီး မြန်' } ] },
  body: { label: '🛒 လှည်းကိုယ်ထည်', items: [
    { id: 'pb-wood', name: 'သစ်သားကိုယ်', price: 0, c1: 0xc23b4e, scale: 1.0, spd: 0, grip: 0, sta: 0, desc: 'ပုံမှန်' },
    { id: 'pb-light', name: 'ဝါးပေါ့ကိုယ်', price: 280, c1: 0xd9b26a, scale: 0.94, spd: 0.7, grip: 0.3, sta: 0.8, desc: 'ပေါ့ — အရှိန်တက်မြန်' },
    { id: 'pb-heavy', name: 'ကျွန်းသားကိုယ်', price: 360, c1: 0x6e5138, scale: 1.07, spd: -0.3, grip: 0.6, sta: -0.4, desc: 'လေး — ယိမ်းနည်းပြီး တည်ငြိမ်' },
    { id: 'pb-royal', name: 'တော်ဝင်ကိုယ်', price: 680, c1: 0x6a3df0, scale: 1.03, spd: 0.5, grip: 0.7, sta: 0.6, desc: 'ရွှေကွပ် အလှဆုံး' } ] },
  yoke: { label: '🪵 ထမ်းပိုး (Yoke)', items: [
    { id: 'py-wood', name: 'သစ်သားထမ်းပိုး', price: 0, c1: 0xa06a34, scale: 1.0, spd: 0, grip: 0, sta: 0, desc: 'ပုံမှန်' },
    { id: 'py-soft', name: 'သားရေအုပ်ထမ်းပိုး', price: 220, c1: 0x8c5a3a, scale: 1.06, spd: 0.2, grip: 0.5, sta: 1.0, desc: 'နွားလည်ပင်း မနာ — အားခံ' },
    { id: 'py-strong', name: 'ကျွန်းထမ်းပိုး', price: 320, c1: 0x5f3c1a, scale: 1.14, spd: 0.5, grip: 0.2, sta: 0, desc: 'ဆွဲအား ပိုရ' },
    { id: 'py-gold', name: 'ရွှေထမ်းပိုး', price: 580, c1: 0xc9920e, scale: 1.1, spd: 0.7, grip: 0.7, sta: 0.7, desc: 'အကုန်တက်' } ] },
};
const oxOf = (id: string) => OXEN.find(o => o.id === id) || OXEN[0];
const partOf = (cat: keyof Parts, id: string) => PARTS[cat].items.find(i => i.id === id) || PARTS[cat].items[0];
function rigStats(sv: Save) {
  const ox = oxOf(sv.ox), pw = partOf('wheels', sv.parts.wheels), pb = partOf('body', sv.parts.body), py = partOf('yoke', sv.parts.yoke);
  return {
    cruise: 7.6 + ox.spd * 0.42 + pw.spd + pb.spd + py.spd + sv.up.speed * 0.35,
    pull: 0.55 + ox.str * 0.11 + py.spd * 0.2,
    whip: 0.9 + ox.str * 0.16 + (10 - ox.tmp) * 0.07,
    whipCost: Math.max(2, 9 - ox.tmp * 0.65),
    staRegen: 0.7 + ox.sta * 0.28 + pw.sta + pb.sta + py.sta + sv.up.stamina * 0.5,
    grip: 2.2 + ox.tmp * 0.22 + pw.grip + pb.grip + py.grip + sv.up.grip * 0.8,
    bumpResist: 0.45 + ox.str * 0.055 + (pb.id === 'pb-heavy' ? 0.25 : 0) + (pw.id === 'pw-big' ? 0.2 : 0),
  };
}

const CATALOG: Record<keyof Equip, { label: string; items: { id: string; name: string; price: number; c1: number; c2: number }[] }> = {
  bells: { label: '🔔 ခြူလုံး', items: [
    { id: 'bells-none', name: 'မတပ်', price: 0, c1: 0x888888, c2: 0x888888 },
    { id: 'bells-gold', name: 'ရွှေခြူ', price: 0, c1: 0xffc93c, c2: 0xffe08a },
    { id: 'bells-silver', name: 'ငွေခြူ', price: 120, c1: 0xdfe6ee, c2: 0xffffff },
    { id: 'bells-ruby', name: 'ပတ္တမြားခြူ', price: 260, c1: 0xd81f4e, c2: 0xffc93c } ] },
  garland: { label: '🌼 ပန်းကုံး', items: [
    { id: 'garland-sunset', name: 'နေဝင်ပန်း', price: 0, c1: 0xffd23f, c2: 0xff7b54 },
    { id: 'garland-rose', name: 'နှင်းဆီ', price: 100, c1: 0xff4d7e, c2: 0xffffff },
    { id: 'garland-lotus', name: 'ကြာပန်း', price: 180, c1: 0xff9ecb, c2: 0xb388ff },
    { id: 'garland-jade', name: 'ကျောက်စိမ်း', price: 240, c1: 0x2ecc71, c2: 0xffd23f } ] },
  flags: { label: '🚩 အလံ', items: [
    { id: 'flags-green', name: 'စိမ်းလန်း', price: 0, c1: 0x3fae5a, c2: 0xffd23f },
    { id: 'flags-red', name: 'ရဲရဲနီ', price: 90, c1: 0xd92b2b, c2: 0xffffff },
    { id: 'flags-royal', name: 'တော်ဝင်', price: 200, c1: 0x6a3df0, c2: 0xffc93c },
    { id: 'flags-sky', name: 'ကောင်းကင်', price: 150, c1: 0x29a7e8, c2: 0xffffff } ] },
  wheel: { label: '🛞 ဘီးအရောင်', items: [
    { id: 'wheel-red', name: 'ဘီးနီ', price: 0, c1: 0xb8352a, c2: 0xe8c877 },
    { id: 'wheel-gold', name: 'ဘီးရွှေ', price: 220, c1: 0xd9a441, c2: 0xfff0b0 },
    { id: 'wheel-teal', name: 'ဘီးစိမ်း', price: 140, c1: 0x0e8a7a, c2: 0xd8f3dc },
    { id: 'wheel-royal', name: 'ဘီးခရမ်း', price: 180, c1: 0x5b2ea6, c2: 0xffd23f } ] },
  cart: { label: '🛒 လှည်းကိုယ်', items: [
    { id: 'cart-red', name: 'နီရဲ', price: 0, c1: 0xc23b4e, c2: 0xffd23f },
    { id: 'cart-blue', name: 'ပြာလဲ့', price: 130, c1: 0x2563c9, c2: 0xffe08a },
    { id: 'cart-emerald', name: 'မြစိမ်း', price: 190, c1: 0x0e7a4a, c2: 0xffd23f },
    { id: 'cart-gold', name: 'ရွှေလှည်း', price: 400, c1: 0xc9920e, c2: 0xfff3c4 } ] },
};
const itemOf = (cat: keyof Equip, id: string) => CATALOG[cat].items.find(i => i.id === id) || CATALOG[cat].items[0];
const TRACK = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('short') === '1') ? 22 : 600, LANES = [-4.9, -1.65, 1.65, 4.9], ROAD_HALF = 7.3;
/* uneven village road heightfield: world x, s = distance travelled (world units). Deterministic bumps/ruts/potholes. */
const POTHOLES: { x: number; s: number; r: number; d: number }[] = [];
{ let seed = 777; const sr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let s = 14; s < 420; s += 7 + sr() * 11) POTHOLES.push({ x: (sr() * 2 - 1) * 5.6, s, r: 0.85 + sr() * 0.8, d: 0.13 + sr() * 0.17 }); }
function roadH(x: number, s: number) {
  let h = Math.sin(s * 0.55 + x * 0.8) * 0.045 + Math.sin(s * 1.7 - x * 1.9) * 0.03 + Math.sin(s * 4.3 + x * 5.1) * 0.014;
  h -= Math.pow(Math.abs(x) / ROAD_HALF, 3) * 0.16;                       // crowned centre, edges fall away
  for (const laneX of LANES) h -= Math.exp(-Math.pow((Math.abs(x - laneX) - 1.36) / 0.34, 2)) * 0.035; // wheel ruts
  for (const p of POTHOLES) { const ds = s - p.s; if (ds > -2.2 && ds < 2.2) { const dd = Math.hypot(x - p.x, ds); if (dd < p.r) h -= p.d * (0.5 + 0.5 * Math.cos((dd / p.r) * Math.PI)); } }
  return h;
}

/* ---------- procedural textures ---------- */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const dirtTex = () => canvasTex(512, 512, g => {
  const grd = g.createLinearGradient(0, 0, 512, 0);
  grd.addColorStop(0, '#a87c46'); grd.addColorStop(0.18, '#c39a5f'); grd.addColorStop(0.5, '#d2ab72'); grd.addColorStop(0.82, '#c39a5f'); grd.addColorStop(1, '#9c7140');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = ['#b3894f', '#d4af74', '#a87c46', '#e0c08a', '#8f683c'][i % 5]; g.fillRect(rnd(0, 512), rnd(0, 512), rnd(1, 5), rnd(1, 3)); }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(110,82,48,${rnd(.15, .4)})`; g.beginPath(); g.ellipse(rnd(0, 512), rnd(0, 512), rnd(6, 26), rnd(3, 9), rnd(0, 3), 0, 7); g.fill(); }
  for (const fx of [0.16, 0.34, 0.66, 0.84]) { // dark polished wheel tracks
    g.fillStyle = 'rgba(96,68,38,.34)'; g.fillRect(fx * 512 - 13, 0, 26, 512);
    g.fillStyle = 'rgba(70,48,26,.3)'; g.fillRect(fx * 512 - 5, 0, 10, 512);
  }
  g.strokeStyle = 'rgba(80,56,30,.4)'; g.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) { let x = rnd(0, 512), y = rnd(0, 512); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd(-16, 16); y += rnd(6, 22); g.lineTo(x, y); } g.stroke(); } // cracks
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#c9b896', '#b8a888', '#9a8a76'][i % 3]; g.beginPath(); g.ellipse(rnd(0, 512), rnd(0, 512), rnd(2, 6), rnd(1.5, 4), rnd(0, 3), 0, 7); g.fill(); } // pebbles
}, 2, 46);
const grassTex = () => canvasTex(512, 512, g => {
  g.fillStyle = '#579c40'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${70 + i % 40},${140 + i % 50},60,.35)`; g.beginPath(); g.ellipse(rnd(0, 512), rnd(0, 512), rnd(24, 80), rnd(14, 44), rnd(0, 3), 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(150,124,72,.3)'; g.beginPath(); g.ellipse(rnd(0, 512), rnd(0, 512), rnd(10, 34), rnd(6, 16), rnd(0, 3), 0, 7); g.fill(); } // dry patches
  for (let i = 0; i < 11000; i++) { g.strokeStyle = ['#4c8c38', '#6fb653', '#84cc68', '#3f7d30', '#a8d86a'][i % 5]; g.lineWidth = 1.3; const x = rnd(0, 512), y = rnd(0, 512); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-3, 3), y - rnd(4, 9), x + rnd(-5, 5), y - rnd(7, 14)); g.stroke(); }
  for (let i = 0; i < 130; i++) { g.fillStyle = ['#ffd23f', '#ffffff', '#ff9ecb'][i % 3]; g.beginPath(); g.arc(rnd(0, 512), rnd(0, 512), rnd(1.6, 3.2), 0, 7); g.fill(); }
}, 16, 44);
const paddyTex = (wet: boolean) => canvasTex(256, 256, g => {
  g.fillStyle = wet ? '#7fb8a8' : '#6db84e'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 18) { g.fillStyle = wet ? 'rgba(190,230,220,.5)' : 'rgba(60,120,40,.45)'; g.fillRect(0, y, 256, wet ? 5 : 7); }
  for (let i = 0; i < 2600; i++) { g.strokeStyle = wet ? '#8fd07a' : ['#5da244', '#84cc68'][i % 2]; const x = rnd(0, 256), y = rnd(0, 256); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-2, 2), y - rnd(5, 11)); g.stroke(); }
}, 6, 30);
const woodTex = (base = '#a06a34', dark = '#7c4f22') => canvasTex(128, 128, g => { g.fillStyle = base; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 16) { g.fillStyle = dark; g.fillRect(0, y, 128, 2); } for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(90,55,20,${rnd(.12, .35)})`; const y = rnd(0, 128); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + rnd(-3, 3), 90, y + rnd(-3, 3), 128, y); g.stroke(); } });
const thatchTex = () => canvasTex(128, 128, g => { g.fillStyle = '#9c6a35'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 700; i++) { g.strokeStyle = ['#7c4f22', '#b98a4a', '#8a5f2e'][i % 3]; const x = rnd(0, 128), y = rnd(0, 128); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-3, 3), y + rnd(8, 18)); g.stroke(); } }, 3, 2);
const blanketTex = (c1: string, c2: string) => canvasTex(128, 128, g => { g.fillStyle = c1; g.fillRect(0, 0, 128, 128); g.fillStyle = c2; for (let y = 8; y < 128; y += 24) for (let x = 8; x < 128; x += 24) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-5, -5, 10, 10); g.restore(); } g.fillRect(0, 0, 128, 5); g.fillRect(0, 123, 128, 5); });

const matCache = new Map<string, THREE.Material>();
const M = (c: number, r = 0.82, flat = true) => { const k = `${c}|${r}|${flat}`; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.03, flatShading: flat })); return matCache.get(k)!; };
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m; }
const box = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), M(c), x, y, z, sh);
const sph = (r: number, c: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, sh = true) => { const m = mesh(new THREE.SphereGeometry(r, 16, 12), M(c, 0.78, true), x, y, z, sh); m.scale.set(sx, sy, sz); return m; };
const cyl = (r1: number, r2: number, h: number, c: number, x = 0, y = 0, z = 0, seg = 10, sh = true) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), M(c), x, y, z, sh);
const cone = (r: number, h: number, c: number, x = 0, y = 0, z = 0, seg = 10) => mesh(new THREE.ConeGeometry(r, h, seg), M(c), x, y, z);

type Leg = { hip: THREE.Group; knee: THREE.Group; phase: number };
function makeOx(color: number, accent: string, detail: boolean) {
  const g = new THREE.Group();
  g.add(sph(0.62, color, 0, 1.32, 0.05, 0.84, 0.88, 1.6));                       // barrel
  g.add(sph(0.5, color, 0, 1.38, -0.72, 0.88, 0.92, 0.9));                        // shoulders
  g.add(sph(0.48, color, 0, 1.36, 0.78, 0.9, 0.9, 0.85));                         // hips
  g.add(sph(0.34, color, 0, 1.76, -0.6, 0.85, 0.82, 1.05));                       // hump
  const neck = cyl(0.3, 0.42, 0.7, color, 0, 1.45, -1.02, 12); neck.rotation.x = 0.7; g.add(neck);
  const dew = cone(0.2, 0.75, color, 0, 0.95, -0.95, 8); dew.scale.set(0.55, 1, 1); dew.rotation.x = Math.PI; g.add(dew); // dewlap
  const ears: THREE.Mesh[] = [];
  const head = new THREE.Group(); head.position.set(0, 1.56, -1.28); g.add(head);
  head.add(sph(0.35, color, 0, 0.02, 0.05, 0.84, 0.98, 1.02));
  head.add(sph(0.27, color, 0, 0.2, -0.08, 0.95, 0.7, 0.9));                      // forehead
  head.add(sph(0.21, 0xe3ac8e, 0, -0.16, -0.3, 1.08, 0.78, 0.85));                // muzzle
  for (const s of [-1, 1]) {
    const nos = mesh(new THREE.TorusGeometry(0.05, 0.022, 6, 10), M(0x6e4030, 0.6), s * 0.1, -0.14, -0.47, false); head.add(nos);
    head.add(sph(0.062, 0x140d08, s * 0.25, 0.12, -0.2, 1, 1, 1, false));          // eye
    head.add(sph(0.02, 0xffffff, s * 0.27, 0.16, -0.25, 1, 1, 1, false));
    const lid = sph(0.075, color, s * 0.25, 0.17, -0.19, 1, 0.55, 1, false); head.add(lid);
    // horn: tapered segments along a curve out then up
    const hp: [number, number][] = [[s * 0.2, 0.3], [s * 0.44, 0.4], [s * 0.56, 0.66], [s * 0.5, 0.92]];
    for (let i = 0; i < 3; i++) { const [x1, y1] = hp[i], [x2, y2] = hp[i + 1]; const len = Math.hypot(x2 - x1, y2 - y1); const seg = cyl(0.055 - i * 0.014, 0.068 - i * 0.014, len + 0.04, i === 2 ? 0x8a6a42 : 0xf3e5c8, (x1 + x2) / 2, (y1 + y2) / 2, 0.02, 8); seg.rotation.z = -Math.atan2(x2 - x1, y2 - y1); head.add(seg); }
    const ear = sph(0.15, color, s * 0.42, 0.02, 0.1, 1.55, 0.42, 0.8); ear.rotation.z = s * -0.45; ear.name = 'ear' + s; head.add(ear); ears.push(ear);
    head.add(sph(0.1, 0xe8b7a0, s * 0.46, 0.0, 0.12, 1.4, 0.3, 0.65, false));
  }
  const garland: THREE.Mesh[] = [], bells: THREE.Mesh[] = [];
  const nG = detail ? 14 : 10;
  for (let i = 0; i < nG; i++) { const a = (i / nG) * Math.PI * 2; const f = sph(0.075, 0xffd23f, Math.cos(a) * 0.44, 1.4 + Math.sin(a) * 0.44, -0.98, 1, 1, 1, false); g.add(f); garland.push(f); if (i % 2) g.add(sph(0.05, 0x3f9e4d, Math.cos(a + 0.2) * 0.46, 1.4 + Math.sin(a + 0.2) * 0.46, -0.96, 1.4, 0.5, 0.8, false)); }
  for (let i = -2; i <= 2; i++) { const b = sph(0.065, 0xffc93c, i * 0.17, 0.9, -1.02, 1, 1.15, 1, false); g.add(b); bells.push(b); }
  const blMat = new THREE.MeshStandardMaterial({ map: blanketTex(accent, '#ffd23f'), roughness: 0.9 });
  const blanket = mesh(new THREE.BoxGeometry(0.92, 0.055, 0.82), blMat, 0, 1.84, 0.32); blanket.rotation.x = 0.05; g.add(blanket);
  for (const s of [-1, 1]) { const drape = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.82), blMat, s * 0.5, 1.68, 0.32); g.add(drape); }
  const legs: Leg[] = [];
  const pos: [number, number, number][] = [[-0.35, -0.68, 0], [0.35, -0.68, Math.PI], [-0.35, 0.72, Math.PI], [0.35, 0.72, 0]];
  for (const [x, z, ph] of pos) {
    const hip = new THREE.Group(); hip.position.set(x, 1.1, z); g.add(hip);
    hip.add(sph(0.19, color, 0, -0.08, 0, 0.85, 1.25, 1));                        // thigh muscle
    hip.add(cyl(0.105, 0.08, 0.55, color, 0, -0.32, 0, 9));
    const knee = new THREE.Group(); knee.position.set(0, -0.6, 0); hip.add(knee);
    knee.add(sph(0.09, color, 0, 0, 0, 1, 1, 1, false));
    knee.add(cyl(0.07, 0.052, 0.44, color, 0, -0.22, 0, 8));
    for (const s of [-1, 1]) knee.add(box(0.062, 0.1, 0.17, 0x3a2a1e, s * 0.038, -0.47, -0.03)); // split hoof
    legs.push({ hip, knee, phase: ph });
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.66, 1.0); g.add(tail);
  const t1 = cyl(0.035, 0.026, 0.8, color, 0, -0.4, 0.08, 7); t1.rotation.x = 0.18; tail.add(t1);
  tail.add(sph(0.1, 0x3a2a1e, 0, -0.86, 0.16, 0.8, 1.5, 0.8));
  if (detail) { // coat patches + lighter belly + forehead tuft
    for (const [px, py, pz, pr] of [[-0.42, 1.5, -0.25, 0.3], [0.44, 1.42, 0.35, 0.26], [-0.4, 1.3, 0.62, 0.22]] as const)
      g.add(sph(pr, 0xffffff, px, py, pz, 0.35, 0.9, 1.15, false)).children;
    g.children.slice(-3).forEach(m => { (m as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.9, transparent: true, opacity: 0.5 }); });
    g.add(sph(0.42, 0xf7efe0, 0, 0.92, 0.05, 0.8, 0.55, 1.5, false));
    head.add(sph(0.17, 0x4a3421, 0, 0.34, -0.04, 1.05, 0.55, 1, false)); // tuft between horns
  }
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });
  g.traverse(o => { const mm = o as THREE.Mesh; const mt = mm.material as THREE.MeshStandardMaterial; if (mt && mt.color && mt.color.getHex() === color) mm.material = bodyMat; });
  return { g, legs, head, tail, garland, bells, bodyMat, ears };
}

function makeWheel(r: number, rimC: number, spokeC: number) {
  const w = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({ color: rimC, roughness: 0.55, flatShading: true });
  const spokeMat = new THREE.MeshStandardMaterial({ color: spokeC, roughness: 0.6, flatShading: true });
  w.add(mesh(new THREE.TorusGeometry(r, 0.075, 10, 32), rimMat));
  w.add(mesh(new THREE.TorusGeometry(r + 0.045, 0.035, 8, 32), M(0x4a3421, 0.9)));  // iron tyre
  w.add(mesh(new THREE.TorusGeometry(r * 0.68, 0.032, 8, 26), spokeMat));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const sp = mesh(new THREE.CylinderGeometry(0.03, 0.038, r * 0.97, 6), spokeMat, Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, 0); sp.rotation.z = a - Math.PI / 2; w.add(sp); }
  const hub = cyl(0.17, 0.17, 0.26, 0x7a4a22, 0, 0, 0, 12); hub.rotation.x = Math.PI / 2; w.add(hub);
  w.add(sph(0.1, 0xffc93c, 0, 0, 0.14, 1, 1, 0.7, false));
  return { w, rimMat, spokeMat };
}

/* Bag equipped character -> 3D driver outfit/hair/accessory */
const DRIVER_STYLES: Record<string, { skin: number; top: number; trim: number; bottom: [string, string]; hair: 'wrap'|'long'|'bun'|'short'|'crown'; female?: boolean; garland?: boolean; silver?: boolean; jersey?: boolean }> = {
  'taikpon-boy':  { skin: 0xc98a5e, top: 0xf2f0e6, trim: 0xc23b4e, bottom: ['#3a5a8c', '#ffd23f'], hair: 'wrap' },
  'acheik-girl':  { skin: 0xe0aa7e, top: 0xa21caf, trim: 0xffd23f, bottom: ['#7c1d9e', '#f0abfc'], hair: 'long', female: true },
  'shan-girl':    { skin: 0xe8b48c, top: 0xf7f3ea, trim: 0xd94f70, bottom: ['#2e3a5c', '#c0c8d8'], hair: 'bun', female: true, silver: true },
  'football-boy': { skin: 0xb87a4e, top: 0x1d9e4b, trim: 0xffffff, bottom: ['#14532d', '#ffffff'], hair: 'short', jersey: true },
  'thingyan-girl':{ skin: 0xe0aa7e, top: 0xff7b54, trim: 0xffd23f, bottom: ['#0e8a7a', '#ffe08a'], hair: 'long', female: true, garland: true },
  'royal-prince': { skin: 0xd99a68, top: 0xb91c1c, trim: 0xffc93c, bottom: ['#8c1d18', '#ffc93c'], hair: 'crown' },
};
const driverStyle = (id: string) => DRIVER_STYLES[id] || DRIVER_STYLES['taikpon-boy'];
function nameSprite(name: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(18,30,50,.82)'; const r = 34;
  g.beginPath(); g.roundRect(56, 18, 400, 82, r); g.fill();
  g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#fff'; g.font = '900 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 256, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
  sp.scale.set(1.9, 0.475, 1); sp.renderOrder = 9; return sp;
}

type Rig = ReturnType<typeof makeRig>;
function makeRig(cfg: Equip, oxColors: [number, number], accent: string, detail = true, driverId = 'taikpon-boy') {
  const rig = new THREE.Group();
  const oxA = makeOx(oxColors[0], accent, detail); oxA.g.position.set(-0.8, 0, -2.55); rig.add(oxA.g);
  const oxB = makeOx(oxColors[1], accent, detail); oxB.g.position.set(0.8, 0, -2.55); rig.add(oxB.g);
  const wood = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.9 });
  const yokeMat = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.85 });
  const yoke = mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.4, 9), yokeMat, 0, 1.82, -3.55); yoke.rotation.z = Math.PI / 2; rig.add(yoke);
  for (const s of [-1, 1]) { // yoke pads + neck straps on oxen
    const pad = mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 14), M(0x8c5a3a, 0.95), s * 0.8, 1.62, -3.5); pad.rotation.y = 0.25; rig.add(pad);
    const strap = mesh(new THREE.TorusGeometry(0.52, 0.035, 6, 18), M(0x6e4525, 0.9), s * 0.8, 1.34, -2.75); rig.add(strap);
    const nose = mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 14), M(0xb03a2e, 0.8), s * 0.8, 1.42, -3.98, false); nose.rotation.x = 0.5; rig.add(nose);
  }
  for (const s of [-1, 1]) { rig.add(sph(0.1, 0xffc93c, s * 1.22, 1.82, -3.55, 1, 1, 1, false)); const shaft = mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.7, 8), wood, s * 0.8, 1.38, -1.2); shaft.rotation.x = Math.PI / 2 - 0.15; rig.add(shaft); }
  const cart = new THREE.Group(); cart.position.set(0, 0, 0.55); rig.add(cart);
  const blob = mesh(new THREE.CircleGeometry(2.5, 24), new THREE.MeshBasicMaterial({ color: 0x2a1c0c, transparent: true, opacity: 0.2, depthWrite: false }), 0, 0.03, -1.1, false);
  blob.rotation.x = -Math.PI / 2; blob.scale.set(0.85, 1.55, 1); blob.receiveShadow = false; rig.add(blob);
  for (let i = 0; i < 6; i++) cart.add(mesh(new THREE.BoxGeometry(0.35, 0.09, 2.55), wood, -0.92 + i * 0.37, 1.32, 0));
  const panelMat = new THREE.MeshStandardMaterial({ color: itemOf('cart', cfg.cart).c1, roughness: 0.65, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: itemOf('cart', cfg.cart).c2, roughness: 0.5, flatShading: true });
  const bells: THREE.Mesh[] = [...oxA.bells, ...oxB.bells], garland: THREE.Mesh[] = [...oxA.garland, ...oxB.garland];
  for (const s of [-1, 1]) {
    cart.add(mesh(new THREE.BoxGeometry(0.08, 0.58, 2.55), panelMat, s * 1.1, 1.68, 0));
    cart.add(mesh(new THREE.BoxGeometry(0.11, 0.13, 2.62), trimMat, s * 1.1, 2.0, 0));
    cart.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 2.62), trimMat, s * 1.1, 1.4, 0));
    for (let i = 0; i < 5; i++) { const d = mesh(new THREE.BoxGeometry(0.03, 0.2, 0.2), trimMat, s * 1.15, 1.68, -0.95 + i * 0.48, false); d.rotation.x = Math.PI / 4; cart.add(d); }
    for (let i = 0; i < 4; i++) cart.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 7), wood, s * 1.1, 1.7, -1.15 + i * 0.77));
    const nb = detail ? 7 : 5;
    for (let i = 0; i < nb; i++) { const b = sph(0.07, 0xffc93c, s * 1.19, 1.34, -1.1 + i * (2.2 / (nb - 1)), 1, 1.2, 1, false); cart.add(b); bells.push(b); }
    const ng = detail ? 9 : 7;
    for (let i = 0; i < ng; i++) { const f = sph(0.08, 0xffd23f, s * 1.16, 2.06 - Math.abs(i - (ng - 1) / 2) * 0.03, -1.18 + i * (2.36 / (ng - 1)), 1, 1, 1, false); cart.add(f); garland.push(f); }
  }
  cart.add(mesh(new THREE.BoxGeometry(2.28, 0.58, 0.08), panelMat, 0, 1.68, 1.28));
  cart.add(mesh(new THREE.BoxGeometry(2.28, 0.13, 0.11), trimMat, 0, 2.0, 1.28));
  // cargo: sacks, basket, pots
  for (const [x, z, c] of [[-0.52, 0.78, 0xe8d9b0], [0.42, 0.82, 0xd9c48f], [-0.05, 0.35, 0xcbb27e]] as const) {
    cart.add(sph(0.42, c, x, 1.74, z, 1, 0.88, 1)); cart.add(cone(0.14, 0.24, c, x, 2.12, z, 8));
    const tie = mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 12), M(0x8a5a2e), x, 2.02, z, false); tie.rotation.x = Math.PI / 2; cart.add(tie);
  }
  const basket = mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.5, 12, 1, true), new THREE.MeshStandardMaterial({ map: woodTex('#c98a4b', '#9c6a35'), roughness: 0.95, side: THREE.DoubleSide }), 0.62, 1.66, 0.02); cart.add(basket);
  cart.add(sph(0.3, 0x7fae4c, 0.62, 1.92, 0.02, 1, 0.55, 1, false));
  for (const [x, z] of [[-0.68, -0.05], [-0.4, -0.32]] as const) { cart.add(sph(0.2, 0xa85a38, x, 1.56, z, 1, 1.1, 1)); cart.add(cyl(0.09, 0.12, 0.16, 0x8c4a2e, x, 1.82, z, 9)); }
  for (const sd of [-1, 1]) { // hanging lanterns + footrest + painted diamond row on panels
    const lant = sph(0.11, 0xffb84d, sd * 1.22, 1.78, -1.28, 1, 1.2, 1, false);
    (lant.material as THREE.MeshStandardMaterial) = new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xcc7700, emissiveIntensity: 0.55, roughness: 0.6 });
    cart.add(lant); cart.add(cyl(0.015, 0.015, 0.22, 0x4a2e18, sd * 1.22, 1.98, -1.28, 5, false));
  }
  cart.add(mesh(new THREE.BoxGeometry(1.5, 0.07, 0.34), wood, 0, 0.98, -1.42)); // driver footrest
  // flags: segmented cloth, vertices waved in loop
  const flagMat = new THREE.MeshStandardMaterial({ color: itemOf('flags', cfg.flags).c1, roughness: 0.8, side: THREE.DoubleSide });
  const flagMat2 = new THREE.MeshStandardMaterial({ color: itemOf('flags', cfg.flags).c2, roughness: 0.8, side: THREE.DoubleSide });
  const flags: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    cart.add(cyl(0.028, 0.035, 1.65, 0x7a4a22, s * 1.04, 2.7, 1.2, 7));
    cart.add(sph(0.06, 0xffc93c, s * 1.04, 3.56, 1.2, 1, 1, 1, false));
    const cloth = mesh(new THREE.PlaneGeometry(0.72, 0.4, 8, 3), s < 0 ? flagMat : flagMat2, s * 1.04, 3.3, 1.58, false);
    cloth.rotation.y = Math.PI / 2; cart.add(cloth); flags.push(cloth);
  }
  const axle = cyl(0.07, 0.07, 2.8, 0x5a3a1e, 0, 1.02, 0.28, 9); axle.rotation.z = Math.PI / 2; cart.add(axle);
  const mkWheelAt = (x: number) => { const inner = makeWheel(1.02, itemOf('wheel', cfg.wheel).c1, itemOf('wheel', cfg.wheel).c2);
    const holder = new THREE.Group(); holder.position.set(x, 1.02, 0.28); holder.rotation.y = Math.PI / 2; holder.add(inner.w); cart.add(holder);
    const mud = mesh(new THREE.TorusGeometry(1.14, 0.045, 6, 18, Math.PI * 0.85), panelMat, x, 1.05, 0.28, false); mud.rotation.y = Math.PI / 2; mud.rotation.x = 0.15; cart.add(mud);
    return { w: holder, spin: inner.w, rimMat: inner.rimMat, spokeMat: inner.spokeMat }; };
  const wl = mkWheelAt(-1.36), wr2 = mkWheelAt(1.36);
  // driver = player's equipped Bag character (outfit/hair/accessory per character)
  const ds = driverStyle(driverId);
  const driver = new THREE.Group(); driver.position.set(0, 1.42, -0.88); cart.add(driver);
  const seat = mesh(new THREE.BoxGeometry(0.85, 0.13, 0.55), new THREE.MeshStandardMaterial({ map: blanketTex('#' + ds.trim.toString(16).padStart(6, '0'), '#ffd23f'), roughness: 0.9 }), 0, 0.02, 0.08); driver.add(seat);
  const longyi = mesh(new THREE.CylinderGeometry(0.25, 0.45, 0.46, 14), new THREE.MeshStandardMaterial({ map: blanketTex(ds.bottom[0], ds.bottom[1]), roughness: 0.9 }), 0, 0.2, 0.05); longyi.name = 'fpHide'; driver.add(longyi);
  for (const sd of [-1, 1]) { // legs + feet — VISIBLE in first-person
    const thigh = cyl(0.085, 0.07, 0.5, ds.jersey ? ds.skin : new THREE.Color(ds.bottom[0]).getHex(), sd * 0.2, 0.14, -0.22, 9); thigh.rotation.set(1.35, 0, sd * 0.55); driver.add(thigh);
    const shin = cyl(0.06, 0.05, 0.46, ds.skin, sd * 0.34, -0.08, -0.42, 8); shin.rotation.x = 0.25; driver.add(shin);
    const foot = box(0.09, 0.045, 0.24, ds.skin, sd * 0.35, -0.3, -0.5); driver.add(foot);
    driver.add(box(0.11, 0.025, 0.27, 0x8a5a2e, sd * 0.35, -0.335, -0.5, false)); // sandal
  }
  const torso = cyl(0.2, 0.26, 0.62, ds.top, 0, 0.68, 0, 14); torso.name = 'fpHide'; driver.add(torso);
  const chest = sph(0.22, ds.top, 0, 0.92, -0.02, 1.05, 0.75, 0.9); chest.name = 'fpHide'; driver.add(chest);
  { const sash = box(0.44, 0.13, 0.34, ds.trim, 0, 0.44, 0, false); sash.name = 'fpHide'; driver.add(sash);
    const collar = mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 16), M(ds.trim, 0.7), 0, 0.99, 0, false); collar.rotation.x = Math.PI / 2 - 0.2; collar.name = 'fpHide'; driver.add(collar);
    if (ds.jersey) { const num = box(0.2, 0.26, 0.03, 0xffffff, 0, 0.74, 0.24, false); num.name = 'fpHide'; driver.add(num); }
    if (ds.garland || ds.silver) for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 1.9; const bead = sph(0.04, ds.silver ? 0xe8edf2 : (k % 2 ? 0xffd23f : 0xff7b54), Math.sin(a) * 0.2, 0.86 - Math.cos(a) * 0.1, -0.2, 1, 1, 1, false); bead.name = 'fpHide'; driver.add(bead); }
  }
  const headG = new THREE.Group(); headG.position.set(0, 1.22, 0); driver.add(headG);
  headG.add(sph(0.21, ds.skin, 0, 0, 0, 0.92, 1.05, 0.95));
  headG.add(sph(0.045, ds.skin, 0, -0.03, -0.2, 0.8, 1.1, 0.7, false)); // nose
  for (const sd of [-1, 1]) {
    headG.add(sph(0.037, 0x140d08, sd * 0.075, 0.03, -0.18, 1, 1.3, 0.5, false));
    headG.add(sph(0.012, 0xffffff, sd * 0.085, 0.05, -0.2, 1, 1, 0.5, false));
    const brow = box(0.09, 0.018, 0.02, 0x2a1a10, sd * 0.075, 0.1, -0.19, false); brow.rotation.z = sd * -0.15; headG.add(brow);
    headG.add(sph(0.07, 0xf5e9c8, sd * 0.15, -0.05, -0.14, 1, 1, 0.35, false)); // thanaka
    headG.add(sph(0.055, ds.skin, sd * 0.2, 0, 0, 0.45, 0.8, 0.7, false)); // ears
    if (ds.silver) headG.add(sph(0.032, 0xe8edf2, sd * 0.21, -0.09, 0, 1, 1.4, 1, false)); // silver earrings
  }
  const smile = mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI), M(0x7a3a22, 0.6), 0, -0.08, -0.18, false); smile.rotation.z = Math.PI; headG.add(smile);
  const hairC = 0x1c130c;
  if (ds.hair === 'wrap') {
    const wrap = mesh(new THREE.TorusGeometry(0.19, 0.09, 9, 16), M(0xe8dcc0, 0.9), 0, 0.16, 0); wrap.rotation.x = Math.PI / 2 - 0.25; headG.add(wrap);
    headG.add(sph(0.11, 0xe8dcc0, 0.17, 0.32, 0, 1, 0.85, 1));
    headG.add(sph(0.16, hairC, 0, 0.13, 0.06, 0.95, 0.6, 0.95, false));
  } else if (ds.hair === 'long') {
    headG.add(sph(0.22, hairC, 0, 0.1, 0.05, 0.98, 0.95, 1));
    const back = box(0.34, 0.72, 0.13, hairC, 0, -0.3, 0.17); back.rotation.x = 0.08; headG.add(back);
    for (const sd of [-1, 1]) headG.add(box(0.09, 0.5, 0.1, hairC, sd * 0.19, -0.18, -0.05));
    for (let k = 0; k < 5; k++) headG.add(sph(0.045, k % 2 ? 0xffd23f : 0xff7b9e, -0.14 + k * 0.07, 0.24 - Math.abs(k - 2) * 0.02, -0.13, 1, 1, 1, false)); // flower hairpin row
  } else if (ds.hair === 'bun') {
    headG.add(sph(0.215, hairC, 0, 0.1, 0.04, 0.98, 0.9, 1));
    headG.add(sph(0.12, hairC, 0, 0.32, 0.08, 1, 0.9, 1));
    const pin = cyl(0.016, 0.016, 0.34, 0xe8edf2, 0, 0.34, 0.08, 6, false); pin.rotation.z = Math.PI / 2.3; headG.add(pin);
    headG.add(sph(0.05, 0xffd23f, 0.15, 0.4, 0.08, 1, 1, 1, false));
  } else if (ds.hair === 'crown') {
    headG.add(sph(0.2, hairC, 0, 0.12, 0.05, 0.95, 0.7, 0.95, false));
    const band = cyl(0.2, 0.21, 0.13, 0xffc93c, 0, 0.24, 0, 14); headG.add(band);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; headG.add(cone(0.045, 0.2, 0xffd23f, Math.cos(a) * 0.17, 0.4, Math.sin(a) * 0.17, 6)); }
    headG.add(cone(0.07, 0.34, 0xffc93c, 0, 0.52, 0, 8));
    headG.add(sph(0.045, 0xd81f4e, 0, 0.24, -0.2, 1, 1, 0.6, false));
  } else { // short sporty hair + headband
    headG.add(sph(0.215, hairC, 0, 0.11, 0.04, 0.98, 0.85, 1));
    const hb = mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 16), M(0xffd23f, 0.7), 0, 0.13, 0, false); hb.rotation.x = Math.PI / 2 - 0.18; headG.add(hb);
  }
  const mkArm = (sd: number) => {
    const arm = new THREE.Group(); arm.position.set(sd * 0.26, 0.9, 0); driver.add(arm);
    arm.add(sph(0.095, ds.top, 0, -0.02, 0));                                    // shoulder/sleeve
    arm.add(cyl(0.072, 0.06, 0.34, ds.top, 0, -0.19, 0, 9));                     // upper arm sleeve
    arm.add(cyl(0.055, 0.046, 0.38, ds.skin, 0, -0.52, 0, 8));                   // forearm skin
    arm.add(sph(0.065, ds.skin, 0, -0.74, 0, 0.9, 1.15, 1, false));              // hand
    for (let f = 0; f < 4; f++) arm.add(cyl(0.013, 0.011, 0.09, ds.skin, -0.033 + f * 0.022, -0.83, -0.01, 5, false)); // fingers
    if (ds.silver || ds.garland) { const br = mesh(new THREE.TorusGeometry(0.058, 0.016, 6, 12), M(ds.silver ? 0xe8edf2 : 0xffc93c, 0.35), 0, -0.66, 0, false); br.rotation.x = Math.PI / 2; arm.add(br); }
    return arm;
  };
  const armL = mkArm(-1); armL.rotation.x = -0.95;
  const armR = mkArm(1); armR.rotation.x = -2.5;
  armR.add(cyl(0.018, 0.018, 0.85, 0x7a4a22, 0, -1.02, 0, 5));
  const whip = new THREE.Group(); whip.position.set(0, -1.42, 0); armR.add(whip);
  { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) { const f = i / 10; pts.push(new THREE.Vector3(Math.sin(f * 2.4) * 0.34 * f, -f * 0.55, -f * 1.15)); }
    const lash = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.016, 5), M(0x4a2e18, 0.9)); whip.add(lash); }
  // reins: from driver hands forward to each ox nose ring (visible in first-person)
  const reinMat = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.95 });
  for (const sd of [-1, 1]) {
    const pts = [new THREE.Vector3(sd * 0.24, 2.06, -0.62), new THREE.Vector3(sd * 0.42, 1.86, -1.7), new THREE.Vector3(sd * 0.62, 1.68, -2.8), new THREE.Vector3(sd * 0.8, 1.46, -3.95)];
    rig.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.022, 6), reinMat));
  }
  const parts = { bells, garland, flagMat, flagMat2, panelMat, trimMat, wheelMats: [wl, wr2] };
  const apply = (c: Equip) => {
    const b = itemOf('bells', c.bells), gI = itemOf('garland', c.garland), f = itemOf('flags', c.flags), wh = itemOf('wheel', c.wheel), ct = itemOf('cart', c.cart);
    bells.forEach((m, i) => { m.visible = c.bells !== 'bells-none'; const mt = m.material as THREE.MeshStandardMaterial; if (mt === M(0xffc93c) || !(mt as any).userData?.own) { m.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.65 }); (m.material as any).userData.own = 1; } (m.material as THREE.MeshStandardMaterial).color.setHex(i % 3 === 2 ? b.c2 : b.c1); });
    garland.forEach((m, i) => { const mt = m.material as THREE.MeshStandardMaterial; if (!(mt as any).userData?.own) { m.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }); (m.material as any).userData.own = 1; } (m.material as THREE.MeshStandardMaterial).color.setHex(i % 2 ? gI.c2 : gI.c1); });
    flagMat.color.setHex(f.c1); flagMat2.color.setHex(f.c2);
    panelMat.color.setHex(ct.c1); trimMat.color.setHex(ct.c2);
    for (const w of [wl, wr2]) { w.rimMat.color.setHex(wh.c1); w.spokeMat.color.setHex(wh.c2); }
  };
  apply(cfg);
  const applyAll = (sv: Save) => {
    apply(sv.equip);
    const ox = oxOf(sv.ox), pw = partOf('wheels', sv.parts.wheels), pb = partOf('body', sv.parts.body), py = partOf('yoke', sv.parts.yoke);
    oxA.bodyMat.color.setHex(ox.c1); oxB.bodyMat.color.setHex(ox.c2);
    oxA.g.scale.setScalar(ox.scale); oxB.g.scale.setScalar(ox.scale * 0.99);
    for (const w of [wl, wr2]) { w.w.scale.setScalar(pw.scale); w.rimMat.color.setHex(pw.c1); }
    cart.scale.set(pb.scale, 1, pb.scale); panelMat.color.setHex(pb.c1);
    yoke.scale.set(py.scale, 1, py.scale); yokeMat.color.setHex(py.c1);
  };
  return { rig, cart, oxen: [oxA, oxB], wheels: [wl.spin, wr2.spin], flags, driver, armR, armL, headG, whip, apply, applyAll, parts, gait: Math.random() * 6, amp: 0, bellSwing: 0 };
}

function animateRig(r: Rig, t: number, speed: number, dt: number, phaseOff = 0) {
  const targetAmp = THREE.MathUtils.clamp(speed / 6.5, 0, 1);
  r.amp += (targetAmp - r.amp) * Math.min(1, dt * 3.2);
  r.gait += dt * speed * 0.86;                       // stride phase integrated from speed: no phase jumps, legs still at standstill
  const trot = r.gait + phaseOff, amp = r.amp;
  r.oxen.forEach((ox, oi) => {
    for (const leg of ox.legs) { const ph = trot + leg.phase + oi * 0.35;
      leg.hip.rotation.x = Math.sin(ph) * 0.54 * amp;
      leg.knee.rotation.x = (Math.max(0, Math.sin(ph + 0.9)) * 0.72 - Math.max(0, -Math.sin(ph)) * 0.12) * amp; }
    ox.g.position.y = Math.abs(Math.sin(trot + oi * 0.35)) * 0.06 * amp;
    ox.g.rotation.x = Math.sin(trot * 2 + oi * 0.35) * 0.012 * amp;
    const breathe = 1 + Math.sin(t * (1.6 + speed * 0.14) + oi * 2) * 0.012;
    ox.g.scale.y = (ox.g.scale.x) * breathe;
    ox.head.rotation.x = (Math.sin(trot * 0.5 + oi) * 0.07 * amp) + Math.sin(t * 1.1 + oi) * 0.03 - amp * 0.06;
    ox.head.rotation.y = Math.sin(t * 0.55 + oi * 2.1) * 0.13 * (1 - amp * 0.55);
    ox.tail.rotation.z = Math.sin(t * (2.2 + amp * 2.4) + oi * 1.4) * (0.3 + amp * 0.3);
    ox.tail.rotation.x = Math.sin(trot + oi) * 0.12 * amp;
    ox.ears.forEach((ear, ei) => { const flick = Math.max(0, Math.sin(t * 0.9 + oi * 3 + ei * 1.7)) > 0.965 ? Math.sin(t * 42) * 0.3 : 0;
      ear.rotation.x = Math.sin(trot * 2 + ei) * 0.1 * amp + flick; });
    ox.bells.forEach((b, bi) => { b.rotation.x = Math.sin(trot * 2 + bi * 0.7 + oi) * 0.4 * amp; });
    ox.garland.forEach((f, fi) => { const baseY = (f.userData.baseY ??= f.position.y); f.position.y = baseY + Math.sin(t * 6 + fi) * 0.012 * amp; });
  });
  const ground = speed * 0.45;                        // visual ground speed (world units/s)
  r.wheels.forEach(w => { w.rotation.z += (ground / 1.02) * dt; });  // roll about axle, matched to ground
  r.cart.position.y = Math.sin(t * 13 + phaseOff) * 0.02 * amp;
  r.cart.rotation.z = Math.sin(t * 6.5 + phaseOff) * 0.013 * (0.3 + amp);
  r.cart.rotation.x = Math.sin(t * 9 + phaseOff) * 0.01 * (0.3 + amp);
  r.armR.rotation.x = -2.5 + Math.sin(t * 3.6 + phaseOff) * 0.38 * (0.25 + amp);
  r.driver.position.y = 1.42 + Math.abs(Math.sin(trot)) * 0.04 * amp + Math.sin(t * 1.8 + phaseOff) * 0.008;
  r.driver.rotation.x = Math.sin(trot * 2) * 0.03 * amp;
  r.headG.rotation.y = Math.sin(t * 0.8 + phaseOff) * 0.18 * (1 - amp * 0.4);
  r.headG.rotation.x = Math.sin(trot * 2 + 0.6) * 0.035 * amp;
  r.flags.forEach((f, i) => {
    const pos = (f.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
    const base = (f.geometry as any).userData.base || ((f.geometry as any).userData.base = Float32Array.from(pos.array as Float32Array));
    for (let v = 0; v < pos.count; v++) { const x = base[v * 3]; pos.setZ(v, Math.sin(t * (7 + speed * 0.7) + x * 6 + i * 2) * (0.03 + amp * 0.055) * (x + 0.36)); }
    pos.needsUpdate = true; f.geometry.computeVertexNormals();
  });
}

/* ---------- scenery ---------- */
function makeTree(s = 1) {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.13 * s, 0.22 * s, 1.7 * s, 8), new THREE.MeshStandardMaterial({ map: woodTex('#6b4423', '#4e3016'), roughness: 1 }), 0, 0.85 * s, 0); g.add(trunk);
  for (const a of [0.7, 2.4, 4.2]) { const br = cyl(0.05 * s, 0.08 * s, 0.9 * s, 0x6b4423, Math.cos(a) * 0.35 * s, 1.85 * s, Math.sin(a) * 0.35 * s, 6); br.rotation.set(Math.sin(a) * 0.7, 0, Math.cos(a) * -0.7); g.add(br); }
  const greens = [0x2f7a38, 0x3e8e41, 0x57a84b, 0x6cb85a];
  g.add(sph(1.0 * s, greens[1], 0, 2.45 * s, 0, 1, 0.92, 1));
  g.add(sph(0.72 * s, greens[2], 0.62 * s, 2.05 * s, 0.28 * s));
  g.add(sph(0.68 * s, greens[0], -0.6 * s, 2.1 * s, -0.24 * s));
  g.add(sph(0.55 * s, greens[3], 0.1 * s, 2.95 * s, -0.3 * s));
  g.add(sph(0.5 * s, greens[2], -0.25 * s, 2.8 * s, 0.42 * s));
  for (let i = 0; i < 5; i++) g.add(sph(0.07 * s, 0xff8c42, rnd(-0.8, 0.8) * s, rnd(1.9, 2.7) * s, rnd(-0.8, 0.8) * s, 1, 1, 1, false));
  for (let i = 0; i < 7; i++) { const a = rnd(0, 6.3), rr = rnd(0.55, 1.05) * s; g.add(sph(rnd(0.34, 0.55) * s, greens[i % 4], Math.cos(a) * rr, rnd(1.95, 2.8) * s, Math.sin(a) * rr)); } // leafy clusters
  for (let i = 0; i < 4; i++) { const a = i * 1.7; const root = cyl(0.045 * s, 0.09 * s, 0.55 * s, 0x5a3a1e, Math.cos(a) * 0.24 * s, 0.16 * s, Math.sin(a) * 0.24 * s, 6); root.rotation.set(Math.sin(a) * 0.75, 0, Math.cos(a) * -0.75); g.add(root); }
  g.add(sph(0.5 * s, 0x4c9a3e, 0.55 * s, 0.22 * s, 0.4 * s, 1.2, 0.55, 1.2, false)); // bush at base
  return g;
}
function makePalm(s = 1) {
  const g = new THREE.Group();
  let x = 0; for (let i = 0; i < 4; i++) { const seg = cyl(0.1 * s, 0.13 * s, 0.95 * s, 0x8a6a42, x, (0.45 + i * 0.9) * s, 0, 8); seg.rotation.z = -0.06 * i; g.add(seg); x += 0.09 * s * i * 0.4; }
  const topY = 3.85 * s, topX = x;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const fr = box(0.17 * s, 0.035 * s, 1.65 * s, i % 2 ? 0x3f9e4d : 0x2f8a3e, topX + Math.cos(a) * 0.78 * s, topY, Math.sin(a) * 0.78 * s);
    fr.rotation.y = -a + Math.PI / 2; fr.rotation.x = 0.0; fr.rotateX(0.42); g.add(fr);
    const tip = box(0.13 * s, 0.03 * s, 0.95 * s, i % 2 ? 0x359544 : 0x2f8a3e, topX + Math.cos(a) * 1.42 * s, topY - 0.34 * s, Math.sin(a) * 1.42 * s);
    tip.rotation.y = -a + Math.PI / 2; tip.rotateX(0.95); g.add(tip);
  }
  for (let i = 0; i < 3; i++) { g.add(sph(0.15 * s, 0x7a4a22, topX + Math.cos(i * 2.1) * 0.2 * s, topY - 0.28 * s, Math.sin(i * 2.1) * 0.2 * s)); g.add(cyl(0.09 * s, 0.11 * s, 0.22 * s, 0xa85a38, topX + Math.cos(i * 2.1 + 1) * 0.3 * s, topY - 0.55 * s, Math.sin(i * 2.1 + 1) * 0.3 * s, 8)); }
  return g;
}
function makeHouse(c: number) {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.85, -0.65], [0.85, -0.65], [-0.85, 0.65], [0.85, 0.65], [0, 0]] as const) g.add(cyl(0.07, 0.08, 1.05, 0x6b4423, x, 0.52, z, 7));
  const wall = mesh(new THREE.BoxGeometry(2.1, 1.25, 1.7), new THREE.MeshStandardMaterial({ map: woodTex('#' + c.toString(16).padStart(6, '0'), '#8a6a42'), roughness: 0.95 }), 0, 1.68, 0); g.add(wall);
  const roof = mesh(new THREE.ConeGeometry(1.9, 1.05, 4), new THREE.MeshStandardMaterial({ map: thatchTex(), roughness: 1, flatShading: true }), 0, 2.85, 0);
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.05, 1, 0.85); g.add(roof);
  g.add(box(0.55, 0.9, 0.06, 0x4a2e18, 0, 1.5, 0.87));
  for (const s of [-1, 1]) { g.add(box(0.48, 0.48, 0.06, 0xffe9a8, s * 0.65, 1.85, 0.87, false)); g.add(box(0.52, 0.06, 0.08, 0x6b4423, s * 0.65, 2.12, 0.87, false)); }
  g.add(box(2.3, 0.08, 0.7, 0x8a5a2e, 0, 1.08, 1.05)); // porch
  const pot = sph(0.24, 0xa85a38, 0.95, 0.24, 1.0, 1, 1.1, 1); g.add(pot);
  for (let i = 0; i < 4; i++) g.add(box(0.62, 0.07, 0.26, 0x8a5a2e, 0, 0.16 + i * 0.26, 1.62 - i * 0.24)); // stairs
  for (const sd of [-1, 1]) { g.add(box(0.06, 0.62, 0.06, 0x6b4423, sd * 0.65, 1.85, 0.9, false)); g.add(box(0.5, 0.06, 0.06, 0x6b4423, sd * 0.65, 1.85, 0.9, false)); } // window crosses
  const line = cyl(0.012, 0.012, 1.9, 0x555555, -1.55, 1.55, 0.7, 5, false); line.rotation.z = Math.PI / 2; g.add(line); // clothesline
  [0xc23b4e, 0x2563c9, 0xffd23f].forEach((cc, i) => g.add(box(0.42, 0.55, 0.03, cc, -2.15 + i * 0.58, 1.26, 0.7, false)));
  const hay = cone(0.62, 1.15, 0xe3c26a, 1.75, 0.58, -0.5, 11); g.add(hay); // haystack
  g.add(cyl(0.3, 0.36, 0.55, 0xc98a4b, -1.3, 0.28, 1.15, 10)); // basket
  return g;
}
function makeStall(c: number) {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]] as const) g.add(cyl(0.05, 0.05, 1.7, 0x7a4a22, x, 0.85, z, 7));
  const canopy = box(2.3, 0.07, 1.5, c, 0, 1.82, 0); canopy.rotation.z = 0.1; g.add(canopy);
  for (let i = 0; i < 5; i++) g.add(box(0.34, 0.09, 1.52, i % 2 ? 0xffffff : c, -0.92 + i * 0.46, 1.86, 0, false));
  g.add(box(2.0, 0.12, 1.0, 0x8a5a2e, 0, 0.78, 0));
  const goods = [0xff8c42, 0xffd23f, 0x7fae4c, 0xc23b4e, 0xff7b9e];
  for (let i = 0; i < 14; i++) g.add(sph(0.13, goods[i % 5], -0.85 + (i % 7) * 0.28, 0.95 + Math.floor(i / 7) * 0.18, (i % 3 - 1) * 0.26, 1, 0.9, 1, false));
  for (const sd of [-1, 1]) { g.add(cyl(0.3, 0.22, 0.45, 0xc98a4b, sd * 0.75, 0.23, 0.75, 10)); g.add(sph(0.26, goods[sd > 0 ? 1 : 3], sd * 0.75, 0.5, 0.75, 1, 0.6, 1, false)); }
  return g;
}
function makeBanana(s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.11 * s, 0.16 * s, 1.9 * s, 0x6fae4e, 0, 0.95 * s, 0, 8));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2;
    const leaf = box(0.34 * s, 0.03 * s, 1.7 * s, i % 2 ? 0x4c9a3e : 0x5db84e, Math.cos(a) * 0.8 * s, 2.05 * s, Math.sin(a) * 0.8 * s);
    leaf.rotation.y = -a + Math.PI / 2; leaf.rotateX(0.55 + (i % 3) * 0.14); g.add(leaf); }
  g.add(sph(0.16 * s, 0x8c2a4a, 0.25 * s, 1.55 * s, 0.2 * s, 0.8, 1.3, 0.8, false));
  return g;
}
function makeBamboo(s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) { const x = rnd(-0.45, 0.45) * s, z = rnd(-0.45, 0.45) * s, h = rnd(2.6, 3.9) * s;
    g.add(cyl(0.045 * s, 0.06 * s, h, i % 2 ? 0x7fae4c : 0x5d9c46, x, h / 2, z, 7));
    for (let k = 0; k < 4; k++) g.add(sph(rnd(0.3, 0.48) * s, 0x4c9a3e, x + rnd(-0.3, 0.3) * s, h * rnd(0.55, 1), z + rnd(-0.3, 0.3) * s, 1.2, 0.55, 1.2, false)); }
  return g;
}
function makeChicken(c: number) {
  const g = new THREE.Group();
  g.add(sph(0.16, c, 0, 0.24, 0, 0.9, 0.95, 1.2));
  const head = new THREE.Group(); head.position.set(0, 0.42, -0.16); g.add(head); g.userData.head = head;
  head.add(sph(0.09, c, 0, 0, 0)); head.add(cone(0.04, 0.12, 0xffb84d, 0, -0.02, -0.13, 6)).children;
  const beak = head.children[head.children.length - 1]; beak.rotation.x = -Math.PI / 2;
  head.add(sph(0.045, 0xd92b2b, 0, 0.1, 0, 0.6, 1, 1, false));
  const tail = cone(0.12, 0.34, c, 0, 0.42, 0.2, 7); tail.rotation.x = 0.8; g.add(tail);
  for (const sd of [-1, 1]) g.add(cyl(0.014, 0.014, 0.2, 0xffb84d, sd * 0.06, 0.08, 0, 5, false));
  return g;
}
function makeCloud() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, flatShading: true });
  for (let i = 0; i < 5; i++) { const s = mesh(new THREE.SphereGeometry(rnd(0.9, 1.7), 12, 9), m, i * 1.15 - 2.3, rnd(-0.25, 0.35), rnd(-0.5, 0.5), false); s.scale.y = 0.55; s.receiveShadow = false; g.add(s); }
  return g;
}

function disposeEnt(root: THREE.Object3D) {
  root.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.();
    const mt = m.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach(x => { (x as THREE.MeshStandardMaterial).map?.dispose?.(); x.dispose?.(); }); });
}
type Phase = 'intro' | 'shop' | 'countdown' | 'race' | 'paused' | 'finish';
type Ent = { o: THREE.Group; kind: 'coin' | 'obstacle' | 'boost' | 'water' | 'shield'; x: number; dist: number; taken: boolean; spin: number };

/* ---------- procedural audio: pentatonic music, wind, hoofbeats, bells (no assets) ---------- */
let audioMuted = typeof localStorage !== 'undefined' && localStorage.getItem('cart3d-muted') === '1';
let windGain: GainNode | null = null, musicTimer: ReturnType<typeof setInterval> | null = null, musicStep = 0;
const audioCtx = (): AudioContext | null => {
  try { const C = (beep as any); if (!C.ctx) C.ctx = new AudioContext(); if (C.ctx.state === 'suspended') C.ctx.resume(); return C.ctx; } catch { return null; }
};
const beep = (f: number, d = 0.12, type: OscillatorType = 'sine', vol = 0.12) => {
  if (audioMuted) return;
  try { const ctx = audioCtx(); if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d); } catch { /* no audio */ }
};
const thump = (vol = 0.1, freq = 90) => {           // hoofbeat / bump
  if (audioMuted) return;
  try { const ctx = audioCtx(); if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.1);
    g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.13); } catch { /* */ }
};
const jingle = (vol = 0.035) => { [2637, 3136, 3520].forEach((f, i) => setTimeout(() => beep(f, 0.14, 'sine', vol), i * 38)); };
function stopAmbience() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (windGain) { try { windGain.gain.value = 0; } catch { /* noop */ } }
  const ctx = (beep as any).ctx as AudioContext | undefined;
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => undefined);
}
function startAmbience() {
  const ctx = audioCtx(); if (!ctx) return;
  if (!windGain) {
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(filt).connect(windGain).connect(ctx.destination); src.start();
  }
  if (!musicTimer) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];      // C pentatonic, pattala-like pluck
    const melody = [0, 2, 4, 3, 2, 1, 2, 0, 2, 4, 5, 4, 3, 2, 1, 2, 0, -1, 1, 2, 3, 2, 1, 0];
    musicTimer = setInterval(() => {
      if (audioMuted) return;
      const n = melody[musicStep % melody.length];
      if (n >= 0) { beep(scale[n], 0.34, 'triangle', 0.05); beep(scale[n] * 2, 0.16, 'sine', 0.016); }
      if (musicStep % 4 === 0) beep(130.81, 0.7, 'sine', 0.055);        // soft bass
      if (musicStep % 8 === 4) jingle(0.012);
      musicStep++;
    }, 340);
  }
}

export default function Cart3DTest() {
  const mount = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [save, setSave] = useState<Save>(loadSave);
  const [fps, setFps] = useState(0);
  const [count, setCount] = useState(3);
  const [popup, setPopup] = useState<{ text: string; color: string; key: number } | null>(null);
  const [hud, setHud] = useState({ prog: 0, place: 4, speed: 0, stamina: 100, combo: 0, coins: 0, shield: false, gap: 0, draft: false, rivals: [0, 0, 0] });
  const [muted, setMuted] = useState(audioMuted);
  const [quality, setQuality] = useState<'auto' | 'high' | 'low'>(() => (localStorage.getItem('cart3d-quality') as any) || 'auto');
  const [camMode, setCamMode] = useState<'fp' | 'chase'>('fp');
  const [steerVis, setSteerVis] = useState(0);
  const qualityRef = useRef(quality); qualityRef.current = quality;
  const camRef = useRef(camMode); camRef.current = camMode;
  const [result, setResult] = useState<{ place: number; time: number; earned: number; collected: number; nearMiss: number; topSpeed: number; whips: number } | null>(null);
  const [shopTab, setShopTab] = useState<'ox' | 'parts' | 'decor' | 'upgrade'>('ox');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const saveRef = useRef(save); saveRef.current = save;
  const applyRef = useRef<((sv: Save) => void) | null>(null);
  const demo = typeof location !== 'undefined' && new URLSearchParams(location.search).get('demo') === '1';
  const [driverChar] = useState(() => { try { return playerCharacter(new URLSearchParams(location.search).get('char') || equippedCharacterId()); } catch { return playerCharacter('taikpon-boy'); } });

  const G = useRef({
    prog: 0, speed: 0, stamina: 100, combo: 0, laneX: LANES[1], targetX: LANES[1], coins: 0, shield: false, boostT: 0,
    rivals: [] as { prog: number; base: number; lane: number; wob: number; targetLane: number; burst: number; whipT: number; name: string }[],
    ents: [] as Ent[], plan: [] as { kind: Ent['kind']; x: number; dist: number }[],
    beatStart: 0, raceStart: 0, countT: 0, shake: 0, finished: false, lastBeat: -1, scroll: 0, vx: 0, steer: 0, steerSm: 0, whipT: 9, whipCd: 0, roll: 0, pitch: 0, heave: 0, rollV: 0, pitchV: 0, heaveV: 0, whipCount: 0, nearMiss: 0, topSpeed: 0, draft: false, draftMsg: 0, collideCd: 0, halfMsg: false, finalMsg: false, hoofPhase: 0, gustT: 6, gust: 0,
  });

  const persist = (s: Save) => { setSave(s); localStorage.setItem('cart3d-save', JSON.stringify(s)); };

  const startRace = useCallback(() => {
    const g = G.current;
    g.prog = 0; g.speed = 0; g.stamina = 100; g.combo = 0; g.laneX = LANES[1]; g.targetX = LANES[1]; g.vx = 0; g.steer = 0; g.whipT = 9; g.whipCd = 0; g.roll = g.pitch = g.heave = g.rollV = g.pitchV = g.heaveV = 0; g.whipCount = 0; g.coins = 0; g.shield = false; g.boostT = 0; g.shake = 0; g.finished = false; g.countT = 0; g.lastBeat = -1;
    g.nearMiss = 0; g.topSpeed = 0; g.draft = false; g.collideCd = 0; g.halfMsg = false; g.finalMsg = false; g.steerSm = 0; g.gustT = 7; g.gust = 0;
    g.rivals = [{ prog: 0, base: 9.35, lane: LANES[0], wob: 0, targetLane: LANES[0], burst: 0, whipT: 2, name: 'ကိုဖိုးသား' }, { prog: 0, base: 9.9, lane: LANES[2], wob: 2.1, targetLane: LANES[2], burst: 0, whipT: 4, name: 'မခင်စု' }, { prog: 0, base: 10.45, lane: LANES[3], wob: 4.2, targetLane: LANES[3], burst: 0, whipT: 6, name: 'ဦးရွှေမောင်' }];
    g.ents.forEach(e => { e.o.parent?.remove(e.o); disposeEnt(e.o); }); g.ents = [];
    g.plan = [];
    let seed = 42; const srnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let d = 50; d < TRACK - 30; d += 26 + srnd() * 14) {
      const lane = LANES[Math.floor(srnd() * 4)], roll = srnd();
      if (roll < 0.42) for (let i = 0; i < 4; i++) g.plan.push({ kind: 'coin', x: lane, dist: d + i * 4 });
      else if (roll < 0.78) g.plan.push({ kind: 'obstacle', x: lane, dist: d });
      else g.plan.push({ kind: (['boost', 'water', 'shield'] as const)[Math.floor(srnd() * 3)], x: lane, dist: d });
    }
    setResult(null); setCount(3); setPhase('countdown'); startAmbience();
  }, []);

  const whipTap = useCallback(() => {
    if (phaseRef.current !== 'race') return;
    const g = G.current;
    if (g.whipCd > 0) return;
    const st = rigStats(saveRef.current);
    g.whipCd = 0.55; g.whipT = 0; g.whipCount++;
    const tired = g.stamina < 8;
    g.speed += st.whip * (tired ? 0.35 : 1);
    g.stamina = Math.max(0, g.stamina - st.whipCost);
    g.combo = tired ? 0 : g.combo + 1;
    setPopup({ text: tired ? '😮‍💨 နွားမောနေပြီ!' : `🪢 ကြိမ်တို့!${g.combo > 2 ? ' ×' + g.combo : ''}`, color: tired ? '#ff9a8a' : '#ffd23f', key: Date.now() });
    beep(2100, 0.05, 'square', 0.1); setTimeout(() => beep(340, 0.09, 'sawtooth', 0.07), 45); jingle(0.028); // whip crack + bells
  }, []);

  useEffect(() => {
    const el = mount.current!; const W = el.clientWidth, H = el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(W, H); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xc4e2f2, 34, 95);
    const camera = new THREE.PerspectiveCamera(54, W / H, 0.1, 300);
    camera.position.set(9, 5, 10);
    // gradient sky dome + sun glow
    const sky = new THREE.Mesh(new THREE.SphereGeometry(160, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 top=vec3(.22,.52,.88); vec3 mid=vec3(.62,.83,.97); vec3 hor=vec3(1.0,.9,.72); vec3 c=h>0.18?mix(mid,top,smoothstep(.18,.75,h)):mix(hor,mid,smoothstep(-.05,.18,h)); vec3 sunDir=normalize(vec3(.55,.62,.35)); float s=pow(max(dot(normalize(vP),sunDir),0.0),180.0); c+=vec3(1.0,.85,.5)*s*1.4; float s2=pow(max(dot(normalize(vP),sunDir),0.0),8.0); c+=vec3(1.0,.8,.45)*s2*.18; gl_FragColor=vec4(c,1.0); }',
    }));
    scene.add(sky);
    scene.add(new THREE.HemisphereLight(0xd8efff, 0x9a7f52, 1.05));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
    sun.position.set(14, 20, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20; sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0004;
    scene.add(sun); scene.add(sun.target);
    const bounce = new THREE.DirectionalLight(0xffe0b8, 0.35); bounce.position.set(-10, 6, -12); scene.add(bounce);
    sun.shadow.normalBias = 0.05; sun.shadow.radius = 4;
    try { // image-based lighting: gold bells/wet road/ox sheen richer, ~zero per-frame cost
      const ec = document.createElement('canvas'); ec.width = 64; ec.height = 32;
      const ex = ec.getContext('2d')!; const grad = ex.createLinearGradient(0, 0, 0, 32);
      grad.addColorStop(0, '#6db3ef'); grad.addColorStop(0.55, '#dff2ff'); grad.addColorStop(0.72, '#ffe9c4'); grad.addColorStop(1, '#8a6f45');
      ex.fillStyle = grad; ex.fillRect(0, 0, 64, 32);
      ex.fillStyle = '#fff6d8'; ex.beginPath(); ex.arc(44, 9, 5, 0, Math.PI * 2); ex.fill();
      const envTex = new THREE.CanvasTexture(ec); envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(envTex).texture;
      envTex.dispose(); pmrem.dispose();
    } catch { /* enhancement only */ }

    const gTex = grassTex(), dTex = dirtTex();
    const ground = mesh(new THREE.PlaneGeometry(120, 180), new THREE.MeshStandardMaterial({ map: gTex, roughness: 1 }), 0, -0.24, -50, false);
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const roadGeo = new THREE.PlaneGeometry(ROAD_HALF * 2, 180, 20, 80);
    const road = mesh(roadGeo, new THREE.MeshStandardMaterial({ map: dTex, roughness: 1 }), 0, 0, -50, false);
    road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
    const roadPos = roadGeo.attributes.position as THREE.BufferAttribute;
    const updateRoad = (scroll: number) => {
      for (let i = 0; i < roadPos.count; i++) {
        const lx = roadPos.getX(i), ly = roadPos.getY(i); // plane local: y -> world -z after rotation
        const wz = -50 - ly;
        roadPos.setZ(i, roadH(lx, scroll - wz));
      }
      roadPos.needsUpdate = true; if ((updateRoad as any).n === undefined) (updateRoad as any).n = 0; if (++(updateRoad as any).n % 6 === 0) roadGeo.computeVertexNormals();
    };
    for (const s of [-1, 1]) { const edge = box(0.3, 0.06, 180, 0xf5e9c8, s * (ROAD_HALF - 0.1), 0.0, -50, false); scene.add(edge); }
    // pothole dark discs + puddles + stones, recycled with scroll
    const holes: THREE.Object3D[] = [];
    for (const ph of POTHOLES.slice(0, 26)) {
      const disc = mesh(new THREE.CircleGeometry(ph.r * 0.92, 18), new THREE.MeshStandardMaterial({ color: ph.s % 3 < 1 ? 0x7fb6c9 : 0x6e4f2c, roughness: 0.08, metalness: 0.45 }), ph.x, 0.015, -60, false);
      disc.rotation.x = -Math.PI / 2; disc.userData.s = ph.s; scene.add(disc); holes.push(disc);
    }
    const ruts: THREE.Object3D[] = [];
    for (let i = 0; i < 60; i++) { const st2 = mesh(new THREE.DodecahedronGeometry(rnd(0.07, 0.2), 0), M(0x9a8a76, 1), rnd(-6.8, 6.8), 0.05, -i * 2.4, false); scene.add(st2); ruts.push(st2); }

    // instanced grass tufts + flowers + fence posts (two repeating bands)
    const bands: THREE.Group[] = [];
    for (let b = 0; b < 2; b++) {
      const band = new THREE.Group();
      const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.5, 6), M(0x4c9a3e, 1), 240);
      const flower = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 90);
      const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.8, 0.09), M(0x8a6a42, 1), 40);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
      for (let i = 0; i < 240; i++) { const side = i % 2 ? 1 : -1; pv.set(side * rnd(7.7, 19), 0.22, -rnd(0, 75)); sc.setScalar(rnd(0.7, 1.7)); q.setFromAxisAngle(pv.clone().set(0, 1, 0), rnd(0, 3)); m4.compose(pv, q, sc); tuft.setMatrixAt(i, m4); }
      const fcols = [0xffd23f, 0xff7b9e, 0xffffff, 0xff8c42];
      for (let i = 0; i < 90; i++) { const side = i % 2 ? 1 : -1; pv.set(side * rnd(7.8, 16), 0.3, -rnd(0, 75)); sc.setScalar(rnd(0.8, 1.4)); q.identity(); m4.compose(pv, q, sc); flower.setMatrixAt(i, m4); flower.setColorAt(i, col.setHex(fcols[i % 4])); }
      for (let i = 0; i < 40; i++) { pv.set((i % 2 ? 1 : -1) * 7.8, 0.4, -Math.floor(i / 2) * 3.75); sc.set(1, 1, 1); q.identity(); m4.compose(pv, q, sc); post.setMatrixAt(i, m4); }
      const rail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.07, 3.75), M(0xa07a48, 1), 80);
      for (let i = 0; i < 80; i++) { pv.set((i % 2 ? 1 : -1) * 7.8, i % 4 < 2 ? 0.62 : 0.34, -Math.floor(i / 4) * 3.75 - 1.87); sc.set(1, 1, 1); q.identity(); m4.compose(pv, q, sc); rail.setMatrixAt(i, m4); }
      tuft.receiveShadow = true; band.add(tuft, flower, post, rail); band.position.z = -b * 75; scene.add(band); bands.push(band);
    }
    // paddy fields either side (dry + wet reflective strips) with bunds
    const fieldBands: THREE.Group[] = [];
    for (let b = 0; b < 2; b++) {
      const fb = new THREE.Group();
      for (const sd of [-1, 1]) {
        const wet = (b + (sd > 0 ? 1 : 0)) % 2 === 0;
        const fld = mesh(new THREE.PlaneGeometry(17, 75), new THREE.MeshStandardMaterial({ map: paddyTex(wet), roughness: wet ? 0.25 : 0.95, metalness: wet ? 0.25 : 0 }), sd * 19.5, -0.16, -37.5, false);
        fld.rotation.x = -Math.PI / 2; fb.add(fld);
        fb.add(box(0.4, 0.22, 75, 0x8a6f45, sd * 11.1, -0.05, -37.5, false)); // bund
        for (let k = 0; k < 6; k++) fb.add(box(17, 0.14, 0.35, 0x7a6238, sd * 19.5, -0.08, -6 - k * 12.5, false));
      }
      fb.position.z = -b * 75; scene.add(fb); fieldBands.push(fb);
    }
    const scenery: THREE.Object3D[] = [], crowd: THREE.Group[] = [];
    for (let i = 0; i < 38; i++) {
      const side = i % 2 ? 1 : -1, z = -i * 4.1 - 3, kind = i % 9;
      let o: THREE.Object3D;
      if (kind === 0) o = makeHouse([0xf2d492, 0xe8b4a0, 0xb8d4e8, 0xf7e3b0][i % 4]);
      else if (kind === 1 || kind === 4) o = makePalm(1 + (i % 3) * 0.16);
      else if (kind === 6) o = makeStall([0xc23b4e, 0x2563c9, 0x0e7a4a, 0xe07b2a][i % 4]);
      else if (kind === 7) o = makeBanana(0.95 + (i % 3) * 0.18);
      else if (kind === 8) o = makeBamboo(0.9 + (i % 3) * 0.2);
      else if (kind === 5) { // cheering villager
        const v = new THREE.Group(); const c = [0xc23b4e, 0x2563c9, 0x0e7a4a, 0xe07b2a][i % 4];
        v.add(cyl(0.16, 0.24, 0.75, c, 0, 0.55, 0, 9)); v.add(sph(0.17, 0xc98a5e, 0, 1.18, 0));
        v.add(cyl(0.19, 0.2, 0.13, 0xe8dcc0, 0, 1.34, 0, 10));
        for (const s of [-1, 1]) { const a = cyl(0.045, 0.04, 0.55, 0xc98a5e, s * 0.3, 1.15, 0, 6); a.rotation.z = s * -2.5; a.name = 'arm'; v.add(a); }
        o = v; crowd.push(v);
      } else o = makeTree(0.95 + (i % 4) * 0.22);
      o.position.set(side * (kind === 5 ? 8.4 : kind === 6 ? 9.2 : 9.4 + (i % 4) * 1.9), 0, z); if (kind === 6) o.rotation.y = side > 0 ? Math.PI : 0; o.rotation.y = side > 0 ? -0.5 + (i % 3) * 0.3 : 0.5 - (i % 3) * 0.3;
      scene.add(o); scenery.push(o);
    }
    for (let i = 0; i < 9; i++) { const hill = sph(11 + i * 2.2, i % 2 ? 0x6fae7e : 0x5d9c74, (i % 2 ? 1 : -1) * (27 + i * 3.5), -3.2, -52 - i * 7, 1.5, 0.4, 1, false); hill.receiveShadow = false; scene.add(hill); }
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 9; i++) { const cl = makeCloud(); cl.position.set(rnd(-45, 45), rnd(17, 27), rnd(-85, -25)); cl.scale.setScalar(rnd(1.2, 2.2)); scene.add(cl); clouds.push(cl); }
    const birds: THREE.Group[] = [];
    for (let i = 0; i < 5; i++) { const bd = new THREE.Group(); for (const s of [-1, 1]) { const w = box(0.55, 0.03, 0.16, 0x33506e, s * 0.28, 0, 0, false); w.name = 'wing' + s; bd.add(w); } bd.position.set(rnd(-25, 25), rnd(11, 16), rnd(-60, -20)); scene.add(bd); birds.push(bd); }
    const critters: THREE.Group[] = [];
    for (let i = 0; i < 9; i++) { const ch = makeChicken([0xf2ead8, 0xc98a5e, 0x8a5a3a, 0xe8dcc0][i % 4]);
      ch.position.set((i % 2 ? 1 : -1) * rnd(8.1, 9.3), 0, -i * 17 - 6); ch.rotation.y = rnd(0, 6.3); scene.add(ch); critters.push(ch); }
    const butterflies: THREE.Group[] = [];
    for (let i = 0; i < 8; i++) { const bf = new THREE.Group();
      for (const sd of [-1, 1]) { const w = box(0.2, 0.015, 0.15, [0xff7b9e, 0xffd23f, 0x7ec8f0, 0xb388ff][i % 4], sd * 0.11, 0, 0, false); w.name = 'bw' + sd; bf.add(w); }
      bf.position.set(rnd(-9, 9), rnd(0.7, 1.8), rnd(-45, -4)); scene.add(bf); butterflies.push(bf); }
    const signTex = canvasTex(256, 128, g2 => { g2.fillStyle = '#7a4a22'; g2.fillRect(0, 0, 256, 128); g2.strokeStyle = '#ffd23f'; g2.lineWidth = 7; g2.strokeRect(7, 7, 242, 114);
      g2.fillStyle = '#fff'; g2.font = '900 44px sans-serif'; g2.textAlign = 'center'; g2.fillText('ပန်းတိုင် →', 128, 80); });
    const signs: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) { const sg = new THREE.Group();
      sg.add(cyl(0.06, 0.07, 2.1, 0x6b4423, 0, 1.05, 0, 7));
      const board = mesh(new THREE.BoxGeometry(1.7, 0.85, 0.07), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.9 }), 0, 1.95, 0); sg.add(board);
      sg.position.set(8.35, 0, -i * 39 - 18); sg.rotation.y = -0.28; scene.add(sg); signs.push(sg); }
    scenery.forEach(o => o.traverse(m => { (m as THREE.Mesh).castShadow = false; }));
    critters.forEach(o => o.traverse(m => { (m as THREE.Mesh).castShadow = false; }));
    signs.forEach(o => o.traverse(m => { (m as THREE.Mesh).castShadow = false; }));
    const mountains: THREE.Object3D[] = [];
    for (let i = 0; i < 7; i++) { const mt = cone(rnd(16, 26), rnd(11, 19), i % 2 ? 0x7ba8c4 : 0x6b9c8a, (i % 3 - 1) * 42 + rnd(-8, 8), 2.5, -105 - (i % 3) * 14, 7);
      mt.receiveShadow = false; (mt as THREE.Mesh).castShadow = false; scene.add(mt); mountains.push(mt); }
    // start / finish arch
    const makeArch = (label: string, c: number) => {
      const a = new THREE.Group();
      for (const s of [-1, 1]) { a.add(cyl(0.14, 0.18, 7.2, 0x7a4a22, s * 8.1, 3.6, 0, 9)); a.add(sph(0.24, 0xffc93c, s * 8.1, 7.35, 0)); }
      a.add(box(16.8, 0.55, 0.22, c, 0, 7.35, 0));
      for (let i = 0; i < 17; i++) a.add(sph(0.11, [0xffd23f, 0xff7b54, 0x3fae5a, 0x29a7e8][i % 4], -7.2 + i * 0.9, 6.42 - Math.abs(i - 8) * 0.03, 0.14, 1, 1, 1, false));
      a.name = label; scene.add(a); return a;
    };
    const startArch = makeArch('start', 0x2563c9), finishArch = makeArch('finish', 0xc23b4e);

    const charId = (() => { try { return new URLSearchParams(location.search).get('char') || equippedCharacterId(); } catch { return 'taikpon-boy'; } })();
    const player = makeRig(saveRef.current.equip, [0xf0e6d8, 0xb98a63], '#c23b4e', true, charId);
    const namePlate = nameSprite('🧑 ' + playerCharacter(charId).nameMy);
    namePlate.position.set(0, 3.55, -0.3); player.rig.add(namePlate);
    player.rig.position.set(LANES[1], 0, 0); scene.add(player.rig);
    applyRef.current = player.applyAll; player.applyAll(saveRef.current);
    const rivalCfgs: Equip[] = [
      { bells: 'bells-silver', garland: 'garland-rose', flags: 'flags-red', wheel: 'wheel-teal', cart: 'cart-blue' },
      { bells: 'bells-gold', garland: 'garland-jade', flags: 'flags-sky', wheel: 'wheel-royal', cart: 'cart-emerald' },
      { bells: 'bells-ruby', garland: 'garland-lotus', flags: 'flags-royal', wheel: 'wheel-gold', cart: 'cart-gold' },
    ];
    const rivalDrivers = ['football-boy', 'thingyan-girl', 'taikpon-boy'];
    const rivalNames = ['ကိုဖိုးသား', 'မခင်စု', 'ဦးရွှေမောင်'];
    const rivals = rivalCfgs.map((c, i) => { const r = makeRig(c, [[0xd9c8ae, 0x8a6a4e], [0xb98a63, 0xf0e6d8], [0x9c7a56, 0xd9c8ae]][i] as [number, number], ['#2563c9', '#0e7a4a', '#c9920e'][i], false, rivalDrivers[i]);
      const plate = nameSprite('🏁 ' + rivalNames[i]); plate.position.set(0, 3.55, -0.3); plate.scale.set(1.55, 0.39, 1); r.rig.add(plate);
      r.rig.position.set([LANES[0], LANES[2], LANES[3]][i], 0, 0); scene.add(r.rig); return r; });

    // dust + confetti
    const dn = 220, dp = new Float32Array(dn * 3);
    for (let i = 0; i < dn; i++) { dp[i * 3] = rnd(-2.4, 2.4); dp[i * 3 + 1] = rnd(0.05, 1.5); dp[i * 3 + 2] = rnd(-1, 8); }
    const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dustMat = new THREE.PointsMaterial({ color: 0xe6cf9e, size: 0.13, transparent: true, opacity: 0.55, depthWrite: false });
    const dust = new THREE.Points(dustGeo, dustMat); scene.add(dust);
    const cn = 320, cp = new Float32Array(cn * 3), cc = new Float32Array(cn * 3), cv: number[][] = [];
    const confGeo = new THREE.BufferGeometry();
    for (let i = 0; i < cn; i++) { cp[i * 3 + 1] = -10; const col = new THREE.Color([0xffd23f, 0xff4d7e, 0x3fae5a, 0x29a7e8, 0xff8c42][i % 5]); cc[i * 3] = col.r; cc[i * 3 + 1] = col.g; cc[i * 3 + 2] = col.b; cv.push([rnd(-3, 3), rnd(4, 9), rnd(-3, 3)]); }
    confGeo.setAttribute('position', new THREE.BufferAttribute(cp, 3)); confGeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const confetti = new THREE.Points(confGeo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.95 }));
    confetti.visible = false; scene.add(confetti);
    let confT = 99;

    const entGroup = new THREE.Group(); scene.add(entGroup);
    const makeEnt = (kind: Ent['kind']) => {
      const o = new THREE.Group();
      if (kind === 'coin') { const c = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0xffc93c, roughness: 0.25, metalness: 0.8, emissive: 0x664400 }), 0, 1.05, 0); c.rotation.x = Math.PI / 2; o.add(c); o.add(sph(0.16, 0xffe08a, 0, 1.05, 0.07, 1, 1, 0.4, false)); }
      else if (kind === 'obstacle') {
        const v = Math.random();
        if (v < 0.4) { const hay = cyl(0.72, 0.72, 1.05, 0xe3c26a, 0, 0.72, 0, 14); hay.rotation.z = Math.PI / 2; o.add(hay); for (const s of [-0.3, 0.3]) { const band = mesh(new THREE.TorusGeometry(0.73, 0.035, 6, 20), M(0xb98a4a), s, 0.72, 0, false); band.rotation.y = Math.PI / 2; o.add(band); } }
        else if (v < 0.72) { const rock = mesh(new THREE.DodecahedronGeometry(0.72, 0), M(0x8d9299, 0.95), 0, 0.55, 0); rock.scale.set(1.15, 0.85, 1); o.add(rock); o.add(mesh(new THREE.DodecahedronGeometry(0.4, 0), M(0x767c84, 0.95), 0.62, 0.32, 0.3)); }
        else { const log = mesh(new THREE.CylinderGeometry(0.34, 0.38, 1.9, 11), new THREE.MeshStandardMaterial({ map: woodTex('#8a5a2e', '#5f3c1a'), roughness: 1 }), 0, 0.36, 0); log.rotation.z = Math.PI / 2; o.add(log); }
      } else {
        const col = kind === 'boost' ? 0xff3b30 : kind === 'water' ? 0x29a7e8 : 0x2ecc71;
        const ring = mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 22), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.45, roughness: 0.4 }), 0, 1.25, 0, false); o.add(ring);
        if (kind === 'boost') { const ch = cone(0.2, 0.75, 0xff3b30, 0, 1.2, 0, 9); ch.rotation.z = 0.7; o.add(ch); o.add(cyl(0.045, 0.045, 0.3, 0x2f8a3e, 0.24, 1.52, 0, 6, false)); }
        else if (kind === 'water') { o.add(sph(0.3, 0x4db8f0, 0, 1.12, 0, 0.9, 1.05, 0.9, false)); o.add(cone(0.2, 0.45, 0x4db8f0, 0, 1.52, 0, 10)); }
        else { const sh = sph(0.34, 0x2ecc71, 0, 1.25, 0, 1, 1.15, 0.45, false); o.add(sh); o.add(sph(0.13, 0xffd23f, 0, 1.25, 0.16, 1, 1, 0.5, false)); }
      }
      return o;
    };

    const g = G.current;
    let raf = 0, t = 0, frames = 0, fpsT = 0, hudT = 0, qT = 0, qLevel = 0, roadTick = 0, lastNow = performance.now();
    let shadowOn = true;
    const applyQuality = () => { const q = qualityRef.current; const dpr = Math.min(devicePixelRatio, 2);
      const ratio = q === 'high' ? dpr : q === 'low' ? 1 : [dpr, Math.min(dpr, 1.6), 1.3, 1][qLevel];
      renderer.setPixelRatio(ratio); dust.visible = q !== 'low' && qLevel < 3;
      const wantShadow = q === 'high' || (q === 'auto' && qLevel < 2);
      if (wantShadow !== shadowOn) { shadowOn = wantShadow; sun.castShadow = wantShadow;
        scene.traverse(o => { const mt = (o as THREE.Mesh).material as THREE.Material | undefined; if (mt) mt.needsUpdate = true; }); }
      critters.forEach(c => { c.visible = q !== 'low' && qLevel < 3; });
      butterflies.forEach(c => { c.visible = q !== 'low' && qLevel < 3; }); };
    applyQuality(); (G.current as any).applyQuality = applyQuality;
    let lastTick = performance.now();
    const camPos = new THREE.Vector3(9, 5, 10), camLook = new THREE.Vector3(0, 1.5, -1);
    if (demo) setTimeout(startRace, 600);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const nowMs = performance.now(); const rawDt = (nowMs - lastTick) / 1000; lastTick = nowMs;
      const dt = Math.min(rawDt, new URLSearchParams(location.search).get('fast') === '1' ? 0.3 : 0.05);
      const ph = phaseRef.current;
      if (ph !== 'paused') t += dt;
      frames++; fpsT += (nowMs - lastNow) / 1000; lastNow = nowMs;
      if (fpsT >= 0.5) { const f = Math.round(frames / fpsT); setFps(f); frames = 0; fpsT = 0;
        qT += 0.5; if (qualityRef.current === 'auto' && qT >= 2 && ph === 'race') { qT = 0;
          if (f < 42 && qLevel < 3) { qLevel++; applyQuality(); }
          else if (f > 57 && qLevel > 0) { qLevel--; applyQuality(); } } }
      const up = saveRef.current.up;
      let scrollSpeed = 1.4, playerSpeedVis = 2.4;

      if (ph === 'countdown') {
        if (g.countT === 0) { camPos.set(g.laneX, 3.02, 0.95); camLook.set(g.laneX, 1.28, -15); }
        g.countT += dt;
        const c = 3 - Math.floor(g.countT);
        if ((g as any).lastCount !== c && c > 0) { (g as any).lastCount = c; setCount(c); beep(440, 0.12, 'square', 0.08); }
        if (g.countT >= 3.15) { setPhase('race'); g.beatStart = performance.now(); g.raceStart = performance.now(); g.speed = 8.5; beep(880, 0.3, 'square', 0.12); setPopup({ text: 'သွား! 🏁', color: '#7dff9a', key: Date.now() }); }
        scrollSpeed = 0; playerSpeedVis = 0;
      }
      if (ph === 'race') {
        const st = rigStats(saveRef.current);
        g.boostT = Math.max(0, g.boostT - dt);
        g.whipCd = Math.max(0, g.whipCd - dt); g.whipT += dt;
        // --- physics: ox pull vs drag vs slope, inertia ---
        const slope = (roadH(g.laneX, g.scroll + 3) - roadH(g.laneX, g.scroll - 1)) / 4;
        // slipstream: tucked behind a rival = free speed
        const draftRival = g.rivals.find(r => r.prog > g.prog + 2 && r.prog < g.prog + 15 && Math.abs(r.lane - g.laneX) < 1.5);
        g.draft = !!draftRival;
        if (g.draft && t - g.draftMsg > 6) { g.draftMsg = t; setPopup({ text: '💨 လေကပ်စီးနေပြီ!', color: '#aee6ff', key: Date.now() }); }
        const edgeDrag = Math.abs(g.laneX) > 5.15 ? (Math.abs(g.laneX) - 5.15) * 1.5 : 0;  // grass verge slows you
        const cruise = st.cruise + (g.boostT > 0 ? 4.2 : 0) + (g.stamina < 8 ? -2.4 : 0) + (g.draft ? 1.15 : 0) - edgeDrag;
        const pull = st.pull * (cruise - g.speed) - slope * 9 - Math.max(0, g.speed - cruise) * 0.55;
        g.speed = THREE.MathUtils.clamp(g.speed + pull * dt, 3.5, 17.5);
        g.stamina = THREE.MathUtils.clamp(g.stamina + dt * st.staRegen - (g.speed > cruise + 0.8 ? dt * 2.6 : 0), 0, 100);
        g.prog += g.speed * dt; g.topSpeed = Math.max(g.topSpeed, g.speed);
        g.hoofPhase += dt * g.speed * 0.86;
        if (g.hoofPhase > Math.PI) { g.hoofPhase -= Math.PI; thump(0.028 + Math.min(0.05, g.speed / 220), 82 + Math.random() * 22); if (Math.random() < 0.4) jingle(0.008); }
        if (windGain) windGain.gain.value += ((audioMuted ? 0 : Math.min(0.16, Math.max(0, g.speed - 6) * 0.016)) - windGain.gain.value) * Math.min(1, dt * 3);
        if (!g.halfMsg && g.prog > TRACK / 2) { g.halfMsg = true; setPopup({ text: '🏁 တစ်ဝက် ရောက်ပြီ!', color: '#aee6ff', key: Date.now() }); }
        if (!g.finalMsg && TRACK - g.prog < 100 && TRACK > 150) { g.finalMsg = true; setPopup({ text: '🔥 နောက်ဆုံး 100m!', color: '#ffb35e', key: Date.now() }); beep(660, 0.18, 'square', 0.09); }
        if (demo) {
          if (g.whipCd <= 0 && g.stamina > 30) whipTap();
          let want = LANES[1];
          const danger = g.plan.find(p => p.kind === 'obstacle' && p.dist > g.prog + 4 && p.dist < g.prog + 30 && Math.abs(p.x - g.laneX) < 1.6);
          const prize = g.plan.find(p => p.kind !== 'obstacle' && p.dist > g.prog + 2 && p.dist < g.prog + 44);
          if (danger) want = LANES.reduce((a, b) => Math.abs(b - danger.x) > Math.abs(a - danger.x) ? b : a, LANES[0]);
          else if (prize) want = prize.x;
          g.steer = Math.abs(want - g.laneX) < 0.35 ? 0 : Math.sign(want - g.laneX);
        }
        // steering torque -> lateral velocity with inertia + grip damping
        g.steerSm += (g.steer - g.steerSm) * Math.min(1, dt * 9);   // ramped input: no jerky snap
        g.gustT -= dt; if (g.gustT < 0) { g.gustT = 6 + Math.random() * 7; g.gust = (Math.random() - 0.5) * 0.55; }
        g.gust *= Math.exp(-dt * 0.5);
        const steerAcc = g.steerSm * st.grip * (0.55 + Math.min(1, g.speed / 13) * 0.7) + g.gust;
        g.vx += (steerAcc - g.vx * 2.1) * dt;
        g.laneX = THREE.MathUtils.clamp(g.laneX + g.vx * dt, -5.7, 5.7);
        if (Math.abs(g.laneX) >= 5.69) g.vx *= 0.4;
        g.targetX = g.laneX;
        g.collideCd = Math.max(0, g.collideCd - dt);
        for (const r of g.rivals) {
          const rubber = THREE.MathUtils.clamp((g.prog - r.prog) * 0.008, -0.65, 0.8);
          r.whipT -= dt; if (r.whipT < 0) { r.whipT = 3.5 + Math.random() * 4.5; r.burst = 1.5 + Math.random(); }
          r.burst = Math.max(0, r.burst - dt * 0.55);
          // AI: dodge obstacles ahead, overtake the player, otherwise drift between lanes
          const danger = g.plan.find(pl => pl.kind === 'obstacle' && pl.dist > r.prog + 3 && pl.dist < r.prog + 34 && Math.abs(pl.x - r.lane) < 1.7);
          if (danger) r.targetLane = LANES.reduce((a, b) => Math.abs(b - danger.x) > Math.abs(a - danger.x) ? b : a, LANES[0]);
          else if (r.prog < g.prog && g.prog - r.prog < 18 && Math.abs(r.lane - g.laneX) < 1.8)
            r.targetLane = LANES.reduce((a, b) => Math.abs(b - g.laneX) > 1.6 && Math.abs(b - r.lane) < Math.abs(a - r.lane) ? b : a, r.targetLane);
          else if (Math.random() < dt * 0.08) r.targetLane = LANES[Math.floor(Math.random() * 4)];
          r.lane += THREE.MathUtils.clamp(r.targetLane - r.lane, -dt * 1.35, dt * 1.35);
          r.prog += (r.base + rubber + r.burst + Math.sin(t * 0.6 + r.wob) * 0.35) * dt;
          // gentle cart-to-cart contact
          if (g.collideCd <= 0 && Math.abs(r.prog - g.prog) < 4.2 && Math.abs(r.lane - g.laneX) < 1.85) {
            g.collideCd = 1.1; g.vx += Math.sign(g.laneX - r.lane || 1) * 1.15; g.speed = Math.max(5, g.speed * 0.93); g.shake = Math.max(g.shake, 0.22);
            setPopup({ text: `💢 ${r.name} နဲ့ ထိမိပြီ!`, color: '#ffcf8a', key: Date.now() }); thump(0.14, 70);
          }
        }
        // spawn / move entities
        for (const p of g.plan) {
          if (p.dist > g.prog + 4 && p.dist < g.prog + 125 && !g.ents.some(e => e.dist === p.dist && e.x === p.x)) {
            const o = makeEnt(p.kind); o.position.set(p.x, 0, -(p.dist - g.prog) * 0.45); entGroup.add(o);
            g.ents.push({ o, kind: p.kind, x: p.x, dist: p.dist, taken: false, spin: Math.random() * 6 });
          }
        }
        for (const e of [...g.ents]) {
          e.o.position.z = -(e.dist - g.prog) * 0.45;
          e.o.position.y = e.kind === 'obstacle' ? roadH(e.x, g.scroll - e.o.position.z) : Math.sin(t * 3 + e.spin) * 0.12;
          if (e.kind !== 'obstacle') e.o.rotation.y = t * 2.6 + e.spin;
          if (!e.taken && Math.abs(e.dist - g.prog) < 1.7 && Math.abs(e.x - g.laneX) < 1.25) {
            e.taken = true; entGroup.remove(e.o); disposeEnt(e.o); g.ents.splice(g.ents.indexOf(e), 1);
            if (e.kind === 'coin') { g.coins++; setPopup({ text: '🪙 +1', color: '#ffd23f', key: Date.now() }); beep(1320, 0.09, 'sine', 0.09); }
            else if (e.kind === 'boost') { g.boostT = 3.2; setPopup({ text: '🌶️ အရှိန်တက်!', color: '#ff8c66', key: Date.now() }); beep(520, 0.25, 'sawtooth', 0.08); }
            else if (e.kind === 'water') { g.stamina = Math.min(100, g.stamina + 38); setPopup({ text: '💧 အားပြည့်!', color: '#6fd3ff', key: Date.now() }); beep(740, 0.18, 'sine', 0.1); }
            else if (e.kind === 'shield') { g.shield = true; setPopup({ text: '🛡️ အကာအကွယ်!', color: '#7dff9a', key: Date.now() }); beep(980, 0.18, 'triangle', 0.1); }
            else if (g.shield) { g.shield = false; setPopup({ text: '🛡️ ကာကွယ်လိုက်ပြီ!', color: '#7dff9a', key: Date.now() }); beep(700, 0.15, 'triangle', 0.1); }
            else { g.speed = Math.max(5, g.speed * 0.45); g.combo = 0; g.shake = 0.55; setPopup({ text: '💥 တိုက်မိပြီ!', color: '#ff7b6b', key: Date.now() }); beep(140, 0.3, 'sawtooth', 0.14); thump(0.22, 60); }
            continue;
          }
          if (!e.taken && e.kind === 'obstacle' && e.dist < g.prog - 1.8 && e.dist > g.prog - 3.4 && Math.abs(e.x - g.laneX) >= 1.25 && Math.abs(e.x - g.laneX) < 2.15) {
            e.taken = true; g.nearMiss++; g.combo += 1; g.coins += 1;
            setPopup({ text: '😲 ကပ်လွတ်သွားပြီ! +1 🪙', color: '#aee6ff', key: Date.now() }); beep(1560, 0.1, 'sine', 0.08);
          }
          if (e.o.position.z > 12) { entGroup.remove(e.o); disposeEnt(e.o); g.ents.splice(g.ents.indexOf(e), 1); }
        }
        scrollSpeed = g.speed * 0.45; playerSpeedVis = g.speed;
        if (g.prog >= TRACK && !g.finished) {
          g.finished = true;
          const place = 1 + g.rivals.filter(r => r.prog >= TRACK).length;
          const time = (performance.now() - g.raceStart) / 1000;
          const earned = [320, 220, 150, 100][place - 1] + g.coins * 10 + g.nearMiss * 5;
          const s = saveRef.current;
          persist({ ...s, coins: s.coins + earned, best: s.best === null || time < s.best ? Math.round(time * 10) / 10 : s.best });
          setResult({ place, time: Math.round(time * 10) / 10, earned, collected: g.coins, nearMiss: g.nearMiss, topSpeed: Math.round(g.topSpeed * 3.6), whips: g.whipCount });
          if (windGain) windGain.gain.value = 0;
          setPhase('finish'); confetti.visible = true; confT = 0;
          for (let i = 0; i < cn; i++) { cp[i * 3] = g.laneX + rnd(-2, 2); cp[i * 3 + 1] = rnd(2.5, 5); cp[i * 3 + 2] = rnd(-3, 2); }
          confGeo.attributes.position.needsUpdate = true;
          beep(784, 0.2, 'triangle', 0.13); setTimeout(() => beep(988, 0.2, 'triangle', 0.13), 160); setTimeout(() => beep(1175, 0.35, 'triangle', 0.13), 330);
        }
      }
      if (ph === 'finish') { scrollSpeed = Math.max(0, g.speed * 0.45 * Math.exp(-dt * 0.4)); g.speed *= Math.exp(-dt * 0.5); playerSpeedVis = g.speed; }
      if (ph === 'paused') { scrollSpeed = 0; playerSpeedVis = 0; }

      // world scroll
      if (ph !== 'paused') {
        g.scroll += scrollSpeed * dt;
        dTex.offset.y = (g.scroll * 46) / 180; gTex.offset.y = (g.scroll * 44) / 180; // offset matched to texture repeat: ground does not slide
        for (const r of ruts) { r.position.z += scrollSpeed * dt; r.position.y = 0.05 + roadH(r.position.x, g.scroll - r.position.z); if (r.position.z > 10) { r.position.z -= 144; r.position.x = rnd(-6.8, 6.8); } }
        if (scrollSpeed > 0.01 && (++roadTick % (qualityRef.current === 'low' ? 3 : 2) === 0)) updateRoad(g.scroll);
        for (const hd of holes) { const dz = (hd.userData.s - (g.scroll % 420 + 420) % 420); let zz = -((dz + 420) % 420); if (zz < -150) zz += 420; hd.position.z = zz; hd.position.y = 0.02 + roadH(hd.position.x, g.scroll - zz); hd.visible = zz > -95 && zz < 8; }
        for (const o of scenery) { o.position.z += scrollSpeed * dt; if (o.position.z > 16) o.position.z -= 156; }
        for (const sg of signs) { sg.position.z += scrollSpeed * dt; if (sg.position.z > 14) sg.position.z -= 156; }
        critters.forEach((ch, i) => { ch.position.z += scrollSpeed * dt; if (ch.position.z > 14) ch.position.z -= 156;
          ch.position.y = Math.abs(Math.sin(t * 7 + i * 2.2)) * 0.05; ch.rotation.y += Math.sin(t * 0.7 + i) * dt * 0.5;
          const hd = ch.userData.head as THREE.Group; if (hd) hd.rotation.x = Math.max(0, Math.sin(t * 2.4 + i * 1.9)) * 0.75; });
        butterflies.forEach((bf, i) => { bf.position.x += Math.sin(t * 0.9 + i * 2.4) * dt * 1.1; bf.position.y += Math.cos(t * 2.2 + i) * dt * 0.35;
          bf.position.z += scrollSpeed * dt * 0.55; if (bf.position.z > 8) bf.position.z = -50;
          bf.children.forEach(w => { w.rotation.z = Math.sin(t * 16 + i) * 0.85 * (w.name === 'bw-1' ? -1 : 1); }); });
        bands.forEach((b, i) => { b.position.z = -i * 75 + (g.scroll % 75); });
        fieldBands.forEach((b, i) => { b.position.z = -i * 75 + (g.scroll % 75); });
        for (const cl of clouds) { cl.position.x += dt * 0.55; if (cl.position.x > 55) cl.position.x = -55; }
        birds.forEach((bd, i) => { bd.position.x += dt * (2.2 + i * 0.3); bd.position.y += Math.sin(t * 2 + i) * dt * 0.4; if (bd.position.x > 34) bd.position.x = -34; bd.children.forEach(w => { w.rotation.z = Math.sin(t * 9 + i) * 0.55 * (w.name === 'wing-1' ? -1 : 1); }); });
        crowd.forEach((v, i) => { v.position.y = Math.abs(Math.sin(t * 5.2 + i * 1.3)) * 0.14; v.children.forEach(ch => { if (ch.name === 'arm') ch.rotation.x = Math.sin(t * 6 + i) * 0.5; }); });
        const pos = dustGeo.attributes.position as THREE.BufferAttribute;
        dust.position.x = player.rig.position.x;
        dustMat.opacity = ph === 'race' ? 0.5 + Math.min(0.35, g.speed / 40) : 0.3;
        for (let i = 0; i < dn; i++) { let z = pos.getZ(i) + scrollSpeed * dt * 0.92; if (z > 9) { z = rnd(-2, 0); pos.setX(i, rnd(-2.4, 2.4)); pos.setY(i, rnd(0.05, 0.7)); } pos.setZ(i, z); pos.setY(i, Math.min(2.2, pos.getY(i) + dt * 0.35)); }
        pos.needsUpdate = true;
        if (confetti.visible) {
          confT += dt;
          for (let i = 0; i < cn; i++) { cv[i][1] -= dt * 5.5; cp[i * 3] += cv[i][0] * dt; cp[i * 3 + 1] += cv[i][1] * dt; cp[i * 3 + 2] += cv[i][2] * dt; if (cp[i * 3 + 1] < 0.05) cp[i * 3 + 1] = 0.05; }
          confGeo.attributes.position.needsUpdate = true;
          if (confT > 5) confetti.visible = false;
        }
      }
      // rigs
      const inRace = ph === 'race' || ph === 'countdown' || ph === 'paused' || ph === 'finish';
      player.rig.position.x += ((inRace ? g.laneX : 0) - player.rig.position.x) * Math.min(1, dt * 14);
      if (inRace && ph !== 'paused') {
        // wheel-height spring physics: roll/pitch/heave from uneven road
        const st2 = rigStats(saveRef.current);
        const hL = roadH(g.laneX - 1.36, g.scroll + 0.3), hR = roadH(g.laneX + 1.36, g.scroll + 0.3);
        const hF = roadH(g.laneX, g.scroll + 3.4), hB = roadH(g.laneX, g.scroll - 1.2);
        const tRoll = Math.atan2(hL - hR, 2.72) * (1.25 - st2.bumpResist * 0.55) + g.vx * -0.012;
        const tPitch = Math.atan2(hB - hF, 4.6) * (1.2 - st2.bumpResist * 0.5);
        const tHeave = (hL + hR) / 2 * (1.15 - st2.bumpResist * 0.45);
        // sub-stepped springs: stable even on slow frames / fast-forward
        const steps = Math.max(1, Math.ceil(dt / 0.016)), sdt = dt / steps;
        const spring = (cur: number, vel: number, tgt: number, k: number, c: number): [number, number] => { let x = cur, v = vel; for (let i = 0; i < steps; i++) { v += ((tgt - x) * k - v * c) * sdt; x += v * sdt; } return [x, v]; };
        [g.roll, g.rollV] = spring(g.roll, g.rollV, tRoll, 46, 7.5);
        [g.pitch, g.pitchV] = spring(g.pitch, g.pitchV, tPitch, 38, 7);
        [g.heave, g.heaveV] = spring(g.heave, g.heaveV, tHeave, 52, 8.5);
        g.roll = THREE.MathUtils.clamp(g.roll, -0.35, 0.35); g.pitch = THREE.MathUtils.clamp(g.pitch, -0.3, 0.3); g.heave = THREE.MathUtils.clamp(g.heave, -0.45, 0.45);
        if (Math.abs(g.heaveV) > 0.55 && g.speed > 8) g.speed -= Math.abs(g.heaveV) * dt * 0.35; // bump drag
      }
      player.rig.rotation.z = inRace ? g.roll : 0;
      player.rig.rotation.x = inRace ? g.pitch : 0;
      player.rig.rotation.y = inRace ? THREE.MathUtils.clamp(-g.vx * 0.045, -0.22, 0.22) : 0;
      player.rig.position.y = inRace ? g.heave : 0;
      const fpHide = (ph === 'race' || ph === 'countdown' || ph === 'paused') && camRef.current === 'fp';
      player.headG.visible = !fpHide; namePlate.visible = !fpHide; // first-person: own head/torso hidden, hands/arms/legs/whip/reins visible
      player.driver.children.forEach(ch => { if (ch.name === 'fpHide') ch.visible = !fpHide; });
      animateRig(player, t, playerSpeedVis, ph === 'paused' ? 0 : dt, 0);
      if (g.whipT < 0.55) { const f = g.whipT / 0.55; player.armR.rotation.x = -2.1 - Math.sin(f * Math.PI) * 1.15; player.whip.rotation.x = -Math.sin(f * Math.PI) * 1.5; }
      else { player.armR.rotation.x = -2.15 + Math.sin(t * 2.2) * 0.12; player.whip.rotation.x = Math.sin(t * 2.2) * 0.15; }
      player.armL.rotation.x = -0.95 + g.steer * 0.18 + Math.sin(t * 6) * 0.04;
      rivals.forEach((r, i) => {
        r.rig.visible = inRace;
        if (inRace && g.rivals[i]) {
          const dz = -(g.rivals[i].prog - g.prog) * 0.45;
          const rx = g.rivals[i].lane + Math.sin(t * 0.5 + i * 2) * 0.22;
          r.rig.position.set(rx, roadH(rx, g.scroll - dz), THREE.MathUtils.clamp(dz, -75, 18));
          r.rig.rotation.z = Math.atan2(roadH(rx - 1.36, g.scroll - dz) - roadH(rx + 1.36, g.scroll - dz), 2.72);
          r.rig.visible = dz > -78 && dz < 20;
          animateRig(r, t, ph === 'countdown' || ph === 'paused' ? 0 : g.rivals[i].base + g.rivals[i].burst, ph === 'paused' ? 0 : dt, i * 1.7);
          if (g.rivals[i].burst > 1.1) r.armR.rotation.x = -2.1 - Math.sin((g.rivals[i].burst - 1.1) * 4) * 0.9;
        }
      });
      startArch.position.z = inRace ? g.prog * 0.45 - 9 : -14;
      startArch.visible = startArch.position.z < 1.5;
      finishArch.position.z = inRace ? -(TRACK - g.prog) * 0.45 : -999;
      finishArch.visible = inRace && finishArch.position.z > -85 && finishArch.position.z < 1.5;
      sun.position.set(player.rig.position.x + 14, 20, 8); sun.target.position.set(player.rig.position.x, 0, -6);
      // camera
      const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
      const fp = ph === 'race' || ph === 'countdown' || ph === 'paused';
      if (!fp) {
        const th = t * 0.22 + 0.85;
        wantPos.set(Math.sin(th) * 10.6, 4.7 + Math.sin(t * 0.3) * 0.4, Math.cos(th) * 10.6 - 0.6);
        wantLook.set(0, 1.1, -0.9);
        camPos.lerp(wantPos, Math.min(1, dt * 2.6)); camLook.lerp(wantLook, Math.min(1, dt * 3.2));
      } else if (camRef.current === 'chase') {
        wantPos.set(g.laneX * 0.82, 5.4 + g.heave * 0.4, 9.6);
        wantLook.set(g.laneX, 1.35, -9);
        camPos.lerp(wantPos, Math.min(1, dt * 4.5)); camLook.lerp(wantLook, Math.min(1, dt * 6));
      } else {
        // driver-eye: seated on cart, oxen backs/yoke/reins ahead, head bob from physics
        wantPos.set(g.laneX + Math.sin(t * 7.3) * 0.012, 3.02 + g.heave * 0.92 + Math.abs(Math.sin(t * (4 + g.speed * 0.4))) * 0.02, 0.95);
        wantLook.set(g.laneX + g.vx * 0.55, 1.28 + g.heave * 0.5, -15);
        camPos.lerp(wantPos, Math.min(1, dt * 22)); camLook.lerp(wantLook, Math.min(1, dt * 18));
      }
      g.shake = Math.max(0, g.shake - dt);
      camera.position.copy(camPos);
      if (g.shake > 0) camera.position.y += Math.sin(t * 55) * g.shake * 0.14;
      camera.lookAt(camLook);
      if (fp && camRef.current === 'fp') { camera.rotation.z += g.roll * 0.72; camera.rotation.x += g.pitch * 0.55; }
      const targetFov = ph === 'race' ? (camRef.current === 'fp' ? 63 : 56) + Math.max(0, g.speed - 11) * 1.1 : fp ? 63 : 54;
      if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov += (targetFov - camera.fov) * dt * 3; camera.updateProjectionMatrix(); }
      hudT += dt;
      if (hudT > 0.12 && (ph === 'race' || ph === 'countdown')) {
        hudT = 0;
        const ahead = g.rivals.filter(r => r.prog > g.prog).sort((a, b) => a.prog - b.prog)[0];
        setHud({ prog: Math.min(TRACK, Math.floor(g.prog)), place: 1 + g.rivals.filter(r => r.prog > g.prog).length, speed: Math.round(g.speed * 3.6), stamina: Math.round(g.stamina), combo: g.combo, coins: g.coins, shield: g.shield, gap: ahead ? Math.max(1, Math.round(ahead.prog - g.prog)) : 0, draft: g.draft, rivals: g.rivals.map(r => Math.min(1, r.prog / TRACK)) });
      }
      renderer.render(scene, camera);
    };
    tick();
    const onResize = () => { camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); };
    addEventListener('resize', onResize);
    const onVis = () => { if (document.hidden) stopAmbience(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis); stopAmbience();
      scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mt = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach(x => { (x as THREE.MeshStandardMaterial).map?.dispose?.(); x.dispose?.(); });
        (o as THREE.InstancedMesh).dispose?.(); });
      sun.shadow.map?.dispose(); (scene.environment as THREE.Texture | null)?.dispose?.();
      renderer.dispose(); renderer.forceContextLoss();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const steerPointers = useRef(new Map<number, number>());
  const applySteer = () => { const vals = [...steerPointers.current.values()];
    const v = vals.length ? vals[vals.length - 1] : 0; G.current.steer = v; setSteerVis(v); };
  const steerHold = (v: number) => (e: React.PointerEvent) => { e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    steerPointers.current.set(e.pointerId, v); applySteer(); };
  const steerRelease = (_v: number) => (e: React.PointerEvent) => { steerPointers.current.delete(e.pointerId); applySteer(); };
  useEffect(() => { const reset = () => { steerPointers.current.clear(); G.current.steer = 0; setSteerVis(0); };
    window.addEventListener('blur', reset); return () => window.removeEventListener('blur', reset); }, []);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) whipTap(); }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { G.current.steer = -1; setSteerVis(-1); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { G.current.steer = 1; setSteerVis(1); }
      if (e.code === 'KeyC' && !e.repeat) setCamMode(m => m === 'fp' ? 'chase' : 'fp');
      if (e.code === 'KeyM' && !e.repeat) toggleMute();
    };
    const up2 = (e: KeyboardEvent) => {
      if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && G.current.steer === -1) { G.current.steer = 0; setSteerVis(0); }
      if ((e.code === 'ArrowRight' || e.code === 'KeyD') && G.current.steer === 1) { G.current.steer = 0; setSteerVis(0); }
    };
    addEventListener('keydown', dn); addEventListener('keyup', up2);
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up2); };
  }, [whipTap]);

  const buyEquip = (cat: keyof Equip, id: string) => {
    const it = itemOf(cat, id); const s = saveRef.current;
    if (!s.owned.includes(id)) {
      if (s.coins < it.price) { setPopup({ text: '🪙 ဒင်္ဂါး မလောက်ဘူး', color: '#ff7b6b', key: Date.now() }); return; }
      const ns = { ...s, coins: s.coins - it.price, owned: [...s.owned, id], equip: { ...s.equip, [cat]: id } };
      persist(ns); applyRef.current?.(ns); beep(1180, 0.15, 'triangle', 0.12);
    } else {
      const ns = { ...s, equip: { ...s.equip, [cat]: id } };
      persist(ns); applyRef.current?.(ns); beep(760, 0.1, 'triangle', 0.1);
    }
  };
  const buyOx = (id: string) => {
    const it = oxOf(id), sv = saveRef.current;
    if (!sv.owned.includes(id)) {
      if (sv.coins < it.price) { setPopup({ text: '🪙 ဒင်္ဂါး မလောက်ဘူး', color: '#ff7b6b', key: Date.now() }); return; }
      const ns = { ...sv, coins: sv.coins - it.price, owned: [...sv.owned, id], ox: id }; persist(ns); applyRef.current?.(ns);
    } else { const ns = { ...sv, ox: id }; persist(ns); applyRef.current?.(ns); }
    beep(980, 0.16, 'triangle', 0.12);
  };
  const buyPart = (cat: keyof Parts, id: string) => {
    const it = partOf(cat, id), sv = saveRef.current;
    if (!sv.owned.includes(id)) {
      if (sv.coins < it.price) { setPopup({ text: '🪙 ဒင်္ဂါး မလောက်ဘူး', color: '#ff7b6b', key: Date.now() }); return; }
      const ns = { ...sv, coins: sv.coins - it.price, owned: [...sv.owned, id], parts: { ...sv.parts, [cat]: id } }; persist(ns); applyRef.current?.(ns);
    } else { const ns = { ...sv, parts: { ...sv.parts, [cat]: id } }; persist(ns); applyRef.current?.(ns); }
    beep(880, 0.14, 'triangle', 0.11);
  };
  const buyUpgrade = (k: 'speed' | 'stamina' | 'grip') => {
    const s = saveRef.current, lv = s.up[k], cost = 150 + lv * 150;
    if (lv >= 5 || s.coins < cost) { if (lv < 5) setPopup({ text: '🪙 ဒင်္ဂါး မလောက်ဘူး', color: '#ff7b6b', key: Date.now() }); return; }
    persist({ ...s, coins: s.coins - cost, up: { ...s.up, [k]: lv + 1 } }); beep(1180, 0.15, 'triangle', 0.12);
  };
  const toggleMute = () => { audioMuted = !audioMuted; localStorage.setItem('cart3d-muted', audioMuted ? '1' : '0'); setMuted(audioMuted); if (!audioMuted) startAmbience(); };
  const cycleQuality = () => { const next = quality === 'auto' ? 'high' : quality === 'high' ? 'low' : 'auto';
    setQuality(next); qualityRef.current = next;
    try { localStorage.setItem('cart3d-quality', next); } catch { /* ignore */ }
    (G.current as any).applyQuality?.(); };
  const pauseToggle = () => {
    if (phase === 'race') { setPhase('paused'); (G.current as any).pauseAt = performance.now(); }
    else if (phase === 'paused') { const shift = performance.now() - ((G.current as any).pauseAt || performance.now()); G.current.beatStart += shift; G.current.raceStart += shift; setPhase('race'); }
  };

  const btn: React.CSSProperties = { border: 'none', borderRadius: 999, padding: '13px 30px', fontSize: 17, fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,.3)' };
  const panel: React.CSSProperties = { background: 'rgba(18,30,50,.88)', color: '#fff', borderRadius: 20, padding: '16px 18px', backdropFilter: 'blur(6px)', boxShadow: '0 8px 30px rgba(0,0,0,.35)' };
  const placeLabel = ['🥇 ၁', '🥈 ၂', '🥉 ၃', '၄'][hud.place - 1];

  return (
    <div style={{ position: 'fixed', inset: 0, fontFamily: 'sans-serif', overflow: 'hidden', background: '#9fd4f2', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}>
      <div ref={mount} style={{ position: 'absolute', inset: 0 }} />
      {/* top HUD */}
      <div style={{ position: 'absolute', top: 'max(12px, env(safe-area-inset-top))', left: 12, right: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pointerEvents: 'none', gap: 8 }}>
        <div style={{ ...panel, padding: '8px 12px', borderRadius: 14, minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 15, whiteSpace: 'nowrap' }}>🐂 နွားလှည်း ပြိုင်ပွဲ 3D</div>
          <div style={{ fontSize: 12, color: '#ffd23f', fontWeight: 800, whiteSpace: 'nowrap' }}>🧑 {driverChar.nameMy} ({driverChar.tierMy})</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>🪙 {save.coins}{save.best ? ` · အကောင်းဆုံး ${save.best}s` : ''}</div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start', flexShrink: 0 }}>
          {(phase === 'race' || phase === 'paused') && <button onPointerDown={e => e.stopPropagation()} onClick={pauseToggle} style={{ ...btn, padding: '9px 13px', fontSize: 15, background: 'rgba(18,30,50,.88)', color: '#fff', whiteSpace: 'nowrap' }}>{phase === 'paused' ? '▶' : '⏸'}</button>}
          {(phase === 'race' || phase === 'countdown') && <button onPointerDown={e => e.stopPropagation()} onClick={() => setCamMode(m => m === 'fp' ? 'chase' : 'fp')} style={{ ...btn, padding: '9px 13px', fontSize: 15, background: 'rgba(18,30,50,.88)', color: '#fff', whiteSpace: 'nowrap' }} title={camMode === 'fp' ? 'မောင်းသူမြင်ကွင်း' : 'နောက်ကမြင်ကွင်း'}>{camMode === 'fp' ? '👀' : '🎥'}</button>}
          <button onPointerDown={e => e.stopPropagation()} onClick={toggleMute} style={{ ...btn, padding: '9px 14px', fontSize: 15, background: 'rgba(18,30,50,.88)', color: '#fff' }}>{muted ? '🔇' : '🔊'}</button>
          <div style={{ background: 'rgba(18,30,50,.85)', color: '#7dff9a', borderRadius: 14, padding: '9px 11px', fontWeight: 800, fontSize: 12.5, whiteSpace: 'nowrap' }}>{fps} FPS</div>
        </div>
      </div>

      {(phase === 'race' || phase === 'countdown' || phase === 'paused') && (
        <div style={{ position: 'absolute', top: 98, left: 12, right: 12, pointerEvents: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', textShadow: '0 2px 6px rgba(0,0,0,.55)', fontWeight: 900 }}>
            <span style={{ fontSize: 21, whiteSpace: 'nowrap' }}>အဆင့် {placeLabel}</span>
            <span style={{ fontSize: 13.5, whiteSpace: 'nowrap' }}>{hud.prog} / {TRACK}m{hud.gap > 0 ? ` · ရှေ့လူ +${hud.gap}m` : hud.prog > 5 ? ' · 🥇 ဦးဆောင်!' : ''}{hud.draft ? ' · 💨' : ''}</span>
            <span style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{hud.speed} km/h {hud.shield ? '🛡️' : ''}</span>
          </div>
          <div style={{ height: 12, borderRadius: 999, background: 'rgba(0,0,0,.4)', marginTop: 5, position: 'relative' }}>
            <div style={{ height: '100%', width: `${(hud.prog / TRACK) * 100}%`, background: 'linear-gradient(90deg,#3fae5a,#ffd23f)', borderRadius: 999, transition: 'width .15s linear' }} />
            {hud.rivals.map((rp, i) => <span key={i} style={{ position: 'absolute', top: 1, left: `calc(${rp * 100}% - 5px)`, width: 10, height: 10, borderRadius: '50%', background: ['#4db8f0', '#ff7b9e', '#ffb35e'][i], border: '2px solid #fff' }} />)}
            <span style={{ position: 'absolute', top: 0, left: `calc(${(hud.prog / TRACK) * 100}% - 6px)`, width: 12, height: 12, borderRadius: '50%', background: '#ffd23f', border: '2px solid #231a05' }} />
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 7, alignItems: 'center' }}>
            <span style={{ color: '#fff', fontSize: 12.5, fontWeight: 800, textShadow: '0 1px 4px rgba(0,0,0,.6)' }}>💪 အား</span>
            <div style={{ flex: 1, height: 10, borderRadius: 999, background: 'rgba(0,0,0,.4)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${hud.stamina}%`, background: hud.stamina < 25 ? '#ff5a4e' : '#4db8f0', borderRadius: 999, transition: 'width .2s' }} />
            </div>
            <span style={{ color: '#ffd23f', fontSize: 14, fontWeight: 900, textShadow: '0 1px 4px rgba(0,0,0,.6)' }}>🪙 {hud.coins}{hud.combo > 1 ? ` · Combo ×${hud.combo}` : ''}</span>
          </div>
        </div>
      )}

      {popup && <div key={popup.key} style={{ position: 'absolute', top: '30%', left: 0, right: 0, textAlign: 'center', fontSize: 34, fontWeight: 900, color: popup.color, textShadow: '0 3px 10px rgba(0,0,0,.6)', pointerEvents: 'none', animation: 'cartpop .8s ease-out forwards' }}>{popup.text}</div>}
      <style>{`@keyframes cartpop{0%{transform:scale(.6);opacity:0}25%{transform:scale(1.15);opacity:1}60%{transform:scale(1);opacity:1}100%{transform:scale(1) translateY(-26px);opacity:0}}`}</style>

      {phase === 'countdown' && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 110, fontWeight: 900, color: '#fff', textShadow: '0 6px 24px rgba(0,0,0,.6)', pointerEvents: 'none' }}>{count}</div>}
      {phase === 'paused' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(10,18,32,.45)' }}>
          <div style={{ ...panel, textAlign: 'center', minWidth: 240 }}>
            <div style={{ fontSize: 24, fontWeight: 900, marginBottom: 14 }}>⏸ ရပ်ထားတယ်</div>
            <button onClick={pauseToggle} style={{ ...btn, background: '#f5b921', color: '#231a05', width: '100%', marginBottom: 10 }}>▶ ဆက်ကစား</button>
            <button onClick={() => setPhase('intro')} style={{ ...btn, background: 'rgba(255,255,255,.16)', color: '#fff', width: '100%' }}>🏠 ပင်မသို့</button>
          </div>
        </div>
      )}

      {phase === 'race' && (
        <>
          <div style={{ position: 'absolute', bottom: 'max(18px, env(safe-area-inset-bottom))', left: 16 }}>
            <button onPointerDown={e => { e.stopPropagation(); whipTap(); }}
              style={{ width: 108, height: 108, borderRadius: '50%', border: '4px solid #fff3c4', background: 'radial-gradient(circle at 35% 30%, #ffb35e, #d96a1d 72%)', color: '#fff', fontSize: 19, fontWeight: 900, cursor: 'pointer', boxShadow: '0 6px 22px rgba(0,0,0,.45)', touchAction: 'none' }}>
              🪢<br />ကြိမ်တို့!
            </button>
            <div style={{ textAlign: 'center', color: '#fff', fontSize: 12, fontWeight: 800, textShadow: '0 1px 4px rgba(0,0,0,.7)', marginTop: 5 }}>နွားကို တို့ပြီး အရှိန်တက်</div>
          </div>
          <div style={{ position: 'absolute', bottom: 'max(18px, env(safe-area-inset-bottom))', right: 16, display: 'flex', gap: 12 }}>
            {([[-1, '◀'], [1, '▶']] as const).map(([v, label]) => (
              <button key={label} onPointerDown={steerHold(v)} onPointerUp={steerRelease(v)} onPointerCancel={steerRelease(v)} onContextMenu={e => e.preventDefault()}
                style={{ width: 84, height: 108, borderRadius: 22, border: steerVis === v ? '3px solid #ffd23f' : '3px solid rgba(255,255,255,.75)', background: steerVis === v ? 'rgba(245,185,33,.85)' : 'rgba(18,30,50,.72)', color: steerVis === v ? '#231a05' : '#fff', fontSize: 38, fontWeight: 900, cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,.4)', touchAction: 'none', backdropFilter: 'blur(4px)', transform: steerVis === v ? 'scale(.94)' : 'scale(1)', transition: 'background .1s, transform .1s' }}>{label}</button>
            ))}
          </div>
          <div style={{ position: 'absolute', bottom: 'max(18px, env(safe-area-inset-bottom))', right: 16, transform: 'translateY(-122px)', color: '#fff', fontSize: 12, fontWeight: 800, textShadow: '0 1px 4px rgba(0,0,0,.7)', pointerEvents: 'none' }}>ဖိထားပြီး ဘယ်/ညာ ထိန်း</div>
        </>
      )}

      {phase === 'intro' && (
        <div style={{ position: 'absolute', bottom: 'max(16px, env(safe-area-inset-bottom))', left: 12, right: 12, display: 'flex', justifyContent: 'center' }}>
          <div style={{ ...panel, maxWidth: 520, width: '100%', textAlign: 'center', padding: '12px 14px' }}>
            <div style={{ fontSize: 17, fontWeight: 900, marginBottom: 4 }}>🏁 {TRACK}m ပြိုင်ပွဲ — ပြိုင်ဘက် ၃ စီးကို ကျော်ပြီး ပန်းဝင်ပါ!</div>
            <div style={{ fontSize: 13, lineHeight: 1.55, opacity: 0.95 }}>
              👀 <b>{driverChar.nameMy}</b> မျက်လုံးမြင်ကွင်း · 🪢 ဘယ် <b>«ကြိမ်တို့!»</b> = အရှိန်တက်<br />
              ◀ ▶ ညာ ဖိထိန်းပြီး ချိုင့်ခွက်/အတားအဆီး ရှောင် · 🪙🌶️💧🛡️ ကောက်
            </div>
            <div style={{ display: 'flex', gap: 7, justifyContent: 'center', marginTop: 8, flexWrap: 'wrap', fontSize: 12, fontWeight: 800 }}>
              <span style={{ background: 'rgba(255,210,63,.18)', border: '1px solid rgba(255,210,63,.5)', borderRadius: 999, padding: '4px 11px' }}>🐂 {oxOf(save.ox).name}</span>
              <span style={{ background: 'rgba(255,255,255,.12)', borderRadius: 999, padding: '4px 11px' }}>🚀 {Math.round(rigStats(save).cruise * 3.6)} km/h</span>
              <span style={{ background: 'rgba(255,255,255,.12)', borderRadius: 999, padding: '4px 11px' }}>🎯 ထိန်း {rigStats(save).grip.toFixed(1)}</span>
              <span style={{ background: 'rgba(255,255,255,.12)', borderRadius: 999, padding: '4px 11px' }}>💨 ပြိုင်ဘက်နောက် ကပ်စီးရင် အရှိန်ရ</span>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 10, flexWrap: 'wrap' }}>
              <button onClick={startRace} style={{ ...btn, background: 'linear-gradient(180deg,#ffd95e,#f09a1d)', color: '#4a2c05', fontSize: 17, padding: '12px 18px', flex: '1 1 150px' }}>🏁 ပြိုင်ပွဲ စမယ်</button>
              <button onClick={() => setPhase('shop')} style={{ ...btn, background: '#2a6db0', color: '#fff', padding: '12px 14px', fontSize: 15, flex: '1 1 150px' }}>🐂 Shop</button>
              <button onClick={cycleQuality} style={{ ...btn, background: 'rgba(255,255,255,.16)', color: '#fff', padding: '12px 14px', fontSize: 13.5 }}>⚙️ {quality === 'auto' ? 'Auto' : quality === 'high' ? 'High' : 'Low'}</button>
            </div>
          </div>
        </div>
      )}

      {phase === 'shop' && (
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, maxHeight: '58%', overflowY: 'auto', background: 'rgba(18,30,50,.93)', color: '#fff', borderRadius: '22px 22px 0 0', padding: '14px 16px calc(16px + env(safe-area-inset-bottom))', backdropFilter: 'blur(8px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ fontSize: 19, fontWeight: 900 }}>🎨 အလှဆင် Shop · 🪙 {save.coins}</div>
            <button onClick={() => setPhase('intro')} style={{ ...btn, padding: '8px 18px', fontSize: 14, background: 'rgba(255,255,255,.16)', color: '#fff' }}>✕ ပိတ်</button>
          </div>
          <div style={{ display: 'flex', gap: 7, marginBottom: 11, flexWrap: 'wrap', fontSize: 12.5, fontWeight: 800 }}>
            <span style={{ background: 'rgba(255,210,63,.16)', borderRadius: 999, padding: '4px 11px' }}>🐂 {oxOf(save.ox).name} · {partOf('wheels', save.parts.wheels).name} · {partOf('body', save.parts.body).name}</span>
            <span style={{ background: 'rgba(255,255,255,.1)', borderRadius: 999, padding: '4px 11px' }}>🚀 {Math.round(rigStats(save).cruise * 3.6)} km/h</span>
            <span style={{ background: 'rgba(255,255,255,.1)', borderRadius: 999, padding: '4px 11px' }}>🪢 ကြိမ်အား {rigStats(save).whip.toFixed(1)}</span>
            <span style={{ background: 'rgba(255,255,255,.1)', borderRadius: 999, padding: '4px 11px' }}>💪 အားပြည့် {rigStats(save).staRegen.toFixed(1)}/s</span>
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, overflowX: 'auto' }}>
            {([['ox', '🐂 နွားလဲ'], ['parts', '🔧 အစိတ်အပိုင်း'], ['decor', '🎨 အလှဆင်'], ['upgrade', '⬆️ အဆင့်မြှင့်']] as const).map(([k, label]) => (
              <button key={k} onClick={() => setShopTab(k)} style={{ ...btn, padding: '9px 16px', fontSize: 14.5, whiteSpace: 'nowrap', background: shopTab === k ? '#f5b921' : 'rgba(255,255,255,.14)', color: shopTab === k ? '#231a05' : '#fff' }}>{label}</button>
            ))}
          </div>
          {shopTab === 'ox' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(158px,1fr))', gap: 10, marginBottom: 12 }}>
              {OXEN.map(o => { const owned = save.owned.includes(o.id), eq = save.ox === o.id; const bar = (v: number, c: string) => <span style={{ display: 'inline-block', width: 52, height: 7, borderRadius: 99, background: 'rgba(255,255,255,.18)', verticalAlign: 'middle', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${v * 10}%`, background: c }} /></span>;
                return (
                <button key={o.id} onClick={() => buyOx(o.id)} style={{ border: eq ? '3px solid #ffd23f' : '2px solid rgba(255,255,255,.22)', background: eq ? 'rgba(255,210,63,.16)' : 'rgba(255,255,255,.07)', color: '#fff', borderRadius: 16, padding: '12px 10px', cursor: 'pointer', textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontSize: 30 }}>🐂</span>
                    <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#' + o.c1.toString(16).padStart(6, '0'), border: '2px solid rgba(255,255,255,.6)' }} />
                    <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#' + o.c2.toString(16).padStart(6, '0'), border: '2px solid rgba(255,255,255,.6)' }} />
                    <b style={{ fontSize: 16 }}>{o.name}</b></div>
                  <div style={{ fontSize: 12, lineHeight: 1.9, marginTop: 6 }}>
                    မြန်နှုန်း {bar(o.spd, '#ffd23f')} {o.spd}<br />အားခံ {bar(o.sta, '#4db8f0')} {o.sta}<br />ဆွဲအား {bar(o.str, '#ff8c66')} {o.str}<br />စိတ်အေး {bar(o.tmp, '#7dff9a')} {o.tmp}
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.88 }}>{o.desc}</div>
                  <div style={{ fontWeight: 900, marginTop: 6, color: eq ? '#ffd23f' : '#fff' }}>{eq ? '✅ တပ်ထား' : owned ? 'လဲမယ်' : `🪙 ${o.price}`}</div>
                </button>); })}
            </div>
          )}
          {shopTab === 'parts' && (Object.keys(PARTS) as (keyof Parts)[]).map(cat => (
            <div key={cat} style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>{PARTS[cat].label}</div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {PARTS[cat].items.map(it => { const owned = save.owned.includes(it.id), eq = save.parts[cat] === it.id; return (
                  <button key={it.id} onClick={() => buyPart(cat, it.id)} style={{ minWidth: 132, border: eq ? '3px solid #ffd23f' : '2px solid rgba(255,255,255,.22)', background: eq ? 'rgba(255,210,63,.18)' : 'rgba(255,255,255,.07)', color: '#fff', borderRadius: 14, padding: '10px 8px', cursor: 'pointer', textAlign: 'center' }}>
                    <div style={{ width: 26, height: 26, borderRadius: '50%', background: '#' + it.c1.toString(16).padStart(6, '0'), border: '2px solid rgba(255,255,255,.5)', margin: '0 auto 6px' }} />
                    <div style={{ fontWeight: 800, fontSize: 14 }}>{it.name}</div>
                    <div style={{ fontSize: 11.5, opacity: 0.88, minHeight: 28 }}>{it.desc}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 800 }}>{eq ? '✅ တပ်ထား' : owned ? 'လဲမယ်' : `🪙 ${it.price}`}</div>
                  </button>); })}
              </div>
            </div>
          ))}
          {shopTab === 'decor' && (Object.keys(CATALOG) as (keyof Equip)[]).map(cat => (
            <div key={cat} style={{ marginBottom: 12 }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>{CATALOG[cat].label}</div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {CATALOG[cat].items.map(it => {
                  const owned = save.owned.includes(it.id), equipped = save.equip[cat] === it.id;
                  return (
                    <button key={it.id} onClick={() => buyEquip(cat, it.id)} style={{ minWidth: 104, border: equipped ? '3px solid #ffd23f' : '2px solid rgba(255,255,255,.22)', background: equipped ? 'rgba(255,210,63,.18)' : 'rgba(255,255,255,.07)', color: '#fff', borderRadius: 14, padding: '10px 8px', cursor: 'pointer', textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginBottom: 6 }}>
                        <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#' + it.c1.toString(16).padStart(6, '0'), border: '2px solid rgba(255,255,255,.5)', display: 'inline-block' }} />
                        <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#' + it.c2.toString(16).padStart(6, '0'), border: '2px solid rgba(255,255,255,.5)', display: 'inline-block' }} />
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>{it.name}</div>
                      <div style={{ fontSize: 12.5, opacity: 0.9 }}>{equipped ? '✅ တပ်ထား' : owned ? 'တပ်မယ်' : `🪙 ${it.price}`}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {shopTab === 'upgrade' && ([
            ['speed', '🚀 အမြန်နှုန်း', 'အခြေခံအရှိန် + PERFECT အား တက်မယ်'],
            ['stamina', '💪 အားခံ', 'အားပြန်ပြည့်နှုန်း မြန်မယ်'],
            ['grip', '🎯 ထိန်းချုပ်', 'ဆွဲထိန်းတာ ပိုသွက်မယ်'],
          ] as const).map(([k, label, desc]) => {
            const lv = save.up[k], cost = 150 + lv * 150;
            return (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,.07)', borderRadius: 14, padding: '12px 14px', marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight: 900 }}>{label} <span style={{ color: '#ffd23f' }}>{'●'.repeat(lv)}{'○'.repeat(5 - lv)}</span></div>
                  <div style={{ fontSize: 12.5, opacity: 0.85 }}>{desc}</div>
                </div>
                <button onClick={() => buyUpgrade(k)} disabled={lv >= 5} style={{ ...btn, padding: '10px 18px', fontSize: 15, background: lv >= 5 ? 'rgba(255,255,255,.18)' : '#f5b921', color: lv >= 5 ? '#fff' : '#231a05' }}>{lv >= 5 ? 'MAX' : `🪙 ${cost}`}</button>
              </div>
            );
          })}
          <button onClick={startRace} style={{ ...btn, width: '100%', background: 'linear-gradient(180deg,#ffd95e,#f09a1d)', color: '#4a2c05', fontSize: 18, marginTop: 4 }}>🏁 ပြိုင်ပွဲ စမယ်</button>
        </div>
      )}

      {phase === 'finish' && result && (
        <div style={{ position: 'absolute', bottom: 'max(16px, env(safe-area-inset-bottom))', left: 12, right: 12, display: 'flex', justifyContent: 'center' }}>
          <div style={{ ...panel, maxWidth: 460, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 30, fontWeight: 900 }}>{['🏆 ပထမ ရပြီ!', '🥈 ဒုတိယ!', '🥉 တတိယ!', '🏁 ပန်းဝင်ပြီ!'][result.place - 1]}</div>
            <div style={{ fontSize: 15.5, lineHeight: 1.8, marginTop: 6 }}>
              ⏱️ အချိန် <b>{result.time}s</b>{save.best ? ` · အကောင်းဆုံး ${save.best}s` : ''}<br />
              🪙 ကောက်ရ {result.collected} · 😲 ကပ်လွတ် {result.nearMiss} ကြိမ် · 🚀 အမြန်ဆုံး {result.topSpeed} km/h<br />
              🪢 ကြိမ်တို့ {result.whips} ကြိမ် · ဆုကြေး အပါအဝင် <b style={{ color: '#ffd23f' }}>+{result.earned} ဒင်္ဂါး</b>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
              <button onClick={startRace} style={{ ...btn, background: 'linear-gradient(180deg,#ffd95e,#f09a1d)', color: '#4a2c05' }}>🔁 ထပ်ပြိုင်</button>
              <button onClick={() => setPhase('shop')} style={{ ...btn, background: '#2a6db0', color: '#fff' }}>🎨 Shop</button>
              <button onClick={() => setPhase('intro')} style={{ ...btn, background: 'rgba(255,255,255,.16)', color: '#fff' }}>🏠 ပင်မ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
