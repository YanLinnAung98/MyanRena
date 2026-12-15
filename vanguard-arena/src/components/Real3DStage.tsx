/* ============================================================================
   MyanRena REAL-TIME 3D CHARACTERS & ENVIRONMENTS (Three.js / WebGL)
   Near-real procedural characters: Ma Pu Tu (X/O bot), two RPS kids,
   Maung Pho Thar (Connect Four) and the Wise Owl in a village-night
   environment. Canvas-generated PBR textures (skin, woven longyi/shirt,
   hair strands, feather barbs, thatch, wood, ground, hammered gold),
   MeshPhysicalMaterial sheen/clearcoat, a PMREM night environment for
   reflections, sculpted faces, layered hair/feathers and detailed sets.
   Lazy-loaded only inside match screens. No PNG/JPG art anywhere.
============================================================================ */
import React from 'react';
import * as THREE from 'three';

/* ------------------------------------------------------------------ types */
export type KidMood3D = 'idle' | 'thinking' | 'placing' | 'win' | 'lose' | 'draw';
export type PhoTharMood3D = 'idle' | 'thinking' | 'dropping' | 'happy' | 'crying';
export type OwlMood3D = 'asking' | 'happy' | 'sad' | 'thinking';
export type RpsChoice3D = 'rock' | 'paper' | 'scissors';

/* ============================================================ TEXTURES ====
   All maps are painted on offscreen canvases at modest sizes, cached and
   shared across stages. Colour maps are near-white so the material colour
   tints them; the same canvas doubles as a subtle bump map.             */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Painter = (ctx: CanvasRenderingContext2D, s: number, rand: () => number) => void;
const texCache = new Map<string, THREE.CanvasTexture>();
function canvasTex(key: string, size: number, paint: Painter, repeat = 1): THREE.CanvasTexture {
  const cacheKey = `${key}|${repeat}`;
  let tex = texCache.get(cacheKey);
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  paint(ctx, size, rng(key.length * 7919 + size * 131 + repeat * 17));
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  texCache.set(cacheKey, tex);
  return tex;
}
const speckle = (ctx: CanvasRenderingContext2D, s: number, rand: () => number,
  n: number, colors: string[], rMin: number, rMax: number) => {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[(rand() * colors.length) | 0];
    ctx.beginPath();
    ctx.arc(rand() * s, rand() * s, rMin + rand() * (rMax - rMin), 0, Math.PI * 2);
    ctx.fill();
  }
};

const skinTex = () => canvasTex('skin', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#fff7ef'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 46; i++) { // soft tonal blotches (subsurface warmth)
    const g = ctx.createRadialGradient(rand() * s, rand() * s, 0, rand() * s, rand() * s, 18 + rand() * 46);
    g.addColorStop(0, rand() > 0.5 ? 'rgba(226,164,120,0.13)' : 'rgba(255,224,196,0.16)');
    g.addColorStop(1, 'rgba(255,247,239,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
  speckle(ctx, s, rand, 2600, ['rgba(190,130,90,0.10)', 'rgba(255,255,255,0.12)'], 0.4, 1.1); // pores
});
const hairTex = () => canvasTex('hair', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#7d7d7d'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 520; i++) { // individual strand streaks
    const x = rand() * s; const shade = 42 + rand() * 168;
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},${0.35 + rand() * 0.5})`;
    ctx.lineWidth = 0.7 + rand() * 1.6;
    ctx.beginPath(); ctx.moveTo(x, -6);
    ctx.bezierCurveTo(x + (rand() - 0.5) * 22, s * 0.33, x + (rand() - 0.5) * 22, s * 0.66, x + (rand() - 0.5) * 14, s + 6);
    ctx.stroke();
  }
});
const weaveTex = () => canvasTex('weave', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 3) {
    ctx.fillStyle = y % 6 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, y, s, 1.4);
  }
  for (let x = 0; x < s; x += 3) {
    ctx.fillStyle = x % 6 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 1.4, s);
  }
  for (let i = 0; i < 90; i++) { // slub threads
    ctx.fillStyle = `rgba(120,110,100,${0.08 + rand() * 0.12})`;
    ctx.fillRect(rand() * s, rand() * s, 8 + rand() * 30, 1.6);
  }
}, 3);
const longyiTex = () => canvasTex('longyi', 512, (ctx, s, rand) => {
  ctx.fillStyle = '#f6f2ec'; ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 3) { ctx.fillStyle = 'rgba(0,0,0,0.06)'; ctx.fillRect(0, y, s, 1.2); }
  // woven vertical stripe bands (acheik-style)
  for (let x = 0; x < s; x += 64) {
    ctx.fillStyle = 'rgba(30,20,40,0.34)'; ctx.fillRect(x, 0, 20, s);
    ctx.fillStyle = 'rgba(30,20,40,0.18)'; ctx.fillRect(x + 24, 0, 7, s);
    ctx.fillStyle = 'rgba(255,226,150,0.95)'; ctx.fillRect(x + 20, 0, 2.6, s);
    ctx.fillRect(x + 33, 0, 2, s);
    // diamond motifs inside the wide band
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    for (let y = 26; y < s; y += 52) {
      ctx.save(); ctx.translate(x + 10, y); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10); ctx.restore();
    }
  }
  // hem border bands
  ctx.fillStyle = 'rgba(30,20,40,0.42)'; ctx.fillRect(0, s - 44, s, 16);
  ctx.fillStyle = 'rgba(255,226,150,0.95)'; ctx.fillRect(0, s - 50, s, 4); ctx.fillRect(0, s - 24, s, 3);
  speckle(ctx, s, rand, 900, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.10)'], 0.5, 1.4);
}, 2);
const featherTex = () => canvasTex('feather', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#e9dfcd'; ctx.fillRect(0, 0, s, s);
  for (let row = 0; row < 7; row++) { // scalloped feather rows
    const y = row * 40 - 8;
    for (let col = -1; col < 6; col++) {
      const x = col * 52 + (row % 2 ? 26 : 0);
      const g = ctx.createRadialGradient(x + 26, y + 8, 4, x + 26, y + 30, 44);
      g.addColorStop(0, 'rgba(255,252,240,0.95)');
      g.addColorStop(0.75, 'rgba(196,168,128,0.55)');
      g.addColorStop(1, 'rgba(110,82,50,0.75)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x + 26, y + 26, 27, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,64,36,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
      // barbs radiating from the shaft
      ctx.strokeStyle = 'rgba(105,78,46,0.35)'; ctx.lineWidth = 0.8;
      for (let b = -4; b <= 4; b++) {
        ctx.beginPath(); ctx.moveTo(x + 26, y + 4);
        ctx.quadraticCurveTo(x + 26 + b * 4, y + 28, x + 26 + b * 6.4, y + 52); ctx.stroke();
      }
    }
  }
  speckle(ctx, s, rand, 500, ['rgba(90,64,36,0.12)'], 0.5, 1.6);
}, 2);
const thatchTex = () => canvasTex('thatch', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#c9b896'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 1500; i++) {
    const x = rand() * s; const y = rand() * s; const len = 16 + rand() * 42;
    const tones = ['rgba(122,92,52,0.55)', 'rgba(160,130,80,0.55)', 'rgba(90,66,36,0.5)', 'rgba(196,168,112,0.55)'];
    ctx.strokeStyle = tones[(rand() * tones.length) | 0];
    ctx.lineWidth = 1 + rand() * 1.8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 7, y + len); ctx.stroke();
  }
  for (let y = 30; y < s; y += 52) { ctx.fillStyle = 'rgba(70,50,26,0.35)'; ctx.fillRect(0, y, s, 5); }
}, 3);
const woodTex = () => canvasTex('wood', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#dcc7a4'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 64; i++) {
    const y = rand() * s;
    ctx.strokeStyle = `rgba(122,86,48,${0.18 + rand() * 0.3})`;
    ctx.lineWidth = 0.8 + rand() * 2.4;
    ctx.beginPath(); ctx.moveTo(-4, y);
    ctx.bezierCurveTo(s * 0.3, y + (rand() - 0.5) * 12, s * 0.7, y + (rand() - 0.5) * 12, s + 4, y + (rand() - 0.5) * 8);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) { // knots
    const x = rand() * s; const y = rand() * s;
    for (let r = 9; r > 1; r -= 2.4) {
      ctx.strokeStyle = 'rgba(96,64,32,0.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r, 0.3, 0, Math.PI * 2); ctx.stroke();
    }
  }
  for (let x = 0; x < s; x += 64) { ctx.fillStyle = 'rgba(70,46,22,0.55)'; ctx.fillRect(x, 0, 3, s); }
}, 2);
const groundTex = () => canvasTex('ground', 512, (ctx, s, rand) => {
  ctx.fillStyle = '#aebba2'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) {
    const x = rand() * s; const y = rand() * s; const r = 16 + rand() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.45 ? 'rgba(96,84,58,0.34)' : 'rgba(70,110,64,0.34)');
    g.addColorStop(1, 'rgba(174,187,162,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
  for (let i = 0; i < 5200; i++) { // grass blades
    const x = rand() * s; const y = rand() * s;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(52,96,48,0.5)' : 'rgba(140,170,110,0.5)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - 0.5) * 5, y - 3 - rand() * 6); ctx.stroke();
  }
  speckle(ctx, s, rand, 700, ['rgba(120,104,80,0.4)', 'rgba(200,196,180,0.35)'], 0.6, 2.4);
}, 6);
const stoneTex = () => canvasTex('stone', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#d8d4cc'; ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, rand, 2400, ['rgba(110,104,96,0.22)', 'rgba(255,255,255,0.25)', 'rgba(80,76,70,0.18)'], 0.5, 2);
  ctx.strokeStyle = 'rgba(90,84,76,0.55)'; ctx.lineWidth = 3;
  for (let y = 0; y <= s; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke(); }
  for (let row = 0; row < 4; row++) {
    for (let x = (row % 2) * 64; x <= s; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, row * 64); ctx.lineTo(x, row * 64 + 64); ctx.stroke();
    }
  }
}, 2);
const goldTex = () => canvasTex('gold', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#fff1cf'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 260; i++) { // hammered facets
    const x = rand() * s; const y = rand() * s; const r = 5 + rand() * 15;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,244,0.85)');
    g.addColorStop(0.7, 'rgba(232,196,120,0.35)');
    g.addColorStop(1, 'rgba(168,124,54,0.5)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}, 2);
const leafTex = () => canvasTex('leaf', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#b9cdb0'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 420; i++) {
    const x = rand() * s; const y = rand() * s; const r = 5 + rand() * 11;
    const tones = ['rgba(66,120,62,0.75)', 'rgba(96,150,80,0.75)', 'rgba(44,92,48,0.75)', 'rgba(140,180,110,0.7)'];
    ctx.fillStyle = tones[(rand() * tones.length) | 0];
    ctx.save(); ctx.translate(x, y); ctx.rotate(rand() * Math.PI);
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,64,34,0.5)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
    ctx.restore();
  }
}, 3);
const moonTex = () => canvasTex('moon', 256, (ctx, s, rand) => {
  ctx.fillStyle = '#fdf3d3'; ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) { // maria
    const x = rand() * s; const y = rand() * s; const r = 14 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(196,182,150,0.5)'); g.addColorStop(1, 'rgba(253,243,211,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
  for (let i = 0; i < 90; i++) { // craters
    const x = rand() * s; const y = rand() * s; const r = 2 + rand() * 9;
    ctx.fillStyle = 'rgba(178,162,128,0.55)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,252,238,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  }
});
const riverTex = () => {
  const base = canvasTex('river', 256, (ctx, s, rand) => {
    ctx.fillStyle = '#9fcbe8'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 130; i++) {
      const y = rand() * s; const x = rand() * s; const len = 22 + rand() * 80;
      ctx.strokeStyle = rand() > 0.4 ? 'rgba(255,255,255,0.5)' : 'rgba(70,130,180,0.45)';
      ctx.lineWidth = 1 + rand() * 2.6;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y + (rand() - 0.5) * 9, x + len, y); ctx.stroke();
    }
  }, 4);
  const clone = base.clone(); // own offset so the current can flow
  clone.needsUpdate = true;
  return clone;
};
const glowTex = () => canvasTex('glow', 128, (ctx, s) => {
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,240,200,1)');
  g.addColorStop(0.32, 'rgba(255,196,100,0.55)');
  g.addColorStop(1, 'rgba(255,160,50,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
});
const mistTex = () => canvasTex('mist', 256, (ctx, s, rand) => {
  ctx.clearRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const x = s * 0.14 + rand() * s * 0.72; const y = s * 0.36 + rand() * s * 0.3;
    const r = 26 + rand() * 58;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(214,228,255,0.20)'); g.addColorStop(1, 'rgba(214,228,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  }
});
/** Soft alpha-edged face paint (thanaka / blush) painted as a decal. */
const paintTex = (kind: 'thanaka' | 'blush') => canvasTex(kind, 128, (ctx, s, rand) => {
  ctx.clearRect(0, 0, s, s);
  const c = kind === 'thanaka' ? '243,227,188' : '255,150,150';
  const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s * 0.48);
  g.addColorStop(0, `rgba(${c},0.96)`);
  g.addColorStop(0.62, `rgba(${c},0.82)`);
  g.addColorStop(1, `rgba(${c},0)`);
  ctx.fillStyle = g;
  ctx.save(); ctx.translate(s / 2, s / 2); ctx.scale(0.86, 1.08);
  ctx.beginPath(); ctx.arc(0, 0, s * 0.47, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  if (kind === 'thanaka') { // leaf veins + powder grain
    ctx.strokeStyle = 'rgba(196,168,112,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s / 2, s * 0.14); ctx.lineTo(s / 2, s * 0.86); ctx.stroke();
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const y = s * (0.24 + i * 0.1);
      ctx.beginPath(); ctx.moveTo(s / 2, y); ctx.lineTo(s * 0.26, y + s * 0.09); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s / 2, y); ctx.lineTo(s * 0.74, y + s * 0.09); ctx.stroke();
    }
    speckle(ctx, s, rand, 420, ['rgba(214,190,140,0.35)', 'rgba(255,250,232,0.4)'], 0.5, 1.5);
  }
});

/* =========================================================== MATERIALS == */
const matCache = new Map<string, THREE.Material>();
function cached<T extends THREE.Material>(key: string, make: () => T): T {
  let m = matCache.get(key) as T | undefined;
  if (!m) { m = make(); matCache.set(key, m); }
  return m;
}
function mat(color: number, rough = 0.72, metal = 0.02): THREE.MeshStandardMaterial {
  return cached(`std|${color}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({
    color, roughness: rough, metalness: metal, envMapIntensity: 0.55,
  }));
}
function emissiveMat(color: number, glow: number, intensity = 1.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.5, metalness: 0,
    emissive: new THREE.Color(glow), emissiveIntensity: intensity,
  });
}
const shade = (color: number, f: number) =>
  new THREE.Color(color).multiplyScalar(f).getHex();

/** Skin: physical material with warm sheen standing in for subsurface. */
const skinMat = (color: number) => cached(`skin|${color}`, () => new THREE.MeshPhysicalMaterial({
  color, map: skinTex(), bumpMap: skinTex(), bumpScale: 0.35,
  roughness: 0.52, metalness: 0, clearcoat: 0.08, clearcoatRoughness: 0.7,
  sheen: 0.55, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffb98a),
  envMapIntensity: 0.5,
}));
const hairMat = (color: number) => cached(`hair|${color}`, () => new THREE.MeshPhysicalMaterial({
  color, map: hairTex(), bumpMap: hairTex(), bumpScale: 0.6,
  roughness: 0.42, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.42,
  sheen: 1, sheenRoughness: 0.38, sheenColor: new THREE.Color(0x9a6a44),
  envMapIntensity: 0.85,
}));
const shirtMat = (color: number) => cached(`shirt|${color}`, () => new THREE.MeshPhysicalMaterial({
  color, map: weaveTex(), bumpMap: weaveTex(), bumpScale: 0.5,
  roughness: 0.82, sheen: 0.5, sheenRoughness: 0.7,
  sheenColor: new THREE.Color(shade(color, 1.5)), envMapIntensity: 0.4,
}));
const longyiMat = (color: number) => cached(`longyi|${color}`, () => new THREE.MeshPhysicalMaterial({
  color, map: longyiTex(), bumpMap: longyiTex(), bumpScale: 0.45,
  roughness: 0.78, sheen: 0.65, sheenRoughness: 0.55,
  sheenColor: new THREE.Color(shade(color, 1.6)), envMapIntensity: 0.45,
}));
const featherMat = (color: number) => cached(`feather|${color}`, () => new THREE.MeshPhysicalMaterial({
  color, map: featherTex(), bumpMap: featherTex(), bumpScale: 0.8,
  roughness: 0.86, sheen: 0.7, sheenRoughness: 0.6,
  sheenColor: new THREE.Color(0xd9a86a), envMapIntensity: 0.4,
}));
const woodMat = (color: number) => cached(`wood|${color}`, () => new THREE.MeshStandardMaterial({
  color, map: woodTex(), bumpMap: woodTex(), bumpScale: 0.7,
  roughness: 0.88, envMapIntensity: 0.35,
}));
const thatchMat = (color: number) => cached(`thatch|${color}`, () => new THREE.MeshStandardMaterial({
  color, map: thatchTex(), bumpMap: thatchTex(), bumpScale: 1.1,
  roughness: 0.96, envMapIntensity: 0.25,
}));
const leafMat = (color: number) => cached(`leaf|${color}`, () => new THREE.MeshStandardMaterial({
  color, map: leafTex(), bumpMap: leafTex(), bumpScale: 0.9,
  roughness: 0.94, envMapIntensity: 0.3,
}));
const stoneMat = (color: number) => cached(`stone|${color}`, () => new THREE.MeshStandardMaterial({
  color, map: stoneTex(), bumpMap: stoneTex(), bumpScale: 0.8,
  roughness: 0.92, envMapIntensity: 0.35,
}));
const GOLD = () => cached('gold', () => new THREE.MeshPhysicalMaterial({
  color: 0xd9a441, map: goldTex(), bumpMap: goldTex(), bumpScale: 0.25,
  roughness: 0.27, metalness: 0.95, clearcoat: 0.25, envMapIntensity: 1.5,
}));
const GOLD_LIGHT = () => cached('goldLight', () => new THREE.MeshPhysicalMaterial({
  color: 0xf3cf7d, map: goldTex(), roughness: 0.22, metalness: 0.95,
  clearcoat: 0.3, envMapIntensity: 1.6,
}));
/** Glossy wet eye / beak / nail material. */
const glossMat = (color: number, rough = 0.12) => cached(`gloss|${color}|${rough}`,
  () => new THREE.MeshPhysicalMaterial({
    color, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  }));

/* ------------------------------------------------------------ primitives */
function mesh(
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0, y = 0, z = 0,
  sx = 1, sy = 1, sz = 1,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const sph = (r: number, material: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) =>
  mesh(new THREE.SphereGeometry(r, 30, 22), material, x, y, z, sx, sy, sz);
const capsule = (r: number, len: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.CapsuleGeometry(r, len, 6, 16), material, x, y, z);
const cyl = (rt: number, rb: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, seg = 28) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z);
const cone = (r: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, seg = 28) =>
  mesh(new THREE.ConeGeometry(r, h, seg), material, x, y, z);
const torus = (r: number, tube: number, material: THREE.Material, x = 0, y = 0, z = 0, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 12, 36, arc), material, x, y, z);
const box = (w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
/** Capsule stretched between two points (branches, rails, wires, straps). */
function tubeBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = capsule(r, Math.max(0.01, len - r * 1.2), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ============================================================================
   KID CHARACTER — Myanmar kid sculpted from rounded forms with a modelled
   face (cheekbones, nose, lips, lids), clumped strand hair, pleated woven
   longyi and fingered hands. Feet at y=0, height ~2.15, faces +Z.
============================================================================ */
interface KidRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  hair: THREE.Group;
  sway: THREE.Object3D[];
  armL: THREE.Group; armR: THREE.Group;
  foreL: THREE.Group; foreR: THREE.Group;
  handAnchorL: THREE.Group; handAnchorR: THREE.Group;
  eyeL: THREE.Group; eyeR: THREE.Group;
  pupilL: THREE.Group; pupilR: THREE.Group;
  mouthSmile: THREE.Mesh; mouthFrown: THREE.Mesh; mouthOpen: THREE.Mesh;
  mouthExtras: THREE.Mesh[][];
  tears: THREE.Mesh[];
  skin: number;
}

interface KidOptions {
  skin: number;
  hair: number;
  hairStyle: 'bun' | 'short' | 'spiky';
  shirt: number;
  shirtTrim: number;
  longyi: number;
  longyiStripe: number;
  girl?: boolean;
  flower?: number;
}

/* CUTE CHIBI EYE — huge glossy Pixar-style eye, no sunken lid. */
function buildEye(skin: number, girl = false, irisColor = 0x5a3418): THREE.Group {
  const eye = new THREE.Group();
  const white = sph(0.135, glossMat(0xffffff, 0.08), 0, 0, 0, 0.88, 1.12, 0.5);
  const pupil = new THREE.Group();
  const iris = sph(0.088, glossMat(irisColor, 0.06), 0, -0.008, 0.045, 1, 1.12, 0.45);
  const irisRing = torus(0.082, 0.012, glossMat(0x2a1608, 0.15), 0, -0.008, 0.07);
  irisRing.scale.set(1, 1.12, 0.5);
  const pupilCore = sph(0.048, glossMat(0x120a05, 0.05), 0, -0.008, 0.075, 1, 1.15, 0.45);
  const hi1 = sph(0.032, emissiveMat(0xffffff, 0xffffff, 1.2), -0.03, 0.045, 0.105, 1, 1, 0.4);
  const hi2 = sph(0.016, emissiveMat(0xffffff, 0xffffff, 1.0), 0.035, -0.045, 0.105, 1, 1, 0.4);
  hi1.castShadow = hi2.castShadow = false;
  pupil.add(iris, irisRing, pupilCore, hi1, hi2);
  // soft upper lash arc only (no eyelid cap burying the eye)
  const lashLine = torus(0.125, girl ? 0.02 : 0.014, mat(0x2a1a10, 0.5), 0, 0.015, 0.055, Math.PI * 0.82);
  lashLine.rotation.z = Math.PI * 0.09;
  lashLine.scale.set(0.92, 1.14, 0.5);
  eye.add(white, pupil, lashLine);
  if (girl) {
    [-0.085, -0.03, 0.03, 0.09].forEach((dx, i) => {
      const lash = capsule(0.011, 0.045, mat(0x241611, 0.5), dx, 0.145, 0.06);
      lash.rotation.z = (i - 1.5) * -0.5;
      lash.rotation.x = -0.3;
      eye.add(lash);
    });
  }
  eye.userData.pupil = pupil;
  return eye;
}

/* Chunky cute hand — short stubby fingers, no nails/creases. */
function buildHand(choice: RpsChoice3D | 'open' | 'fist', skin: number): THREE.Group {
  const hand = new THREE.Group();
  const skinM = skinMat(skin);
  const finger = (x: number, y: number, len: number, tilt: number, r = 0.037) => {
    const f = capsule(r, len, skinM, x, y + len / 2, 0.01);
    f.rotation.z = tilt;
    const tip = sph(r, skinM, x - Math.sin(tilt) * len, y + len, 0.01);
    const g = new THREE.Group();
    g.add(f, tip);
    return g;
  };
  if (choice === 'paper' || choice === 'open') {
    hand.add(sph(0.115, skinM, 0, 0, 0, 1.05, 1.1, 0.55));
    [-0.075, -0.026, 0.026, 0.075].forEach((fx, i) =>
      hand.add(finger(fx, 0.09, [0.075, 0.1, 0.095, 0.07][i], (i - 1.5) * -0.09)));
    hand.add(finger(-0.11, -0.03, 0.07, 0.95, 0.04));
  } else if (choice === 'scissors') {
    hand.add(sph(0.11, skinM, 0, -0.01, 0, 1.05, 1.05, 0.58));
    hand.add(finger(-0.045, 0.06, 0.14, 0.32, 0.038));
    hand.add(finger(0.045, 0.06, 0.14, -0.32, 0.038));
    hand.add(sph(0.05, skinM, 0.045, 0.045, 0.05, 1, 0.85, 0.8));
    hand.add(sph(0.046, skinM, -0.005, 0.045, 0.05, 1, 0.85, 0.8));
    hand.add(finger(-0.09, -0.05, 0.06, 1.05, 0.04));
  } else {
    hand.add(sph(0.125, skinM, 0, 0, 0, 1.08, 0.98, 0.92));
    [-0.075, -0.026, 0.026, 0.072].forEach((fx) => {
      hand.add(sph(0.05, skinM, fx, 0.085, 0.05, 1, 0.9, 0.9));
    });
    const thumb = capsule(0.04, 0.07, skinM, -0.06, -0.04, 0.09);
    thumb.rotation.z = 1.25;
    hand.add(thumb);
  }
  return hand;
}

function buildKid(o: KidOptions): KidRig {
  const skinM = skinMat(o.skin);
  const hairM = hairMat(o.hair);
  const hairLight = hairMat(shade(o.hair, 1.55));
  const shirtM = shirtMat(o.shirt);
  const trimM = shirtMat(o.shirtTrim);
  const longyiM = longyiMat(o.longyi);
  const stripeM = shirtMat(o.longyiStripe);
  const sway: THREE.Object3D[] = [];
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  /* ---- acheik longyi: short chunky wrap ---- */
  const longyi = cyl(0.3, 0.42, 0.52, longyiM, 0, 0.38, 0, 40);
  longyi.scale.z = 0.88;
  body.add(longyi);
  [0.17, 0.3, 0.52].forEach((y, i) => {
    const r = 0.42 - (y - 0.12) * 0.23;
    const ring = torus(r, 0.018, i === 1 ? GOLD_LIGHT() : stripeM, 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1, 0.88, 1);
    body.add(ring);
  });
  const waist = torus(0.305, 0.035, stripeM, 0, 0.63, 0);
  waist.rotation.x = Math.PI / 2; waist.scale.set(1, 0.88, 1);
  body.add(waist);
  const knot = sph(0.08, stripeM, 0.14, 0.64, 0.23, 1.15, 0.8, 0.8);
  body.add(knot);
  const fold = box(0.14, 0.44, 0.035, stripeM, 0.09, 0.4, 0.33);
  body.add(fold); sway.push(fold);

  /* ---- chunky feet + simple sandals (no toes/nails) ---- */
  [-1, 1].forEach((s) => {
    body.add(sph(0.12, woodMat(0x9a6a3a), s * 0.17, 0.035, 0.08, 1, 0.32, 1.5));
    body.add(sph(0.095, skinM, s * 0.17, 0.09, 0.06, 0.95, 0.62, 1.3));
    const strap = torus(0.085, 0.02, GOLD(), s * 0.17, 0.1, 0.1, Math.PI);
    strap.rotation.set(0.4, 0, 0);
    body.add(strap);
  });

  /* ---- round chubby torso ---- */
  const torso = capsule(0.32, 0.22, shirtM, 0, 0.86, 0);
  torso.scale.set(1.05, 1, 0.86);
  body.add(torso);
  body.add(sph(0.3, shirtM, 0, 0.74, 0.03, 1.05, 0.85, 0.88));
  const collar = torus(0.17, 0.05, trimM, 0, 1.1, 0.04);
  collar.rotation.x = Math.PI / 2 - 0.3;
  body.add(collar);
  const placket = box(0.06, 0.34, 0.02, trimM, 0, 0.9, 0.285);
  body.add(placket);
  [1.02, 0.9, 0.78].forEach((y) => body.add(sph(0.03, GOLD_LIGHT(), 0, y, 0.3, 1, 1, 0.6)));
  const hem = torus(0.33, 0.03, trimM, 0, 0.64, 0);
  hem.rotation.x = Math.PI / 2; hem.scale.set(1, 0.86, 1);
  body.add(hem);
  if (o.girl) {
    const necklace = torus(0.18, 0.014, GOLD(), 0, 1.08, 0.07);
    necklace.rotation.x = Math.PI / 2 - 0.5;
    body.add(necklace);
    body.add(sph(0.04, glossMat(0xff8fab, 0.15), 0, 0.95, 0.29, 1, 1.2, 0.7));
  }

  /* ---- short chunky arms ---- */
  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 1.0, 0);
    shoulder.add(sph(0.16, shirtM, side * 0.03, -0.04, 0, 1, 1.05, 1));
    const cuff = torus(0.125, 0.028, trimM, side * 0.055, -0.16, 0);
    cuff.rotation.x = Math.PI / 2; cuff.rotation.z = side * 0.2;
    shoulder.add(cuff);
    const upper = capsule(0.095, 0.12, skinM, side * 0.06, -0.2, 0);
    upper.rotation.z = side * 0.18;
    shoulder.add(upper);
    const fore = new THREE.Group();
    fore.position.set(side * 0.09, -0.3, 0);
    fore.add(capsule(0.085, 0.1, skinM, 0, -0.1, 0));
    if (o.girl) {
      const bracelet = torus(0.09, 0.016, GOLD_LIGHT(), 0, -0.17, 0);
      bracelet.rotation.x = Math.PI / 2;
      fore.add(bracelet);
    }
    const handAnchor = new THREE.Group();
    handAnchor.position.set(0, -0.24, 0.02);
    const hand = buildHand('open', o.skin);
    hand.scale.setScalar(0.9);
    hand.rotation.x = 0.2;
    handAnchor.add(hand);
    fore.add(handAnchor);
    shoulder.add(fore);
    shoulder.rotation.z = side * 0.28;
    body.add(shoulder);
    return { shoulder, fore, handAnchor };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  /* ---- BIG round chibi head, soft cute face ---- */
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  body.add(head);
  head.add(cyl(0.11, 0.14, 0.16, skinM, 0, -0.44, 0)); // neck
  const skull = sph(0.5, skinM, 0, 0, 0, 1.02, 0.96, 0.94);
  head.add(skull);
  head.add(sph(0.4, skinM, 0, -0.18, 0.06, 0.98, 0.78, 0.85)); // chubby lower face
  [-1, 1].forEach((s) => {
    head.add(sph(0.17, skinM, s * 0.34, -0.16, 0.3, 1, 0.85, 0.7)); // cheek puff
    head.add(sph(0.11, skinM, s * 0.5, -0.04, 0, 0.45, 0.9, 0.7)); // round ear
    head.add(sph(0.06, skinMat(shade(o.skin, 0.88)), s * 0.535, -0.04, 0.015, 0.3, 0.8, 0.6));
    if (o.girl) {
      head.add(sph(0.028, glossMat(0xffd166, 0.15), s * 0.52, -0.17, 0.02)); // earring stud
      // thanaka patch: soft cream disc on cheek
      const th = sph(0.115, mat(0xf7ead0, 0.95), s * 0.345, -0.1, 0.365, 1, 1.15, 0.32);
      th.rotation.y = s * 0.55; th.castShadow = false;
      head.add(th);
      const thDot = sph(0.035, mat(0xfff6e0, 0.95), s * 0.345, -0.1, 0.41, 1, 1, 0.3);
      thDot.rotation.y = s * 0.55; thDot.castShadow = false;
      head.add(thDot);
    }
    // rosy cheek disc
    const blush = sph(0.105, new THREE.MeshStandardMaterial({
      color: 0xff9d9d, roughness: 0.9, transparent: true, opacity: 0.55,
    }), s * 0.33, -0.24, 0.37, 1.15, 0.75, 0.3);
    blush.rotation.y = s * 0.5; blush.castShadow = false; blush.renderOrder = 3;
    head.add(blush);
  });
  if (o.girl) { // thanaka leaf on forehead
    const leaf = sph(0.09, mat(0xf7ead0, 0.95), 0, 0.3, 0.42, 0.8, 1.25, 0.28);
    leaf.rotation.x = -0.2; leaf.castShadow = false;
    head.add(leaf);
  }
  // tiny button nose
  head.add(sph(0.045, skinMat(shade(o.skin, 0.94)), 0, -0.14, 0.47, 1, 0.8, 0.8));
  // huge eyes
  const eyeL = buildEye(o.skin, o.girl); eyeL.position.set(-0.2, 0.03, 0.42);
  const eyeR = buildEye(o.skin, o.girl); eyeR.position.set(0.2, 0.03, 0.42);
  head.add(eyeL, eyeR);
  // soft high brows
  [-1, 1].forEach((s) => {
    const brow = torus(0.1, 0.02, hairM, s * 0.2, 0.24, 0.43, Math.PI * 0.8);
    brow.rotation.z = Math.PI * 0.1;
    brow.scale.set(1.15, 0.65, 0.5);
    head.add(brow);
  });
  // small cute mouths — smile arc / tiny frown / open oval, NO teeth
  const lipM = glossMat(0xd96a6a, 0.35);
  const mouthSmile = torus(0.085, 0.02, lipM, 0, -0.22, 0.455, Math.PI * 0.85);
  mouthSmile.rotation.z = Math.PI * 1.075;
  mouthSmile.scale.set(1.1, 0.85, 0.5);
  const smileExtras = [sph(0.045, glossMat(0xffa3a3, 0.4), 0, -0.285, 0.45, 1.3, 0.6, 0.45)];
  const mouthFrown = torus(0.06, 0.018, lipM, 0, -0.32, 0.45, Math.PI * 0.8);
  mouthFrown.rotation.z = Math.PI * 0.1;
  mouthFrown.scale.set(1.05, 0.8, 0.5);
  mouthFrown.visible = false;
  const frownExtras: THREE.Mesh[] = [];
  const mouthOpen = sph(0.07, glossMat(0x9c3d45, 0.3), 0, -0.26, 0.44, 0.95, 1.25, 0.5);
  const tongue = sph(0.045, glossMat(0xff9db0, 0.3), 0, -0.3, 0.465, 1, 0.6, 0.45);
  mouthOpen.visible = false; tongue.visible = false;
  const openExtras = [tongue];
  head.add(mouthSmile, ...smileExtras, mouthFrown, mouthOpen, tongue);
  const tears: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 3; i++) {
      const tear = sph(0.032, new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc, roughness: 0.08, transparent: true, opacity: 0.9,
        clearcoat: 1, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.3,
      }), s * 0.21, -0.14 - i * 0.17, 0.48, 0.8, 1.35, 0.8);
      tear.visible = false; tear.castShadow = false;
      tear.userData = { side: s, phase: i / 3 };
      head.add(tear); tears.push(tear);
    }
  });

  /* ---- soft rounded hair: smooth cap + big scallop fringe ---- */
  const hair = new THREE.Group();
  head.add(hair);
  const cap = sph(0.53, hairM, 0, 0.16, -0.1, 1.03, 0.94, 1);
  hair.add(cap);
  // shine band
  const shine = torus(0.42, 0.035, hairLight, 0, 0.34, 0.08, Math.PI * 0.9);
  shine.rotation.set(0.5, 0, Math.PI * 0.05);
  shine.scale.set(1, 0.7, 0.6);
  shine.castShadow = false;
  hair.add(shine);
  // big fringe scallops
  [-0.36, -0.18, 0, 0.18, 0.36].forEach((x, i) => {
    const f = sph(0.17 - Math.abs(i - 2) * 0.015, hairM, x, 0.36 - Math.abs(i - 2) * 0.045, 0.34, 1.05, 0.85, 0.75);
    hair.add(f);
  });
  [-1, 1].forEach((s) => { // side puffs over ears
    hair.add(sph(0.19, hairM, s * 0.47, 0.14, 0.05, 0.75, 1.15, 0.85));
    hair.add(sph(0.15, hairM, s * 0.48, -0.12, -0.02, 0.7, 1.1, 0.8));
  });
  if (o.hairStyle === 'bun') {
    [-1, 1].forEach((s) => { // cute pigtails with bows
      const tail = capsule(0.11, 0.22, hairM, s * 0.55, -0.28, -0.05);
      tail.rotation.z = s * 0.25;
      hair.add(tail);
      hair.add(sph(0.12, hairM, s * 0.58, -0.48, -0.05, 1, 0.9, 1));
      const bowM = glossMat(o.flower ?? 0xff8fab, 0.35);
      [-1, 1].forEach((b) => {
        const loop = sph(0.07, bowM, s * 0.52 + b * 0.07, -0.08, 0.08, 1.25, 0.7, 0.5);
        loop.rotation.z = b * 0.5;
        hair.add(loop);
      });
      hair.add(sph(0.04, GOLD_LIGHT(), s * 0.52, -0.08, 0.1));
    });
    // jasmine flower hairpin
    const flower = new THREE.Group();
    flower.position.set(-0.38, 0.42, 0.32);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      flower.add(sph(0.055, glossMat(0xffffff, 0.3),
        Math.cos(a) * 0.068, Math.sin(a) * 0.068, 0, 1, 1, 0.5));
    }
    flower.add(sph(0.042, glossMat(0xffd166, 0.25), 0, 0, 0.035, 1, 1, 0.7));
    flower.rotation.set(-0.3, -0.45, 0);
    hair.add(flower);
    const flower2 = flower.clone();
    flower2.position.set(-0.47, 0.28, 0.22);
    flower2.scale.setScalar(0.7);
    hair.add(flower2);
  } else if (o.hairStyle === 'spiky') {
    [-0.3, -0.12, 0.08, 0.27].forEach((x, i) => {
      const tuft = sph(0.16, hairM, x, 0.58 - Math.abs(i - 1.5) * 0.05, 0.02, 0.85, 1.25, 0.85);
      tuft.rotation.z = -x * 1.1;
      hair.add(tuft);
    });
  } else {
    [-0.24, -0.05, 0.15, 0.32].forEach((x, i) => {
      const tuft = sph(0.155, hairM, x, 0.55 - i * 0.03, 0.08, 1, 1.05, 0.9);
      tuft.rotation.z = -0.35 - i * 0.12;
      hair.add(tuft);
    });
  }

  group.traverse((obj: any) => {
    if (obj.isMesh) {
      obj.geometry.computeBoundingSphere();
      const r = (obj.geometry.boundingSphere?.radius ?? 1)
        * Math.max(obj.scale.x, obj.scale.y, obj.scale.z);
      if (r < 0.09) obj.castShadow = false;
    }
  });
  return {
    group, body, head, hair, sway,
    armL: armL.shoulder, armR: armR.shoulder,
    foreL: armL.fore, foreR: armR.fore,
    handAnchorL: armL.handAnchor, handAnchorR: armR.handAnchor,
    eyeL, eyeR,
    pupilL: eyeL.userData.pupil as THREE.Group,
    pupilR: eyeR.userData.pupil as THREE.Group,
    mouthSmile, mouthFrown, mouthOpen,
    mouthExtras: [smileExtras, frownExtras, openExtras],
    tears,
    skin: o.skin,
  };
}

/* Character presets — the MyanRena cast */
const MA_PU_TU: KidOptions = {
  skin: 0xf7cfa5, hair: 0x33200f, hairStyle: 'bun', girl: true,
  shirt: 0xf06292, shirtTrim: 0xffd166, longyi: 0xec407a, longyiStripe: 0xffd166,
  flower: 0xff8fab,
};
const PHO_THAR: KidOptions = {
  skin: 0xf2c49b, hair: 0x3a2412, hairStyle: 'short',
  shirt: 0xd63a2f, shirtTrim: 0xffd166, longyi: 0x2456a6, longyiStripe: 0xf2c878,
};
const RPS_PLAYER_KID: KidOptions = {
  skin: 0xf7cfa5, hair: 0x3a2412, hairStyle: 'spiky',
  shirt: 0xe8b93c, shirtTrim: 0x7a4a16, longyi: 0x2e7d46, longyiStripe: 0xf2c878,
};
const RPS_RIVAL_KID: KidOptions = {
  skin: 0xf7cfa5, hair: 0x2b1a0e, hairStyle: 'bun', girl: true,
  shirt: 0xf06292, shirtTrim: 0xffe4a5, longyi: 0xec407a, longyiStripe: 0xffd166,
  flower: 0xb388ff,
};

/* ============================================================================
   WISE OWL — feather-textured 3D character perched on a branch: layered
   wing/tail feathers, facial-disc rim tufts, glossy beak and talons.
   Local space: branch top at y=0, owl height ~1.9, faces +Z.
============================================================================ */
interface OwlRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  wingL: THREE.Group; wingR: THREE.Group;
  eyeL: THREE.Group; eyeR: THREE.Group;
  beak: THREE.Mesh;
}

/* CUTE WISE OWL — round, big-eyed, gold glasses, scholar sash + scroll. */
function buildOwl(): OwlRig {
  const feather = featherMat(0xb57e42);
  const featherDark = featherMat(0x8a5a2c);
  const cream = featherMat(0xf8ecd2);
  const goldFeather = featherMat(0xe0aa4e);
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // round egg body
  const torso = sph(0.58, feather, 0, 0.72, 0, 1, 1.12, 0.9);
  body.add(torso);
  const belly = sph(0.46, cream, 0, 0.62, 0.18, 0.9, 1.1, 0.62);
  body.add(belly);
  for (let row = 0; row < 3; row++) {
    for (let col = -1; col <= 1; col++) {
      const arc = torus(0.085, 0.015, goldFeather,
        col * 0.18 + (row % 2 ? 0.09 : 0), 0.38 + row * 0.2, 0.47 - Math.abs(col) * 0.05, Math.PI);
      arc.rotation.z = Math.PI;
      arc.scale.set(1, 0.72, 0.5);
      body.add(arc);
    }
  }
  // navy scholar sash with gold trim, diagonal
  const sash = box(0.24, 1.05, 0.06, shirtMat(0x1b2f5e), -0.08, 0.78, 0.42);
  sash.rotation.z = 0.55;
  body.add(sash);
  const sashTrim = box(0.05, 1.05, 0.065, GOLD_LIGHT(), -0.2, 0.82, 0.43);
  sashTrim.rotation.z = 0.55;
  body.add(sashTrim);
  body.add(sph(0.055, glossMat(0x38bdf8, 0.12), 0.12, 0.52, 0.5, 1, 1.25, 0.7));
  // cute feet (no talons)
  [-1, 1].forEach((s) => {
    [-0.07, 0, 0.07].forEach((dx) => {
      const toe = capsule(0.04, 0.07, glossMat(0xf0a83c, 0.35), s * 0.22 + dx, 0.06, 0.22);
      toe.rotation.x = 1.25;
      body.add(toe);
    });
    body.add(sph(0.13, goldFeather, s * 0.22, 0.14, 0.1, 1, 0.75, 1.1));
  });
  // soft rounded wings
  const buildWing = (side: 1 | -1) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.52, 1.05, 0);
    const main = sph(0.34, featherDark, side * 0.08, -0.32, 0, 0.62, 1.35, 0.5);
    main.rotation.z = side * 0.18;
    wing.add(main);
    for (let i = 0; i < 3; i++) {
      const f = sph(0.16, i % 2 ? feather : goldFeather,
        side * (0.05 + i * 0.05), -0.2 - i * 0.2, 0.1, 0.6, 1.1, 0.35);
      f.rotation.z = side * (0.12 + i * 0.08);
      wing.add(f);
    }
    wing.rotation.z = side * 0.12;
    body.add(wing);
    return wing;
  };
  const wingL = buildWing(-1);
  const wingR = buildWing(1);
  // scroll held at right wing
  const scroll = new THREE.Group();
  scroll.position.set(0.62, 0.55, 0.34);
  scroll.rotation.z = -0.35;
  const roll = cyl(0.09, 0.09, 0.52, mat(0xf6e7c8, 0.85), 0, 0, 0);
  scroll.add(roll);
  [-0.27, 0.27].forEach((y) => {
    const capEnd = cyl(0.105, 0.105, 0.05, GOLD(), 0, y, 0);
    scroll.add(capEnd);
  });
  const ribbon = torus(0.095, 0.02, mat(0xc0392b, 0.6), 0, 0, 0);
  ribbon.rotation.x = Math.PI / 2;
  scroll.add(ribbon);
  body.add(scroll);

  /* big round head merged with body, cream face disc */
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.04);
  body.add(head);
  head.add(sph(0.52, feather, 0, 0, 0, 1.05, 0.95, 0.92));
  const faceDisc = sph(0.44, cream, 0, -0.04, 0.16, 1.02, 0.92, 0.72);
  head.add(faceDisc);
  [-1, 1].forEach((s) => {
    // soft ear tufts (rounded, not sharp cones)
    const tuft = sph(0.16, featherDark, s * 0.4, 0.42, -0.02, 0.7, 1.35, 0.6);
    tuft.rotation.z = -s * 0.45;
    head.add(tuft);
    const tuft2 = sph(0.11, goldFeather, s * 0.28, 0.48, 0.02, 0.7, 1.25, 0.55);
    tuft2.rotation.z = -s * 0.2;
    head.add(tuft2);
    // rosy cheek
    const blush = sph(0.1, new THREE.MeshStandardMaterial({
      color: 0xff9d9d, roughness: 0.9, transparent: true, opacity: 0.5,
    }), s * 0.36, -0.22, 0.36, 1.15, 0.75, 0.3);
    blush.rotation.y = s * 0.5; blush.castShadow = false;
    head.add(blush);
    // gentle brow arc
    const brow = torus(0.13, 0.028, cream, s * 0.2, 0.28, 0.42, Math.PI * 0.75);
    brow.rotation.z = Math.PI * 0.12 + (s < 0 ? 0.15 : -0.15);
    brow.scale.set(1.1, 0.65, 0.5);
    head.add(brow);
  });
  const buildOwlEye = (s: 1 | -1) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.2, 0.04, 0.44);
    eye.add(sph(0.145, glossMat(0xffffff, 0.08), 0, 0, 0, 1, 1.1, 0.5));
    const iris = sph(0.1, new THREE.MeshPhysicalMaterial({
      color: 0xd97706, roughness: 0.1, clearcoat: 1,
      emissive: new THREE.Color(0xb45309), emissiveIntensity: 0.35,
    }), 0, 0, 0.05, 1, 1.08, 0.45);
    eye.add(iris);
    eye.add(sph(0.055, glossMat(0x140b06, 0.05), 0, 0, 0.09, 1, 1.12, 0.45));
    const hi = sph(0.034, emissiveMat(0xffffff, 0xffffff, 1.2), -0.035, 0.05, 0.12, 1, 1, 0.4);
    hi.castShadow = false;
    eye.add(hi);
    const hi2 = sph(0.017, emissiveMat(0xffffff, 0xffffff, 1), 0.04, -0.045, 0.12, 1, 1, 0.4);
    hi2.castShadow = false;
    eye.add(hi2);
    head.add(eye);
    return eye;
  };
  const eyeL = buildOwlEye(-1);
  const eyeR = buildOwlEye(1);
  // tiny cute beak
  const beak = cone(0.075, 0.14, glossMat(0xf0a83c, 0.25), 0, -0.16, 0.48);
  beak.rotation.x = Math.PI * 0.85;
  beak.scale.set(1.15, 1, 0.85);
  head.add(beak);
  // gold round glasses
  [-1, 1].forEach((s) => {
    const lens = torus(0.175, 0.017, GOLD(), s * 0.2, 0.04, 0.53);
    head.add(lens);
    const arm = capsule(0.012, 0.32, GOLD(), s * 0.45, 0.14, 0.32);
    arm.rotation.x = Math.PI / 2 - 0.15;
    arm.rotation.z = s * 0.25;
    head.add(arm);
  });
  const bridge = capsule(0.014, 0.08, GOLD(), 0, 0.1, 0.53);
  bridge.rotation.z = Math.PI / 2;
  head.add(bridge);

  group.traverse((obj: any) => {
    if (obj.isMesh) {
      obj.geometry.computeBoundingSphere();
      const r = (obj.geometry.boundingSphere?.radius ?? 1)
        * Math.max(obj.scale.x, obj.scale.y, obj.scale.z);
      if (r < 0.1) obj.castShadow = false;
    }
  });
  return { group, body, head, wingL, wingR, eyeL, eyeR, beak };
}

/* ============================================================================
   VILLAGE-NIGHT ENVIRONMENT — tiered pagoda with bells, thatched huts with
   mullioned windows, glowing lanterns, bamboo fence, foliage, animated
   river, mist, cratered moon, varied stars and fireflies.
============================================================================ */
function buildLantern(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const glow = emissiveMat(0xffb84d, 0xff8c1a, 1.5);
  const body = sph(0.16, glow, 0, 0, 0, 1, 1.18, 1);
  body.castShadow = false;
  g.add(body);
  [-0.1, 0, 0.1].forEach((y) => {
    const rib = torus(0.155 - Math.abs(y) * 0.42, 0.006, mat(0xb45309, 0.7), 0, y, 0);
    rib.rotation.x = Math.PI / 2;
    rib.castShadow = false;
    g.add(rib);
  });
  g.add(cyl(0.07, 0.09, 0.045, woodMat(0x8a5a2b), 0, 0.2, 0));
  g.add(cyl(0.09, 0.07, 0.045, woodMat(0x8a5a2b), 0, -0.2, 0));
  const tassel = cone(0.035, 0.16, mat(0xdc2626, 0.7), 0, -0.31, 0);
  tassel.rotation.x = Math.PI;
  g.add(tassel);
  g.add(sph(0.02, GOLD_LIGHT(), 0, -0.235, 0));
  // additive halo sprite — flickers in animateEnvironment
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: 0xffc46b, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(1.45);
  g.add(halo);
  g.userData.glowMat = glow;
  g.userData.halo = halo;
  g.scale.setScalar(scale);
  return g;
}

function buildPagoda(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const stone = stoneMat(0xc49a63);
  const stoneDark = stoneMat(0xa37c46);
  const goldDome = cached('pagodaGold', () => new THREE.MeshPhysicalMaterial({
    color: 0xdda845, map: goldTex(), bumpMap: goldTex(), bumpScale: 0.35,
    roughness: 0.32, metalness: 0.65, clearcoat: 0.25, envMapIntensity: 1.5,
    emissive: new THREE.Color(0x7a4a0c), emissiveIntensity: 0.48,
  }));
  // terraced base with moulding trims on every tier
  [[2.6, 0.34, 0.17], [2.15, 0.32, 0.5], [1.72, 0.3, 0.81]].forEach(([w, h, y], i) => {
    g.add(box(w, h, w, i % 2 ? stoneDark : stone, 0, y, 0));
    g.add(box(w + 0.1, 0.055, w + 0.1, i % 2 ? stone : stoneDark, 0, y + h / 2, 0));
    g.add(box(w + 0.06, 0.04, w + 0.06, GOLD(), 0, y - h / 2 + 0.03, 0));
  });
  // entrance stairs + arched glowing doorway
  for (let i = 0; i < 4; i++) {
    g.add(box(0.62 - i * 0.05, 0.09, 0.2, stoneDark, 0, 0.05 + i * 0.11, 1.42 - i * 0.16));
  }
  const doorFrame = box(0.56, 0.78, 0.08, stoneDark, 0, 0.66, 1.08);
  g.add(doorFrame);
  const door = box(0.42, 0.64, 0.06, emissiveMat(0xffb84d, 0xff8c1a, 1.15), 0, 0.64, 1.12);
  door.castShadow = false;
  g.add(door);
  const arch = torus(0.28, 0.045, GOLD(), 0, 0.96, 1.12, Math.PI);
  g.add(arch);
  [-1, 1].forEach((s) => { // guardian lion-ish posts flanking the door
    g.add(cyl(0.07, 0.09, 0.42, stoneDark, s * 0.48, 0.55, 1.14));
    g.add(sph(0.1, stone, s * 0.48, 0.85, 1.14, 1, 0.95, 1));
    g.add(cone(0.06, 0.14, GOLD(), s * 0.48, 0.99, 1.14));
  });
  // bell dome (lathe) with horizontal gold bands
  const profile = [
    [0.78, 0], [0.8, 0.18], [0.72, 0.55], [0.55, 0.92], [0.36, 1.18], [0.2, 1.34], [0.1, 1.44],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(profile, 44), goldDome, 0, 0.96, 0));
  [[0.79, 1.16], [0.68, 1.58], [0.48, 1.98], [0.28, 2.26]].forEach(([r, y]) => {
    const band = torus(r, 0.026, GOLD(), 0, y, 0);
    band.rotation.x = Math.PI / 2;
    g.add(band);
  });
  // hanging bells around the dome skirt
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.cos(a) * 0.84; const z = Math.sin(a) * 0.84;
    g.add(cyl(0.008, 0.008, 0.09, mat(0x6e5433, 0.8), x, 1.06, z));
    const bell = cone(0.045, 0.09, GOLD_LIGHT(), x, 0.97, z);
    bell.rotation.x = Math.PI;
    g.add(bell);
    g.add(sph(0.016, GOLD(), x, 0.915, z));
  }
  // spire rings + hti umbrella + jewel
  g.add(cyl(0.035, 0.05, 0.55, GOLD(), 0, 2.62, 0));
  for (let i = 0; i < 5; i++) {
    const ring = torus(0.125 - i * 0.017, 0.02, GOLD(), 0, 2.48 + i * 0.13, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  g.add(cone(0.2, 0.34, GOLD(), 0, 3.28, 0));
  g.add(sph(0.07, emissiveMat(0xffe9a8, 0xffc94d, 1.25), 0, 3.52, 0));
  const finialHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: 0xffd98a, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  finialHalo.scale.setScalar(0.65);
  finialHalo.position.set(0, 3.52, 0);
  g.add(finialHalo);
  // corner stupas with mouldings
  [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]].forEach(([x, z]) => {
    g.add(box(0.44, 0.14, 0.44, stoneDark, x, 0.42, z));
    g.add(cyl(0.2, 0.26, 0.3, stoneDark, x, 0.62, z));
    const trim = torus(0.23, 0.025, GOLD(), x, 0.78, z);
    trim.rotation.x = Math.PI / 2;
    g.add(trim);
    g.add(cone(0.24, 0.62, goldDome, x, 1.06, z));
    g.add(sph(0.045, GOLD_LIGHT(), x, 1.43, z));
  });
  g.scale.setScalar(scale);
  return g;
}

function buildHut(wall: number, roof: number): THREE.Group {
  const g = new THREE.Group();
  const stilts = woodMat(0x6e4a24);
  [[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]].forEach(([x, z]) => {
    g.add(cyl(0.045, 0.055, 0.55, stilts, x, 0.27, z));
  });
  // cross braces between stilts
  g.add(tubeBetween(v3(-0.42, 0.08, 0.32), v3(0.42, 0.48, 0.32), 0.022, stilts));
  g.add(tubeBetween(v3(0.42, 0.08, 0.32), v3(-0.42, 0.48, 0.32), 0.022, stilts));
  g.add(box(1.28, 0.07, 1.02, woodMat(0x7c5630), 0, 0.56, 0)); // floor deck
  g.add(box(1.15, 0.72, 0.9, woodMat(wall), 0, 0.95, 0));
  // layered thatch roof: three shrinking tiers + ridge roll
  const thatch = thatchMat(roof);
  [[1.02, 0.34, 1.42], [0.82, 0.3, 1.62], [0.58, 0.3, 1.8]].forEach(([r, h, y]) => {
    const tier = cone(r, h, thatch, 0, y, 0, 4);
    tier.rotation.y = Math.PI / 4;
    tier.scale.set(1.2, 1, 0.97);
    g.add(tier);
  });
  const ridge = capsule(0.05, 0.66, thatchMat(shade(roof, 0.8)), 0, 1.96, 0);
  ridge.rotation.z = Math.PI / 2;
  g.add(ridge);
  [-1, 1].forEach((s) => { // gable finials
    const fin = cone(0.045, 0.18, GOLD(), s * 0.42, 2.0, 0);
    fin.rotation.z = -s * 0.5;
    g.add(fin);
  });
  // glowing windows with frames + mullion crosses
  [-0.32, 0.32].forEach((x) => {
    const win = box(0.24, 0.3, 0.035, emissiveMat(0xffd98a, 0xffa63e, 2.3), x, 1.0, 0.455);
    win.castShadow = false;
    g.add(win);
    g.add(box(0.3, 0.04, 0.055, stilts, x, 1.17, 0.46));
    g.add(box(0.3, 0.04, 0.055, stilts, x, 0.83, 0.46));
    g.add(box(0.04, 0.36, 0.055, stilts, x - 0.14, 1.0, 0.46));
    g.add(box(0.04, 0.36, 0.055, stilts, x + 0.14, 1.0, 0.46));
    g.add(box(0.025, 0.3, 0.045, stilts, x, 1.0, 0.465)); // mullions
    g.add(box(0.24, 0.025, 0.045, stilts, x, 1.0, 0.465));
    const sill = box(0.34, 0.035, 0.1, woodMat(0x7c5630), x, 0.8, 0.49);
    g.add(sill);
    // flower pot on the sill
    g.add(cyl(0.035, 0.028, 0.06, mat(0xb45309, 0.85), x + 0.08, 0.85, 0.5));
    g.add(sph(0.04, leafMat(0x2e7d46), x + 0.08, 0.91, 0.5, 1, 0.8, 1));
    g.add(sph(0.018, glossMat(0xff8fab, 0.35), x + 0.05, 0.94, 0.53));
    g.add(sph(0.018, glossMat(0xffd166, 0.35), x + 0.11, 0.93, 0.52));
  });
  // plank door with handle + step ladder
  const door = box(0.3, 0.58, 0.04, woodMat(0x5d3f1e), 0, 0.88, 0.46);
  g.add(door);
  [-0.09, 0, 0.09].forEach((dx) => g.add(box(0.018, 0.56, 0.05, woodMat(0x4a3013), dx, 0.88, 0.462)));
  g.add(sph(0.025, GOLD(), 0.1, 0.88, 0.5));
  const lintel = box(0.42, 0.06, 0.07, stilts, 0, 1.2, 0.46);
  g.add(lintel);
  [-0.13, 0.13].forEach((dx) => {
    g.add(tubeBetween(v3(dx, 0.02, 0.78), v3(dx, 0.58, 0.5), 0.026, stilts));
  });
  [0.14, 0.3, 0.46].forEach((y, i) => {
    const rung = cyl(0.02, 0.02, 0.28, stilts, 0, y, 0.72 - i * 0.08);
    rung.rotation.z = Math.PI / 2;
    g.add(rung);
  });
  return g;
}

function buildTree(scale = 1, foliage = 0x17502c): THREE.Group {
  const g = new THREE.Group();
  const bark = woodMat(0x5d3f1e);
  const trunk = cyl(0.09, 0.17, 1.2, bark, 0, 0.6, 0);
  trunk.rotation.z = 0.06;
  g.add(trunk);
  g.add(tubeBetween(v3(0, 0.95, 0), v3(-0.42, 1.42, 0.08), 0.05, bark));
  g.add(tubeBetween(v3(0.03, 1.05, 0), v3(0.44, 1.48, -0.05), 0.045, bark));
  g.add(tubeBetween(v3(0.02, 1.1, 0), v3(0.1, 1.66, 0.14), 0.04, bark));
  // root flare
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(tubeBetween(v3(0, 0.16, 0), v3(Math.cos(a) * 0.26, 0.01, Math.sin(a) * 0.26), 0.04, bark));
  }
  const leafA = leafMat(foliage);
  const leafB = leafMat(0x1f6034);
  const leafC = leafMat(0x17452a);
  const clusters: Array<[number, number, number, number]> = [
    [0, 1.55, 0, 0.6], [-0.44, 1.32, 0.1, 0.44], [0.44, 1.38, -0.05, 0.47],
    [-0.2, 1.84, -0.12, 0.42], [0.26, 1.88, 0.14, 0.4], [-0.55, 1.62, -0.18, 0.34],
    [0.58, 1.66, 0.16, 0.33], [0.02, 2.08, -0.02, 0.36], [-0.3, 1.5, 0.3, 0.32],
    [0.34, 1.52, -0.3, 0.31],
  ];
  clusters.forEach(([x, y, z, r], i) => {
    const c = sph(r, i % 3 === 0 ? leafA : i % 3 === 1 ? leafB : leafC, x, y, z, 1, 0.86, 1);
    c.rotation.y = i * 1.13;
    g.add(c);
  });
  // hanging fruit / blossom dots
  const rand = rng((scale * 1000) | 0);
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2;
    const fruit = sph(0.035, glossMat(i % 2 ? 0xffb84d : 0xff8fab, 0.3),
      Math.cos(a) * (0.4 + rand() * 0.35), 1.25 + rand() * 0.65, Math.sin(a) * (0.35 + rand() * 0.3));
    fruit.castShadow = false;
    g.add(fruit);
  }
  g.scale.setScalar(scale);
  return g;
}

interface EnvRefs {
  group: THREE.Group;
  lanterns: THREE.Group[];
  fireflies: THREE.Points;
  moon: THREE.Mesh;
  mist: THREE.Sprite[];
  riverMat?: THREE.MeshPhysicalMaterial;
  starMats: THREE.PointsMaterial[];
  moonHalo?: THREE.Sprite;
}

function buildEnvironment(opts: {
  radius?: number;
  pagodaScale?: number;
  withRiver?: boolean;
  groundColor?: number;
} = {}): EnvRefs {
  const g = new THREE.Group();
  const radius = opts.radius ?? 7;
  const rand = rng(4242);
  // textured ground disc + warm arena pool
  const ground = mesh(
    new THREE.CircleGeometry(radius, 56),
    cached(`ground|${opts.groundColor ?? 0x2a4a30}`, () => new THREE.MeshStandardMaterial({
      color: opts.groundColor ?? 0x2a4a30, map: groundTex(), bumpMap: groundTex(),
      bumpScale: 0.6, roughness: 0.98, envMapIntensity: 0.25,
    })), 0, 0, 0,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  g.add(ground);
  const pool = mesh(
    new THREE.CircleGeometry(radius * 0.42, 44),
    new THREE.MeshStandardMaterial({
      color: 0x8a6428, map: groundTex(), roughness: 0.95, transparent: true, opacity: 0.22,
      emissive: new THREE.Color(0x7c4a16), emissiveIntensity: 0.32,
    }), 0, 0.012, 0.3,
  );
  pool.rotation.x = -Math.PI / 2;
  pool.castShadow = false;
  g.add(pool);
  // stepping-stone path toward the pagoda
  for (let i = 0; i < 6; i++) {
    const p = i / 5;
    const stone = cyl(0.24 - p * 0.05, 0.28 - p * 0.05, 0.05, stoneMat(0x8b93a5),
      -radius * 0.12 - p * radius * 0.3, 0.025, 0.55 - p * radius * 0.42, 9);
    stone.rotation.y = rand() * Math.PI;
    g.add(stone);
  }
  // stone arena ring
  const ring = torus(radius * 0.4, 0.07, stoneMat(0x6b768c), 0, 0.03, 0.3);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1, 0.82, 1);
  g.add(ring);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const stone = sph(0.14, stoneMat(i % 2 ? 0x7d8698 : 0x5b6478),
      Math.cos(a) * radius * 0.4, 0.07, 0.3 + Math.sin(a) * radius * 0.4 * 0.82,
      1.15, 0.62, 0.9);
    stone.rotation.y = -a;
    g.add(stone);
  }
  // instanced grass tufts outside the arena
  const tuftGeo = new THREE.ConeGeometry(0.095, 0.21, 6);
  tuftGeo.translate(0, 0.105, 0);
  const tufts = new THREE.InstancedMesh(tuftGeo, leafMat(0x2e7d46), 110);
  const dummy = new THREE.Object3D();
  const tuftColor = new THREE.Color();
  for (let i = 0; i < 110; i++) {
    const a = rand() * Math.PI * 2;
    const r = radius * (0.46 + rand() * 0.5);
    dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * 0.92);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
    const sc = 0.6 + rand() * 1.15;
    dummy.scale.set(sc, sc * (0.8 + rand() * 0.7), sc);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    tufts.setColorAt(i, tuftColor.setHSL(0.33 + rand() * 0.05, 0.5, 0.42 + rand() * 0.24));
  }
  tufts.castShadow = false;
  tufts.receiveShadow = true;
  g.add(tufts);
  // scattered flowers
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const r = radius * (0.45 + rand() * 0.42);
    const fx = Math.cos(a) * r; const fz = Math.sin(a) * r * 0.9;
    g.add(cyl(0.008, 0.008, 0.16, leafMat(0x2e7d46), fx, 0.08, fz));
    const bloom = sph(0.032, glossMat([0xff8fab, 0xffd166, 0xc4b5fd][i % 3], 0.35), fx, 0.18, fz, 1, 0.75, 1);
    bloom.castShadow = false;
    g.add(bloom);
  }
  // bamboo fence arc behind the arena
  const fenceR = radius * 0.94;
  const postGeo = new THREE.CylinderGeometry(0.035, 0.042, 0.95, 10);
  postGeo.translate(0, 0.475, 0);
  const posts = new THREE.InstancedMesh(postGeo, woodMat(0xa8843f), 25);
  const fencePts: THREE.Vector3[] = [];
  for (let i = 0; i < 25; i++) {
    const a = Math.PI * (1.08 + (i / 24) * 0.84);
    const x = Math.cos(a) * fenceR; const z = Math.sin(a) * fenceR * 0.9;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, 0, (rand() - 0.5) * 0.04);
    dummy.scale.setScalar(0.92 + rand() * 0.18);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    fencePts.push(v3(x, 0, z));
  }
  posts.castShadow = true;
  g.add(posts);
  [0.34, 0.72].forEach((h) => {
    for (let i = 0; i < fencePts.length - 2; i += 2) {
      g.add(tubeBetween(
        v3(fencePts[i].x, h, fencePts[i].z),
        v3(fencePts[i + 2].x, h, fencePts[i + 2].z),
        0.024, woodMat(0x8a6a30),
      ));
    }
  });

  let riverMat: THREE.MeshPhysicalMaterial | undefined;
  if (opts.withRiver) {
    riverMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a7ab8, map: riverTex(), bumpMap: riverTex(), bumpScale: 0.4,
      roughness: 0.14, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.2,
      emissive: new THREE.Color(0x0c3a5c), emissiveIntensity: 0.45,
      transparent: true, opacity: 0.94, envMapIntensity: 1.1,
    });
    const river = mesh(new THREE.PlaneGeometry(radius * 2.1, 1.6), riverMat, 0, 0.02, radius * 0.74);
    river.rotation.x = -Math.PI / 2;
    river.castShadow = false;
    g.add(river);
    // moonlight streak on the water + bank stones + reeds
    const streak = mesh(new THREE.PlaneGeometry(0.85, 1.45),
      new THREE.MeshBasicMaterial({
        map: glowTex(), color: 0xffe9b8, transparent: true, opacity: 0.4,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }), radius * 0.34, 0.035, radius * 0.74);
    streak.rotation.x = -Math.PI / 2;
    streak.castShadow = false;
    g.add(streak);
    for (let i = 0; i < 12; i++) {
      const x = -radius * 0.95 + (i / 11) * radius * 1.9 + (rand() - 0.5) * 0.3;
      const stone = sph(0.13 + rand() * 0.1, stoneMat(0x707a8c), x, 0.05, radius * 0.74 - 0.85, 1.2, 0.6, 0.9);
      g.add(stone);
      if (i % 2 === 0) {
        for (let rI = 0; rI < 3; rI++) {
          const reed = tubeBetween(
            v3(x + (rand() - 0.5) * 0.16, 0, radius * 0.74 - 0.72),
            v3(x + (rand() - 0.5) * 0.3, 0.55 + rand() * 0.3, radius * 0.74 - 0.72),
            0.012, leafMat(0x2e7d46),
          );
          g.add(reed);
        }
      }
    }
  }
  // pagoda backdrop (left), huts (right + far left), trees
  const pagoda = buildPagoda(opts.pagodaScale ?? 0.85);
  pagoda.position.set(-radius * 0.52, 0, -radius * 0.62);
  pagoda.rotation.y = 0.5;
  g.add(pagoda);
  const hut1 = buildHut(0xb07f47, 0x8a4a22);
  hut1.position.set(radius * 0.58, 0, -radius * 0.5);
  hut1.rotation.y = -0.45;
  hut1.scale.setScalar(0.95);
  g.add(hut1);
  const hut2 = buildHut(0x9a6f3d, 0x6d4520);
  hut2.position.set(radius * 0.3, 0, -radius * 0.78);
  hut2.rotation.y = -0.15;
  hut2.scale.setScalar(0.72);
  g.add(hut2);
  const hut3 = buildHut(0xba8a4f, 0x7c4218);
  hut3.position.set(-radius * 0.82, 0, -radius * 0.34);
  hut3.rotation.y = 0.7;
  hut3.scale.setScalar(0.8);
  g.add(hut3);
  [[-radius * 0.78, -radius * 0.62, 1.25], [radius * 0.85, -radius * 0.3, 1.1],
   [radius * 0.08, -radius * 0.92, 1.35], [-radius * 0.25, -radius * 0.85, 0.95],
   [radius * 0.92, radius * 0.12, 0.85], [-radius * 0.95, radius * 0.08, 0.9],
  ].forEach(([x, z, s]) => {
    const tree = buildTree(s);
    tree.position.set(x, 0, z);
    g.add(tree);
  });
  // lantern posts framing the arena
  const lanterns: THREE.Group[] = [];
  [[-radius * 0.44, radius * 0.16], [radius * 0.44, radius * 0.16],
   [-radius * 0.62, -radius * 0.3], [radius * 0.62, -radius * 0.3],
  ].forEach(([x, z], i) => {
    const post = new THREE.Group();
    post.position.set(x, 0, z);
    post.add(cyl(0.035, 0.052, 1.7, woodMat(0x4a3013), 0, 0.85, 0));
    post.add(cyl(0.09, 0.12, 0.12, stoneMat(0x707a8c), 0, 0.06, 0));
    const arm = capsule(0.028, 0.34, woodMat(0x4a3013), x < 0 ? 0.18 : -0.18, 1.68, 0);
    arm.rotation.z = Math.PI / 2;
    post.add(arm);
    post.add(tubeBetween(v3(0, 1.28, 0), v3(x < 0 ? 0.34 : -0.34, 1.66, 0), 0.016, woodMat(0x4a3013)));
    const lantern = buildLantern(i < 2 ? 1.05 : 0.85);
    lantern.position.set(x < 0 ? 0.36 : -0.36, 1.38, 0);
    lantern.userData.phase = i * 1.37;
    post.add(lantern);
    lanterns.push(lantern);
    g.add(post);
  });
  // hanging lantern strings across the back (with sagging wires)
  for (let s = 0; s < 2; s++) {
    const yBase = 3.1 - s * 0.55;
    const zBase = -radius * (0.55 + s * 0.18);
    let prev: THREE.Vector3 | null = null;
    for (let i = 0; i < 7; i++) {
      const x = -radius * 0.66 + (i / 6) * radius * 1.32;
      const sag = Math.sin((i / 6) * Math.PI) * 0.42;
      const top = v3(x, yBase - sag + 0.24, zBase);
      if (prev) {
        const wire = tubeBetween(prev, top, 0.008, mat(0x1c1410, 0.9));
        wire.castShadow = false;
        g.add(wire);
      }
      prev = top;
      const lantern = buildLantern(0.62);
      lantern.position.set(x, yBase - sag, zBase);
      lantern.userData.phase = i * 0.9 + s * 2.1;
      lanterns.push(lantern);
      g.add(lantern);
    }
  }
  // cratered moon + halo sprite
  const moon = sph(0.55, cached('moon', () => new THREE.MeshStandardMaterial({
    color: 0xfff6da, map: moonTex(), emissive: new THREE.Color(0xf6d98a),
    emissiveMap: moonTex(), emissiveIntensity: 0.85, roughness: 0.9,
  })), radius * 0.62, 4.6, -radius * 1.15);
  moon.castShadow = false;
  g.add(moon);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: 0xfde9b8, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  moonHalo.scale.setScalar(3.1);
  moonHalo.position.copy(moon.position);
  g.add(moonHalo);
  // two star layers (sizes/colours vary, twinkle out of phase)
  const starMats: THREE.PointsMaterial[] = [];
  [[240, 0.05, 0xffe9b8, 0.8], [110, 0.09, 0xcfe4ff, 0.95]].forEach(([count, size, color, opacity]) => {
    const starGeo = new THREE.BufferGeometry();
    const starPos: number[] = [];
    for (let i = 0; i < (count as number); i++) {
      const a = rand() * Math.PI * 2;
      const r = radius * (1.1 + rand() * 0.9);
      starPos.push(Math.cos(a) * r, 2.2 + rand() * 6.5, -Math.abs(Math.sin(a)) * r - 2);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: color as number, size: size as number, map: glowTex(),
      transparent: true, opacity: opacity as number, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    starMats.push(starMat);
    g.add(new THREE.Points(starGeo, starMat));
  });
  // drifting mist banks
  const mist: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mistTex(), transparent: true, opacity: 0.5 + rand() * 0.3, depthWrite: false,
    }));
    sprite.position.set((rand() - 0.5) * radius * 1.5, 0.5 + rand() * 0.9, -radius * (0.35 + rand() * 0.45));
    sprite.scale.set(radius * (0.75 + rand() * 0.5), 1.1 + rand() * 0.8, 1);
    sprite.userData = { baseX: sprite.position.x, phase: rand() * Math.PI * 2, speed: 0.05 + rand() * 0.06 };
    mist.push(sprite);
    g.add(sprite);
  }
  // fireflies (soft additive points)
  const ffGeo = new THREE.BufferGeometry();
  const ffPos: number[] = [];
  for (let i = 0; i < 46; i++) {
    ffPos.push(
      (rand() - 0.5) * radius * 1.5,
      0.35 + rand() * 1.9,
      (rand() - 0.5) * radius * 1.1,
    );
  }
  ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({
    color: 0xffd166, size: 0.13, map: glowTex(), transparent: true, opacity: 0.9,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  g.add(fireflies);
  g.traverse((obj: any) => { if (obj.isMesh) obj.castShadow = false; });
  return { group: g, lanterns, fireflies, moon, mist, riverMat, starMats, moonHalo };
}

function animateEnvironment(env: EnvRefs, t: number) {
  env.lanterns.forEach((l) => {
    const phase = (l.userData.phase as number) || 0;
    l.rotation.z = Math.sin(t * 1.15 + phase) * 0.09;
    l.rotation.x = Math.cos(t * 0.9 + phase) * 0.05;
    // candle-like flicker: layered sines, never fully steady
    const flicker = 0.86 + Math.sin(t * 7.3 + phase * 3.1) * 0.07
      + Math.sin(t * 13.7 + phase * 5.3) * 0.045 + Math.sin(t * 2.1 + phase) * 0.05;
    const glowMat = l.userData.glowMat as THREE.MeshStandardMaterial | undefined;
    if (glowMat) glowMat.emissiveIntensity = 1.9 * flicker;
    const halo = l.userData.halo as THREE.Sprite | undefined;
    if (halo) {
      (halo.material as THREE.SpriteMaterial).opacity = 0.42 * flicker;
      const sc = 1.05 * (0.94 + flicker * 0.09);
      halo.scale.set(sc, sc, 1);
    }
  });
  env.fireflies.position.y = Math.sin(t * 0.7) * 0.14;
  env.fireflies.position.x = Math.sin(t * 0.23) * 0.3;
  env.fireflies.rotation.y = Math.sin(t * 0.11) * 0.06;
  const ffMat = env.fireflies.material as THREE.PointsMaterial;
  ffMat.opacity = 0.65 + Math.sin(t * 2.1) * 0.3;
  env.mist.forEach((sprite) => {
    const { baseX, phase, speed } = sprite.userData as { baseX: number; phase: number; speed: number };
    sprite.position.x = baseX + Math.sin(t * speed + phase) * 1.15;
    (sprite.material as THREE.SpriteMaterial).opacity = 0.36 + Math.sin(t * 0.16 + phase) * 0.12;
  });
  if (env.riverMat?.map) {
    env.riverMat.map.offset.x = (t * 0.018) % 1;
    env.riverMat.map.offset.y = Math.sin(t * 0.35) * 0.012;
    if (env.riverMat.bumpMap) env.riverMat.bumpMap.offset.copy(env.riverMat.map.offset);
  }
  env.starMats.forEach((m, i) => {
    m.opacity = (i ? 0.82 : 0.68) + Math.sin(t * (1.6 + i * 1.1) + i * 2.4) * 0.16;
  });
  if (env.moonHalo) {
    const pulse = 3.1 + Math.sin(t * 0.5) * 0.14;
    env.moonHalo.scale.set(pulse, pulse, 1);
  }
  env.moon.rotation.y = t * 0.004;
}

/* ============================================================================
   ANIMATION — procedural idle / reaction choreography with breathing,
   weight shift, eye look-at and hair/cloth secondary motion.
============================================================================ */
const damp = (cur: number, target: number, lambda: number, dt: number) =>
  THREE.MathUtils.damp(cur, target, lambda, dt);

function blinkScale(t: number, offset = 0): number {
  const cycle = (t + offset) % 3.4;
  if (cycle > 3.22) {
    const p = (cycle - 3.22) / 0.18;
    return 1 - Math.sin(Math.min(1, p) * Math.PI) * 0.92;
  }
  return 1;
}

type KidAnimMood = 'idle' | 'thinking' | 'placing' | 'win' | 'lose' | 'draw';

function animateKid(kid: KidRig, t: number, dt: number, mood: KidAnimMood, moodTime: number) {
  const g = kid.group;
  const head = kid.head;
  // defaults (idle): breathing bob, slow weight shift, wandering gaze
  let rootY = Math.sin(t * 2.1) * 0.022;
  let rootRotY = Math.sin(t * 0.55) * 0.07;
  let rootRotZ = Math.sin(t * 1.05) * 0.016;
  let weightX = Math.sin(t * 0.52) * 0.028;
  let headX = Math.sin(t * 0.8) * 0.045;
  let headY = Math.sin(t * 0.62) * 0.13;
  let headZ = Math.sin(t * 0.9) * 0.035;
  let armLX = Math.sin(t * 1.7) * 0.09;
  let armRX = -Math.sin(t * 1.7) * 0.09;
  let armLZ = -0.22 + Math.sin(t * 1.3) * 0.045;
  let armRZ = 0.22 - Math.sin(t * 1.3) * 0.045;
  let foreLX = -0.28 + Math.sin(t * 1.7 + 0.6) * 0.08;
  let foreRX = -0.28 - Math.sin(t * 1.7 + 0.6) * 0.08;
  let eyeScaleY = blinkScale(t);
  let lookX = Math.sin(t * 0.62 + 0.35) * 0.02;
  let lookY = Math.sin(t * 0.83) * 0.008;
  let mouth: 'smile' | 'frown' | 'open' = 'smile';

  if (mood === 'thinking') {
    headZ = 0.16 + Math.sin(t * 1.4) * 0.03;
    headX = -0.1;
    headY = 0.18 + Math.sin(t * 0.7) * 0.08;
    armRX = -0.55;
    armRZ = 0.34;
    foreRX = -2.15; // hand up to chin
    armLX = 0.32;
    foreLX = -0.95; // other arm folded
    rootRotZ = Math.sin(t * 2.6) * 0.02;
    weightX = Math.sin(t * 2.6) * 0.014;
    eyeScaleY = blinkScale(t, 1.2) * 0.82;
    lookX = 0.024; lookY = 0.014; // eyes drift up while pondering
  } else if (mood === 'placing') {
    const p = Math.min(1, moodTime / 0.85);
    const raise = Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5);
    const press = p > 0.55 ? Math.sin(((p - 0.55) / 0.45) * Math.PI) : 0;
    armRX = -2.35 * raise + press * 1.15;
    armRZ = 0.22 - raise * 0.14;
    foreRX = -0.25 - raise * 0.35 + press * 0.5;
    headX = 0.16 * raise;
    headY = 0.1;
    rootY = Math.sin(p * Math.PI) * 0.05;
    weightX = raise * 0.03;
    lookX = 0.012; lookY = -0.016; // watch the piece land
    mouth = 'open';
  } else if (mood === 'win') {
    const bounce = Math.abs(Math.sin(t * 5.2));
    rootY = bounce * 0.2;
    rootRotY = Math.sin(t * 2.6) * 0.34;
    rootRotZ = Math.sin(t * 5.2) * 0.07;
    weightX = Math.sin(t * 5.2) * 0.03;
    headZ = Math.sin(t * 5.2) * 0.12;
    headX = -0.08;
    armLX = -2.85 + Math.sin(t * 7.5) * 0.4;
    armRX = -2.85 - Math.sin(t * 7.5) * 0.4;
    armLZ = -0.55;
    armRZ = 0.55;
    foreLX = -0.35 + Math.sin(t * 9) * 0.3;
    foreRX = -0.35 - Math.sin(t * 9) * 0.3;
    mouth = 'open';
    eyeScaleY = 0.72; // happy squint
    lookY = 0.01;
  } else if (mood === 'lose') {
    rootY = -0.035 + Math.sin(t * 6.5) * 0.012; // sobbing shake
    headX = 0.34;
    headZ = Math.sin(t * 6.5) * 0.045;
    headY = Math.sin(t * 0.8) * 0.05;
    weightX = Math.sin(t * 6.5) * 0.012;
    // both hands wiping eyes
    armLX = -1.15 + Math.sin(t * 6.5) * 0.14;
    armRX = -1.15 - Math.sin(t * 6.5) * 0.14;
    armLZ = -0.12;
    armRZ = 0.12;
    foreLX = -2.25 + Math.sin(t * 6.5) * 0.22;
    foreRX = -2.25 - Math.sin(t * 6.5) * 0.22;
    mouth = 'frown';
    eyeScaleY = 0.34;
    lookY = -0.014;
  } else if (mood === 'draw') {
    // shrug
    const shrug = 0.5 + Math.sin(t * 2.2) * 0.5;
    armLZ = -0.95 - shrug * 0.25;
    armRZ = 0.95 + shrug * 0.25;
    armLX = -0.35;
    armRX = -0.35;
    foreLX = -0.7;
    foreRX = -0.7;
    headZ = Math.sin(t * 1.1) * 0.09;
    rootY = shrug * 0.03;
    lookX = Math.sin(t * 1.1) * 0.018;
  }

  const L = 9;
  g.position.y = damp(g.position.y, (g.userData.baseY as number ?? 0) + rootY, L, dt);
  g.rotation.y = damp(g.rotation.y, (g.userData.baseRotY as number ?? 0) + rootRotY, L, dt);
  g.rotation.z = damp(g.rotation.z, rootRotZ, L, dt);
  kid.body.position.x = damp(kid.body.position.x, weightX, 6, dt);
  head.rotation.x = damp(head.rotation.x, headX, L, dt);
  head.rotation.y = damp(head.rotation.y, headY, L, dt);
  head.rotation.z = damp(head.rotation.z, headZ, L, dt);
  kid.armL.rotation.x = damp(kid.armL.rotation.x, armLX, 11, dt);
  kid.armR.rotation.x = damp(kid.armR.rotation.x, armRX, 11, dt);
  kid.armL.rotation.z = damp(kid.armL.rotation.z, armLZ, 11, dt);
  kid.armR.rotation.z = damp(kid.armR.rotation.z, armRZ, 11, dt);
  kid.foreL.rotation.x = damp(kid.foreL.rotation.x, foreLX, 11, dt);
  kid.foreR.rotation.x = damp(kid.foreR.rotation.x, foreRX, 11, dt);
  kid.eyeL.scale.y = eyeScaleY;
  kid.eyeR.scale.y = eyeScaleY * (0.97 + Math.sin(t * 0.37) * 0.03);
  // pupils lead the head turn (look-at)
  kid.pupilL.position.x = damp(kid.pupilL.position.x, lookX, 14, dt);
  kid.pupilR.position.x = damp(kid.pupilR.position.x, lookX, 14, dt);
  kid.pupilL.position.y = damp(kid.pupilL.position.y, lookY, 14, dt);
  kid.pupilR.position.y = damp(kid.pupilR.position.y, lookY, 14, dt);
  kid.mouthSmile.visible = mouth === 'smile';
  kid.mouthFrown.visible = mouth === 'frown';
  kid.mouthOpen.visible = mouth === 'open';
  kid.mouthExtras[0].forEach((m) => { m.visible = mouth === 'smile'; });
  kid.mouthExtras[1].forEach((m) => { m.visible = mouth === 'frown'; });
  kid.mouthExtras[2].forEach((m) => { m.visible = mouth === 'open'; });
  kid.tears.forEach((tear) => {
    if (mood !== 'lose') { tear.visible = false; return; }
    tear.visible = true;
    const phase = ((t * 0.85 + (tear.userData.phase as number)) % 1);
    tear.position.y = -0.08 - phase * 0.42;
    tear.position.x = (tear.userData.side as number) * (0.17 + phase * 0.05);
    const s = 0.7 + phase * 0.6;
    tear.scale.set(0.8 * s, 1.35 * s, 0.8 * s);
    (tear.material as THREE.MeshPhysicalMaterial).opacity = 0.95 - phase * 0.55;
  });
  // breathing chest + secondary motion: hair lag, cloth tails flutter
  const breath = 1 + Math.sin(t * 2.1) * 0.009;
  kid.body.scale.set(breath, 1 + Math.sin(t * 2.1) * 0.004, breath);
  const energy = mood === 'win' ? 2.4 : mood === 'lose' ? 1.5 : 1;
  kid.hair.rotation.z = damp(kid.hair.rotation.z,
    Math.sin(t * 2.3 - 0.7) * 0.022 * energy - rootRotZ * 0.55, 7, dt);
  kid.hair.rotation.x = damp(kid.hair.rotation.x,
    Math.sin(t * 1.9 - 0.5) * 0.016 * energy, 7, dt);
  kid.sway.forEach((part, i) => {
    part.rotation.x = 0.06 + Math.sin(t * 2.6 + i * 1.4) * 0.07 * energy;
    part.rotation.z = Math.sin(t * 2.1 + i * 2.0) * 0.05 * energy;
  });
}

function animateOwl(owl: OwlRig, t: number, dt: number, mood: OwlMood3D) {
  let bodyY = Math.sin(t * 1.6) * 0.03;
  let headY = Math.sin(t * 0.55) * 0.18;
  let headX = Math.sin(t * 0.8) * 0.07;
  let headZ = Math.sin(t * 0.7) * 0.06;
  let wingL = -0.14 + Math.sin(t * 1.6) * 0.05;
  let wingR = 0.14 - Math.sin(t * 1.6) * 0.05;
  let eyeScaleY = blinkScale(t, 0.7);
  if (mood === 'happy') {
    bodyY = Math.abs(Math.sin(t * 4.6)) * 0.14;
    wingL = -1.15 + Math.sin(t * 11) * 0.5;
    wingR = 1.15 - Math.sin(t * 11) * 0.5;
    headZ = Math.sin(t * 4.6) * 0.14;
    headX = -0.1;
    eyeScaleY = 0.55;
  } else if (mood === 'sad') {
    bodyY = -0.05;
    headX = 0.38;
    headY = Math.sin(t * 0.5) * 0.12;
    wingL = -0.3;
    wingR = 0.3;
    eyeScaleY = 0.45;
  } else if (mood === 'thinking') {
    headZ = 0.3 + Math.sin(t * 1.2) * 0.05;
    headY = 0.25;
    wingR = 0.95; // wing raised toward beak
    eyeScaleY = blinkScale(t, 1.6) * 0.85;
  } else {
    // asking: occasional wing point + curious head tilts toward the player
    const point = Math.max(0, Math.sin(t * 0.9)) ** 6;
    wingR = 0.14 + point * 0.85;
    headZ += Math.sin(t * 0.45) * 0.08;
  }
  const L = 8;
  owl.body.position.y = damp(owl.body.position.y, bodyY, L, dt);
  owl.body.rotation.z = damp(owl.body.rotation.z, Math.sin(t * 0.9) * 0.02, L, dt);
  owl.body.position.x = damp(owl.body.position.x, Math.sin(t * 0.62) * 0.02, 5, dt);
  const breath = 1 + Math.sin(t * 1.6) * 0.012;
  owl.body.scale.set(breath, 1, breath);
  owl.head.rotation.y = damp(owl.head.rotation.y, headY, 6, dt);
  owl.head.rotation.x = damp(owl.head.rotation.x, headX, L, dt);
  owl.head.rotation.z = damp(owl.head.rotation.z, headZ, L, dt);
  owl.wingL.rotation.z = damp(owl.wingL.rotation.z, wingL, 10, dt);
  owl.wingR.rotation.z = damp(owl.wingR.rotation.z, wingR, 10, dt);
  // wing feather flutter trailing the main motion
  owl.wingL.rotation.x = Math.sin(t * 3.1) * 0.03;
  owl.wingR.rotation.x = Math.sin(t * 3.1 + 1.2) * 0.03;
  owl.eyeL.scale.y = eyeScaleY;
  owl.eyeR.scale.y = eyeScaleY;
}

/* ============================================================================
   STAGE ENGINE — renderer lifecycle, night PMREM environment, auto quality
   scaling, resize, pause, dispose, WebGL fallback.
============================================================================ */
interface StageHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (t: number, dt: number) => void;
}

function setupLighting(scene: THREE.Scene, warm = true) {
  scene.add(new THREE.HemisphereLight(0x8fb7ff, 0x2a1c10, 0.62));
  const key = new THREE.DirectionalLight(warm ? 0xffd9a0 : 0xfff2d8, 2.25);
  key.position.set(3.2, 5.2, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -4.5;
  key.shadow.camera.right = 4.5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -2;
  key.shadow.camera.far = 16;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fb2ff, 1.15);
  rim.position.set(-4, 3.2, -3.5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6c4, 0.38);
  fill.position.set(0.4, 1.6, 6);
  scene.add(fill);
  const lantern = new THREE.PointLight(0xff9d2e, 15, 9, 1.9);
  lantern.position.set(-1.9, 1.7, 1.6);
  scene.add(lantern);
  const lantern2 = new THREE.PointLight(0xffb84d, 10, 8, 1.9);
  lantern2.position.set(2.1, 1.5, 1.2);
  scene.add(lantern2);
  scene.fog = new THREE.Fog(0x0a1128, 10, 26);
  scene.userData.keyLight = key;
  scene.userData.flickerLights = [
    { light: lantern, base: 15, phase: 0.7 },
    { light: lantern2, base: 10, phase: 2.9 },
  ];
}

/** Tiny night scene baked through PMREM so gold/eyes/gloss pick up warm
 *  lantern + cool moon reflections instead of a neutral studio room. */
function makeNightEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a1128);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(10, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x16264d, side: THREE.BackSide }),
  );
  envScene.add(dome);
  const addGlowBall = (color: number, intensity: number, x: number, y: number, z: number, r: number) => {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(r, 12, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }),
    );
    ball.position.set(x, y, z);
    envScene.add(ball);
  };
  addGlowBall(0xffb84d, 5.5, -4, 1.6, 3, 1.1); // lantern left
  addGlowBall(0xff9d2e, 4.2, 4.2, 1.2, 2.4, 0.9); // lantern right
  addGlowBall(0xfde9b8, 3.4, 3.4, 5.2, -4.5, 1.3); // moon
  addGlowBall(0x7fb2ff, 1.5, -4.5, 4.2, -3.5, 1.8); // cool sky rim
  addGlowBall(0x2a4a30, 0.8, 0, -4.5, 0, 3.2); // ground bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(envScene, 0.05).texture;
  pmrem.dispose();
  envScene.traverse((obj: any) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) obj.material.dispose();
  });
  return tex;
}

const StageCanvas: React.FC<{
  className?: string;
  label: string;
  build: () => StageHandle;
  stateRef: React.MutableRefObject<any>;
  fallbackLabel: string;
}> = ({ className, label, build, stateRef, fallbackLabel }) => {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = React.useState(false);
  const buildRef = React.useRef(build);
  buildRef.current = build;

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true, alpha: true, powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }
    if (!renderer.getContext()) { setFailed(true); return; }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;

    // auto quality ladder: pixel ratio first, then shadow resolution
    const dprCap = Math.min(window.devicePixelRatio || 1, window.innerWidth < 640 ? 1.75 : 2);
    const qualityLevels = [
      { ratio: dprCap, shadow: 2048 },
      { ratio: Math.min(dprCap, 1.6), shadow: 2048 },
      { ratio: Math.min(dprCap, 1.3), shadow: 1024 },
      { ratio: 1, shadow: 1024 },
    ];
    let quality = 0;
    renderer.setPixelRatio(qualityLevels[0].ratio);
    renderer.domElement.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    const handle = buildRef.current();
    let envTex: THREE.Texture | null = null;
    try {
      envTex = makeNightEnvironment(renderer);
      handle.scene.environment = envTex;
      handle.scene.environmentIntensity = 0.42;
    } catch { /* reflections are an enhancement, never a blocker */ }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = performance.now();
    let elapsed = Math.random() * 10;
    let visible = true;
    let lastStateJson = '';
    let frameEma = 16;
    let framesSinceCheck = 0;
    let warmupFrames = 0;

    const resize = () => {
      const w = host.clientWidth || 2;
      const h = host.clientHeight || 2;
      renderer.setSize(w, h, false);
      handle.camera.aspect = w / h;
      handle.camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const onVis = () => { visible = !document.hidden; last = performance.now(); };
    document.addEventListener('visibilitychange', onVis);

    const applyQuality = (level: number) => {
      quality = level;
      renderer.setPixelRatio(qualityLevels[level].ratio);
      const key = handle.scene.userData.keyLight as THREE.DirectionalLight | undefined;
      if (key && key.shadow.mapSize.x !== qualityLevels[level].shadow) {
        key.shadow.mapSize.set(qualityLevels[level].shadow, qualityLevels[level].shadow);
        if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
      }
      resize();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const rawDt = (now - last) / 1000;
      const dt = Math.max(0, Math.min(0.05, rawDt));
      last = now;
      if (reduced) {
        const json = JSON.stringify(stateRef.current);
        if (json === lastStateJson) return;
        lastStateJson = json;
        elapsed += 0.016;
        handle.update(elapsed, 0.5);
        renderer.render(handle.scene, handle.camera);
        return;
      }
      // FPS monitor: step quality down if frames stay slow (never up,
      // to avoid oscillation); ignore the first ~2s of shader warmup.
      frameEma = frameEma * 0.95 + Math.max(0, Math.min(100, rawDt * 1000)) * 0.05;
      warmupFrames += 1;
      framesSinceCheck += 1;
      if (warmupFrames > 120 && framesSinceCheck > 150) {
        framesSinceCheck = 0;
        if (frameEma > 27 && quality < qualityLevels.length - 1) {
          applyQuality(quality + 1);
          frameEma = 16;
        }
      }
      elapsed += dt;
      // lantern point-light flicker
      const flickerLights = handle.scene.userData.flickerLights as
        Array<{ light: THREE.PointLight; base: number; phase: number }> | undefined;
      flickerLights?.forEach(({ light, base, phase }) => {
        light.intensity = base * (0.9 + Math.sin(elapsed * 7.1 + phase) * 0.055
          + Math.sin(elapsed * 12.9 + phase * 2.2) * 0.04);
      });
      handle.update(elapsed, dt);
      renderer.render(handle.scene, handle.camera);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      handle.scene.traverse((obj: any) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m: THREE.Material) => {
            // shared cached materials/textures survive across stages
            if (![...matCache.values()].includes(m)) m.dispose();
          });
        }
      });
      if (envTex) envTex.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) {
    // WebGL unavailable: gold medallion emblem (no PNG art).
    return (
      <div className={className} role="img" aria-label={label}
        style={{ display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
        <div style={{
          width: '46%', aspectRatio: '1', borderRadius: '50%',
          display: 'grid', placeItems: 'center',
          background: 'radial-gradient(circle at 36% 30%, #f6d98a, #c9973f 55%, #7c4a16)',
          border: '3px solid rgba(255,233,168,.85)',
          boxShadow: '0 16px 34px rgba(0,0,0,.6), inset 0 -10px 18px rgba(90,55,10,.55)',
          color: '#3a2408', fontWeight: 900, fontSize: 15, textAlign: 'center', padding: 8,
        }}>{fallbackLabel}</div>
      </div>
    );
  }
  const hostClass = className && className.includes('absolute')
    ? className
    : `relative ${className || ''}`;
  return (
    <div ref={hostRef} className={hostClass} role="img" aria-label={label}
      style={{ pointerEvents: 'none' }} />
  );
};

/** Village-night backdrop + stone podium so a lone character belongs in scene. */
function characterGround(radius = 1.05): { group: THREE.Group; env: EnvRefs } {
  const env = buildEnvironment({ radius: 6.5, pagodaScale: 0.62 });
  env.group.position.set(0, -0.3, -2.7);
  env.group.scale.setScalar(0.68);
  const group = new THREE.Group();
  group.add(env.group);
  const disc = mesh(
    new THREE.CylinderGeometry(radius, radius * 1.14, 0.16, 48),
    stoneMat(0x6e5a3d), 0, -0.08, 0,
  );
  group.add(disc);
  const rim = torus(radius * 0.99, 0.035, GOLD(), 0, 0.005, 0);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);
  const innerRim = torus(radius * 0.82, 0.018, GOLD_LIGHT(), 0, 0.008, 0);
  innerRim.rotation.x = Math.PI / 2;
  group.add(innerRim);
  const top = mesh(
    new THREE.CircleGeometry(radius * 0.96, 48),
    cached('podiumTop', () => new THREE.MeshStandardMaterial({
      color: 0x8a6534, map: groundTex(), bumpMap: groundTex(), bumpScale: 0.5,
      roughness: 0.94, envMapIntensity: 0.3,
    })), 0, 0.005, 0,
  );
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  group.add(top);
  // small offering bowls with flowers at the podium edge
  [-0.72, 0.72].forEach((x, i) => {
    const bowl = cyl(0.09, 0.05, 0.055, GOLD(), x, 0.03, 0.55);
    group.add(bowl);
    group.add(sph(0.055, leafMat(0x2e7d46), x, 0.075, 0.55, 1, 0.6, 1));
    group.add(sph(0.026, glossMat(i ? 0xffd166 : 0xff8fab, 0.35), x - 0.03, 0.1, 0.57));
    group.add(sph(0.026, glossMat(i ? 0xff8fab : 0xffffff, 0.35), x + 0.032, 0.098, 0.53));
  });
  return { group, env };
}

/* ============================================================================
   PUBLIC STAGE COMPONENTS
============================================================================ */

/** Ma Pu Tu — the X/O 3D bot (no PNG). */
export const MaPuTu3D: React.FC<{ mood: KidMood3D; className?: string; label?: string }> = ({
  mood, className, label = 'Ma Pu Tu 3D',
}) => {
  const stateRef = React.useRef<any>({ mood, since: 0 });
  React.useEffect(() => {
    if (stateRef.current.mood !== mood) {
      stateRef.current = { mood, since: performance.now() };
    }
  }, [mood]);
  const build = React.useCallback((): StageHandle => {
    const scene = new THREE.Scene();
    setupLighting(scene);
    const { group: ground, env } = characterGround(1.0);
    scene.add(ground);
    const kid = buildKid(MA_PU_TU);
    kid.group.position.set(0, 0.01, 0.15);
    scene.add(kid.group);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0.18, 1.66, 5.9);
    camera.lookAt(0, 1.08, 0);
    return {
      scene, camera,
      update: (t, dt) => {
        const s = stateRef.current;
        const moodTime = s.since ? (performance.now() - s.since) / 1000 : 9;
        animateKid(kid, t, dt, s.mood, moodTime);
        animateEnvironment(env, t);
        const asp = camera.aspect || 1;
        camera.position.z = asp >= 0.62 ? 5.9 : Math.min(10, 5.9 * (0.62 / Math.max(asp, 0.3)));
        camera.position.x = 0.1 + Math.sin(t * 0.32) * 0.08;
        camera.lookAt(0, 1.08, 0);
      },
    };
  }, []);
  return <StageCanvas className={className} label={label} build={build}
    stateRef={stateRef} fallbackLabel="မပုတု" />;
};

/** Maung Pho Thar — Connect Four 3D kid above/behind the board. */
export const PhoThar3D: React.FC<{ mood: PhoTharMood3D; className?: string; label?: string }> = ({
  mood, className, label = 'Maung Pho Thar 3D',
}) => {
  const stateRef = React.useRef<any>({ mood, since: 0 });
  React.useEffect(() => {
    if (stateRef.current.mood !== mood) {
      stateRef.current = { mood, since: performance.now() };
    }
  }, [mood]);
  const build = React.useCallback((): StageHandle => {
    const scene = new THREE.Scene();
    setupLighting(scene);
    const { group: ground, env } = characterGround(1.0);
    scene.add(ground);
    const kid = buildKid(PHO_THAR);
    kid.group.position.set(0, 0.01, 0.1);
    scene.add(kid.group);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(-0.5, 1.78, 5.0);
    camera.lookAt(0, 1.12, 0);
    const map: Record<PhoTharMood3D, KidAnimMood> = {
      idle: 'idle', thinking: 'thinking', dropping: 'placing',
      happy: 'win', crying: 'lose',
    };
    return {
      scene, camera,
      update: (t, dt) => {
        const s = stateRef.current;
        const moodTime = s.since ? (performance.now() - s.since) / 1000 : 9;
        animateKid(kid, t, dt, map[s.mood as PhoTharMood3D] || 'idle', moodTime);
        animateEnvironment(env, t);
        const asp = camera.aspect || 1;
        camera.position.z = asp >= 0.8 ? 5.4 : Math.min(10.5, 5.4 * (0.8 / Math.max(asp, 0.3)));
        camera.position.x = -0.25 + Math.sin(t * 0.3) * 0.1;
        camera.lookAt(0, 1.05, 0);
      },
    };
  }, []);
  return <StageCanvas className={className} label={label} build={build}
    stateRef={stateRef} fallbackLabel="ဖိုးသား" />;
};

/** Two 3D kids playing rock-paper-scissors, facing each other. */
export const RpsKids3D: React.FC<{
  phase: 'idle' | 'pumping' | 'reveal';
  p1Choice?: RpsChoice3D | null;
  p2Choice?: RpsChoice3D | null;
  winner?: 'p1' | 'p2' | 'draw' | null;
  className?: string;
  label?: string;
}> = ({ phase, p1Choice, p2Choice, winner, className, label = '3D kids playing rock paper scissors' }) => {
  const stateRef = React.useRef<any>({ phase, p1Choice, p2Choice, winner, since: 0 });
  React.useEffect(() => {
    const prev = stateRef.current;
    const changed = prev.phase !== phase || prev.p1Choice !== p1Choice
      || prev.p2Choice !== p2Choice || prev.winner !== winner;
    stateRef.current = {
      phase, p1Choice, p2Choice, winner,
      since: changed ? performance.now() : prev.since,
    };
  }, [phase, p1Choice, p2Choice, winner]);

  const build = React.useCallback((): StageHandle => {
    const scene = new THREE.Scene();
    setupLighting(scene);
    const env = buildEnvironment({ radius: 7.5, pagodaScale: 0.8 });
    env.group.position.z = -1.2;
    scene.add(env.group);

    const kidA = buildKid(RPS_PLAYER_KID);
    kidA.group.position.set(-1.12, 0.02, 0.25);
    kidA.group.rotation.y = 0.62; kidA.group.userData.baseRotY = 0.62; kidA.group.userData.baseY = 0.02;
    scene.add(kidA.group);
    const kidB = buildKid(RPS_RIVAL_KID);
    kidB.group.position.set(1.12, 0.02, 0.25);
    kidB.group.rotation.y = -0.62; kidB.group.userData.baseRotY = -0.62; kidB.group.userData.baseY = 0.02;
    scene.add(kidB.group);

    // clash ring + spark burst at center
    const ring = torus(0.3, 0.028, emissiveMat(0xffd166, 0xffb703, 1.6), 0, 1.28, 0.62);
    ring.visible = false;
    scene.add(ring);
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos: number[] = [];
    const sparkDir: Array<[number, number, number]> = [];
    for (let i = 0; i < 46; i++) {
      sparkPos.push(0, 1.28, 0.62);
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 1.4 - 0.25;
      sparkDir.push([Math.cos(a) * (0.7 + Math.random()), up, Math.sin(a) * 0.45]);
    }
    sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(sparkPos, 3));
    const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
      color: 0xffd166, size: 0.11, map: glowTex(), transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(sparks);

    const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 60);
    camera.position.set(0, 1.82, 5.15);
    camera.lookAt(0, 1.0, 0);

    let handKey = '';
    const setHands = (c1: RpsChoice3D | 'fist', c2: RpsChoice3D | 'fist') => {
      const key = `${c1}|${c2}`;
      if (key === handKey) return;
      handKey = key;
      const swap = (kid: KidRig, choice: RpsChoice3D | 'fist') => {
        kid.handAnchorR.clear();
        const hand = buildHand(choice, kid.skin);
        hand.scale.setScalar(choice === 'fist' ? 1.05 : 1.3);
        hand.rotation.set(-0.35, 0, 0);
        kid.handAnchorR.add(hand);
      };
      swap(kidA, c1);
      swap(kidB, c2);
    };
    setHands('fist', 'fist');

    const poseKid = (
      kid: KidRig, t: number, dt: number,
      mode: 'idle' | 'pumping' | 'win' | 'lose' | 'draw', phaseTime: number,
    ) => {
      if (mode === 'pumping') {
        // countdown fist pumps toward the center
        const pump = Math.sin(t * 13.5);
        animateKid(kid, t, dt, 'idle', 9);
        kid.armR.rotation.x = damp(kid.armR.rotation.x, -1.5 + pump * 0.42, 22, dt);
        kid.armR.rotation.z = damp(kid.armR.rotation.z, 0.08, 14, dt);
        kid.foreR.rotation.x = damp(kid.foreR.rotation.x, -0.55 - Math.abs(pump) * 0.5, 22, dt);
        kid.group.position.y = Math.abs(Math.sin(t * 6.75)) * 0.09;
        kid.head.rotation.x = damp(kid.head.rotation.x, 0.12 + pump * 0.05, 14, dt);
        kid.mouthSmile.visible = false;
        kid.mouthExtras[0].forEach((m) => { m.visible = false; });
        kid.mouthOpen.visible = true;
        kid.mouthExtras[2].forEach((m) => { m.visible = true; });
      } else if (mode === 'win' || mode === 'lose' || mode === 'draw') {
        animateKid(kid, t, dt, mode, phaseTime);
        if (mode === 'win') {
          // keep the revealed hand thrust forward while celebrating with free arm
          kid.armR.rotation.x = damp(kid.armR.rotation.x, -1.65, 10, dt);
          kid.foreR.rotation.x = damp(kid.foreR.rotation.x, -0.15, 10, dt);
        }
      } else {
        animateKid(kid, t, dt, 'idle', 9);
        // ready stance: fist half-raised toward rival
        kid.armR.rotation.x = damp(kid.armR.rotation.x, -0.95 + Math.sin(t * 2.4) * 0.1, 8, dt);
        kid.foreR.rotation.x = damp(kid.foreR.rotation.x, -0.75, 8, dt);
      }
    };

    return {
      scene, camera,
      update: (t, dt) => {
        const s = stateRef.current;
        const phaseTime = s.since ? (performance.now() - s.since) / 1000 : 9;
        if (s.phase === 'reveal' && s.p1Choice && s.p2Choice) {
          setHands(s.p1Choice, s.p2Choice);
          const modeA = s.winner === 'p1' ? 'win' : s.winner === 'p2' ? 'lose' : 'draw';
          const modeB = s.winner === 'p2' ? 'win' : s.winner === 'p1' ? 'lose' : 'draw';
          poseKid(kidA, t, dt, modeA as any, phaseTime);
          poseKid(kidB, t + 0.7, dt, modeB as any, phaseTime);
          // clash FX for the first ~0.9s of reveal
          const fx = Math.min(1, phaseTime / 0.9);
          ring.visible = fx < 1;
          if (fx < 1) {
            const sc = 0.4 + fx * 2.6;
            ring.scale.set(sc, sc, sc);
            (ring.material as THREE.MeshStandardMaterial).opacity = 1 - fx;
            (ring.material as THREE.MeshStandardMaterial).transparent = true;
            const pos = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
            for (let i = 0; i < sparkDir.length; i++) {
              const [dx, dy, dz] = sparkDir[i];
              pos.setXYZ(i, dx * fx * 1.15, 1.28 + dy * fx - fx * fx * 0.55, 0.62 + dz * fx);
            }
            pos.needsUpdate = true;
            (sparks.material as THREE.PointsMaterial).opacity = 1 - fx;
          } else {
            (sparks.material as THREE.PointsMaterial).opacity = 0;
          }
        } else if (s.phase === 'pumping') {
          setHands('fist', 'fist');
          poseKid(kidA, t, dt, 'pumping', phaseTime);
          poseKid(kidB, t, dt, 'pumping', phaseTime);
          ring.visible = false;
          (sparks.material as THREE.PointsMaterial).opacity = 0;
        } else {
          setHands('fist', 'fist');
          poseKid(kidA, t, dt, 'idle', phaseTime);
          poseKid(kidB, t + 1.3, dt, 'idle', phaseTime);
          ring.visible = false;
          (sparks.material as THREE.PointsMaterial).opacity = 0;
        }
        animateEnvironment(env, t);
        camera.position.x = Math.sin(t * 0.28) * 0.22;
        camera.position.y = 1.95 + Math.sin(t * 0.4) * 0.07;
        camera.lookAt(0, 1.05, 0);
      },
    };
  }, []);
  return <StageCanvas className={className} label={label} build={build}
    stateRef={stateRef} fallbackLabel="VS" />;
};

/** Wise Owl on a branch in a full 3D village-night environment. */
export const OwlScene3D: React.FC<{ mood: OwlMood3D; className?: string; label?: string }> = ({
  mood, className, label = 'Wise Owl 3D',
}) => {
  const stateRef = React.useRef<any>({ mood });
  React.useEffect(() => { stateRef.current = { mood }; }, [mood]);
  const build = React.useCallback((): StageHandle => {
    const scene = new THREE.Scene();
    setupLighting(scene);
    const env = buildEnvironment({ radius: 8, pagodaScale: 0.95, withRiver: true });
    env.group.position.z = -1.4;
    scene.add(env.group);

    // Great tree with the owl's branch: gnarled trunk, layered foliage
    const tree = new THREE.Group();
    const bark = woodMat(0x5d3f1e);
    const trunk = cyl(0.24, 0.44, 3.4, bark, -2.15, 1.7, -0.7);
    trunk.rotation.z = 0.07;
    tree.add(trunk);
    for (let i = 0; i < 6; i++) { // root flare
      const a = (i / 6) * Math.PI * 2;
      tree.add(tubeBetween(v3(-2.15, 0.4, -0.7),
        v3(-2.15 + Math.cos(a) * 0.62, 0.02, -0.7 + Math.sin(a) * 0.62), 0.09, bark));
    }
    const branch = cyl(0.09, 0.16, 3.1, bark, -0.55, 2.02, -0.35);
    branch.rotation.z = Math.PI / 2 - 0.1;
    branch.rotation.y = 0.18;
    tree.add(branch);
    const branch2 = cyl(0.05, 0.09, 1.5, bark, 0.95, 2.3, -0.55);
    branch2.rotation.z = Math.PI / 2 - 0.55;
    tree.add(branch2);
    tree.add(tubeBetween(v3(-2.0, 2.9, -0.7), v3(-1.1, 3.8, -0.65), 0.09, bark));
    tree.add(tubeBetween(v3(-2.25, 3.1, -0.72), v3(-3.0, 3.9, -0.6), 0.08, bark));
    // moss patches on the branch
    [-1.2, -0.2, 0.75].forEach((x) => {
      tree.add(sph(0.14, leafMat(0x2e7d46), x, 2.13 - x * 0.03, -0.32, 1.5, 0.35, 0.9));
    });
    const leafA = leafMat(0x1d5c33);
    const leafB = leafMat(0x2a7a44);
    [[-2.3, 3.9, -0.8, 1.05], [-1.35, 4.25, -0.6, 0.85], [-3.1, 3.45, -0.5, 0.8],
     [1.9, 3.2, -0.9, 0.5], [-1.1, 4.6, -1.0, 0.65], [-2.75, 4.35, -0.95, 0.7],
     [-1.75, 3.55, -0.35, 0.62], [1.45, 2.85, -0.7, 0.38]].forEach(([x, y, z, r], i) => {
      const cluster = sph(r, i % 2 ? leafB : leafA, x, y, z, 1, 0.82, 1);
      cluster.rotation.y = i * 0.9;
      tree.add(cluster);
    });
    // hanging lantern from branch tip
    const hangLantern = buildLantern(0.95);
    hangLantern.position.set(1.62, 1.72, -0.28);
    hangLantern.userData.phase = 0.4;
    tree.add(hangLantern);
    env.lanterns.push(hangLantern);
    const string = cyl(0.012, 0.012, 0.55, mat(0x2b1b0c, 0.9), 1.62, 2.2, -0.28);
    tree.add(string);
    scene.add(tree);

    const owl = buildOwl();
    owl.group.position.set(0.32, 2.06, -0.2);
    owl.group.scale.setScalar(1.08);
    scene.add(owl.group);

    const camera = new THREE.PerspectiveCamera(38, 1.7, 0.1, 70);
    camera.position.set(0.3, 2.95, 6.1);
    camera.lookAt(0, 2.38, -0.3);
    return {
      scene, camera,
      update: (t, dt) => {
        animateOwl(owl, t, dt, stateRef.current.mood as OwlMood3D);
        animateEnvironment(env, t);
        camera.position.x = 0.3 + Math.sin(t * 0.24) * 0.24;
        camera.position.y = 2.95 + Math.sin(t * 0.34) * 0.08;
        camera.lookAt(0, 2.38, -0.3);
      },
    };
  }, []);
  return <StageCanvas className={className} label={label} build={build}
    stateRef={stateRef} fallbackLabel="ဇီးကွက်" />;
};

/* ============================================================================
   GAME HALL 3D — one real-time village-night hall: golden pagoda centre-back,
   thatch huts, lantern strings, fireflies, 4 gold podium spots with the cast
   idling/waving. HTML overlay (nameplates/PLAY/nav) sits on top in LobbyView.
============================================================================ */
export const Hall3D: React.FC<{ className?: string; label?: string }> = ({
  className, label = 'MyanRena 3D game hall',
}) => {
  const stateRef = React.useRef<any>({ hall: true });
  const build = React.useCallback((): StageHandle => {
    const scene = new THREE.Scene();
    scene.background = null; // CSS gradient sky shows through
    setupLighting(scene);
    scene.fog = new THREE.Fog(0x16294d, 20, 46); // pagoda must not fog out
    scene.add(new THREE.AmbientLight(0xffe0b8, 0.85));
    const pagodaGlow = new THREE.PointLight(0xffb84d, 160, 30, 1.7);
    pagodaGlow.position.set(0, 4.5, -5.5);
    scene.add(pagodaGlow);
    const frontGlow = new THREE.PointLight(0xffd9a0, 70, 20, 1.7);
    frontGlow.position.set(0, 3.5, 5.5);
    scene.add(frontGlow);
    const pagodaSpot = new THREE.SpotLight(0xffc46b, 175, 40, 0.55, 0.65, 1.5);
    pagodaSpot.position.set(0, 6.5, 2.5);
    pagodaSpot.target.position.set(0, 2.6, -10.5);
    scene.add(pagodaSpot, pagodaSpot.target);
    // custom hall ground + sky (no clutter env)
    const ground = mesh(new THREE.CircleGeometry(26, 56),
      cached('hallGround', () => new THREE.MeshStandardMaterial({
        color: 0x274c30, map: groundTex(), bumpMap: groundTex(), bumpScale: 0.5,
        roughness: 0.98, envMapIntensity: 0.25,
      })), 0, -0.02, -2);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    scene.add(ground);
    const plaza = mesh(new THREE.CircleGeometry(4.15, 48),
      cached('hallPlaza', () => new THREE.MeshStandardMaterial({
        color: 0x8a6c3e, map: groundTex(), roughness: 0.95, transparent: true, opacity: 0.5,
      })), 0, 0.0, 0.2);
    plaza.rotation.x = -Math.PI / 2;
    plaza.castShadow = false;
    scene.add(plaza);
    // stars + moon + fireflies
    const starPos = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 36;
      starPos[i * 3 + 1] = 4.5 + Math.random() * 9;
      starPos[i * 3 + 2] = -13 - Math.random() * 6;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xffe9b8, size: 0.09, map: glowTex(), transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    const moon = sph(0.8, emissiveMat(0xfff3d6, 0xfde9b8, 1.25), 3.9, 8.6, -14);
    moon.castShadow = false;
    scene.add(moon);
    const ffPos = new Float32Array(70 * 3);
    for (let i = 0; i < 70; i++) {
      ffPos[i * 3] = (Math.random() - 0.5) * 11;
      ffPos[i * 3 + 1] = 0.4 + Math.random() * 3.2;
      ffPos[i * 3 + 2] = -4 + Math.random() * 7;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({
      color: 0xffd98a, size: 0.16, map: glowTex(), transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(fireflies);
    // hero pagoda centre-back (target sheet)
    const pagoda = buildPagoda(2.25);
    pagoda.position.set(0, 0, -9.2);
    scene.add(pagoda);
    const pagodaHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex(), color: 0xffb84d, transparent: true, opacity: 0.2,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    pagodaHalo.scale.set(11, 9, 1);
    pagodaHalo.position.set(0, 3.4, -10.2);
    scene.add(pagodaHalo);
    const hutL = buildHut(0xb07f47, 0x8a4a22);
    hutL.position.set(-3.55, 0, -3.5); hutL.rotation.y = 0.45; hutL.scale.setScalar(1.55);
    scene.add(hutL);
    const hutR = buildHut(0xba8a4f, 0x7c4218);
    hutR.position.set(3.55, 0, -3.5); hutR.rotation.y = -0.45; hutR.scale.setScalar(1.55);
    scene.add(hutR);
    [[-3.6, -6.4, 1.5], [3.6, -6.4, 1.5], [-4.9, -1.2, 1.15], [4.9, -1.2, 1.15], [-2.6, -7.6, 1.1], [2.6, -7.6, 1.1]].forEach(([x, z, sc]) => {
      const tree = buildTree(sc);
      tree.position.set(x, 0, z);
      scene.add(tree);
    });
    // stone path centre
    for (let i = 0; i < 7; i++) {
      const stone = cyl(0.62 - i * 0.03, 0.68 - i * 0.03, 0.07, stoneMat(0xb59a6e),
        (i % 2 ? 0.22 : -0.22), 0.035, 2.6 - i * 0.95, 9);
      stone.scale.z = 0.75;
      scene.add(stone);
    }
    // lantern strings (catenary) across the hall
    const hallLanterns: THREE.Group[] = [];
    const stringRow = (y: number, z: number, sag: number, n: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        pts.push(v3(-5.2 + u * 10.4, y - Math.sin(u * Math.PI) * sag, z));
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xc9973f, transparent: true, opacity: 0.7 }),
      );
      scene.add(line);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const lantern = buildLantern(1.05);
        lantern.position.set(-5.2 + u * 10.4, y - Math.sin(u * Math.PI) * sag - 0.32, z);
        lantern.userData.phase = i * 0.9 + z;
        scene.add(lantern);
        hallLanterns.push(lantern);
      }
    };
    stringRow(5.0, -2.4, 0.7, 7);
    stringRow(5.9, -5.4, 0.85, 8);

    // podium spot with gold rings + spotlight cone + sparkles
    const sparkles: THREE.Points[] = [];
    const makePodium = (x: number, z: number, r: number, lift = 0) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const base = cyl(r, r * 1.18, 0.3 + lift, stoneMat(0x9a7440), 0, (0.3 + lift) / 2, 0, 44);
      g.add(base);
      const topDisc = cyl(r * 0.92, r * 0.98, 0.1, GOLD(), 0, 0.34 + lift, 0, 44);
      g.add(topDisc);
      const ring = torus(r * 1.02, 0.045, GOLD_LIGHT(), 0, 0.4 + lift, 0);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      const ring2 = torus(r * 0.78, 0.025, GOLD_LIGHT(), 0, 0.4 + lift, 0);
      ring2.rotation.x = Math.PI / 2;
      g.add(ring2);
      const coneGlow = mesh(
        new THREE.ConeGeometry(r * 1.25, 3.4, 36, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffd98a, transparent: true, opacity: 0.05,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }), 0, 2.05 + lift, 0,
      );
      coneGlow.castShadow = false;
      g.add(coneGlow);
      const n = 26;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const rr = r * (0.5 + Math.random() * 0.7);
        pos[i * 3] = Math.cos(a) * rr;
        pos[i * 3 + 1] = lift + Math.random() * 2.4;
        pos[i * 3 + 2] = Math.sin(a) * rr;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xffe9a8, size: 0.09, map: glowTex(), transparent: true, opacity: 0.85,
        depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      g.add(pts);
      sparkles.push(pts);
      scene.add(g);
      return g;
    };

    // 2x2 spots: back C4 boy / TTT girl, front RPS kids / Owl
    const spots = [
      { x: -1.38, z: -2.05, r: 0.88 },
      { x: 1.38, z: -2.05, r: 0.88 },
      { x: -1.42, z: 2.0, r: 0.98 },
      { x: 1.42, z: 2.0, r: 0.98 },
    ];
    spots.forEach((sp, i) => makePodium(sp.x, sp.z, sp.r, i < 2 ? 1.9 : 0));

    const pho = buildKid(PHO_THAR);
    pho.group.position.set(spots[0].x, 2.3, spots[0].z);
    pho.group.scale.setScalar(1.06);
    pho.group.userData.baseY = 2.3; pho.group.userData.baseRotY = pho.group.rotation.y;
    scene.add(pho.group);
    const pu = buildKid(MA_PU_TU);
    pu.group.position.set(spots[1].x, 2.3, spots[1].z);
    pu.group.scale.setScalar(1.06);
    pu.group.userData.baseY = 2.3; pu.group.userData.baseRotY = pu.group.rotation.y;
    scene.add(pu.group);
    const rpsA = buildKid(RPS_PLAYER_KID);
    rpsA.group.position.set(spots[2].x - 0.52, 0.4, spots[2].z);
    rpsA.group.scale.setScalar(0.88);
    rpsA.group.rotation.y = 0.35;
    rpsA.group.userData.baseY = 0.4; rpsA.group.userData.baseRotY = 0.35;
    scene.add(rpsA.group);
    const rpsB = buildKid(RPS_RIVAL_KID);
    rpsB.group.position.set(spots[2].x + 0.52, 0.4, spots[2].z);
    rpsB.group.scale.setScalar(0.88);
    rpsB.group.rotation.y = -0.35;
    rpsB.group.userData.baseY = 0.4; rpsB.group.userData.baseRotY = -0.35;
    scene.add(rpsB.group);
    const owl = buildOwl();
    owl.group.position.set(spots[3].x, 0.4, spots[3].z);
    owl.group.scale.setScalar(1.12);
    scene.add(owl.group);

    const camera = new THREE.PerspectiveCamera(48, 0.5, 0.1, 80);
    camera.position.set(0, 5.0, 12.4);
    camera.lookAt(0, 1.85, -1.1);

    const wave = (kid: KidRig, t: number, dt: number, phase: number) => {
      animateKid(kid, t + phase, dt, 'idle', 9);
      // friendly wave with right arm in bursts
      const burst = Math.max(0, Math.sin(t * 0.55 + phase * 2.1));
      if (burst > 0.55) {
        kid.armR.rotation.z = damp(kid.armR.rotation.z, 2.55, 8, dt);
        kid.foreR.rotation.z = Math.sin(t * 9 + phase) * 0.45;
        kid.foreR.rotation.x = damp(kid.foreR.rotation.x, -0.2, 8, dt);
      }
    };
    return {
      scene, camera,
      update: (t, dt) => {
        fireflies.position.y = Math.sin(t * 0.7) * 0.16;
        fireflies.rotation.y = Math.sin(t * 0.12) * 0.05;
        hallLanterns.forEach((l) => {
          l.rotation.z = Math.sin(t * 1.1 + (l.userData.phase as number)) * 0.07;
        });
        sparkles.forEach((pts, i) => {
          pts.rotation.y = t * (0.25 + i * 0.05);
          pts.position.y = Math.sin(t * 1.4 + i * 1.7) * 0.12;
        });
        wave(pho, t, dt, 0);
        wave(pu, t, dt, 1.6);
        animateKid(rpsA, t + 0.8, dt, 'idle', 9);
        rpsA.armR.rotation.x = damp(rpsA.armR.rotation.x, -1.15 + Math.sin(t * 3.2) * 0.25, 10, dt);
        rpsA.foreR.rotation.x = damp(rpsA.foreR.rotation.x, -0.5, 10, dt);
        animateKid(rpsB, t + 2.2, dt, 'idle', 9);
        rpsB.armL.rotation.x = damp(rpsB.armL.rotation.x, -1.15 + Math.cos(t * 3.2) * 0.25, 10, dt);
        rpsB.foreL.rotation.x = damp(rpsB.foreL.rotation.x, -0.5, 10, dt);
        animateOwl(owl, t, dt, 'asking');
        const asp = camera.aspect || 0.5;
        const camZ = asp > 1 ? 8.8 : asp > 0.62 ? 11.2 : 12.4;
        const camY = asp > 1 ? 4.0 : 5.0;
        const lookY = asp > 1 ? 1.75 : 1.85;
        camera.position.x = Math.sin(t * 0.22) * 0.35;
        camera.position.y = camY + Math.sin(t * 0.3) * 0.12;
        camera.position.z = camZ;
        camera.lookAt(0, lookY, -1.1);
      },
    };
  }, []);
  return <StageCanvas className={className} label={label} build={build}
    stateRef={stateRef} fallbackLabel="ဂိမ်းခန်းမ" />;
};
