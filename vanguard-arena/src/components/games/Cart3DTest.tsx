import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';

/* နွားလှည်း ပြိုင်ပွဲ — full true-3D (Three.js/WebGL) bullock-cart race, ?cart3d=1 preview.
   Procedural low-poly models + canvas textures, real shadows, ACES tone mapping.
   Intro → decoration shop → countdown → race vs 3 rivals → finish report. */

type Equip = { bells: string; garland: string; flags: string; wheel: string; cart: string };
type Save = { coins: number; owned: string[]; equip: Equip; up: { speed: number; stamina: number; grip: number }; best: number | null };
const DEF: Save = { coins: 350, owned: ['bells-gold', 'garland-sunset', 'flags-green', 'wheel-red', 'cart-red'], equip: { bells: 'bells-gold', garland: 'garland-sunset', flags: 'flags-green', wheel: 'wheel-red', cart: 'cart-red' }, up: { speed: 0, stamina: 0, grip: 0 }, best: null };
const loadSave = (): Save => { try { const s = JSON.parse(localStorage.getItem('cart3d-save') || 'null'); return s ? { ...DEF, ...s, equip: { ...DEF.equip, ...s.equip }, up: { ...DEF.up, ...s.up } } : DEF; } catch { return DEF; } };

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
const TRACK = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('short') === '1') ? 22 : 600, LANES = [-2.7, -0.9, 0.9, 2.7];

/* ---------- procedural textures ---------- */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const dirtTex = () => canvasTex(256, 256, g => { g.fillStyle = '#c39a5f'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#b3894f', '#d4af74', '#a87c46', '#e0c08a'][i % 4]; g.fillRect(rnd(0, 256), rnd(0, 256), rnd(1, 4), rnd(1, 3)); } for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,90,55,.35)'; g.beginPath(); g.ellipse(rnd(0, 256), rnd(0, 256), rnd(4, 14), rnd(2, 5), rnd(0, 3), 0, 7); g.fill(); } }, 2, 40);
const grassTex = () => canvasTex(256, 256, g => { g.fillStyle = '#5da244'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 3200; i++) { g.strokeStyle = ['#4c8c38', '#6fb653', '#7fc464', '#3f7d30'][i % 4]; const x = rnd(0, 256), y = rnd(0, 256); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-2, 2), y - rnd(3, 8)); g.stroke(); } }, 14, 40);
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
    const ear = sph(0.15, color, s * 0.42, 0.02, 0.1, 1.55, 0.42, 0.8); ear.rotation.z = s * -0.45; ear.name = 'ear' + s; head.add(ear);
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
  return { g, legs, head, tail, garland, bells };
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

type Rig = ReturnType<typeof makeRig>;
function makeRig(cfg: Equip, oxColors: [number, number], accent: string, detail = true) {
  const rig = new THREE.Group();
  const oxA = makeOx(oxColors[0], accent, detail); oxA.g.position.set(-0.8, 0, -2.55); rig.add(oxA.g);
  const oxB = makeOx(oxColors[1], accent, detail); oxB.g.position.set(0.8, 0, -2.55); rig.add(oxB.g);
  const wood = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.9 });
  const yoke = mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.4, 9), wood, 0, 1.82, -3.55); yoke.rotation.z = Math.PI / 2; rig.add(yoke);
  for (const s of [-1, 1]) { rig.add(sph(0.1, 0xffc93c, s * 1.22, 1.82, -3.55, 1, 1, 1, false)); const shaft = mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.7, 8), wood, s * 0.8, 1.38, -1.2); shaft.rotation.x = Math.PI / 2 - 0.15; rig.add(shaft); }
  const cart = new THREE.Group(); cart.position.set(0, 0, 0.55); rig.add(cart);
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
  const wl = makeWheel(1.02, itemOf('wheel', cfg.wheel).c1, itemOf('wheel', cfg.wheel).c2);
  const wr2 = makeWheel(1.02, itemOf('wheel', cfg.wheel).c1, itemOf('wheel', cfg.wheel).c2);
  wl.w.position.set(-1.36, 1.02, 0.28); wl.w.rotation.y = Math.PI / 2; cart.add(wl.w);
  wr2.w.position.set(1.36, 1.02, 0.28); wr2.w.rotation.y = Math.PI / 2; cart.add(wr2.w);
  // driver
  const driver = new THREE.Group(); driver.position.set(0, 1.42, -0.88); cart.add(driver);
  const longyi = mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.42, 12), new THREE.MeshStandardMaterial({ map: blanketTex('#3a5a8c', '#ffd23f'), roughness: 0.9 }), 0, 0.18, 0.05); driver.add(longyi);
  for (const s of [-1, 1]) { const leg = cyl(0.07, 0.06, 0.55, 0xc98a5e, s * 0.22, 0.1, -0.18, 7); leg.rotation.set(1.25, 0, s * 0.9); driver.add(leg); }
  driver.add(cyl(0.19, 0.25, 0.6, 0xf2f0e6, 0, 0.66, 0, 12));
  driver.add(box(0.4, 0.12, 0.3, 0xc23b4e, 0, 0.42, 0, false)); // sash
  const headG = new THREE.Group(); headG.position.set(0, 1.18, 0); driver.add(headG);
  headG.add(sph(0.21, 0xc98a5e, 0, 0, 0, 0.92, 1.05, 0.95));
  for (const s of [-1, 1]) { headG.add(sph(0.035, 0x140d08, s * 0.075, 0.03, -0.18, 1, 1.3, 0.5, false)); headG.add(sph(0.07, 0xf5e9c8, s * 0.15, -0.05, -0.14, 1, 1, 0.35, false)); } // eyes + thanaka
  const smile = mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI), M(0x7a3a22, 0.6), 0, -0.08, -0.18, false); smile.rotation.z = Math.PI; headG.add(smile);
  const wrap = mesh(new THREE.TorusGeometry(0.19, 0.085, 9, 16), M(0xe8dcc0, 0.9), 0, 0.16, 0); wrap.rotation.x = Math.PI / 2 - 0.25; headG.add(wrap);
  headG.add(sph(0.11, 0xe8dcc0, 0.17, 0.3, 0, 1, 0.85, 1));
  const armL = new THREE.Group(); armL.position.set(-0.25, 0.88, 0); driver.add(armL);
  armL.add(cyl(0.075, 0.065, 0.34, 0xf2f0e6, 0, -0.16, 0, 8)); armL.add(cyl(0.055, 0.045, 0.36, 0xc98a5e, 0, -0.48, 0, 7)); armL.add(sph(0.06, 0xc98a5e, 0, -0.68, 0, 1, 1, 1, false)); armL.rotation.x = -0.95;
  const armR = new THREE.Group(); armR.position.set(0.25, 0.88, 0); driver.add(armR);
  armR.add(cyl(0.075, 0.065, 0.34, 0xf2f0e6, 0, -0.16, 0, 8)); armR.add(cyl(0.055, 0.045, 0.36, 0xc98a5e, 0, -0.48, 0, 7)); armR.add(sph(0.06, 0xc98a5e, 0, -0.68, 0, 1, 1, 1, false)); armR.rotation.x = -2.5;
  armR.add(cyl(0.018, 0.018, 0.85, 0x7a4a22, 0, -0.95, 0, 5));
  const parts = { bells, garland, flagMat, flagMat2, panelMat, trimMat, wheelMats: [wl, wr2] };
  const apply = (c: Equip) => {
    const b = itemOf('bells', c.bells), gI = itemOf('garland', c.garland), f = itemOf('flags', c.flags), wh = itemOf('wheel', c.wheel), ct = itemOf('cart', c.cart);
    bells.forEach((m, i) => { m.visible = c.bells !== 'bells-none'; (m.material as THREE.MeshStandardMaterial) = new THREE.MeshStandardMaterial({ color: i % 3 === 2 ? b.c2 : b.c1, roughness: 0.3, metalness: 0.65 }); });
    garland.forEach((m, i) => { (m.material as THREE.MeshStandardMaterial) = new THREE.MeshStandardMaterial({ color: i % 2 ? gI.c2 : gI.c1, roughness: 0.7 }); });
    flagMat.color.setHex(f.c1); flagMat2.color.setHex(f.c2);
    panelMat.color.setHex(ct.c1); trimMat.color.setHex(ct.c2);
    for (const w of [wl, wr2]) { w.rimMat.color.setHex(wh.c1); w.spokeMat.color.setHex(wh.c2); }
  };
  apply(cfg);
  return { rig, cart, oxen: [oxA, oxB], wheels: [wl.w, wr2.w], flags, driver, armR, headG, apply, parts };
}

function animateRig(r: Rig, t: number, speed: number, dt: number, phaseOff = 0) {
  const trot = t * (4.2 + speed * 0.42) + phaseOff;
  r.oxen.forEach((ox, oi) => {
    for (const leg of ox.legs) { const p = trot + leg.phase + oi * 0.35; leg.hip.rotation.x = Math.sin(p) * 0.52; leg.knee.rotation.x = Math.max(0, Math.sin(p + 0.9)) * 0.68; }
    ox.g.position.y = Math.abs(Math.sin(trot + oi * 0.35)) * 0.055;
    ox.head.rotation.x = Math.sin(trot * 0.5 + oi) * 0.07; ox.head.rotation.y = Math.sin(t * 0.7 + oi * 2) * 0.13;
    ox.tail.rotation.z = Math.sin(t * 3.1 + oi * 1.4) * 0.45;
    ox.g.children.forEach(ch => { if (ch.name.startsWith('ear')) ch.rotation.x = Math.sin(t * 5 + oi) * 0.18; });
  });
  const wr = (speed * 0.45 / 1.02) * dt * 2.2;
  r.wheels.forEach(w => { w.rotation.x -= wr; });
  r.cart.position.y = Math.sin(t * 13 + phaseOff) * 0.02 * Math.min(1, speed / 8);
  r.cart.rotation.z = Math.sin(t * 6.5 + phaseOff) * 0.013; r.cart.rotation.x = Math.sin(t * 9 + phaseOff) * 0.01;
  r.armR.rotation.x = -2.5 + Math.sin(t * 3.6 + phaseOff) * 0.38;
  r.driver.position.y = 1.42 + Math.abs(Math.sin(trot)) * 0.035;
  r.headG.rotation.y = Math.sin(t * 0.9 + phaseOff) * 0.2;
  r.flags.forEach((f, i) => {
    const pos = (f.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) { const x = pos.getX(v); pos.setZ(v, Math.sin(t * 11 + x * 6 + i * 2) * 0.07 * (x + 0.36)); }
    pos.needsUpdate = true;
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
  return g;
}
function makeCloud() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92, flatShading: true });
  for (let i = 0; i < 5; i++) { const s = mesh(new THREE.SphereGeometry(rnd(0.9, 1.7), 12, 9), m, i * 1.15 - 2.3, rnd(-0.25, 0.35), rnd(-0.5, 0.5), false); s.scale.y = 0.55; s.receiveShadow = false; g.add(s); }
  return g;
}

type Phase = 'intro' | 'shop' | 'countdown' | 'race' | 'paused' | 'finish';
type Ent = { o: THREE.Group; kind: 'coin' | 'obstacle' | 'boost' | 'water' | 'shield'; x: number; dist: number; taken: boolean; spin: number };

const beep = (f: number, d = 0.12, type: OscillatorType = 'sine', vol = 0.12) => {
  try { const ctx = (beep as any).ctx || ((beep as any).ctx = new AudioContext()); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d); } catch { /* no audio */ }
};

export default function Cart3DTest() {
  const mount = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [save, setSave] = useState<Save>(loadSave);
  const [fps, setFps] = useState(0);
  const [count, setCount] = useState(3);
  const [popup, setPopup] = useState<{ text: string; color: string; key: number } | null>(null);
  const [hud, setHud] = useState({ prog: 0, place: 4, speed: 0, stamina: 100, combo: 0, coins: 0, shield: false });
  const [result, setResult] = useState<{ place: number; time: number; earned: number; collected: number } | null>(null);
  const [shopTab, setShopTab] = useState<'decor' | 'upgrade'>('decor');
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const saveRef = useRef(save); saveRef.current = save;
  const applyRef = useRef<((c: Equip) => void) | null>(null);
  const demo = typeof location !== 'undefined' && new URLSearchParams(location.search).get('demo') === '1';

  const G = useRef({
    prog: 0, speed: 0, stamina: 100, combo: 0, laneX: LANES[1], targetX: LANES[1], coins: 0, shield: false, boostT: 0,
    rivals: [] as { prog: number; base: number; lane: number; wob: number }[],
    ents: [] as Ent[], plan: [] as { kind: Ent['kind']; x: number; dist: number }[],
    beatStart: 0, raceStart: 0, countT: 0, shake: 0, finished: false, lastBeat: -1, scroll: 0,
  });

  const persist = (s: Save) => { setSave(s); localStorage.setItem('cart3d-save', JSON.stringify(s)); };

  const startRace = useCallback(() => {
    const g = G.current;
    g.prog = 0; g.speed = 0; g.stamina = 100; g.combo = 0; g.laneX = LANES[1]; g.targetX = LANES[1]; g.coins = 0; g.shield = false; g.boostT = 0; g.shake = 0; g.finished = false; g.countT = 0; g.lastBeat = -1;
    g.rivals = [{ prog: 0, base: 9.7, lane: LANES[0], wob: 0 }, { prog: 0, base: 10.3, lane: LANES[2], wob: 2.1 }, { prog: 0, base: 10.9, lane: LANES[3], wob: 4.2 }];
    g.ents.forEach(e => e.o.parent?.remove(e.o)); g.ents = [];
    g.plan = [];
    let seed = 42; const srnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let d = 50; d < TRACK - 30; d += 26 + srnd() * 14) {
      const lane = LANES[Math.floor(srnd() * 4)], roll = srnd();
      if (roll < 0.42) for (let i = 0; i < 4; i++) g.plan.push({ kind: 'coin', x: lane, dist: d + i * 4 });
      else if (roll < 0.78) g.plan.push({ kind: 'obstacle', x: lane, dist: d });
      else g.plan.push({ kind: (['boost', 'water', 'shield'] as const)[Math.floor(srnd() * 3)], x: lane, dist: d });
    }
    setResult(null); setCount(3); setPhase('countdown');
  }, []);

  const tapBeat = useCallback(() => {
    if (phaseRef.current !== 'race') return;
    const g = G.current, period = 880, now = performance.now();
    const ph = ((now - g.beatStart) % period) / period;
    const diff = Math.min(ph, 1 - ph) * period;
    const beatIdx = Math.floor((now - g.beatStart) / period + 0.5);
    if (beatIdx === g.lastBeat) return; g.lastBeat = beatIdx;
    const up = saveRef.current.up;
    if (diff < 95) { g.combo++; g.speed += (1.65 + up.speed * 0.15) * (g.stamina > 5 ? 1 : 0.45); g.stamina = Math.max(0, g.stamina - 2.5); setPopup({ text: `PERFECT!${g.combo > 1 ? ' ×' + g.combo : ''}`, color: '#ffd23f', key: now }); beep(880 + Math.min(g.combo, 10) * 40, 0.14, 'triangle', 0.14); }
    else if (diff < 200) { g.combo++; g.speed += 0.95 * (g.stamina > 5 ? 1 : 0.45); g.stamina = Math.max(0, g.stamina - 1.5); setPopup({ text: 'GOOD', color: '#7dff9a', key: now }); beep(620, 0.1, 'triangle', 0.1); }
    else { g.combo = 0; g.speed = Math.max(6, g.speed - 1.1); g.stamina = Math.max(0, g.stamina - 4); setPopup({ text: 'MISS', color: '#ff7b6b', key: now }); beep(190, 0.16, 'sawtooth', 0.07); }
  }, []);

  useEffect(() => {
    const el = mount.current!; const W = el.clientWidth, H = el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(W, H); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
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
    scene.add(new THREE.HemisphereLight(0xcfeaff, 0x8a7a52, 0.95));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
    sun.position.set(14, 20, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20; sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0004;
    scene.add(sun); scene.add(sun.target);
    const bounce = new THREE.DirectionalLight(0xffe0b8, 0.35); bounce.position.set(-10, 6, -12); scene.add(bounce);

    const gTex = grassTex(), dTex = dirtTex();
    const ground = mesh(new THREE.PlaneGeometry(120, 180), new THREE.MeshStandardMaterial({ map: gTex, roughness: 1 }), 0, -0.03, -50, false);
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const road = mesh(new THREE.PlaneGeometry(9.2, 180), new THREE.MeshStandardMaterial({ map: dTex, roughness: 1 }), 0, 0, -50, false);
    road.rotation.x = -Math.PI / 2; scene.add(road);
    for (const s of [-1, 1]) { const edge = box(0.28, 0.05, 180, 0xf5e9c8, s * 4.55, 0.02, -50, false); scene.add(edge); }
    const ruts: THREE.Object3D[] = [];
    for (let i = 0; i < 44; i++) { const d = box(0.34, 0.015, 1.2, 0x9c7440, (i % 4 - 1.5) * 1.8, 0.012, -i * 3.2, false); scene.add(d); ruts.push(d); }

    // instanced grass tufts + flowers + fence posts (two repeating bands)
    const bands: THREE.Group[] = [];
    for (let b = 0; b < 2; b++) {
      const band = new THREE.Group();
      const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.5, 6), M(0x4c9a3e, 1), 240);
      const flower = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), 90);
      const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.8, 0.09), M(0x8a6a42, 1), 40);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
      for (let i = 0; i < 240; i++) { const side = i % 2 ? 1 : -1; pv.set(side * rnd(4.9, 17), 0.22, -rnd(0, 75)); sc.setScalar(rnd(0.7, 1.7)); q.setFromAxisAngle(pv.clone().set(0, 1, 0), rnd(0, 3)); m4.compose(pv, q, sc); tuft.setMatrixAt(i, m4); }
      const fcols = [0xffd23f, 0xff7b9e, 0xffffff, 0xff8c42];
      for (let i = 0; i < 90; i++) { const side = i % 2 ? 1 : -1; pv.set(side * rnd(5, 14), 0.3, -rnd(0, 75)); sc.setScalar(rnd(0.8, 1.4)); q.identity(); m4.compose(pv, q, sc); flower.setMatrixAt(i, m4); flower.setColorAt(i, col.setHex(fcols[i % 4])); }
      for (let i = 0; i < 40; i++) { pv.set((i % 2 ? 1 : -1) * 5.1, 0.4, -Math.floor(i / 2) * 3.75); sc.set(1, 1, 1); q.identity(); m4.compose(pv, q, sc); post.setMatrixAt(i, m4); }
      tuft.receiveShadow = true; band.add(tuft, flower, post); band.position.z = -b * 75; scene.add(band); bands.push(band);
    }
    const scenery: THREE.Object3D[] = [], crowd: THREE.Group[] = [];
    for (let i = 0; i < 38; i++) {
      const side = i % 2 ? 1 : -1, z = -i * 4.1 - 3, kind = i % 6;
      let o: THREE.Object3D;
      if (kind === 0) o = makeHouse([0xf2d492, 0xe8b4a0, 0xb8d4e8, 0xf7e3b0][i % 4]);
      else if (kind === 1 || kind === 4) o = makePalm(1 + (i % 3) * 0.16);
      else if (kind === 5) { // cheering villager
        const v = new THREE.Group(); const c = [0xc23b4e, 0x2563c9, 0x0e7a4a, 0xe07b2a][i % 4];
        v.add(cyl(0.16, 0.24, 0.75, c, 0, 0.55, 0, 9)); v.add(sph(0.17, 0xc98a5e, 0, 1.18, 0));
        v.add(cyl(0.19, 0.2, 0.13, 0xe8dcc0, 0, 1.34, 0, 10));
        for (const s of [-1, 1]) { const a = cyl(0.045, 0.04, 0.55, 0xc98a5e, s * 0.3, 1.15, 0, 6); a.rotation.z = s * -2.5; a.name = 'arm'; v.add(a); }
        o = v; crowd.push(v);
      } else o = makeTree(0.95 + (i % 4) * 0.22);
      o.position.set(side * (kind === 5 ? 5.6 : 6.4 + (i % 4) * 1.7), 0, z); o.rotation.y = side > 0 ? -0.5 + (i % 3) * 0.3 : 0.5 - (i % 3) * 0.3;
      scene.add(o); scenery.push(o);
    }
    for (let i = 0; i < 9; i++) { const hill = sph(11 + i * 2.2, i % 2 ? 0x6fae7e : 0x5d9c74, (i % 2 ? 1 : -1) * (27 + i * 3.5), -3.2, -52 - i * 7, 1.5, 0.4, 1, false); hill.receiveShadow = false; scene.add(hill); }
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 9; i++) { const cl = makeCloud(); cl.position.set(rnd(-45, 45), rnd(17, 27), rnd(-85, -25)); cl.scale.setScalar(rnd(1.2, 2.2)); scene.add(cl); clouds.push(cl); }
    const birds: THREE.Group[] = [];
    for (let i = 0; i < 5; i++) { const bd = new THREE.Group(); for (const s of [-1, 1]) { const w = box(0.55, 0.03, 0.16, 0x33506e, s * 0.28, 0, 0, false); w.name = 'wing' + s; bd.add(w); } bd.position.set(rnd(-25, 25), rnd(11, 16), rnd(-60, -20)); scene.add(bd); birds.push(bd); }
    // start / finish arch
    const makeArch = (label: string, c: number) => {
      const a = new THREE.Group();
      for (const s of [-1, 1]) { a.add(cyl(0.14, 0.18, 7.2, 0x7a4a22, s * 5.5, 3.6, 0, 9)); a.add(sph(0.24, 0xffc93c, s * 5.5, 7.35, 0)); }
      a.add(box(11.4, 0.55, 0.22, c, 0, 7.35, 0));
      for (let i = 0; i < 11; i++) a.add(sph(0.11, [0xffd23f, 0xff7b54, 0x3fae5a, 0x29a7e8][i % 4], -4.5 + i * 0.9, 6.42 - Math.abs(i - 5) * 0.05, 0.14, 1, 1, 1, false));
      a.name = label; scene.add(a); return a;
    };
    const startArch = makeArch('start', 0x2563c9), finishArch = makeArch('finish', 0xc23b4e);

    const player = makeRig(saveRef.current.equip, [0xf0e6d8, 0xb98a63], '#c23b4e', true);
    player.rig.position.set(LANES[1], 0, 0); scene.add(player.rig);
    applyRef.current = player.apply;
    const rivalCfgs: Equip[] = [
      { bells: 'bells-silver', garland: 'garland-rose', flags: 'flags-red', wheel: 'wheel-teal', cart: 'cart-blue' },
      { bells: 'bells-gold', garland: 'garland-jade', flags: 'flags-sky', wheel: 'wheel-royal', cart: 'cart-emerald' },
      { bells: 'bells-ruby', garland: 'garland-lotus', flags: 'flags-royal', wheel: 'wheel-gold', cart: 'cart-gold' },
    ];
    const rivals = rivalCfgs.map((c, i) => { const r = makeRig(c, [[0xd9c8ae, 0x8a6a4e], [0xb98a63, 0xf0e6d8], [0x9c7a56, 0xd9c8ae]][i] as [number, number], ['#2563c9', '#0e7a4a', '#c9920e'][i], false); r.rig.position.set([LANES[0], LANES[2], LANES[3]][i], 0, 0); scene.add(r.rig); return r; });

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
    let raf = 0, t = 0, frames = 0, fpsT = 0, hudT = 0;
    const clock = new THREE.Clock();
    const camPos = new THREE.Vector3(9, 5, 10), camLook = new THREE.Vector3(0, 1.5, -1);
    if (demo) setTimeout(startRace, 600);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), new URLSearchParams(location.search).get('fast') === '1' ? 0.3 : 0.05);
      const ph = phaseRef.current;
      if (ph !== 'paused') t += dt;
      frames++; fpsT += dt; if (fpsT >= 0.5) { setFps(Math.round(frames / fpsT)); frames = 0; fpsT = 0; }
      const up = saveRef.current.up;
      let scrollSpeed = 1.4, playerSpeedVis = 2.4;

      if (ph === 'countdown') {
        if (g.countT === 0) { camPos.set(g.laneX * 0.55, 7.4, 15); camLook.set(g.laneX * 0.72, 1.35, -9); }
        g.countT += dt;
        const c = 3 - Math.floor(g.countT);
        if ((g as any).lastCount !== c && c > 0) { (g as any).lastCount = c; setCount(c); beep(440, 0.12, 'square', 0.08); }
        if (g.countT >= 3.15) { setPhase('race'); g.beatStart = performance.now(); g.raceStart = performance.now(); g.speed = 8.5; beep(880, 0.3, 'square', 0.12); setPopup({ text: 'သွား! 🏁', color: '#7dff9a', key: Date.now() }); }
        scrollSpeed = 0; playerSpeedVis = 0;
      }
      if (ph === 'race') {
        const base = 8.8 + up.speed * 0.35;
        g.boostT = Math.max(0, g.boostT - dt);
        const target = base + (g.boostT > 0 ? 4.5 : 0);
        g.speed += (target - g.speed) * dt * (g.speed > target ? 0.85 : 0.8);
        g.speed = THREE.MathUtils.clamp(g.speed, 5, 16.5);
        g.stamina = THREE.MathUtils.clamp(g.stamina + dt * (1.6 + up.stamina * 0.5) - (g.speed > base + 1 ? dt * 2.2 : 0), 0, 100);
        g.prog += g.speed * dt;
        if (demo) {
          const now = performance.now(), period = 880, bph = ((now - g.beatStart) % period) / period;
          if (bph > 0.97 || bph < 0.03) tapBeat();
          let want = LANES[1];
          const danger = g.plan.find(p => p.kind === 'obstacle' && p.dist > g.prog + 4 && p.dist < g.prog + 26 && Math.abs(p.x - g.laneX) < 1.2);
          const prize = g.plan.find(p => p.kind !== 'obstacle' && p.dist > g.prog + 2 && p.dist < g.prog + 40);
          if (danger) want = LANES.reduce((a, b) => Math.abs(b - danger.x) > Math.abs(a - danger.x) ? b : a, LANES[0]);
          else if (prize) want = prize.x;
          g.targetX = want;
        }
        g.laneX += (g.targetX - g.laneX) * Math.min(1, dt * (3.2 + up.grip * 0.9));
        for (const r of g.rivals) {
          const rubber = THREE.MathUtils.clamp((g.prog - r.prog) * 0.012, -0.9, 1.1);
          r.prog += (r.base + rubber + Math.sin(t * 0.6 + r.wob) * 0.45) * dt;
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
          e.o.position.y = e.kind === 'obstacle' ? 0 : Math.sin(t * 3 + e.spin) * 0.12;
          if (e.kind !== 'obstacle') e.o.rotation.y = t * 2.6 + e.spin;
          if (!e.taken && Math.abs(e.dist - g.prog) < 1.7 && Math.abs(e.x - g.laneX) < 1.0) {
            e.taken = true; entGroup.remove(e.o); g.ents.splice(g.ents.indexOf(e), 1);
            if (e.kind === 'coin') { g.coins++; setPopup({ text: '🪙 +1', color: '#ffd23f', key: Date.now() }); beep(1320, 0.09, 'sine', 0.09); }
            else if (e.kind === 'boost') { g.boostT = 3.2; setPopup({ text: '🌶️ အရှိန်တက်!', color: '#ff8c66', key: Date.now() }); beep(520, 0.25, 'sawtooth', 0.08); }
            else if (e.kind === 'water') { g.stamina = Math.min(100, g.stamina + 38); setPopup({ text: '💧 အားပြည့်!', color: '#6fd3ff', key: Date.now() }); beep(740, 0.18, 'sine', 0.1); }
            else if (e.kind === 'shield') { g.shield = true; setPopup({ text: '🛡️ အကာအကွယ်!', color: '#7dff9a', key: Date.now() }); beep(980, 0.18, 'triangle', 0.1); }
            else if (g.shield) { g.shield = false; setPopup({ text: '🛡️ ကာကွယ်လိုက်ပြီ!', color: '#7dff9a', key: Date.now() }); beep(700, 0.15, 'triangle', 0.1); }
            else { g.speed = Math.max(5, g.speed * 0.45); g.combo = 0; g.shake = 0.55; setPopup({ text: '💥 တိုက်မိပြီ!', color: '#ff7b6b', key: Date.now() }); beep(140, 0.3, 'sawtooth', 0.14); }
            continue;
          }
          if (e.o.position.z > 12) { entGroup.remove(e.o); g.ents.splice(g.ents.indexOf(e), 1); }
        }
        scrollSpeed = g.speed * 0.45; playerSpeedVis = g.speed;
        if (ringRef.current) {
          const period = 880, bph = ((performance.now() - g.beatStart) % period) / period;
          const s = 1.62 - 0.62 * bph;
          ringRef.current.style.transform = `scale(${s})`;
          ringRef.current.style.opacity = String(0.35 + bph * 0.65);
          ringRef.current.style.borderColor = bph > 0.86 ? '#ffd23f' : 'rgba(255,255,255,.85)';
        }
        if (g.prog >= TRACK && !g.finished) {
          g.finished = true;
          const place = 1 + g.rivals.filter(r => r.prog >= TRACK).length;
          const time = (performance.now() - g.raceStart) / 1000;
          const earned = [320, 220, 150, 100][place - 1] + g.coins * 10;
          const s = saveRef.current;
          persist({ ...s, coins: s.coins + earned, best: s.best === null || time < s.best ? Math.round(time * 10) / 10 : s.best });
          setResult({ place, time: Math.round(time * 10) / 10, earned, collected: g.coins });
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
        dTex.offset.y = (g.scroll / 180) * 40; gTex.offset.y = (g.scroll / 180) * 40;
        for (const r of ruts) { r.position.z += scrollSpeed * dt; if (r.position.z > 10) r.position.z -= 140; }
        for (const o of scenery) { o.position.z += scrollSpeed * dt; if (o.position.z > 16) o.position.z -= 156; }
        bands.forEach((b, i) => { b.position.z = -i * 75 + (g.scroll % 75); });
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
      player.rig.position.x += ((inRace ? g.laneX : 0) - player.rig.position.x) * Math.min(1, dt * 6);
      player.rig.rotation.z = inRace ? (g.targetX - g.laneX) * -0.03 : 0;
      animateRig(player, t, playerSpeedVis, ph === 'paused' ? 0 : dt, 0);
      rivals.forEach((r, i) => {
        r.rig.visible = inRace;
        if (inRace && g.rivals[i]) {
          const dz = -(g.rivals[i].prog - g.prog) * 0.45;
          r.rig.position.set(g.rivals[i].lane + Math.sin(t * 0.5 + i * 2) * 0.22, 0, THREE.MathUtils.clamp(dz, -75, 18));
          r.rig.visible = dz > -78 && dz < 20;
          animateRig(r, t, ph === 'countdown' || ph === 'paused' ? 0 : g.rivals[i].base, ph === 'paused' ? 0 : dt, i * 1.7);
        }
      });
      startArch.position.z = inRace ? g.prog * 0.45 - 9 : -14;
      startArch.visible = startArch.position.z < 1.5;
      finishArch.position.z = inRace ? -(TRACK - g.prog) * 0.45 : -999;
      finishArch.visible = inRace && finishArch.position.z > -85 && finishArch.position.z < 1.5;
      sun.position.set(player.rig.position.x + 14, 20, 8); sun.target.position.set(player.rig.position.x, 0, -6);
      // camera
      const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
      if (ph === 'intro' || ph === 'shop' || ph === 'finish') {
        const th = t * 0.22 + 0.85;
        wantPos.set(Math.sin(th) * 15.8, 6.4 + Math.sin(t * 0.3) * 0.5, Math.cos(th) * 15.8 - 0.6);
        wantLook.set(0, 1.1, -0.9);
      } else {
        wantPos.set(g.laneX * 0.55, 7.4, 15);
        wantLook.set(g.laneX * 0.72, 1.35, -9);
      }
      camPos.lerp(wantPos, Math.min(1, dt * 2.6)); camLook.lerp(wantLook, Math.min(1, dt * 3.2));
      g.shake = Math.max(0, g.shake - dt);
      camera.position.copy(camPos);
      if (g.shake > 0) camera.position.y += Math.sin(t * 55) * g.shake * 0.14;
      camera.lookAt(camLook);
      const targetFov = ph === 'race' ? 54 + Math.max(0, g.speed - 11) * 0.9 : 54;
      if (Math.abs(camera.fov - targetFov) > 0.05) { camera.fov += (targetFov - camera.fov) * dt * 3; camera.updateProjectionMatrix(); }
      hudT += dt;
      if (hudT > 0.12 && (ph === 'race' || ph === 'countdown')) {
        hudT = 0;
        setHud({ prog: Math.min(TRACK, Math.floor(g.prog)), place: 1 + g.rivals.filter(r => r.prog > g.prog).length, speed: Math.round(g.speed * 3.6), stamina: Math.round(g.stamina), combo: g.combo, coins: g.coins, shield: g.shield });
      }
      renderer.render(scene, camera);
    };
    tick();
    const onResize = () => { camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); };
    addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onResize); renderer.dispose(); if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dragRef = useRef<{ x: number; target: number } | null>(null);
  const onDown = (e: React.PointerEvent) => { if (phase === 'race') dragRef.current = { x: e.clientX, target: G.current.targetX }; };
  const onMove = (e: React.PointerEvent) => { if (dragRef.current && phase === 'race') G.current.targetX = THREE.MathUtils.clamp(dragRef.current.target + (e.clientX - dragRef.current.x) * 0.014, -3.1, 3.1); };
  const onUp = () => { dragRef.current = null; };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); tapBeat(); }
      if (e.code === 'ArrowLeft') G.current.targetX = Math.max(-3.1, G.current.targetX - 1.8);
      if (e.code === 'ArrowRight') G.current.targetX = Math.min(3.1, G.current.targetX + 1.8);
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [tapBeat]);

  const buyEquip = (cat: keyof Equip, id: string) => {
    const it = itemOf(cat, id); const s = saveRef.current;
    if (!s.owned.includes(id)) {
      if (s.coins < it.price) { setPopup({ text: '🪙 ဒင်္ဂါး မလောက်ဘူး', color: '#ff7b6b', key: Date.now() }); return; }
      const ns = { ...s, coins: s.coins - it.price, owned: [...s.owned, id], equip: { ...s.equip, [cat]: id } };
      persist(ns); applyRef.current?.(ns.equip); beep(1180, 0.15, 'triangle', 0.12);
    } else {
      const ns = { ...s, equip: { ...s.equip, [cat]: id } };
      persist(ns); applyRef.current?.(ns.equip); beep(760, 0.1, 'triangle', 0.1);
    }
  };
  const buyUpgrade = (k: 'speed' | 'stamina' | 'grip') => {
    const s = saveRef.current, lv = s.up[k], cost = 150 + lv * 150;
    if (lv >= 5 || s.coins < cost) { if (lv < 5) setPopup({ text: '🪙 ဒင်္ဂါး မလောက်ဘူး', color: '#ff7b6b', key: Date.now() }); return; }
    persist({ ...s, coins: s.coins - cost, up: { ...s.up, [k]: lv + 1 } }); beep(1180, 0.15, 'triangle', 0.12);
  };
  const pauseToggle = () => {
    if (phase === 'race') { setPhase('paused'); (G.current as any).pauseAt = performance.now(); }
    else if (phase === 'paused') { const shift = performance.now() - ((G.current as any).pauseAt || performance.now()); G.current.beatStart += shift; G.current.raceStart += shift; setPhase('race'); }
  };

  const btn: React.CSSProperties = { border: 'none', borderRadius: 999, padding: '13px 30px', fontSize: 17, fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,.3)' };
  const panel: React.CSSProperties = { background: 'rgba(18,30,50,.88)', color: '#fff', borderRadius: 20, padding: '16px 18px', backdropFilter: 'blur(6px)', boxShadow: '0 8px 30px rgba(0,0,0,.35)' };
  const placeLabel = ['🥇 ၁', '🥈 ၂', '🥉 ၃', '၄'][hud.place - 1];

  return (
    <div style={{ position: 'fixed', inset: 0, fontFamily: 'sans-serif', overflow: 'hidden', background: '#9fd4f2', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div ref={mount} style={{ position: 'absolute', inset: 0 }} />
      {/* top HUD */}
      <div style={{ position: 'absolute', top: 'max(12px, env(safe-area-inset-top))', left: 12, right: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pointerEvents: 'none', gap: 8 }}>
        <div style={{ ...panel, padding: '9px 14px', borderRadius: 14 }}>
          <div style={{ fontWeight: 900, fontSize: 16 }}>🐂 နွားလှည်း ပြိုင်ပွဲ 3D</div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>🪙 {save.coins}{save.best ? ` · အကောင်းဆုံး ${save.best}s` : ''}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          {(phase === 'race' || phase === 'paused') && <button onPointerDown={e => e.stopPropagation()} onClick={pauseToggle} style={{ ...btn, padding: '9px 16px', fontSize: 15, background: 'rgba(18,30,50,.88)', color: '#fff' }}>{phase === 'paused' ? '▶ ဆက်' : '⏸'}</button>}
          <div style={{ background: 'rgba(18,30,50,.85)', color: '#7dff9a', borderRadius: 14, padding: '9px 13px', fontWeight: 800, fontSize: 14 }}>{fps} FPS</div>
        </div>
      </div>

      {(phase === 'race' || phase === 'countdown' || phase === 'paused') && (
        <div style={{ position: 'absolute', top: 86, left: 12, right: 12, pointerEvents: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff', textShadow: '0 2px 6px rgba(0,0,0,.55)', fontWeight: 900 }}>
            <span style={{ fontSize: 24 }}>အဆင့် {placeLabel}</span>
            <span style={{ fontSize: 15 }}>{hud.prog} / {TRACK}m</span>
            <span style={{ fontSize: 16 }}>{hud.speed} km/h {hud.shield ? '🛡️' : ''}</span>
          </div>
          <div style={{ height: 12, borderRadius: 999, background: 'rgba(0,0,0,.4)', marginTop: 5, position: 'relative', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(hud.prog / TRACK) * 100}%`, background: 'linear-gradient(90deg,#3fae5a,#ffd23f)', borderRadius: 999, transition: 'width .15s linear' }} />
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
          <div style={{ position: 'absolute', bottom: 'max(20px, env(safe-area-inset-bottom))', left: 14, color: '#fff', fontWeight: 900, fontSize: 15, textShadow: '0 2px 6px rgba(0,0,0,.6)', pointerEvents: 'none' }}>◀ ဆွဲ</div>
          <div style={{ position: 'absolute', bottom: 'max(20px, env(safe-area-inset-bottom))', right: 14, color: '#fff', fontWeight: 900, fontSize: 15, textShadow: '0 2px 6px rgba(0,0,0,.6)', pointerEvents: 'none' }}>ဆွဲ ▶</div>
          <div style={{ position: 'absolute', bottom: 'max(18px, env(safe-area-inset-bottom))', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
            <div style={{ position: 'relative', width: 104, height: 104, pointerEvents: 'auto' }}>
              <div ref={ringRef} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '5px solid rgba(255,255,255,.85)', boxSizing: 'border-box', pointerEvents: 'none' }} />
              <button onPointerDown={e => { e.stopPropagation(); tapBeat(); }} style={{ position: 'absolute', inset: 7, borderRadius: '50%', border: '4px solid #fff3c4', background: 'radial-gradient(circle at 35% 30%, #ffd95e, #f09a1d 70%)', color: '#4a2c05', fontSize: 23, fontWeight: 900, cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,.4)' }}>မောင်း!</button>
            </div>
          </div>
        </>
      )}

      {phase === 'intro' && (
        <div style={{ position: 'absolute', bottom: 'max(16px, env(safe-area-inset-bottom))', left: 12, right: 12, display: 'flex', justifyContent: 'center' }}>
          <div style={{ ...panel, maxWidth: 520, width: '100%', textAlign: 'center' }}>
            <div style={{ fontSize: 19, fontWeight: 900, marginBottom: 6 }}>🏁 {TRACK}m ပြိုင်ပွဲ — ပြိုင်ဘက် ၃ စီးကို ကျော်ပြီး ပန်းဝင်ပါ!</div>
            <div style={{ fontSize: 14, lineHeight: 1.65, opacity: 0.95 }}>
              🥁 ကွင်းဝိုင်း ထိချိန် <b>«မောင်း!»</b> နှိပ်ရင် PERFECT အရှိန်တက်မယ်<br />
              👆 ဘယ်/ညာ <b>ဆွဲ</b>ပြီး လမ်းထိန်း — ကောက်ရိုးထုပ်/ကျောက်/သစ်တုံး ရှောင်<br />
              🪙 ဒင်္ဂါးကောက် · 🌶️ အရှိန် · 💧 အားဖြည့် · 🛡️ အကာအကွယ်
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
              <button onClick={startRace} style={{ ...btn, background: 'linear-gradient(180deg,#ffd95e,#f09a1d)', color: '#4a2c05', fontSize: 19 }}>🏁 ပြိုင်ပွဲ စမယ်</button>
              <button onClick={() => setPhase('shop')} style={{ ...btn, background: '#2a6db0', color: '#fff' }}>🎨 အလှဆင် Shop</button>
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
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button onClick={() => setShopTab('decor')} style={{ ...btn, padding: '9px 20px', fontSize: 15, background: shopTab === 'decor' ? '#f5b921' : 'rgba(255,255,255,.14)', color: shopTab === 'decor' ? '#231a05' : '#fff' }}>အလှဆင်</button>
            <button onClick={() => setShopTab('upgrade')} style={{ ...btn, padding: '9px 20px', fontSize: 15, background: shopTab === 'upgrade' ? '#f5b921' : 'rgba(255,255,255,.14)', color: shopTab === 'upgrade' ? '#231a05' : '#fff' }}>⬆️ အဆင့်မြှင့်</button>
          </div>
          {shopTab === 'decor' ? (Object.keys(CATALOG) as (keyof Equip)[]).map(cat => (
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
          )) : ([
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
              🪙 ကောက်ရ {result.collected} · ဆုကြေး အပါအဝင် <b style={{ color: '#ffd23f' }}>+{result.earned} ဒင်္ဂါး</b>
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
