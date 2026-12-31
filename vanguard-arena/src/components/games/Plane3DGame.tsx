import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/* မြန်မာလေယာဉ် Evolution — true 3D (Three.js) plane evolution, ?plane3d=1 preview.
   Hangar TAP TO FLY -> slingshot drag aim/power -> camera-follow flight, joystick pitch/roll,
   coins/stars/rings, ENDLESS cycling zones (village/river/mountain/sea/sunset/night), ghost race
   (own best + bot/daily ghosts, shareable challenge link), upgrades, evolution, retention. No ads/pay.
   No religious buildings anywhere (Yan direction) - houses/trees/bridges/lighthouses/windmills only. */

type Phase = 'hangar' | 'aim' | 'fly' | 'report';
type Save = { coins: number; sling: number; plane: number; income: number; best: number; flights: number;
  lastDay: string; streak: number; lastSeen: number; missions: Record<string, number>; claimed: string[];
  chest: number; ach: string[]; totalCoins: number; totalRings: number;
  challenge: number; board: { d: number; date: string }[]; chapter: number; parcels: number; letters: number };
const DEF: Save = { coins: 350, sling: 1, plane: 1, income: 1, best: 0, flights: 0, lastDay: '', streak: 0,
  lastSeen: Date.now(), missions: {}, claimed: [], chest: 0, ach: [], totalCoins: 0, totalRings: 0, challenge: 0, board: [], chapter: 0, parcels: 0, letters: 0 };
const _nn = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const _arr = (v: unknown) => Array.isArray(v) ? v.map(String).slice(0, 64) : [];
function normalizeSave(raw: unknown): Save {
  const r = (raw && typeof raw === 'object') ? raw as Record<string, any> : {};
  const missions: Record<string, number> = {};
  if (r.missions && typeof r.missions === 'object') for (const k of Object.keys(r.missions).slice(0, 16)) missions[k] = _nn(r.missions[k], 0, 1e6, 0);
  return { coins: _nn(r.coins, 0, 1e9, DEF.coins), sling: _nn(r.sling, 1, MAXLV, 1), plane: _nn(r.plane, 1, MAXLV, 1),
    income: _nn(r.income, 1, MAXLV, 1), best: _nn(r.best, 0, 1e7, 0), flights: _nn(r.flights, 0, 1e7, 0),
    lastDay: typeof r.lastDay === 'string' ? r.lastDay : '', streak: _nn(r.streak, 0, 3650, 0),
    lastSeen: _nn(r.lastSeen, 0, Date.now() + 86400000, Date.now()), missions,
    claimed: _arr(r.claimed), chest: _nn(r.chest, 0, 1e6, 0), ach: _arr(r.ach),
    totalCoins: _nn(r.totalCoins, 0, 1e10, 0), totalRings: _nn(r.totalRings, 0, 1e7, 0),
    challenge: _nn(r.challenge, 0, 1e6, 0),
    board: Array.isArray(r.board) ? r.board.filter((b: any) => b && Number.isFinite(+b.d)).map((b: any) => ({ d: _nn(b.d, 0, 1e7, 0), date: String(b.date || '') })).slice(0, 10) : [],
    chapter: _nn(r.chapter, 0, 99, 0), parcels: _nn(r.parcels, 0, 1e6, 0), letters: _nn(r.letters, 0, 1e6, 0) };
}
const load = (): Save => { try { return normalizeSave(JSON.parse(localStorage.getItem('plane3d-save') || '{}')); } catch { return { ...DEF }; } };
const STAGES = [
  { name: 'စက္ကူလေယာဉ်', body: 0xf5f0e0, wing: 0xe8e0c8, accent: 0xd94f4f, scale: 0.8, prop: false },
  { name: 'ဝါးလေယာဉ်', body: 0xc9a86a, wing: 0xa8c686, accent: 0x6b8e4e, scale: 0.92, prop: true },
  { name: 'သစ်သားလေယာဉ်', body: 0x9a6b42, wing: 0xb98a5a, accent: 0x7a4a2a, scale: 1.05, prop: true },
  { name: 'သံလေယာဉ်', body: 0xb8c4cc, wing: 0x8fa8b8, accent: 0xd94f4f, scale: 1.18, prop: true },
  { name: 'ရွှေလေယာဉ်', body: 0xf2c14e, wing: 0xffd97a, accent: 0xb8860b, scale: 1.32, prop: true },
  { name: 'ကျောက်စိမ်းလေယာဉ်', body: 0x2fae72, wing: 0x7fe0b0, accent: 0xf2c14e, scale: 1.4, prop: true },
  { name: 'ပတ္တမြားလေယာဉ်', body: 0xc22e4a, wing: 0xf2788f, accent: 0xffd94e, scale: 1.48, prop: true },
  { name: 'စိန်လေယာဉ်', body: 0xeaf6ff, wing: 0xbfe6ff, accent: 0x7ec8e3, scale: 1.56, prop: true },
  { name: 'ကြယ်လေယာဉ်', body: 0x3a3f8f, wing: 0x8f9bf2, accent: 0xffe066, scale: 1.64, prop: true },
  { name: 'ဒဏ္ဍာရီလေယာဉ်', body: 0x8a2be2, wing: 0xffd94e, accent: 0xff6ec7, scale: 1.74, prop: true },
];
const MAXLV = 20;
const stageOf = (lv: number) => Math.min(STAGES.length - 1, Math.floor((lv - 1) / 2));
const cost = (lv: number, base: number) => Math.round(base * Math.pow(1.55, lv - 1));
const MISSIONS = [
  { id: 'fly3', label: '၃ ကြိမ် ပျံပါ', goal: 3, reward: 150 },
  { id: 'coin20', label: 'ဒင်္ဂါး ၂၀ ကောက်ပါ', goal: 20, reward: 200 },
  { id: 'ring2', label: 'ကွင်း ၂ ကွင်း ဖြတ်ပါ', goal: 2, reward: 250 },
];
const ACH = [
  { id: 'd250', label: '၂၅၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 250 },
  { id: 'd600', label: '၆၀၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 600 },
  { id: 'd1200', label: '၁၂၀၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 1200 },
  { id: 'd3000', label: '၃၀၀၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 3000 },
  { id: 'd6000', label: '၆၀၀၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 6000 },
  { id: 'c500', label: 'ဒင်္ဂါး ၅၀၀ စုနိုင်ပြီ', test: (s: Save) => s.totalCoins >= 500 },
  { id: 'r10', label: 'ကွင်း ၁၀ ကွင်း ဖြတ်နိုင်ပြီ', test: (s: Save) => s.totalRings >= 10 },
  { id: 'evo', label: 'လေယာဉ် evolution တက်ပြီ', test: (s: Save) => s.plane >= 3 },
];
const today = () => new Date().toDateString();
/* Endless zones: 700m each, cycle forever with lap counter - the flight never 'ends'. */
const ZONE_LEN = 1500;
const ZONES = [
  { name: 'ရွာ', icon: '🏡', fog: 0xbfe3f5, skyTop: [0.25,0.62,0.95], skyHor: [0.92,0.97,1.0], sun: 2.3, sunCol: 0xfff1d6, ground: 0xffffff, riverX: 95, riverW: 1, night: 0 },
  { name: 'မြစ်ကမ်း', icon: '🌊', fog: 0xc4ecf7, skyTop: [0.2,0.6,0.94], skyHor: [0.9,0.98,1.0], sun: 2.4, sunCol: 0xfff6dd, ground: 0xf2fff2, riverX: 34, riverW: 1.7, night: 0 },
  { name: 'တောင်တန်း', icon: '⛰️', fog: 0xd6e8dd, skyTop: [0.35,0.62,0.9], skyHor: [0.94,0.97,0.94], sun: 2.1, sunCol: 0xfff1d6, ground: 0xdfeedd, riverX: 110, riverW: 0.8, night: 0 },
  { name: 'ပင်လယ်ကမ်း', icon: '🏖️', fog: 0xc9f2f2, skyTop: [0.15,0.65,0.92], skyHor: [0.92,0.99,0.97], sun: 2.5, sunCol: 0xffffff, ground: 0xfff6da, riverX: 26, riverW: 2.6, night: 0 },
  { name: 'နေဝင်ချိန်', icon: '🌇', fog: 0xf7c9a0, skyTop: [0.45,0.4,0.85], skyHor: [1.0,0.62,0.35], sun: 1.7, sunCol: 0xffb066, ground: 0xffe2c4, riverX: 60, riverW: 1.4, night: 0 },
  { name: 'ကြယ်ည', icon: '🌙', fog: 0x1c2a52, skyTop: [0.03,0.05,0.22], skyHor: [0.16,0.2,0.45], sun: 0.55, sunCol: 0xbcd2ff, ground: 0x8fa3c8, riverX: 70, riverW: 1.2, night: 1 },
];
const zoneAt = (dist: number) => { const i = Math.floor(dist / ZONE_LEN);
  return { idx: i % ZONES.length, lap: Math.floor(i / ZONES.length) + 1, zone: ZONES[i % ZONES.length],
    nextAt: (i + 1) * ZONE_LEN, next: ZONES[(i + 1) % ZONES.length] }; };
/* Endless distance milestones: 250,500,750,1000,1500,2000,3000,4000,... always a next target. */
const MILES = [250,500,750,1000,1500,2000,2500,3000,4000,5000,6500,8000,10000,13000,17000,22000,30000];
const nextMile = (dist: number) => MILES.find(m => m > dist) ?? Math.ceil((dist + 5000) / 5000) * 5000;
const CHALLENGES = [
  { label: 'တစ်ကြိမ်တည်း ၆၀၀m ပျံပါ', reward: 300, test: (r: any) => r.dist >= 600 },
  { label: 'ကွင်း ၃ ကွင်း တစ်ကြိမ်တည်း ဖြတ်ပါ', reward: 350, test: (r: any) => r.rings >= 3 },
  { label: 'Perfect Launch လုပ်ပါ', reward: 300, test: (r: any) => r.perfect },
  { label: 'တစ်ကြိမ်တည်း ၁၂၀၀m ပျံပါ', reward: 600, test: (r: any) => r.dist >= 1200 },
  { label: 'Combo x4 ရအောင် လုပ်ပါ', reward: 700, test: (r: any) => r.combo >= 4 },
  { label: 'တစ်ကြိမ်တည်း ဒင်္ဂါး ၂၀၀ ကောက်ပါ', reward: 800, test: (r: any) => r.got >= 200 },
  { label: 'တစ်ကြိမ်တည်း ၂၅၀၀m ပျံပါ', reward: 1200, test: (r: any) => r.dist >= 2500 },
  { label: 'တစ်ကြိမ်တည်း ၅၀၀၀m ပျံပါ', reward: 2500, test: (r: any) => r.dist >= 5000 },
];
const challengeOf = (n: number) => CHALLENGES[n % CHALLENGES.length];
/* ---- Story: Myanmar Sky Post (no religious content) ---- */
const CHAPTERS = [
  { title:'အခန်း ၁ · ပထမစာအိတ်', place:'ရွာကလေး', need:2, dist:500, reward:400,
    who:'မစန္ဒာ (စက်ပြင်)', line:'မောင်လင်း၊ ဒီစာအိတ်တွေကို မြစ်ကမ်းရွာဆီ ပို့ပေးပါ။ လေယာဉ်ဆီ အကန့်အသတ်ရှိတယ် — ကွင်းဖြတ်ရင် စွမ်းအင် ပြန်ရမယ်။' },
  { title:'အခန်း ၂ · မြစ်ကမ်းစာပို့', place:'မြစ်ကမ်း', need:3, dist:1000, reward:700,
    who:'ဦးဖိုးထောင် (ရွာလူကြီး)', line:'လှေတွေ မထွက်နိုင်လို့ ဆေးထုပ်တွေ လေယာဉ်နဲ့ပဲ ပို့ရတော့မယ်။ မြစ်ပေါ်က တံတားကို မှတ်ထားပါ။' },
  { title:'အခန်း ၃ · တောင်ပေါ်လေ', place:'တောင်တန်း', need:3, dist:1600, reward:1100,
    who:'မစန္ဒာ (စက်ပြင်)', line:'တောင်ပေါ်လေက ကြမ်းတယ်။ လေပူစီးကြောင်းကို သုံးပြီး အမြင့်ယူပါ၊ အရှိန်အရမ်းမတင်ပါနဲ့။' },
  { title:'အခန်း ၄ · ပင်လယ်ကမ်းမီးပြ', place:'ပင်လယ်ကမ်း', need:4, dist:2400, reward:1700,
    who:'ကိုမြင့် (မီးပြတိုက်စောင့်)', line:'ညဘက် လှေတွေ လမ်းမပျောက်အောင် မီးပြတိုက်အတွက် ဓာတ်ခဲထုပ်တွေ လိုနေတယ်။' },
  { title:'အခန်း ၅ · မုန်တိုင်းကြီး', place:'နေဝင်ချိန်', need:4, dist:3200, reward:2600,
    who:'မောင်လင်း (လေယာဉ်မှူး)', line:'မုန်တိုင်းလာနေပြီ။ ဒါပေမယ့် ရွာတွေက စာကို စောင့်နေတယ် — မုန်တိုင်းကို ဖြတ်ပြီး ပို့မယ်!' },
  { title:'အခန်း ၆ · ကြယ်ညကောင်းကင်', place:'ကြယ်ည', need:5, dist:4200, reward:4000,
    who:'မစန္ဒာ (စက်ပြင်)', line:'နောက်ဆုံးခရီး — ကြယ်တွေအောက်မှာ ပျံပြီး မြန်မာ့ကောင်းကင် စာပို့သူ ဒဏ္ဍာရီ ဖြစ်အောင် လုပ်ပါ။' },
];
const chapterOf = (n:number) => CHAPTERS[Math.min(CHAPTERS.length-1, n)];
/* ---- Ghost race ---- */
type GhostPt = [number, number, number, number, number, number, number]; // t,x,y,z,heading,pitch,roll
type Ghost = { name: string; dist: number; stage: number; pts: GhostPt[] };
function normalizeGhost(raw: unknown): Ghost | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, any>;
  if (!Array.isArray(r.pts) || r.pts.length < 2) return null;
  const pts: GhostPt[] = [];
  for (const p of r.pts.slice(0, 4000)) {
    if (!Array.isArray(p) || p.length < 4) continue;
    const q = p.slice(0, 7).map((v: unknown) => Number(v));
    if (!q.every(Number.isFinite)) continue;
    while (q.length < 7) q.push(0);
    pts.push(q as GhostPt);
  }
  if (pts.length < 2) return null;
  return { name: String(r.name || 'Ghost').slice(0, 40), dist: _nn(r.dist, 0, 1e7, 0),
    stage: Math.min(9, Math.max(0, Math.floor(_nn(r.stage, 0, 9, 0)))), pts };
}
const loadGhost = (): Ghost | null => { try { return normalizeGhost(JSON.parse(localStorage.getItem('plane3d-ghost') || 'null')); } catch { return null; } };
function botGhost(name: string, dist: number, seed: number, stage: number): Ghost {
  const pts: GhostPt[] = []; const dur = 14 + dist / 26; const rnd = (i: number) => { const v = Math.sin(seed * 997 + i * 131) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i <= 60; i++) { const f = i / 60;
    const z = -dist * (1 - Math.pow(1 - f, 1.6));
    const y = 1.3 + Math.sin(Math.min(1, f * 1.15) * Math.PI) * (16 + rnd(3) * 18) + Math.sin(f * 22 + seed) * 2.4;
    const x = Math.sin(f * (5 + rnd(5) * 4) + seed) * (6 + rnd(7) * 9);
    pts.push([+(f * dur).toFixed(2), +x.toFixed(1), +Math.max(1.1, y).toFixed(1), +z.toFixed(1),
      +(Math.cos(f * 6 + seed) * 0.18).toFixed(2), +(Math.cos(f * Math.PI) * 0.3).toFixed(2), +(Math.sin(f * 6 + seed) * 0.5).toFixed(2)]); }
  return { name, dist, stage, pts };
}
const BOTS: Ghost[] = [
  botGhost('မောင်မောင်', 620, 3, 1), botGhost('မသီတာ', 1150, 7, 2),
  botGhost('ကိုရဲ', 1900, 11, 3), botGhost('မနှင်းဆီ', 3200, 17, 4), botGhost('ဦးလေယာဉ်', 5200, 23, 6),
];
const dailyGhost = (): Ghost => { const d = new Date(); const seed = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
  return botGhost('နေ့စဉ် Ghost', 800 + (seed % 9) * 220, seed % 97, 2 + (seed % 4)); };
function encodeGhost(gh: Ghost): string {
  const step = Math.max(1, Math.floor(gh.pts.length / 200));
  const pts = gh.pts.filter((_, i) => i % step === 0).map(p => [Math.round(p[0] * 10), Math.round(p[1] * 2), Math.round(p[2] * 2), Math.round(p[3])]);
  return btoa(unescape(encodeURIComponent(JSON.stringify({ n: gh.name, d: gh.dist, s: gh.stage, p: pts }))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeGhost(code: string): Ghost | null { try {
  const j = JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/')))));
  return normalizeGhost({ name: String(j.n || 'သူငယ်ချင်း Ghost').slice(0, 40), dist: +j.d || 0,
    stage: Math.min(9, Math.max(0, Math.floor(+j.s || 0))),
    pts: (Array.isArray(j.p) ? j.p.slice(0, 1000) : []).filter((p: any) => Array.isArray(p) && p.length >= 4)
      .map((p: number[]) => [p[0] / 10, p[1] / 2, p[2] / 2, p[3], 0, 0, 0]) });
} catch { return null; } }

/* ---------- procedural audio ---------- */
let AC: AudioContext | null = null; let muted = localStorage.getItem('plane3d-muted') === '1';
const ac = () => { if (!AC) AC = new (window.AudioContext || (window as any).webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; };
function tone(f: number, d = 0.15, type: OscillatorType = 'sine', g = 0.12, slide = 0) {
  if (muted) return; try { const c = ac(), o = c.createOscillator(), gn = c.createGain();
    o.type = type; o.frequency.value = f; if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), c.currentTime + d);
    gn.gain.setValueAtTime(g, c.currentTime); gn.gain.exponentialRampToValueAtTime(0.001, c.currentTime + d);
    o.connect(gn).connect(c.destination); o.start(); o.stop(c.currentTime + d); } catch { /* noop */ }
}
const sfx = {
  coin: () => { tone(1320, .12, 'sine', .1); setTimeout(() => tone(1760, .18, 'sine', .1), 60); },
  ring: (combo: number) => tone(880 + combo * 110, .3, 'triangle', .16, 440),
  launch: () => tone(220, .5, 'sawtooth', .06, 660),
  crash: () => tone(90, .4, 'square', .14, -50),
  land: () => { tone(523, .2, 'triangle', .12); setTimeout(() => tone(784, .3, 'triangle', .12), 120); },
  buy: () => { tone(784, .15, 'triangle', .12); setTimeout(() => tone(1046, .25, 'triangle', .12), 90); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .35, 'triangle', .14), i * 130)),
  pop: () => tone(660, .08, 'sine', .08, 220),
};

/* ---------- 3D builders ---------- */
const _matCache = new Map<string, THREE.MeshStandardMaterial>();
const M = (c: number, r = 0.75, extra: object = {}) => {
  const key = c + '|' + r + '|' + JSON.stringify(extra);
  let m = _matCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 0.55, ...extra }); _matCache.set(key, m); }
  return m;
};
function disposeObject3D(root: THREE.Object3D) {
  root.traverse(o => { const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose?.();
    const mt = mesh.material as THREE.Material | THREE.Material[] | undefined;
    (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach(x => {
      if ([..._matCache.values()].includes(x as THREE.MeshStandardMaterial)) return; // shared cached material
      (x as THREE.MeshStandardMaterial).map?.dispose?.(); x.dispose?.();
    });
    (o as THREE.InstancedMesh).dispose?.();
  });
}
function shadowed(g: THREE.Group) { g.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }

function buildPlane(stage: number): THREE.Group {
  const s = STAGES[stage], g = new THREE.Group();
  const bodyM = M(s.body, stage >= 3 ? 0.3 : 0.8, stage >= 4 ? { metalness: 0.55, emissive: stage >= 8 ? 0x221133 : 0x000000 } : {});
  const wingM = M(s.wing, 0.7), accM = M(s.accent, 0.55);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.4, 6, 14), bodyM);
  fus.rotation.x = Math.PI / 2; g.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 14), accM);
  nose.rotation.x = -Math.PI / 2; nose.position.z = -1.85; g.add(nose);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    M(0x7ec8e3, 0.15, { metalness: 0.3 }));
  cockpit.position.set(0, 0.3, -0.25); cockpit.scale.set(1, 0.85, 1.7); g.add(cockpit);
  // pilot head + gaung baung
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), M(0xc98a5e, 0.8));
  head.position.set(0, 0.52, 0.05); g.add(head);
  const turban = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.09, 8, 16), M(stage === 4 ? 0xf2c14e : 0xe8e0d0, 0.9));
  turban.rotation.x = Math.PI / 2.4; turban.position.set(0, 0.64, 0.05); g.add(turban);
  const wing = (w: number, d: number, x: number, y: number, z: number, mat = wingM) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.09, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const wl = wing(2.15, 1.05, -1.38, 0.12, -0.35); wl.rotation.z = 0.07;
  const wr = wing(2.15, 1.05, 1.38, 0.12, -0.35); wr.rotation.z = -0.07;
  wing(0.45, 1.05, -2.55, 0.2, -0.35, accM); wing(0.45, 1.05, 2.55, 0.2, -0.35, accM);
  // livery stripes + cabin windows + wing roundels
  for (const z of [-0.55, 0.75]) { const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.055, 8, 22), accM);
    stripe.position.z = z; g.add(stripe); }
  for (const x of [-0.4, 0.4]) for (let i = 0; i < 3; i++) {
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), M(0xbfe6ff, 0.2, { metalness: 0.4 }));
    win.position.set(x, 0.16, -0.15 + i * 0.42); win.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(win); }
  for (const x of [-1.7, 1.7]) { const roundel = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), accM);
    roundel.rotation.x = -Math.PI / 2; roundel.position.set(x, 0.18, -0.35); g.add(roundel);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), M(0xffd94e, 0.5));
    dot.rotation.x = -Math.PI / 2; dot.position.set(x, 0.19, -0.35); g.add(dot); }
  wing(1.5, 0.6, 0, 0.18, 1.55); // tailplane
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.85, 0.65), accM);
  fin.position.set(0, 0.55, 1.55); g.add(fin);
  if (stage >= 2) { // struts + wheels
    for (const x of [-0.85, 0.85]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 8, 16), M(0x2b2b2b, 0.9));
      wheel.position.set(x, -0.72, -0.5); wheel.rotation.y = Math.PI / 2; g.add(wheel);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8), M(0x666666, 0.5));
      leg.position.set(x * 0.8, -0.35, -0.5); leg.rotation.z = x > 0 ? 0.4 : -0.4; g.add(leg);
    }
  }
  if (s.prop) {
    const prop = new THREE.Group(); prop.name = 'prop';
    for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 0.05), M(0x5a3d24, 0.6));
      b.rotation.z = i * Math.PI / 2; prop.add(b); }
    prop.position.z = -2.3; g.add(prop);
  }
  if (stage >= 4) { // prestige trim + gems
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.07, 8, 20), M(0xffe9a0, 0.25, { metalness: 0.8 }));
    ring.position.z = -0.9; g.add(ring);
    for (const x of [-2.85, 2.85]) { const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16),
      M(0xe33, 0.2, { emissive: 0x660000 })); gem.position.set(x > 0 ? 2.55 : -2.55, 0.35, -0.35); g.add(gem); }
  }
  g.scale.setScalar(s.scale);
  return shadowed(g);
}

function buildTree(palm = false): THREE.Group {
  const g = new THREE.Group();
  if (palm) {
    let x = 0; for (let i = 0; i < 5; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.015, 0.19 - i * 0.015, 1.5), M(0x8a7355, 0.95));
      seg.position.set(x, 0.75 + i * 1.35, 0); seg.rotation.z = -0.12; x += 0.18; g.add(seg); }
    for (let i = 0; i < 8; i++) { const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.2, 5), M(i % 2 ? 0x4e9a3d : 0x5cab47, 0.9));
      const a = (i / 8) * Math.PI * 2;
      leaf.position.set(x + Math.cos(a) * 1.3, 7.6, Math.sin(a) * 1.3);
      leaf.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); g.add(leaf); }
    for (let i = 0; i < 4; i++) { const nut = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), M(0x6b4f2a, 0.9));
      nut.position.set(x + Math.cos(i * 1.7) * 0.35, 6.9, Math.sin(i * 1.7) * 0.35); g.add(nut); }
  } else {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 2.6, 8), M(0x7a5a3a, 0.95));
    trunk.position.y = 1.3; g.add(trunk);
    const greens = [0x4e9a3d, 0x5cab47, 0x3f8a34, 0x6cbb52];
    [[0, 3.6, 0, 1.9], [-1.1, 2.9, 0.3, 1.3], [1.1, 3.0, -0.3, 1.35], [0.2, 4.5, 0.2, 1.25]].forEach((p, i) => {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(p[3], 1), M(greens[i % 4], 0.95, { flatShading: true }));
      c.position.set(p[0], p[1], p[2]); g.add(c); });
  }
  return shadowed(g);
}
function buildHouse(variant = 0): THREE.Group {
  const wallCols = [0xc9a06a, 0xd9b078, 0xb98a5a, 0xe0c090, 0xa8c686];
  const roofCols = [0x9a6b35, 0x8a4a32, 0x6b8e4e, 0xa67c44, 0x7a5a8f];
  const g = new THREE.Group();
  for (const [x, z] of [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]]) {
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.8), M(0x7a5a3a, 0.95));
    stilt.position.set(x, 0.9, z); g.add(stilt); }
  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.1, 3), M(wallCols[variant % 5], 0.9));
  walls.position.y = 2.85; g.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.7, 4), M(roofCols[variant % 5], 0.95, { flatShading: true }));
  roof.position.y = 4.75; roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.95); g.add(roof);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.06), M(0xffd98a, 0.4, { emissive: 0x664411 }));
  win.position.set(-0.8, 3, 1.53); g.add(win);
  const win2 = win.clone(); win2.position.x = 0.9; g.add(win2);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.06), M(0x6b4a2a, 0.9));
  door.position.set(0, 2.55, 1.53); g.add(door);
  return shadowed(g);
}
function buildLighthouse(): THREE.Group {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 1.4, 8), M(0x8d99a6, 0.95, { flatShading: true }));
  rock.position.y = 0.7; g.add(rock);
  for (let i = 0; i < 5; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(1.15 - i * 0.09, 1.28 - i * 0.09, 1.7, 14),
    M(i % 2 ? 0xe34f4f : 0xf7f3e8, 0.7)); seg.position.y = 2.2 + i * 1.68; g.add(seg); }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.0, 10),
    M(0xffe9a0, 0.25, { emissive: 0xaa7700 })); lamp.position.y = 11.1; g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.95, 10), M(0x37474f, 0.8));
  cap.position.y = 12.05; g.add(cap);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.1), M(0x37474f, 0.9));
  door.position.set(0, 2.1, 1.28); g.add(door);
  return shadowed(g);
}
function buildWindmill(): THREE.Group {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 7.5, 10), M(0xe8dcc4, 0.9));
  tower.position.y = 3.75; g.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.6, 10), M(0x9a6b35, 0.95, { flatShading: true }));
  cap.position.y = 8.3; g.add(cap);
  const blades = new THREE.Group(); blades.name = 'blades';
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.08), M(0xf7f3e8, 0.85));
    b.position.y = 1.9; const holder = new THREE.Group(); holder.rotation.z = i * Math.PI / 2; holder.add(b); blades.add(holder); }
  blades.position.set(0, 7.4, 1.45); g.add(blades);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.6, 0.1), M(0x6b4a2a, 0.9));
  door.position.set(0, 0.8, 1.62); g.add(door);
  return shadowed(g);
}
function buildBridge(): THREE.Group {
  const g = new THREE.Group(); const wood = M(0x9a6b42, 0.9);
  for (let i = 0; i < 9; i++) { const f = i / 8; const plank = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 1.15), wood);
    plank.position.set(0, Math.sin(f * Math.PI) * 1.7 + 0.6, -5 + i * 1.25); plank.rotation.x = Math.cos(f * Math.PI) * 0.42; g.add(plank); }
  for (const x of [-1.35, 1.35]) for (let i = 0; i < 5; i++) { const f = i / 4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.5), wood);
    post.position.set(x, Math.sin(f * Math.PI) * 1.7 + 1.35, -5 + i * 2.5); g.add(post); }
  return shadowed(g);
}
function buildCloud(): THREE.Group {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8899aa, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 });
  [[0, 0, 0, 2.2], [2, -0.3, 0.4, 1.6], [-2, -0.4, -0.3, 1.5], [0.8, 0.7, -0.5, 1.4]].forEach(p => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(p[3], 12, 10), m);
    s.position.set(p[0], p[1], p[2]); s.scale.y = 0.55; g.add(s); });
  return g;
}
function groundTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d')!;
  // natural varied terrain: soft base, irregular field patches (no checkerboard grid)
  const base=x.createLinearGradient(0,0,512,512); base.addColorStop(0,'#79b657'); base.addColorStop(.5,'#86c25f'); base.addColorStop(1,'#6fae4e');
  x.fillStyle=base; x.fillRect(0,0,512,512);
  const cols=['#7fbf57','#8ac963','#a8d86e','#6fae4a','#c9d86e','#5f9e46','#94c95e','#b7d977','#7ab851','#d6cf7e'];
  let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  for(let i=0;i<46;i++){ const cx=rnd()*512, cy=rnd()*512, w=70+rnd()*190, h=45+rnd()*130, a=rnd()*Math.PI;
    x.save(); x.translate(cx,cy); x.rotate(a); x.fillStyle=cols[i%cols.length]; x.globalAlpha=.55+rnd()*.4;
    x.beginPath(); x.moveTo(-w/2,-h/2+rnd()*18); x.lineTo(w/2-rnd()*24,-h/2); x.lineTo(w/2,h/2-rnd()*16); x.lineTo(-w/2+rnd()*20,h/2); x.closePath(); x.fill();
    x.globalAlpha=.35; x.strokeStyle='#5d8f43'; x.lineWidth=5; x.stroke();
    // crop rows inside patch, direction follows patch
    x.globalAlpha=.28; x.strokeStyle='#4e7d38'; x.lineWidth=2;
    for(let r=-h/2+8;r<h/2;r+=11){x.beginPath();x.moveTo(-w/2+6,r);x.lineTo(w/2-6,r+(rnd()-.5)*8);x.stroke();}
    x.restore(); }
  x.globalAlpha=1;
  // ponds / wet patches (irregular)
  for(let i=0;i<7;i++){x.fillStyle='rgba(140,205,235,.65)';x.beginPath();
    x.ellipse(rnd()*512,rnd()*512,18+rnd()*36,10+rnd()*20,rnd()*3,0,7);x.fill();}
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${40 + rnd() * 60},${125 + rnd() * 75},40,.5)`;
    x.fillRect(rnd() * 512, rnd() * 512, 2, 3); }
  // winding dirt roads
  x.strokeStyle = 'rgba(196,160,108,.92)'; x.lineCap = 'round';
  x.lineWidth = 20; x.beginPath(); x.moveTo(-20, 430); x.bezierCurveTo(140, 320, 330, 480, 540, 350); x.stroke();
  x.lineWidth = 13; x.beginPath(); x.moveTo(90, -20); x.bezierCurveTo(180, 170, 60, 330, 210, 540); x.stroke();
  x.strokeStyle = 'rgba(165,128,82,.55)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(-20, 424); x.bezierCurveTo(140, 314, 330, 474, 540, 344); x.stroke();
  for (let i = 0; i < 320; i++) { x.fillStyle = ['#fff3a0','#ffb7d5','#ffffff'][i % 3];
    x.beginPath(); x.arc(rnd() * 512, rnd() * 512, 1.8, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16);
  t.colorSpace = THREE.SRGBColorSpace; return t;
}


/* ---------- ground districts: paddy / village / neighbourhood / city / river port / industrial ---------- */
type Mover = { obj: THREE.Group; axis: 'x'|'z'; speed: number; min: number; max: number; dir: number; bob?: boolean };
const DISTRICTS = [
  { kind:'paddy', icon:'🌾', names:['လယ်ကွင်းရွာ','စပါးခင်းရွာ','ရေလယ်ရွာ'] },
  { kind:'village', icon:'🏡', names:['ထန်းပင်ရွာ','ကုန်းသာရွာ','ရွာကလေး'] },
  { kind:'town', icon:'🏘️', names:['မြို့သစ်ရပ်ကွက်','ဈေးတန်းရပ်ကွက်','ကန်သာရပ်ကွက်'] },
  { kind:'city', icon:'🏙️', names:['မြို့ကြီး','ရွှေမြို့တော်','ကောင်းကင်မြို့'] },
  { kind:'port', icon:'⚓', names:['မြစ်ဆိပ်မြို့','လှေဆိပ်ရွာ','တံတားမြို့'] },
  { kind:'industrial', icon:'🏭', names:['စက်မှုဇုန်','ဂိုဒေါင်ရပ်ကွက်','အလုပ်ရုံမြို့'] },
];
const DISTRICT_LEN = 260;
function signTexture(text: string, sub: string): THREE.Texture {
  const c=document.createElement('canvas'); c.width=512; c.height=192; const x=c.getContext('2d')!;
  x.fillStyle='#14532d'; x.fillRect(0,0,512,192);
  x.strokeStyle='#ffd94e'; x.lineWidth=10; x.strokeRect(10,10,492,172);
  x.fillStyle='#ffffff'; x.textAlign='center'; x.font='bold 62px system-ui, sans-serif';
  x.fillText(text,256,92); x.fillStyle='#ffd94e'; x.font='bold 38px system-ui, sans-serif'; x.fillText(sub,256,152);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function buildingTexture(base:string, win:string): THREE.Texture {
  const c=document.createElement('canvas'); c.width=256; c.height=512; const x=c.getContext('2d')!;
  x.fillStyle=base; x.fillRect(0,0,256,512);
  for(let r=0;r<12;r++) for(let col=0;col<5;col++){
    const lit=((r*7+col*13)%5===0);
    x.fillStyle=lit?'#ffe9a0':win; x.globalAlpha=lit?0.95:0.82;
    x.fillRect(18+col*46,20+r*40,30,24);
    x.fillStyle='rgba(255,255,255,.35)'; x.fillRect(18+col*46,20+r*40,30,5);
  }
  x.globalAlpha=1; const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function districtGroundTexture(kind:string): THREE.Texture {
  const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d')!;
  let seed=kind.length*131+17; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const base:Record<string,string>={paddy:'#79b657',village:'#82bd5c',town:'#8fbf66',city:'#9aa3a8',port:'#84b95e',industrial:'#a8a29a'};
  x.fillStyle=base[kind]||'#82bd5c'; x.fillRect(0,0,512,512);
  if(kind==='paddy'){
    const cols=['#8fd45e','#a8d86e','#c9e38a','#6fae4a','#b7e6f2','#9fd8e8','#7fbf57'];
    for(let i=0;i<38;i++){const px=rnd()*512,py=rnd()*512,w=70+rnd()*150,h=42+rnd()*90;
      x.fillStyle=cols[i%cols.length]; x.globalAlpha=.9; x.fillRect(px,py,w,h);
      x.globalAlpha=1; x.strokeStyle='#d9c08a'; x.lineWidth=7; x.strokeRect(px,py,w,h);
      x.strokeStyle='rgba(78,125,56,.45)'; x.lineWidth=2;
      for(let r=8;r<h;r+=10){x.beginPath();x.moveTo(px+4,py+r);x.lineTo(px+w-4,py+r);x.stroke();}}
  } else if(kind==='city'||kind==='town'||kind==='industrial'){
    x.fillStyle=kind==='city'?'#8b949b':'#93b96a'; x.fillRect(0,0,512,512);
    // city blocks / pavements
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=['#a7b0b5','#9aa3a8','#b5bcc0','#8fbf66'][(i+j)%4];
      x.fillRect(12+i*128,12+j*128,104,104);}
    // asphalt street grid with lane markings
    x.fillStyle='#3f454b';
    for(let i=0;i<=4;i++){x.fillRect(i*128-11,0,22,512); x.fillRect(0,i*128-11,512,22);}
    x.fillStyle='#f7e27a';
    for(let i=0;i<=4;i++)for(let d=6;d<512;d+=34){x.fillRect(i*128-2,d,4,18); x.fillRect(d,i*128-2,18,4);}
    x.fillStyle='rgba(255,255,255,.85)';
    for(let i=0;i<=4;i++)for(let d=0;d<512;d+=16){x.fillRect(i*128-14,d,3,9);x.fillRect(i*128+11,d,3,9);}
  } else {
    for(let i=0;i<2600;i++){x.fillStyle=`rgba(${50+rnd()*60},${130+rnd()*70},45,.5)`;
      x.fillRect(rnd()*512,rnd()*512,2,4);}
    x.strokeStyle='rgba(196,160,108,.95)'; x.lineCap='round';
    x.lineWidth=26; x.beginPath();x.moveTo(-20,390);x.bezierCurveTo(150,300,330,450,540,320);x.stroke();
    x.lineWidth=16; x.beginPath();x.moveTo(130,-20);x.bezierCurveTo(210,170,90,340,250,540);x.stroke();
    for(let i=0;i<10;i++){x.fillStyle='rgba(140,205,235,.55)';x.beginPath();
      x.ellipse(rnd()*512,rnd()*512,16+rnd()*30,9+rnd()*16,rnd()*3,0,7);x.fill();}
  }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,2);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t;
}
function buildDistrict(kind:string, name:string, icon:string): {group:THREE.Group; movers:Mover[]} {
  const g=new THREE.Group(); const movers:Mover[]=[];
  let seed=kind.charCodeAt(0)*997+name.length*131;
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const B=(w:number,h:number,d:number,col:number,x:number,y:number,z:number,mat?:THREE.Material)=>{
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat||M(col,0.85));
    m.position.set(x,y,z); m.receiveShadow=true; if(h>2)m.castShadow=true; g.add(m); return m; };
  const CY=(r1:number,r2:number,h:number,col:number,x:number,y:number,z:number,seg=10)=>{
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg),M(col,0.85));
    m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; g.add(m); return m; };
  // ground plate
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(380,DISTRICT_LEN),
    new THREE.MeshStandardMaterial({map:districtGroundTexture(kind),roughness:kind==='city'?0.9:1}));
  plate.rotation.x=-Math.PI/2; plate.position.y=0.04; plate.receiveShadow=true; g.add(plate);
  const person=(x:number,z:number,col:number)=>{
    const p=new THREE.Group();
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.32,0.75,4,8),M(col,0.85)); body.position.y=1.05; p.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,8),M(0xc98a5e,0.8)); head.position.y=1.95; p.add(head);
    const skirt=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.42,0.75,8),M([0x2e7d6b,0x7a3b69,0x33528f][Math.floor(rnd()*3)],0.9));
    skirt.position.y=0.45; p.add(skirt);
    p.position.set(x,0,z); g.add(p); return p; };
  const car=(x:number,z:number,col:number,axis:'x'|'z',speed:number)=>{
    const c=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(2.1,0.75,4.4),M(col,0.35,{metalness:0.35})); body.position.y=0.75; c.add(body);
    const cab=new THREE.Mesh(new THREE.BoxGeometry(1.85,0.7,2.1),M(0x22384f,0.2,{metalness:0.4})); cab.position.set(0,1.42,-0.15); c.add(cab);
    for(const [wx,wz] of [[-0.95,-1.45],[0.95,-1.45],[-0.95,1.45],[0.95,1.45]]){
      const w=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.3,12),M(0x1c1c1c,0.9));
      w.rotation.z=Math.PI/2; w.position.set(wx,0.42,wz); c.add(w);}
    for(const hx of [-0.65,0.65]){const hl=new THREE.Mesh(new THREE.SphereGeometry(0.17,8,8),
      M(0xfff2b0,0.3,{emissive:0x776600})); hl.position.set(hx,0.82,-2.22); c.add(hl);}
    c.position.set(x,0,z); if(axis==='x')c.rotation.y=Math.PI/2;
    c.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;});
    g.add(c); movers.push({obj:c,axis,speed,min:-118,max:118,dir:rnd()>0.5?1:-1}); return c; };
  const treeAt=(x:number,z:number,palm=false,s=1)=>{const t=buildTree(palm);t.position.set(x,0,z);
    t.scale.multiplyScalar(s*(0.85+rnd()*0.6));t.rotation.y=rnd()*6.28;g.add(t);};
  const lamp=(x:number,z:number)=>{CY(0.09,0.12,5.2,0x44505a,x,2.6,z,6);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.34,10,8),M(0xffe9a0,0.3,{emissive:0x997700}));
    bulb.position.set(x,5.35,z); g.add(bulb);};
  const shop=(x:number,z:number,col:number,sign:string)=>{
    B(9,4.6,7,col,x,2.3,z);
    const roof=B(10,0.5,8,0x8a4a32,x,4.85,z); roof.rotation.z=0.06;
    const awn=B(9.4,0.22,2.6,[0xe34f4f,0x3d9fd6,0xf2c14e,0x4e9a3d][Math.floor(rnd()*4)],x,3.15,z+4.4); awn.rotation.x=0.28;
    const board=new THREE.Mesh(new THREE.PlaneGeometry(7.6,1.5),
      new THREE.MeshBasicMaterial({map:signTexture(sign,'')}));
    board.position.set(x,4.05,z+3.56); g.add(board);
    B(7.6,1.7,0.18,0x2b3a45,x,1.15,z+3.56);
    for(let i=0;i<5;i++)B(0.9,0.9,0.9,[0xe34f4f,0xf2c14e,0x4e9a3d,0xe87ab0,0x3d9fd6][i],x-3+i*1.5,0.45,z+5.4);
  };
  if(kind==='paddy'){
    // raised bunds + water fields in 3D, farmers, buffalo, hut
    for(let i=0;i<16;i++){const fx=-150+rnd()*300, fz=-112+rnd()*224, w=34+rnd()*44, d=24+rnd()*34;
      const water=rnd()>0.55;
      const f=new THREE.Mesh(new THREE.PlaneGeometry(w,d),
        water?M(0x8fd4ee,0.12,{metalness:0.45}):M([0x8fd45e,0xa8d86e,0xc9e38a][i%3],1));
      f.rotation.x=-Math.PI/2; f.position.set(fx,0.1,fz); f.receiveShadow=true; g.add(f);
      B(w,0.32,0.8,0xd9c08a,fx,0.16,fz-d/2); B(w,0.32,0.8,0xd9c08a,fx,0.16,fz+d/2);
      B(0.8,0.32,d,0xd9c08a,fx-w/2,0.16,fz); B(0.8,0.32,d,0xd9c08a,fx+w/2,0.16,fz);}
    for(let i=0;i<10;i++){const p=person(-120+rnd()*240,-105+rnd()*210,[0xe34f4f,0x3d9fd6,0xf2c14e,0xffffff][i%4]);
      movers.push({obj:p,axis:'x',speed:0.7+rnd(),min:p.position.x-14,max:p.position.x+14,dir:1,bob:true});}
    for(let i=0;i<4;i++){const b=new THREE.Group();
      const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.85,1.7,5,10),M(0x5a4a42,0.95));
      body.rotation.z=Math.PI/2; body.position.y=1.35; b.add(body);
      const head=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.8,1.1),M(0x4a3a34,0.95)); head.position.set(1.85,1.15,0); b.add(head);
      for(const s of [-1,1]){const horn=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.09,6,12,Math.PI),M(0xe8dcc4,0.8));
        horn.position.set(1.8,1.65,s*0.42); horn.rotation.y=Math.PI/2; b.add(horn);}
      for(const [lx,lz] of [[-0.9,-0.45],[-0.9,0.45],[0.9,-0.45],[0.9,0.45]])
        {const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.13,1.2),M(0x4a3a34,0.95));
         leg.position.set(lx,0.6,lz); b.add(leg);}
      b.position.set(-100+rnd()*200,0,-95+rnd()*190); b.rotation.y=rnd()*6.28;
      b.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;}); g.add(b);
      movers.push({obj:b,axis:'z',speed:0.55,min:b.position.z-18,max:b.position.z+18,dir:1,bob:true});}
    const hut=buildHouse(1); hut.position.set(-58,0,-40); g.add(hut);
    for(let i=0;i<16;i++)treeAt(-165+rnd()*330,-120+rnd()*240,i%3===0);
  } else if(kind==='village'){
    // dirt main road
    B(8,0.14,250,0xc4a06c,0,0.1,0); B(150,0.14,7,0xc4a06c,0,0.1,18);
    for(let i=0;i<22;i++){const side=i%2?1:-1; const hx=side*(18+rnd()*105), hz=-115+rnd()*230;
      if(Math.abs(hz-18)<10)continue; const h=buildHouse(i); h.position.set(hx,0,hz);
      h.rotation.y=side>0?-Math.PI/2:Math.PI/2; h.scale.multiplyScalar(0.95+rnd()*0.45); g.add(h);}
    shop(-17,-52,0xe8dcc4,'ဈေး'); shop(17,-20,0xf2e3c2,'လက်ဖက်ရည်'); shop(-17,52,0xd9e8c8,'ကုန်စုံဆိုင်');
    // school
    B(24,6,11,0xf2e8d0,58,3,-72); const sroof=B(26,0.7,13,0x3d7a9e,58,6.3,-72);
    const sboard=new THREE.Mesh(new THREE.PlaneGeometry(15,2.6),new THREE.MeshBasicMaterial({map:signTexture('ကျောင်း','SCHOOL')}));
    sboard.position.set(58,4.6,-66.4); g.add(sboard);
    CY(0.08,0.08,10,0x888888,42,5,-60,6);
    const flag=B(3.4,2,0.08,0xf2c14e,43.8,9,-60);
    // football field
    const field=new THREE.Mesh(new THREE.PlaneGeometry(58,36),M(0x4e9a3d,1));
    field.rotation.x=-Math.PI/2; field.position.set(-72,0.12,74); field.receiveShadow=true; g.add(field);
    B(58,0.1,0.5,0xffffff,-72,0.18,56); B(58,0.1,0.5,0xffffff,-72,0.18,92);
    B(0.5,0.1,36,0xffffff,-101,0.18,74); B(0.5,0.1,36,0xffffff,-43,0.18,74);
    B(0.5,0.1,36,0xffffff,-72,0.18,74);
    const circ=new THREE.Mesh(new THREE.TorusGeometry(6,0.22,6,32),M(0xffffff,0.8));
    circ.rotation.x=Math.PI/2; circ.position.set(-72,0.2,74); g.add(circ);
    for(const gx of [-99,-45]){CY(0.12,0.12,3.4,0xffffff,gx,1.7,68,6);CY(0.12,0.12,3.4,0xffffff,gx,1.7,80,6);
      const bar=CY(0.12,0.12,12,0xffffff,gx,3.4,74,6); bar.rotation.x=Math.PI/2;}
    for(let i=0;i<12;i++){const p=person(-95+rnd()*48,62+rnd()*24,[0xe34f4f,0x3d9fd6,0xffffff,0xf2c14e][i%4]);
      movers.push({obj:p,axis:'x',speed:2.2+rnd()*2,min:-98,max:-46,dir:i%2?1:-1,bob:true});}
    for(let i=0;i<16;i++){const p=person((rnd()-0.5)*24,-110+rnd()*220,[0xe87ab0,0x4e9a3d,0xf2c14e,0x3d9fd6][i%4]);
      movers.push({obj:p,axis:'z',speed:1+rnd()*1.2,min:-118,max:118,dir:i%2?1:-1,bob:true});}
    car(2.2,-70,0xe34f4f,'z',9); car(-2.2,40,0x3d9fd6,'z',8);
    for(let i=0;i<22;i++)treeAt(-170+rnd()*340,-122+rnd()*244,i%3===0);
  } else if(kind==='town'){
    // neighbourhood street grid, houses, shops, cars, lamps
    for(const rx of [-64,0,64]){B(11,0.16,252,0x3f454b,rx,0.1,0);
      for(let d=-120;d<125;d+=16)B(0.45,0.06,7,0xf7e27a,rx,0.22,d);}
    for(const rz of [-84,-28,28,84]){B(252,0.16,11,0x3f454b,0,0.11,rz);
      for(let d=-120;d<125;d+=16)B(7,0.06,0.45,0xf7e27a,d,0.23,rz);}
    const houseCols=[0xf2e3c2,0xf7d9c4,0xd9e8c8,0xcfe3f2,0xf2c9d8,0xe8dcc4];
    for(let i=0;i<44;i++){const bx=[-96,-32,32,96][i%4]+(rnd()-0.5)*14, bz=-112+Math.floor(i/4)*21+(rnd()-0.5)*7;
      if([-84,-28,28,84].some(rz=>Math.abs(bz-rz)<11))continue;
      const h=2.8+rnd()*3.4; B(11+rnd()*5,h,10+rnd()*4,houseCols[i%6],bx,h/2,bz);
      const roof=new THREE.Mesh(new THREE.ConeGeometry(8.6,3,4),M([0x9a4a32,0x6b8e4e,0x7a5a8f,0xa67c44][i%4],0.95,{flatShading:true}));
      roof.position.set(bx,h+1.5,bz); roof.rotation.y=Math.PI/4; roof.scale.set(1.05,1,0.9); roof.castShadow=true; g.add(roof);
      B(2,1.6,0.2,0xbfe6ff,bx-2.4,1.9,bz+5.2); B(2,1.6,0.2,0xffe9a0,bx+2.4,1.9,bz+5.2);}
    shop(-14,-58,0xe8dcc4,'ဈေး'); shop(14,2,0xf2e3c2,'လက်ဖက်ရည်'); shop(-14,58,0xd9e8c8,'ဆေးဆိုင်'); shop(78,-58,0xf2c9d8,'အလှဆိုင်');
    for(let i=0;i<7;i++)car([-66.5,-61.5,-2.5,2.5,61.5,66.5,2.5][i],-100+i*32,[0xe34f4f,0x3d9fd6,0xf2c14e,0xffffff,0x4e9a3d,0xe87ab0,0x8a3fd6][i],'z',10+rnd()*7);
    car(-80,-30.5,0xff8a3d,'x',9); car(70,25.5,0x2e7d6b,'x',11);
    for(let i=0;i<18;i++)lamp([-70,-58,-6,6,58,70][i%6],-110+Math.floor(i/6)*95);
    for(let i=0;i<20;i++){const p=person([-58,-6,6,58][i%4]+(rnd()-0.5)*3,-112+rnd()*224,[0xe34f4f,0x3d9fd6,0xf2c14e,0x4e9a3d][i%4]);
      movers.push({obj:p,axis:'z',speed:1.1+rnd(),min:-118,max:118,dir:i%2?1:-1,bob:true});}
    for(let i=0;i<20;i++)treeAt(-150+rnd()*300,-122+rnd()*244,false,0.85);
  } else if(kind==='city'){
    for(const rx of [-72,0,72]){B(15,0.18,254,0x343a40,rx,0.1,0);
      for(let d=-122;d<126;d+=15)B(0.5,0.06,7,0xf7e27a,rx,0.24,d);
      B(3.4,0.3,254,0xb9c0c4,rx-9.2,0.16,0); B(3.4,0.3,254,0xb9c0c4,rx+9.2,0.16,0);}
    for(const rz of [-72,0,72]){B(254,0.18,15,0x343a40,0,0.11,rz);
      for(let d=-122;d<126;d+=15)B(7,0.06,0.5,0xf7e27a,d,0.25,rz);}
    const texCols=[['#d9e2e8','#33528f'],['#f2e3c2','#7a4a2a'],['#cfe3f2','#2b5a7a'],['#f2c9d8','#8a3b5e'],['#d9e8c8','#3f6b34'],['#e8dcc4','#6b5a3a']];
    for(let i=0;i<38;i++){const bx=[-108,-36,36,108][i%4]+(rnd()-0.5)*12, bz=-112+Math.floor(i/4)*24+(rnd()-0.5)*8;
      if([-72,0,72].some(rz=>Math.abs(bz-rz)<15))continue;
      const h=14+rnd()*34, w=15+rnd()*9, d=14+rnd()*8;
      const mat=new THREE.MeshStandardMaterial({map:buildingTexture(texCols[i%6][0],texCols[i%6][1]),roughness:0.55,metalness:0.12});
      B(w,h,d,0xffffff,bx,h/2,bz,mat);
      B(w+1.2,1.1,d+1.2,[0x44505a,0x8a4a32,0x33528f][i%3],bx,h+0.55,bz);
      if(i%5===0){CY(0.16,0.16,7,0x888888,bx, h+4,bz,6);
        const beacon=new THREE.Mesh(new THREE.SphereGeometry(0.5,8,8),M(0xff4444,0.3,{emissive:0xaa0000}));
        beacon.position.set(bx,h+7.6,bz); g.add(beacon);}}
    // park with pond
    const park=new THREE.Mesh(new THREE.PlaneGeometry(54,44),M(0x5cab47,1));
    park.rotation.x=-Math.PI/2; park.position.set(-108,0.14,104); park.receiveShadow=true; g.add(park);
    const pond=new THREE.Mesh(new THREE.CircleGeometry(11,26),M(0x6ec6e8,0.12,{metalness:0.5}));
    pond.rotation.x=-Math.PI/2; pond.position.set(-108,0.2,104); g.add(pond);
    for(let i=0;i<12;i++)treeAt(-130+rnd()*44,86+rnd()*36,false,0.9);
    // stadium
    const stad=new THREE.Group();
    const bowl=new THREE.Mesh(new THREE.CylinderGeometry(30,24,10,28,1,true),M(0xd9e2e8,0.7,{side:THREE.DoubleSide}));
    bowl.position.y=5; stad.add(bowl);
    const pitch=new THREE.Mesh(new THREE.CircleGeometry(23,28),M(0x4e9a3d,1));
    pitch.rotation.x=-Math.PI/2; pitch.position.y=0.25; stad.add(pitch);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(30,1.1,8,36),M(0xe34f4f,0.6));
    rim.rotation.x=Math.PI/2; rim.position.y=10.2; stad.add(rim);
    for(let i=0;i<4;i++){const a=i*Math.PI/2+0.7;
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.25,17),M(0x666666,0.6));
      pole.position.set(Math.cos(a)*32,8.5,Math.sin(a)*32); stad.add(pole);
      const head=new THREE.Mesh(new THREE.BoxGeometry(4.4,2.2,0.5),M(0xfff6cc,0.3,{emissive:0xaa8800}));
      head.position.set(Math.cos(a)*32,17.4,Math.sin(a)*32); head.lookAt(0,2,0); stad.add(head);}
    stad.position.set(108,0,104); stad.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;}); g.add(stad);
    for(let i=0;i<11;i++)car([-75.5,-68.5,-3.5,3.5,68.5,75.5,-3.5,3.5,-68.5,68.5,3.5][i],-112+i*22,
      [0xe34f4f,0x3d9fd6,0xf2c14e,0xffffff,0x222222,0x4e9a3d,0xe87ab0,0xff8a3d,0x8a3fd6,0x2e7d6b,0xc0c8cc][i],'z',13+rnd()*9);
    car(-90,-75.5,0xe34f4f,'x',12); car(85,68.5,0x3d9fd6,'x',14); car(-60,3.5,0xf2c14e,'x',11);
    for(let i=0;i<24;i++)lamp([-81,-63,-9,9,63,81][i%6],-116+Math.floor(i/6)*72);
    for(let i=0;i<22;i++){const p=person([-63,-9,9,63][i%4]+(rnd()-0.5)*3,-116+rnd()*232,[0xe34f4f,0x3d9fd6,0xf2c14e,0xffffff][i%4]);
      movers.push({obj:p,axis:'z',speed:1.2+rnd(),min:-120,max:120,dir:i%2?1:-1,bob:true});}
    shop(-14,-38,0xe8dcc4,'ဈေးကြီး'); shop(14,38,0xf2e3c2,'ကော်ဖီဆိုင်');
  } else if(kind==='port'){
    // wide river + banks + port, bridge, boats, crane, containers
    const river=new THREE.Mesh(new THREE.PlaneGeometry(105,254),M(0x2f9fd8,0.1,{metalness:0.55}));
    river.rotation.x=-Math.PI/2; river.position.set(62,0.12,0); river.receiveShadow=true; g.add(river);
    B(8,1.1,254,0xd9c08a,7,0.55,0); B(8,1.1,254,0x6fae4e,117,0.55,0);
    B(10,0.18,254,0x8d99a6,-4,0.12,0); // quay
    for(let i=0;i<14;i++){const cont=B(7,3,3.2,[0xe34f4f,0x3d9fd6,0x4e9a3d,0xf2c14e,0xe87ab0][i%5],
      -22-(i%3)*8,1.5+(i>9?3:0),-104+Math.floor(i/3)*38); cont.rotation.y=0.04;}
    for(let i=0;i<3;i++){const wh=B(30,9,18,[0xd9b078,0xc9a06a,0xb98a5a][i],-62,4.5,-82+i*72);
      const roof=new THREE.Mesh(new THREE.ConeGeometry(17,5,4),M(0x8a4a32,0.95,{flatShading:true}));
      roof.position.set(-62,11.5,-82+i*72); roof.rotation.y=Math.PI/4; roof.scale.set(1.25,1,0.8); roof.castShadow=true; g.add(roof);}
    // crane
    CY(0.7,0.9,24,0xf2a03d,-8,12,-30,8);
    const jib=B(34,1.1,1.1,0xf2a03d,8,23.4,-30); jib.rotation.z=0.1;
    B(0.18,11,0.18,0x44505a,22,17.6,-30); B(6,2.8,3,0x3d9fd6,22,10.6,-30);
    const bridge=buildBridge(); bridge.position.set(62,1.2,58); bridge.rotation.y=Math.PI/2; bridge.scale.setScalar(4.4); g.add(bridge);
    for(let i=0;i<6;i++){const b=new THREE.Group();
      const hull=new THREE.Mesh(new THREE.CylinderGeometry(1.7,0.8,10,7),M([0x8a5a34,0x3d7a9e,0xa63d2e][i%3],0.8));
      hull.rotation.x=Math.PI/2; hull.position.y=0.7; b.add(hull);
      const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.8,3.4),M(0xf7f3e8,0.8)); cabin.position.y=2; b.add(cabin);
      const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,6),M(0x6b4a2a,0.9)); mast.position.y=4.4; b.add(mast);
      const sail=new THREE.Mesh(new THREE.ConeGeometry(2.2,5.4,3),M(0xffffff,0.85)); sail.position.set(0,4.6,0.8); sail.scale.z=0.18; b.add(sail);
      b.position.set(34+rnd()*56,0.15,-108+i*40); b.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;}); g.add(b);
      movers.push({obj:b,axis:'z',speed:2.4+rnd()*2,min:-120,max:120,dir:i%2?1:-1,bob:true});}
    shop(-34,30,0xe8dcc4,'ငါးဈေး'); shop(-34,-64,0xf2e3c2,'လက်ဖက်ရည်');
    for(let i=0;i<14;i++){const p=person(-8+rnd()*8,-112+rnd()*224,[0xe34f4f,0xf2c14e,0x3d9fd6,0xffffff][i%4]);
      movers.push({obj:p,axis:'z',speed:1+rnd(),min:-118,max:118,dir:i%2?1:-1,bob:true});}
    car(-16,-80,0xf2c14e,'z',9); car(-16,60,0xe34f4f,'z',8);
    for(let i=0;i<14;i++)treeAt(-150+rnd()*70,-122+rnd()*244,i%2===0);
    for(let i=0;i<8;i++)treeAt(128+rnd()*42,-122+rnd()*244,true);
    const lh=buildLighthouse(); lh.position.set(126,0,-96); g.add(lh);
  } else { // industrial
    B(13,0.18,254,0x3f454b,0,0.1,0);
    for(let d=-122;d<126;d+=16)B(0.5,0.06,7,0xf7e27a,0,0.24,d);
    for(let i=0;i<7;i++){const fx=i%2?58:-58, fz=-104+Math.floor(i/2)*58+(i%2)*24;
      B(44,11+rnd()*6,34,[0xb9c0c4,0xd9c8a8,0xa8bcc8,0xc8b8a8][i%4],fx,6,fz);
      const roof=new THREE.Mesh(new THREE.CylinderGeometry(17,17,44,3,1),M(0x7a8a94,0.8,{flatShading:true}));
      roof.rotation.z=Math.PI/2; roof.rotation.y=Math.PI/2; roof.position.set(fx,12.6,fz); roof.scale.set(1,1,0.32); roof.castShadow=true; g.add(roof);
      for(let wI=0;wI<5;wI++)B(4.6,2.6,0.2,0xbfe6ff,fx-15+wI*7.5,7.5,fz+(fx>0?-17.1:17.1));
      if(i%2===0){CY(2.2,2.8,30,0xc9553e,fx+16,15,fz-10,12); CY(2.35,2.35,3,0xf7f3e8,fx+16,27.5,fz-10,12);
        for(let sm=0;sm<4;sm++){const puff=new THREE.Mesh(new THREE.SphereGeometry(2.2+sm*0.8,10,8),
          new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:0.55-sm*0.1,roughness:1}));
          puff.position.set(fx+16+sm*1.6,31+sm*3.2,fz-10); puff.scale.y=0.7; g.add(puff);}}}
    for(let i=0;i<18;i++)B(7,3,3.2,[0xe34f4f,0x3d9fd6,0x4e9a3d,0xf2c14e][i%4],
      (i%2?24:-24),1.5+(i>12?3:0),-110+Math.floor(i/2)*24);
    // trucks
    for(let i=0;i<4;i++){const t=new THREE.Group();
      const cab=new THREE.Mesh(new THREE.BoxGeometry(2.6,2.4,2.4),M([0xe34f4f,0x3d9fd6,0xf2c14e,0x4e9a3d][i],0.5));
      cab.position.set(0,1.7,-3.6); t.add(cab);
      const box=new THREE.Mesh(new THREE.BoxGeometry(2.9,3,6.4),M(0xf2f4f6,0.7)); box.position.set(0,2,0.8); t.add(box);
      for(const [wx,wz] of [[-1.25,-3.6],[1.25,-3.6],[-1.25,2.4],[1.25,2.4]]){
        const w=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,0.4,12),M(0x1c1c1c,0.9));
        w.rotation.z=Math.PI/2; w.position.set(wx,0.62,wz); t.add(w);}
      t.position.set(i%2?3.4:-3.4,0,-90+i*52); t.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;}); g.add(t);
      movers.push({obj:t,axis:'z',speed:9+rnd()*4,min:-120,max:120,dir:i%2?1:-1});}
    for(let i=0;i<12;i++)lamp(i%2?8.5:-8.5,-112+i*20);
    for(let i=0;i<12;i++){const p=person((rnd()-0.5)*16,-112+rnd()*224,[0xf2a03d,0xffffff,0x3d9fd6][i%3]);
      movers.push({obj:p,axis:'z',speed:1+rnd(),min:-118,max:118,dir:i%2?1:-1,bob:true});}
    for(let i=0;i<10;i++)treeAt(-150+rnd()*300,-122+rnd()*244,false,0.8);
  }
  // entrance sign board (named place)
  const sign=new THREE.Group();
  for(const px of [-5.4,5.4]){const post=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.26,6.4),M(0x7a5a3a,0.9));
    post.position.set(px,3.2,0); sign.add(post);}
  const board=new THREE.Mesh(new THREE.BoxGeometry(13.5,4.6,0.35),
    [M(0x14532d,0.8),M(0x14532d,0.8),M(0x14532d,0.8),M(0x14532d,0.8),
     new THREE.MeshBasicMaterial({map:signTexture(name,icon+'  ကြိုဆိုပါတယ်')}),M(0x14532d,0.8)] as any);
  board.position.y=6.4; sign.add(board);
  sign.position.set(-30,0,DISTRICT_LEN/2-14); sign.rotation.y=0.22;
  sign.traverse(o=>{if((o as THREE.Mesh).isMesh)o.castShadow=true;});
  g.add(sign);
  return {group:g,movers};
}

export default function Plane3DGame() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [save, setSave] = useState<Save>(load);
  const [phase, setPhase] = useState<Phase>('hangar');
  const [hud, setHud] = useState({ dist: 0, speed: 0, alt: 0, coins: 0, combo: 0, zone: 'ရွာ', gap: 0, target: 250, zoneNext: '', zoneIn: 1500, energy: 100, parcels: 0, storm: false });
  const [aim, setAim] = useState({ power: 0, angle: 32 });
  const [report, setReport] = useState<any>(null);
  const [toast, setToast] = useState('');
  const [banner, setBanner] = useState('');
  const [showMissions, setShowMissions] = useState(false);
  const [showAch, setShowAch] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [showStory, setShowStory] = useState(false);
  const [ghostIdx, setGhostIdx] = useState(() => loadGhost() ? 0 : 1); // 0=own best 1=daily 2..=bots, -1=shared challenge
  const [sharedGhost, setSharedGhost] = useState<Ghost | null>(() => {
    const code = new URLSearchParams(location.search).get('ghost');
    return code ? decodeGhost(code) : null; });
  const [myGhost, setMyGhost] = useState<Ghost | null>(loadGhost);
  const ghostOptions = (): (Ghost | null)[] => [myGhost, dailyGhost(), ...BOTS];
  const opponent: Ghost | null = ghostIdx === -1 ? sharedGhost : ghostOptions()[ghostIdx] ?? null;
  const [spin, setSpin] = useState<number | null>(null);
  const [chestOpen, setChestOpen] = useState<number | null>(null);
  const [offline, setOffline] = useState(0);
  const [isMuted, setIsMuted] = useState(muted);
  const [confetti, setConfetti] = useState(0);
  const G = useRef<any>({ phase: 'hangar', save });
  G.current.save = save; G.current.opponent = opponent;

  const persist = (s: Save) => { setSave(s); try { localStorage.setItem('plane3d-save', JSON.stringify(s)); } catch { /* quota/private mode */ } };
  const showToast = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2600); };
  const bannerTimer = useRef<any>(null);
  const showBanner = (t: string, ms = 1800) => { setBanner(t); clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(''), ms); };
  G.current.showBanner = showBanner;

  /* daily streak + offline earnings once */
  useEffect(() => {
    const s = load(); const now = Date.now();
    const hours = Math.min(12, (now - (s.lastSeen || now)) / 3600000);
    const earn = Math.floor(hours * 12 * s.income);
    let ns = { ...s, lastSeen: now };
    if (s.lastDay !== today()) {
      const yest = new Date(Date.now() - 86400000).toDateString();
      ns = { ...ns, streak: s.lastDay === yest ? s.streak + 1 : 1, lastDay: today(), missions: {}, claimed: [] };
      setTimeout(() => showToast(`🔥 ${ns.streak} ရက်ဆက် လာကစားတယ်! မစ်ရှင်အသစ် ရပြီ`), 600);
    }
    if (earn >= 20) { ns.coins += earn; setOffline(earn); }
    persist(ns);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { G.current.phase = phase; }, [phase]);

  useEffect(() => {
    const mount = mountRef.current!; const g = G.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.16;
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xbfe3f5, 130, 460);
    const camera = new THREE.PerspectiveCamera(58, mount.clientWidth / mount.clientHeight, 0.1, 900);
    // sky dome gradient
    const skyUniforms = { top: { value: new THREE.Color(0.25, 0.62, 0.95) },
      hor: { value: new THREE.Color(0.92, 0.97, 1.0) } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 20, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP;' +
        ' void main(){ float h=normalize(vP).y*0.5+0.5;' +
        ' vec3 c=mix(hor, top, smoothstep(0.45,0.95,h));' +
        ' c=mix(vec3(1.0,0.9,0.75), c, smoothstep(0.32,0.5,h)); gl_FragColor=vec4(c,1.0); }',
    }));
    // stars for night zone
    const starGeo = new THREE.BufferGeometry(); const starPos: number[] = [];
    for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * 0.48;
      starPos.push(Math.cos(a) * Math.cos(e) * 640, Math.sin(e) * 640 + 20, Math.sin(a) * Math.cos(e) * 640); }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2,
      sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    scene.add(stars);
    scene.add(sky);
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(17, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }));
    sunBall.position.set(330, 340, -560); scene.add(sunBall);
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x7fae56, 0.95); scene.add(hemi);
    // Image-based lighting from a tiny gradient sky: richer metal/gold/water at ~zero per-frame cost.
    try {
      const ec = document.createElement('canvas'); ec.width = 64; ec.height = 32;
      const ex = ec.getContext('2d')!; const grad = ex.createLinearGradient(0, 0, 0, 32);
      grad.addColorStop(0, '#7ec3f5'); grad.addColorStop(0.55, '#dff2ff'); grad.addColorStop(0.72, '#ffe9c4'); grad.addColorStop(1, '#6f9a4e');
      ex.fillStyle = grad; ex.fillRect(0, 0, 64, 32);
      ex.fillStyle = '#fff6d8'; ex.beginPath(); ex.arc(46, 9, 5, 0, Math.PI * 2); ex.fill();
      const envTex = new THREE.CanvasTexture(ec); envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(envTex).texture;
      envTex.dispose(); pmrem.dispose();
    } catch { /* environment is an enhancement only */ }
    const fill = new THREE.DirectionalLight(0xbfe0ff, 0.35); fill.position.set(-60, 40, 80); scene.add(fill);
    // soft sun glow sprite
    try {
      const sc = document.createElement('canvas'); sc.width = sc.height = 128;
      const sx = sc.getContext('2d')!; const sg = sx.createRadialGradient(64, 64, 2, 64, 64, 64);
      sg.addColorStop(0, 'rgba(255,246,200,0.95)'); sg.addColorStop(0.35, 'rgba(255,224,150,0.45)'); sg.addColorStop(1, 'rgba(255,224,150,0)');
      sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
      const glowTex = new THREE.CanvasTexture(sc);
      const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false }));
      sunGlow.scale.setScalar(190); sunGlow.position.copy(sunBall.position); scene.add(sunGlow);
    } catch { /* noop */ }
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.3);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -45; sun.shadow.camera.right = 45; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
    sun.shadow.camera.far = 260; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; sun.shadow.radius = 4;
    scene.add(sun); scene.add(sun.target);

    const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    // river strip (follows, offset x)
    const river = new THREE.Mesh(new THREE.PlaneGeometry(46, 900),
      M(0x3d9fd6, 0.18, { metalness: 0.25 }));
    river.rotation.x = -Math.PI / 2; river.position.set(85, 0.06, 0); river.receiveShadow = true; scene.add(river);
    // runway
    const runway = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 90), M(0xc9a06a, 0.95));
    runway.position.set(0, 0.12, -32); runway.receiveShadow = true; scene.add(runway);
    for (let i = 0; i < 12; i++) { const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 3), M(0xffffff, 0.8));
      stripe.position.set(0, 0.28, 6 - i * 7); scene.add(stripe); }
    // hangar: posts + thatch roof + side walls (open front like reference)
    const hangar = new THREE.Group();
    for (const [x, z] of [[-8.5, 9], [8.5, 9], [-8.5, -8], [8.5, -8]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 7.5), M(0x7a5a3a, 0.95));
      post.position.set(x, 3.75, z); hangar.add(post); }
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(11, 0.35, 20), M(0xa67c44, 0.95));
    roofL.position.set(-4.9, 9.2, 0); roofL.rotation.z = 0.42; hangar.add(roofL);
    const roofR = roofL.clone(); roofR.position.x = 4.9; roofR.rotation.z = -0.42; hangar.add(roofR);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 8.5, 0.4), M(0xb98a5a, 0.95));
    backWall.position.set(0, 4.25, 9.4); hangar.add(backWall);
    for (const x of [-8.7, 8.7]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 18), M(0xc9a06a, 0.95));
      wall.position.set(x, 3, 0); hangar.add(wall); }
    // festival flags string
    const flagCols = [0xe34f4f, 0xf2c14e, 0x4e9a3d, 0x3d9fd6, 0xe87ab0];
    for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.8, 3), M(flagCols[i % 5], 0.8));
      f.position.set(-6.4 + i * 1.6, 6.9 - Math.sin((i / 8) * Math.PI) * 0.7, -8); f.rotation.x = Math.PI; hangar.add(f); }
    scene.add(shadowed(hangar));
    const hangarLight = new THREE.PointLight(0xffe2b0, 60, 34, 1.6);
    hangarLight.position.set(0, 6.4, 1); scene.add(hangarLight);
    // slingshot posts + bands
    const sling = new THREE.Group();
    for (const x of [-3.4, 3.4]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 3.4), M(0x8a6238, 0.9));
      post.position.set(x, 1.7, -6); post.rotation.z = x > 0 ? -0.18 : 0.18; sling.add(post);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1), M(0x8a6238, 0.9));
      fork.position.set(x * 1.08, 3.6, -6); fork.rotation.z = x > 0 ? -0.6 : 0.6; sling.add(fork); }
    scene.add(shadowed(sling));
    const bandMat = new THREE.LineBasicMaterial({ color: 0xffffff });
    const bandGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    const bands = new THREE.Line(bandGeo, bandMat); scene.add(bands);
    // trajectory dots
    const dots: THREE.Mesh[] = [];
    for (let i = 0; i < 22; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 - i * 0.03 }));
      d.visible = false; scene.add(d); dots.push(d); }

    // environment pool
    type Env = { obj: THREE.Group; kind: string };
    const env: Env[] = [];
    const scatter = (o: THREE.Group, zMin: number, zMax: number, xSpread = 150) => {
      let x = (Math.random() - 0.5) * 2 * xSpread; if (Math.abs(x) < 13) x += Math.sign(x || 1) * 16;
      o.position.set(x, 0, zMin + Math.random() * (zMax - zMin));
      o.rotation.y = Math.random() * Math.PI * 2;
      const sc = 0.85 + Math.random() * 0.7; o.scale.multiplyScalar(sc);
    };
    for (let i = 0; i < 64; i++) { const o = buildTree(i % 3 === 0); scatter(o, -420, 40); scene.add(o); env.push({ obj: o, kind: 'tree' }); }
    for (let i = 0; i < 18; i++) { const o = buildHouse(i); scatter(o, -420, 20); scene.add(o); env.push({ obj: o, kind: 'house' }); }
    for (let i = 0; i < 5; i++) { const o = buildLighthouse(); scatter(o, -460, -60, 180); scene.add(o); env.push({ obj: o, kind: 'landmark' }); }
    for (let i = 0; i < 5; i++) { const o = buildWindmill(); scatter(o, -460, -40, 160); scene.add(o); env.push({ obj: o, kind: 'windmill' }); }
    for (let i = 0; i < 6; i++) { const o = buildBridge(); scatter(o, -440, -30, 120); o.rotation.y = Math.random() * 0.8 - 0.4; scene.add(o); env.push({ obj: o, kind: 'bridge' }); }
    for (let i = 0; i < 22; i++) { const o = buildCloud(); o.position.set((Math.random() - 0.5) * 340, 42 + Math.random() * 45, -Math.random() * 460);
      o.scale.setScalar(1.6 + Math.random() * 2.2); scene.add(o); env.push({ obj: o, kind: 'cloud' }); }
    // mountains ring
    const mountains = new THREE.Group();
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2;
      const mt = new THREE.Mesh(new THREE.ConeGeometry(70 + Math.random() * 50, 55 + Math.random() * 45, 6),
        M(i % 2 ? 0x6f9e7a : 0x5d8f74, 1, { flatShading: true }));
      mt.position.set(Math.cos(a) * 430, 0, Math.sin(a) * 430); mountains.add(mt); }
    scene.add(mountains);
    // gentle hills (terrain height) + forest & village clusters + river banks/coast
    const hills: THREE.Group[] = [];
    for (let i = 0; i < 16; i++) { const h = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(10 + Math.random() * 13, 14, 10),
        M(i % 2 ? 0x6fae56 : 0x7fba60, 1, { flatShading: true }));
      dome.scale.y = 0.16 + Math.random() * 0.14; dome.position.y = -1.2; h.add(dome);
      for (let t = 0; t < 5; t++) { const tr = buildTree(t % 3 === 0);
        tr.position.set((Math.random() - 0.5) * 22, 1.6, (Math.random() - 0.5) * 22); tr.scale.multiplyScalar(0.8); h.add(tr); }
      scatter(h, -460, 10, 230); if (Math.abs(h.position.x) < 85) h.position.x += Math.sign(h.position.x || 1) * 110;
      scene.add(h); hills.push(h); }
    for (let c = 0; c < 7; c++) { // village cluster: houses around a clearing + trees
      const vg = new THREE.Group(); const n = 3 + (c % 3);
      for (let i = 0; i < n; i++) { const hs = buildHouse(c + i);
        hs.position.set(Math.cos(i * 2.2) * 7, 0, Math.sin(i * 2.2) * 7); hs.rotation.y = -i * 2.2 + Math.PI / 2; vg.add(hs); }
      for (let i = 0; i < 4; i++) { const tr = buildTree(i % 2 === 0);
        tr.position.set((Math.random() - 0.5) * 22, 0, (Math.random() - 0.5) * 22); vg.add(tr); }
      scatter(vg, -450, -20, 150); scene.add(vg); env.push({ obj: vg, kind: 'village' }); }
    for (let c = 0; c < 8; c++) { const fg = new THREE.Group();
      for (let i = 0; i < 7; i++) { const tr = buildTree(i % 4 === 0);
        tr.position.set((Math.random() - 0.5) * 18, 0, (Math.random() - 0.5) * 18); fg.add(tr); }
      scatter(fg, -460, 0, 190); scene.add(fg); env.push({ obj: fg, kind: 'forest' }); }
    const bankMat = M(0xd9c08a, 1); const grassBankMat = M(0x6fae4e, 1);
    const banks: THREE.Mesh[] = [];
    for (const side of [-1, 1]) { const bank = new THREE.Mesh(new THREE.BoxGeometry(7, 1.5, 900), side < 0 ? grassBankMat : bankMat);
      bank.position.set(85 + side * 26, 0.55, -200); bank.receiveShadow = true; scene.add(bank); banks.push(bank); }
    const coast = new THREE.Mesh(new THREE.PlaneGeometry(20, 900), M(0xf2ddab, 1));
    coast.rotation.x = -Math.PI / 2; coast.position.set(52, 0.09, -200); coast.receiveShadow = true; scene.add(coast);
    // dirt road segments running alongside flight path
    const roadSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 14; i++) { const rd = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 42), M(0xc4a06c, 1));
      rd.rotation.x = -Math.PI / 2; rd.rotation.z = (i % 3 - 1) * 0.05;
      rd.position.set(-26 + Math.sin(i * 1.4) * 7, 0.07, 20 - i * 40); rd.receiveShadow = true;
      scene.add(rd); roadSegs.push(rd); }
    // grass tufts instanced
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 0.95, 5), M(0x4e9a3d, 0.95), 420);
    const dummy = new THREE.Object3D(); const grassPos: THREE.Vector3[] = [];
    for (let i = 0; i < 420; i++) { const p = new THREE.Vector3((Math.random() - 0.5) * 240, 0.45, 30 - Math.random() * 460);
      grassPos.push(p); dummy.position.copy(p); dummy.rotation.y = Math.random() * 3; dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix); }
    scene.add(grass);
    const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 6, 6),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }), 300);
    { const cols = [0xffb7d5, 0xfff3a0, 0xffffff, 0xff8a8a].map(c => new THREE.Color(c));
      for (let i = 0; i < 300; i++) { dummy.position.set((Math.random() - 0.5) * 220, 0.35, 30 - Math.random() * 460);
        dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); flowers.setMatrixAt(i, dummy.matrix);
        flowers.setColorAt(i, cols[i % 4]); } }
    scene.add(flowers);
    // river boats that drift alongside
    const boats: THREE.Group[] = [];
    for (let i = 0; i < 5; i++) { const b = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.45, 5.2, 6), M(0x8a5a34, 0.9));
      hull.rotation.x = Math.PI / 2; hull.scale.y = 1; hull.position.y = 0.35; b.add(hull);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.1, 6), M([0xe34f4f,0x3d9fd6,0xf2c14e][i % 3], 0.85));
      canopy.position.y = 1.7; b.add(canopy);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6), M(0x6b4a2a, 0.9));
      mast.position.y = 1.1; b.add(mast);
      b.position.set(80 + (i % 2) * 14, 0.1, -60 - i * 85); scene.add(shadowed(b)); boats.push(b); }
    // birds
    const birds: THREE.Group[] = [];
    for (let i = 0; i < 7; i++) { const b = new THREE.Group();
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.4), M(0x445566, 0.9));
        w.position.x = s * 0.55; w.name = s < 0 ? 'wl' : 'wr'; b.add(w); }
      b.position.set((Math.random() - 0.5) * 160, 26 + Math.random() * 22, -Math.random() * 380);
      scene.add(b); birds.push(b); }

    // ground districts sequence (paddy->village->town->city->port->industrial, endless)
    const districtGroups: THREE.Group[] = []; const districtMovers: Mover[] = [];
    DISTRICTS.forEach((d,i)=>{ const built=buildDistrict(d.kind,d.names[0],d.icon);
      built.group.position.set(0,0,-180-i*DISTRICT_LEN); scene.add(built.group);
      districtGroups.push(built.group); districtMovers.push(...built.movers); });
    g.districtGroups=districtGroups; g.districtMovers=districtMovers; g.districtKey=-1;
    // collectibles pool
    type Item = { obj: THREE.Object3D; kind: 'coin' | 'star' | 'ring' | 'balloon' | 'thermal' | 'parcel'; taken: boolean };
    const items: Item[] = [];
    const coinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.16, 20);
    const coinMat = M(0xffc93c, 0.3, { metalness: 0.65, emissive: 0x553d00 });
    for (let i = 0; i < 40; i++) { const o = new THREE.Mesh(coinGeo, coinMat); o.rotation.x = Math.PI / 2;
      o.visible = false; scene.add(o); items.push({ obj: o, kind: 'coin', taken: true }); }
    for (let i = 0; i < 10; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.75),
      M(0xffe066, 0.25, { emissive: 0x776600 })); o.visible = false; scene.add(o); items.push({ obj: o, kind: 'star', taken: true }); }
    for (let i = 0; i < 8; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.32, 10, 30),
      M(0xffb52e, 0.3, { metalness: 0.5, emissive: 0x664400 })); o.visible = false; scene.add(o); items.push({ obj: o, kind: 'ring', taken: true }); }
    for (let i = 0; i < 8; i++) { const grp = new THREE.Group();
      const bal = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 12), M([0xe34f4f, 0x3d9fd6, 0xe87ab0, 0xf2c14e][i % 4], 0.5));
      bal.scale.y = 1.18; grp.add(bal);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.22, 8, 24), M(0xffffff, 0.6));
      stripe.rotation.x = Math.PI / 2; grp.add(stripe);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.95), M(0x9a6b42, 0.9));
      basket.position.y = -3.4; grp.add(basket);
      grp.visible = false; scene.add(shadowed(grp)); items.push({ obj: grp, kind: 'balloon', taken: true }); }

    for (let i = 0; i < 6; i++) { const grp = new THREE.Group();
      for (let k = 0; k < 4; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6 - k * 0.35, 0.14, 8, 26),
        new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.55 - k * 0.1 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = k * 2.6; grp.add(ring); }
      grp.visible = false; scene.add(grp); items.push({ obj: grp, kind: 'thermal', taken: true }); }
    for (let i = 0; i < 8; i++) { const grp = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 0.95), M(0xd9a85e, 0.85)); grp.add(box);
      const tape = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.88, 0.22), M(0xe34f4f, 0.7)); grp.add(tape);
      const letter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 0.06), M(0xffffff, 0.6));
      letter.position.set(0, 0.05, 0.51); grp.add(letter);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffd94e, transparent: true, opacity: 0.85 }));
      glow.rotation.x = Math.PI / 2; grp.add(glow);
      grp.visible = false; scene.add(grp); items.push({ obj: grp, kind: 'parcel', taken: true }); }
    let plane: THREE.Group | null = null;
    // ghost plane (translucent replay of opponent)
    let ghostPlane: THREE.Group | null = null; let ghostStage = -1;
    const setGhostPlane = (stage: number) => {
      if (ghostPlane && ghostStage === stage) return;
      if (ghostPlane) { scene.remove(ghostPlane); disposeObject3D(ghostPlane); }
      ghostStage = stage; ghostPlane = buildPlane(stage);
      const ghostMat = new THREE.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.42,
        emissive: 0x2266aa, roughness: 0.4, depthWrite: false });
      ghostPlane.traverse(o => { const m = o as THREE.Mesh;
        if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.material = ghostMat; } });
      ghostPlane.visible = false; scene.add(ghostPlane); g.ghostPlane = ghostPlane;
    };
    // wingtip trail
    const trailN = 110; const trailPos = new Float32Array(trailN * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    trail.frustumCulled = false; scene.add(trail);
    const setPlane = (stage: number) => {
      if (plane) { scene.remove(plane); disposeObject3D(plane); }
      plane = buildPlane(stage); scene.add(plane); g.plane = plane;
    };
    setPlane(stageOf(g.save.plane));

    Object.assign(g, { renderer, scene, camera, env, items, hills, banks, coast, roadSegs, dots, bands, ground, groundMat, river, mountains, grass, grassPos, birds, boats, flowers, sun, hemi, sky, skyUniforms, stars, setPlane, setGhostPlane, trail, trailPos,
      pos: new THREE.Vector3(0, 1.35, 0), vel: new THREE.Vector3(), heading: 0, pitch: 0, roll: 0,
      joy: { x: 0, y: 0 }, aimPower: 0, aimAngle: 32, dist: 0, maxDist: 0, coinsGot: 0, ringsGot: 0, combo: 0,
      spawnZ: -60, zone: 0, milestones: new Set<number>(), perfect: false, time: 0, fpsAcc: 0, fpsN: 0, quality: 1 });

    const resetToHangar = () => {
      g.pos.set(0, 1.35, 0); g.vel.set(0, 0, 0); g.heading = 0; g.pitch = 0; g.roll = 0;
      g.dist = 0; g.maxDist = 0; g.coinsGot = 0; g.ringsGot = 0; g.combo = 0; g.spawnZ = -60; g.zone = 0;
      g.milestones = new Set(); g.perfect = false; g.rec = []; g.recT = 0; g.flyT = 0; g.nextMile = 250; g.zoneKey = 0; g.districtKey = -1; g.gap = 0; if (g.ghostPlane) g.ghostPlane.visible = false;
      items.forEach(it => { it.taken = true; it.obj.visible = false; });
      env.forEach(e => { if (e.kind !== 'cloud') { /* keep */ } });
      ground.position.set(0, 0, -200); river.position.set(85, 0.06, -200); mountains.position.set(0, 0, -60);
    };
    g.resetToHangar = resetToHangar; resetToHangar();
    g.snapCam = () => { camPos.set(g.pos.x, g.pos.y + 4.4, g.pos.z + 11.5); };

    const spawnAhead = () => {
      while (g.spawnZ > g.pos.z - 380) {
        const z = g.spawnZ; const roll = Math.random();
        const free = items.filter(i => i.taken);
        if (roll < 0.42) { // coin arc
          const cx = (Math.random() - 0.5) * 36, cy = 6 + Math.random() * 22;
          free.filter(i => i.kind === 'coin').slice(0, 6).forEach((it, k) => {
            it.taken = false; it.obj.visible = true;
            it.obj.position.set(cx + Math.sin(k * 0.7) * 2.5, cy + Math.sin(k * 0.9) * 1.6, z - k * 4); });
        } else if (roll < 0.58) {
          const it = free.find(i => i.kind === 'ring');
          if (it) { it.taken = false; it.obj.visible = true;
            it.obj.position.set((Math.random() - 0.5) * 30, 9 + Math.random() * 20, z); }
        } else if (roll < 0.72) {
          const it = free.find(i => i.kind === 'star');
          if (it) { it.taken = false; it.obj.visible = true;
            it.obj.position.set((Math.random() - 0.5) * 40, 8 + Math.random() * 26, z); }
        } else if (roll < 0.82) {
          const it = free.find(i => i.kind === 'thermal');
          if (it) { it.taken = false; it.obj.visible = true;
            it.obj.position.set((Math.random() - 0.5) * 34, 4 + Math.random() * 10, z); }
        } else if (roll < 0.90) {
          const it = free.find(i => i.kind === 'parcel');
          if (it) { it.taken = false; it.obj.visible = true;
            it.obj.position.set((Math.random() - 0.5) * 30, 8 + Math.random() * 20, z); }
        } else if (roll < 0.96) {
          const it = free.find(i => i.kind === 'balloon');
          if (it) { it.taken = false; it.obj.visible = true;
            it.obj.position.set((Math.random() - 0.5) * 44, 12 + Math.random() * 20, z); }
        }
        g.spawnZ -= 34 + Math.random() * 30;
      }
    };
    g.spawnAhead = spawnAhead;

    let raf = 0; let last = performance.now(); let hudT = 0;
    const camPos = new THREE.Vector3(6.3, 3.7, 7.4);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; g.time += dt;
      // adaptive quality
      g.fpsAcc += dt; g.fpsN++;
      if (g.fpsN >= 90) { const avg = g.fpsAcc / g.fpsN; g.fpsAcc = 0; g.fpsN = 0;
        const baseDpr = Math.min(1.9, devicePixelRatio || 1);
        if (avg > 0.024 && g.quality > 0.5) { g.quality = Math.max(0.5, g.quality - 0.15); renderer.setPixelRatio(baseDpr * g.quality);
          if (g.quality < 0.75 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); (sun.shadow as any).map = null; } }
        else if (avg < 0.0175 && g.quality < 1) { g.quality = Math.min(1, g.quality + 0.1); renderer.setPixelRatio(baseDpr * g.quality);
          if (g.quality >= 0.9 && sun.shadow.mapSize.x < 2048) { sun.shadow.mapSize.set(2048, 2048); sun.shadow.map?.dispose(); (sun.shadow as any).map = null; } } }

      const phaseNow = g.phase as Phase;
      hangar.visible = phaseNow !== 'fly'; // roof must not occlude the chase camera after launch
      const prop = plane?.getObjectByName('prop');
      if (prop) prop.rotation.z += dt * (phaseNow === 'fly' ? 42 : 3);

      if (phaseNow === 'hangar' || phaseNow === 'report') {
        // inside hangar, side-front view out to runway (like reference), gentle sway
        camPos.lerp(new THREE.Vector3(6.3 + Math.sin(g.time * 0.3) * 0.9, 3.7 + Math.sin(g.time * 0.5) * 0.3, 8.2), 0.05);
        camera.position.copy(camPos); camera.lookAt(-0.6, 1.5, -2.5);
        if (plane) { plane.position.set(0, 1.35 + Math.sin(g.time * 1.6) * 0.06, 0); plane.rotation.set(0, Math.sin(g.time * 0.3) * 0.1, 0); }
      } else if (phaseNow === 'aim') {
        const pull = g.aimPower / 100;
        g.pos.set(0, 1.35 + pull * 0.4, pull * 3.2);
        if (plane) { plane.position.copy(g.pos); plane.rotation.set(-THREE.MathUtils.degToRad(g.aimAngle) * 0.55, 0, 0); }
        camPos.lerp(new THREE.Vector3(0, 4.6, 8.6), 0.08);
        camera.position.copy(camPos); camera.lookAt(0, 2.2, -14);
        // trajectory preview
        const v = launchVel(g);
        dots.forEach((d, i) => { const t = i * 0.16;
          d.visible = g.aimPower > 4;
          d.position.set(g.pos.x, g.pos.y + v.y * t - 4.9 * t * t, g.pos.z + v.z * t); });
      } else if (phaseNow === 'fly') {
        dots.forEach(d => d.visible = false);
        stepFlight(g, dt);
        const back = new THREE.Vector3(Math.sin(g.heading), 0, Math.cos(g.heading));
        const desired = g.pos.clone().add(back.multiplyScalar(13.5)).add(new THREE.Vector3(0, 5.2, 0));
        camPos.lerp(desired, 1 - Math.pow(0.0018, dt));
        camera.position.copy(camPos);
        const look = g.pos.clone().add(new THREE.Vector3(-Math.sin(g.heading) * 16, 1.2 + g.pitch * 6, -Math.cos(g.heading) * 16));
        camera.lookAt(look);
        spawnAhead();
        hudT += dt;
        if (hudT > 0.1) { hudT = 0;
          const za = zoneAt(g.maxDist);
          setHud({ dist: Math.floor(g.maxDist), speed: Math.round(g.vel.length() * 3.6),
            alt: Math.max(0, Math.round(g.pos.y)), coins: g.coinsGot, combo: g.combo,
            zone: `${za.zone.icon} ${za.zone.name}${za.lap > 1 ? ` အပတ်${za.lap}` : ''}`,
            gap: Math.round(g.gap || 0), target: g.nextMile || nextMile(g.maxDist),
            zoneNext: `${za.next.icon} ${za.next.name}`, zoneIn: Math.max(0, Math.round(za.nextAt - g.maxDist)),
            energy: Math.round(g.energy ?? 100), parcels: g.parcelsGot || 0, storm: !!g.storm }); }
      }
      if (phaseNow !== 'aim') dots.forEach(d => d.visible = false);
      // bands
      const bp = bands.geometry.attributes.position as THREE.BufferAttribute;
      const showBands = phaseNow === 'hangar' || phaseNow === 'aim';
      bands.visible = showBands;
      if (showBands && plane) {
        bp.setXYZ(0, -3.75, 3.4, -6); bp.setXYZ(1, plane.position.x, plane.position.y, plane.position.z + 1.2);
        bp.setXYZ(2, 3.75, 3.4, -6); bp.needsUpdate = true;
      }
      // env recycle + follow
      const pz = g.pos.z;
      ground.position.z = pz - 200; river.position.z = pz - 200;
      banks.forEach((b, i) => { b.position.z = pz - 200;
        b.position.x = river.position.x + (i === 0 ? -1 : 1) * (23 * river.scale.x + 3); });
      coast.position.z = pz - 200; coast.position.x = river.position.x - 23 * river.scale.x - 12;
      hills.forEach(h => { if (h.position.z > pz + 70) { h.position.z -= 500;
        h.position.x = g.pos.x + (Math.random() - 0.5) * 420;
        if (Math.abs(h.position.x - g.pos.x) < 90) h.position.x += Math.sign(h.position.x-g.pos.x||1)*120;
        if (Math.abs(h.position.x - river.position.x) < 34) h.position.x += 80; } });
      roadSegs.forEach(rd => { if (rd.position.z > pz + 45) { rd.position.z -= 560;
        rd.position.x = g.pos.x - 26 + Math.sin(rd.position.z * 0.02) * 8; } });
      { const za = zoneAt(g.maxDist || 0); const z = za.zone; const k = 1 - Math.pow(0.05, dt);
        river.position.x += ((g.pos.x + z.riverX) - river.position.x) * k;
        river.scale.x += (z.riverW - river.scale.x) * k;
        (scene.fog as THREE.Fog).color.lerp(new THREE.Color(z.fog), k);
        skyUniforms.top.value.lerp(new THREE.Color(...z.skyTop), k);
        skyUniforms.hor.value.lerp(new THREE.Color(...z.skyHor), k);
        sun.intensity += (z.sun - sun.intensity) * k;
        sun.color.lerp(new THREE.Color(z.sunCol), k);
        hemi.intensity += ((z.night ? 0.45 : 0.95) - hemi.intensity) * k;
        groundMat.color.lerp(new THREE.Color(z.ground), k);
        (stars.material as THREE.PointsMaterial).opacity += (z.night * 0.95 - (stars.material as THREE.PointsMaterial).opacity) * k;
        stars.position.set(g.pos.x, 0, pz);
        mountains.scale.setScalar(za.idx === 2 ? 1.35 : 1);
        sunBall.position.set(g.pos.x + 330, za.idx === 4 ? 90 : 340, pz - 560);
        (sunBall.material as THREE.MeshBasicMaterial).color.set(za.idx === 5 ? 0xe8efff : za.idx === 4 ? 0xff9a4e : 0xfff2b0);
      }
      boats.forEach((b, i) => { b.position.z -= dt * (2 + i * 0.4); b.position.y = 0.1 + Math.sin(g.time * 1.3 + i * 2) * 0.12;
        b.position.x += (river.position.x + (i % 2 ? 9 : -9) - b.position.x) * dt * 0.4;
        if (b.position.z > pz + 50) b.position.z -= 470; });
      env.forEach(e => { if (e.kind === 'windmill') { const bl = e.obj.getObjectByName('blades');
        if (bl) bl.rotation.z += dt * 0.9; } });
      // ghost replay + trail
      if (phaseNow === 'fly' && g.opponent && ghostPlane) {
        const pts = (g.opponent as Ghost).pts; const t = g.flyT || 0;
        let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < t) i++;
        const a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
        const f = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
        ghostPlane.visible = true;
        ghostPlane.position.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f);
        ghostPlane.rotation.order = 'YXZ';
        ghostPlane.rotation.set(-(a[5] || 0), a[4] || 0, a[6] || 0);
        g.gap = (-g.pos.z) - (-ghostPlane.position.z);
      } else if (ghostPlane) ghostPlane.visible = false;
      if (phaseNow === 'fly' && plane) {
        for (let i = trailN - 1; i > 0; i--) { trailPos[i * 3] = trailPos[(i - 1) * 3];
          trailPos[i * 3 + 1] = trailPos[(i - 1) * 3 + 1]; trailPos[i * 3 + 2] = trailPos[(i - 1) * 3 + 2]; }
        trailPos[0] = g.pos.x; trailPos[1] = g.pos.y - 0.2; trailPos[2] = g.pos.z + 1.6;
        trailGeo.attributes.position.needsUpdate = true; trail.visible = true;
      } else trail.visible = false;
      mountains.position.z = pz - 60; sky.position.set(g.pos.x, 0, pz);
      sun.position.set(g.pos.x + 70, 95, pz - 60); sun.target.position.copy(g.pos);
      env.forEach(e => {
        if (e.obj.position.z > pz + 55) {
          e.obj.position.z -= 480;
          if (e.kind === 'cloud') { e.obj.position.x = g.pos.x + (Math.random() - 0.5) * 340; }
          else { let x = g.pos.x + (Math.random() - 0.5) * 300; if (Math.abs(x - g.pos.x) < 13) x += 18;
            // never place trees/houses/villages in the river
            const riverHalf = 23 * river.scale.x + 6;
            if (Math.abs(x - river.position.x) < riverHalf) x = river.position.x + (x < river.position.x ? -riverHalf - 8 : riverHalf + 8);
            e.obj.position.x = x;
            if (e.kind === 'landmark') e.obj.scale.setScalar(zoneAt(g.maxDist || 0).idx === 3 ? 1.5 : 1);
            if (e.kind === 'bridge') { e.obj.position.x = river.position.x; e.obj.rotation.y = Math.PI / 2; e.obj.scale.setScalar(2.6); } }
        }
        if (e.kind === 'cloud') e.obj.position.x += dt * 1.1;
      });
      grassPos.forEach((p, i) => { if (p.z > pz + 40) { p.z -= 480; p.x = g.pos.x + (Math.random() - 0.5) * 240;
          dummy.position.copy(p); dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix); grass.instanceMatrix.needsUpdate = true; } });
      birds.forEach((b, i) => { b.position.x += Math.sin(g.time * 0.4 + i) * dt * 3; b.position.z -= dt * 2;
        if (b.position.z > pz + 40) b.position.z -= 440;
        const flap = Math.sin(g.time * 9 + i * 2) * 0.65;
        const wl = b.getObjectByName('wl'), wr = b.getObjectByName('wr');
        if (wl) wl.rotation.z = flap; if (wr) wr.rotation.z = -flap; });
      items.forEach(it => { if (!it.taken) { it.obj.rotation.y += dt * (it.kind === 'coin' ? 3.4 : 0.8);
        if (it.kind === 'balloon') it.obj.position.y += Math.sin(g.time * 0.9 + it.obj.position.z) * dt * 0.7;
        if (it.kind === 'thermal') it.obj.rotation.y += dt * 2.2;
        if (it.obj.position.z > pz + 30) { it.taken = true; it.obj.visible = false; } } });

      // districts: recycle ahead, animate cars/people/animals/boats, named-place banner
      (g.districtGroups as THREE.Group[]).forEach((dg,i)=>{
        if(dg.position.z > pz + 190){ dg.position.z -= DISTRICT_LEN*DISTRICTS.length;
          dg.position.x = Math.round(g.pos.x/40)*40; }
      });
      (g.districtMovers as Mover[]).forEach(mv=>{
        const cur=mv.axis==='z'?mv.obj.position.z:mv.obj.position.x;
        let nxt=cur+mv.dir*mv.speed*dt;
        if(nxt>mv.max){nxt=mv.max;mv.dir=-1; if(mv.axis==='z')mv.obj.rotation.y=Math.PI; else mv.obj.rotation.y=-Math.PI/2;}
        if(nxt<mv.min){nxt=mv.min;mv.dir=1; if(mv.axis==='z')mv.obj.rotation.y=0; else mv.obj.rotation.y=Math.PI/2;}
        if(mv.axis==='z')mv.obj.position.z=nxt; else mv.obj.position.x=nxt;
        if(mv.bob)mv.obj.position.y=Math.abs(Math.sin(g.time*7+mv.min))*0.14;
      });
      if(phaseNow==='fly'){
        const dk=Math.floor((g.maxDist+50)/DISTRICT_LEN);
        if(dk!==(g.districtKey??-1)){ g.districtKey=dk;
          const d=DISTRICTS[dk%DISTRICTS.length];
          const nm=d.names[Math.floor(dk/DISTRICTS.length)%d.names.length];
          if(dk>0){ g.showBanner?.(`${d.icon} ${nm}`,2300); sfx.fanfare(); }
          g.districtName=nm;
        }
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => { camera.aspect = mount.clientWidth / mount.clientHeight; camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight); };
    addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onResize);
      disposeObject3D(scene); sun.shadow.map?.dispose();
      (scene.environment as THREE.Texture | null)?.dispose?.();
      renderer.dispose(); renderer.forceContextLoss();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function launchVel(g: any) {
    const s = g.save as Save;
    const power = 15 + (g.aimPower / 100) * (21 + s.sling * 1.7);
    const a = THREE.MathUtils.degToRad(g.aimAngle);
    return new THREE.Vector3(0, Math.sin(a) * power, -Math.cos(a) * power);
  }

  function stepFlight(g: any, dt: number) {
    g.flyT = (g.flyT || 0) + dt; g.recT = (g.recT || 0) + dt;
    if (g.recT >= 0.12 && (g.rec?.length ?? 0) < 4000) { g.recT = 0;
      (g.rec = g.rec || []).push([+g.flyT.toFixed(2), +g.pos.x.toFixed(1), +g.pos.y.toFixed(1),
        +g.pos.z.toFixed(1), +g.heading.toFixed(2), +g.pitch.toFixed(2), +g.roll.toFixed(2)]); }
    const s = g.save as Save; const stage = stageOf(s.plane);
    const speed = g.vel.length();
    // joystick: x roll/yaw, y pitch (up = climb)
    g.roll = THREE.MathUtils.lerp(g.roll, -g.joy.x * 0.95, 1 - Math.pow(0.002, dt));
    g.heading -= g.joy.x * dt * (0.55 + stage * 0.06);
    const targetPitch = g.joy.y * 0.62;
    g.pitch = THREE.MathUtils.lerp(g.pitch, targetPitch, 1 - Math.pow(0.01, dt));
    // velocity direction follows heading+pitch, speed physics
    const lift = 5.9 + s.plane * 0.55;
    // --- v3 balance: energy/fuel + quadratic drag + soft speed cap ---
    // Flights must end naturally; upgrades extend range, not infinite speed.
    g.maxSp = 46 + stage * 3.2 + s.plane * 0.35;            // ~170-300 km/h ceiling
    if (g.energy === undefined) g.energy = 100;
    const climbLoad = Math.max(0, Math.sin(g.pitch)) * 1.6;
    const drain = dt * (2.35 - Math.min(0.85, s.plane * 0.05) + climbLoad + Math.abs(g.joy.x) * 0.4);
    g.energy = Math.max(0, g.energy - drain);                 // ~55-80s powered flight
    const thrust = g.energy > 0 && stage >= 1 ? 1.15 + stage * 0.17 : 0;
    let sp = (g.sp ?? speed);
    const drag = 0.85 + sp * 0.028 + sp * sp * 0.00085;       // quadratic: fast = costly
    sp += dt * (thrust - drag) - Math.sin(g.pitch) * dt * 7.2;
    if (sp > g.maxSp) sp = Math.max(g.maxSp, sp - dt * 22);   // soft cap, no 940 km/h
    sp = Math.max(0, sp); g.sp = sp;
    // boss storm: every 2600m a storm band pushes/drains for ~350m
    const stormBand = Math.floor(g.maxDist / 2600);
    g.storm = g.maxDist > 1200 && (g.maxDist % 2600) > 2250;
    if (g.storm) { g.heading += Math.sin(g.time * 2.7) * dt * 0.22;
      g.energy = Math.max(0, g.energy - dt * 1.1); g.sp = Math.max(0, g.sp - dt * 1.4);
      if (g.stormBand !== stormBand) { g.stormBand = stormBand;
        g.showBanner?.('⛈️ မုန်တိုင်း! ထိန်းပြီး ဖြတ်ပါ', 2200); sfx.crash(); } }
    const sink = Math.max(0.55, 10.6 - lift * Math.min(1, sp / 24)) + (g.energy <= 0 ? 2.0 : 0);
    const targetVy = Math.sin(g.pitch) * sp - sink * 0.85;
    g.vy = THREE.MathUtils.lerp(g.vy ?? 0, targetVy, 1 - Math.pow(0.02, dt));
    g.vel.set(-Math.sin(g.heading) * sp, g.vy, -Math.cos(g.heading) * sp);
    g.pos.x += g.vel.x * dt; g.pos.z += g.vel.z * dt; g.pos.y += g.vy * dt;
    if (g.pos.y > 85) { g.pos.y = 85; }
    g.dist = Math.hypot(g.pos.x, g.pos.z);
    g.maxDist = Math.max(g.maxDist, g.dist);
    // endless cycling zones - always a next zone ahead
    const za = zoneAt(g.maxDist); const zoneKey = Math.floor(g.maxDist / ZONE_LEN);
    if (zoneKey !== (g.zoneKey ?? 0)) { g.zoneKey = zoneKey; g.zone = za.idx;
      g.showBanner?.(`${za.zone.icon} ${za.zone.name}`, 2000); sfx.fanfare(); }
    while (g.maxDist >= (g.nextMile ?? 250)) { const m = g.nextMile ?? 250;
      const prize = Math.round(m / 5); g.coinsGot += prize;
      g.showBanner?.(`🎯 ${m}m · +${prize} 🪙`, 1700); sfx.ring(3); g.nextMile = nextMile(m); }
    if (g.maxDist > s.best && s.best > 50 && !g.milestones.has(-1)) { g.milestones.add(-1);
      g.showBanner?.('🏆 စံချိန်သစ်!', 2000); sfx.fanfare(); }
    // plane transform
    if (g.plane) { g.plane.position.copy(g.pos);
      g.plane.rotation.order = 'YXZ';
      g.plane.rotation.set(-g.pitch - Math.atan2(Math.max(-8, g.vel.y), Math.max(6, sp)) * 0.35, g.heading, g.roll); }
    // collect
    (g.items as any[]).forEach(it => {
      if (it.taken) return;
      const d = it.obj.position.distanceTo(g.pos);
      if (it.kind === 'coin' && d < 2.6) { it.taken = true; it.obj.visible = false; g.coinsGot += 5; sfx.coin(); }
      else if (it.kind === 'star' && d < 3) { it.taken = true; it.obj.visible = false; g.coinsGot += 25;
        g.sp = Math.min(g.maxSp || 60, (g.sp || 0) + 4); g.energy = Math.min(100, (g.energy ?? 100) + 5); g.showBanner?.('⭐ +25 · စွမ်းအင် +10', 1200); sfx.ring(2); }
      else if (it.kind === 'ring' && d < 3.4) { it.taken = true; it.obj.visible = false;
        g.combo++; g.ringsGot++; const bonus = 20 * g.combo; g.coinsGot += bonus;
        g.sp = Math.min(g.maxSp || 60, (g.sp || 0) + 3.5); g.energy = Math.min(100, (g.energy ?? 100) + 6); sfx.ring(g.combo); g.showBanner?.(`⭕ Combo x${g.combo} · +${bonus}`, 1300); }
      else if (it.kind === 'thermal' && d < 4.2) { it.taken = true; it.obj.visible = false;
        g.sp = Math.min(g.maxSp || 60, (g.sp || 0) + 2); g.vy = Math.max(g.vy || 0, 6); g.energy = Math.min(100, (g.energy ?? 100) + 3); sfx.ring(4); g.showBanner?.('🌀 လေပူစီးကြောင်း', 1200); }
      else if (it.kind === 'parcel' && d < 3.4) { it.taken = true; it.obj.visible = false;
        g.parcelsGot = (g.parcelsGot || 0) + 1; g.coinsGot += 35;
        g.energy = Math.min(100, (g.energy ?? 100) + 4); sfx.ring(3);
        g.showBanner?.(`📦 စာထုပ် ${g.parcelsGot} ထုပ် · +35 🪙`, 1500); }
      else if (it.kind === 'balloon' && d < 3.2) { it.taken = true; it.obj.visible = false;
        g.sp = (g.sp || 0) * 0.62; g.combo = 0; g.energy = Math.max(0, (g.energy ?? 100) - 8); sfx.crash(); g.showBanner?.('🎈 တိုက်မိပြီ · အရှိန်ကျ', 1300); }
    });
    // ground contact
    if (g.pos.y <= 1.1) {
      g.pos.y = 1.1;
      const gentle = (g.vy ?? 0) > -7 && sp < 26;
      finishFlight(g, gentle);
    }
  }

  function finishFlight(g: any, landed: boolean) {
    if (g.phase !== 'fly') return;
    const s = { ...(g.save as Save) };
    const dist = Math.floor(g.maxDist);
    const incomeMult = 1 + (s.income - 1) * 0.5;
    const distCoins = Math.round(dist * 0.55 * incomeMult);
    const perfectBonus = g.perfect ? 60 : 0;
    const landBonus = landed ? 40 : 0;
    const total = distCoins + g.coinsGot + perfectBonus + landBonus;
    const newBest = dist > s.best;
    const nearMiss = !newBest && s.best - dist > 0 && s.best - dist <= 60;
    s.coins += total; s.best = Math.max(s.best, dist); s.flights++;
    s.totalCoins += g.coinsGot; s.totalRings += g.ringsGot;
    s.missions = { ...s.missions, fly3: (s.missions.fly3 || 0) + 1,
      coin20: (s.missions.coin20 || 0) + Math.floor(g.coinsGot / 5), ring2: (s.missions.ring2 || 0) + g.ringsGot };
    if (s.flights % 3 === 0) s.chest++;
    s.board = [...(s.board || []), { d: dist, date: today() }].sort((a, b) => b.d - a.d).slice(0, 10);
    const opp = g.opponent as Ghost | null;
    const ghostWin = opp ? dist > opp.dist : null;
    const ghostMargin = opp ? dist - opp.dist : 0;
    const chal = challengeOf(s.challenge || 0);
    const chalDone = chal.test({ dist, rings: g.ringsGot, got: g.coinsGot, combo: g.combo, perfect: g.perfect });
    let chalReward = 0;
    if (chalDone) { chalReward = chal.reward; s.coins += chalReward; s.challenge = (s.challenge || 0) + 1; }
    if (newBest && (g.rec?.length ?? 0) > 4) {
      const gh: Ghost = { name: 'ကိုယ့်စံချိန်', dist, stage: stageOf(s.plane), pts: g.rec };
      try { localStorage.setItem('plane3d-ghost', JSON.stringify(gh)); } catch { /* full */ }
      setMyGhost(gh);
    }
    // story chapter progress: parcels + distance
    const chap = chapterOf(s.chapter || 0);
    const parcelsGot = g.parcelsGot || 0;
    s.parcels = (s.parcels || 0) + parcelsGot; s.letters = (s.letters || 0) + parcelsGot;
    let chapDone = false, chapReward = 0;
    if ((s.chapter || 0) < CHAPTERS.length && parcelsGot >= chap.need && dist >= chap.dist) {
      chapDone = true; chapReward = chap.reward; s.coins += chapReward; s.chapter = (s.chapter || 0) + 1; }
    const newAch = ACH.filter(a => !s.ach.includes(a.id) && a.test(s));
    newAch.forEach(a => s.ach.push(a.id));
    s.lastSeen = Date.now();
    persist(s);
    if (landed) sfx.land(); else sfx.crash();
    if (newBest) { sfx.fanfare(); setConfetti(c => c + 1); }
    setReport({ dist, distCoins, got: g.coinsGot, perfectBonus, landBonus, total, landed, newBest, nearMiss,
      best: s.best, rings: g.ringsGot, combo: g.combo, newAch: newAch.map(a => a.label), chest: s.chest > 0,
      oppName: opp?.name, oppDist: opp?.dist, ghostWin, ghostMargin,
      chalLabel: chal.label, chalDone, chalReward, nextChal: challengeOf(s.challenge || 0).label,
      nextTarget: nextMile(dist), zoneNext: zoneAt(dist).next.name, parcelsGot,
      chapTitle: chap.title, chapNeed: chap.need, chapDist: chap.dist, chapDone, chapReward,
      nextChap: (s.chapter || 0) < CHAPTERS.length ? chapterOf(s.chapter || 0).title : 'ဇာတ်လမ်း ပြီးပြီ — အဆုံးမရှိ ပျံပါ',
      endReason: landed ? 'စွမ်းအင်ကုန်ပြီး ချောမွေ့စွာ ဆင်းသက်တယ်' : 'အရှိန်ကျပြီး မြေပြင်ထိတယ်' });
    setPhase('report'); g.phase = 'report';
    setSpin(null);
  }

  const startAim = () => { sfx.pop(); G.current.resetToHangar?.(); setAim({ power: 0, angle: 32 });
    G.current.aimPower = 0; G.current.aimAngle = 32; setPhase('aim'); };
  const launch = () => {
    const g = G.current; if (g.aimPower < 8) { showToast('နောက်ကို ဆွဲပြီး အားဖြည့်ပါ'); return; }
    g.vel.copy(launchVel(g)); g.sp = Math.hypot(g.vel.x, g.vel.z); g.vy = g.vel.y; if (G.current.snapCam) G.current.snapCam(); g.heading = 0; g.pitch = THREE.MathUtils.degToRad(g.aimAngle) * 0.7;
    g.perfect = g.aimPower >= 82 && g.aimPower <= 96 && g.aimAngle >= 28 && g.aimAngle <= 42;
    if (g.perfect) { setBanner('🎯 PERFECT LAUNCH! +60'); setTimeout(() => setBanner(''), 1800); }
    g.rec = []; g.flyT = 0; g.nextMile = 250; g.zoneKey = 0; g.districtKey = -1; g.energy = 100; g.parcelsGot = 0; g.storm = false; g.stormBand = -1;
    if (g.opponent) g.setGhostPlane?.(g.opponent.stage);
    sfx.launch(); setPhase('fly'); g.phase = 'fly'; g.spawnAhead?.();
  };
  const buy = (kind: 'sling' | 'plane' | 'income', base: number) => {
    const s = { ...save }; const lv = s[kind]; if (lv >= MAXLV) { showToast('အမြင့်ဆုံး အဆင့် ရောက်ပြီ'); return; }
    const c = cost(lv, base); if (s.coins < c) { showToast('ဒင်္ဂါး မလုံလောက်ဘူး — ပျံပြီး စုပါ'); return; }
    s.coins -= c; s[kind] = lv + 1; persist(s); sfx.buy();
    if (kind === 'plane') { const st = stageOf(s.plane);
      G.current.setPlane?.(st);
      if (st > stageOf(lv)) { setBanner(`✨ Evolution! ${STAGES[st].name} ဖြစ်သွားပြီ!`); sfx.fanfare(); setConfetti(c => c + 1);
        setTimeout(() => setBanner(''), 2600); } }
  };
  const claimMission = (m: typeof MISSIONS[0]) => {
    if ((save.missions[m.id] || 0) < m.goal || save.claimed.includes(m.id)) return;
    persist({ ...save, coins: save.coins + m.reward, claimed: [...save.claimed, m.id] });
    sfx.fanfare(); showToast(`🎁 မစ်ရှင်ဆု +${m.reward} ဒင်္ဂါး`);
  };
  const openChest = () => {
    if (save.chest <= 0) return;
    const prize = 120 + Math.floor(Math.random() * 220);
    persist({ ...save, chest: save.chest - 1, coins: save.coins + prize });
    setChestOpen(prize); sfx.fanfare(); setConfetti(c => c + 1);
  };
  const doSpin = () => {
    if (spin !== null) return;
    const prizes = [30, 60, 100, 50, 150, 40, 80, 250];
    const idx = Math.floor(Math.random() * prizes.length);
    setSpin(idx);
    setTimeout(() => { persist({ ...G.current.save, coins: G.current.save.coins + prizes[idx] });
      sfx.fanfare(); showToast(`🎡 ကံစမ်းဆု +${prizes[idx]} ဒင်္ဂါး`); }, 900);
  };

  const shareGhost = async () => {
    const gh = myGhost; if (!gh) { showToast('အရင် စံချိန်တင် ပျံပါ — ghost သိမ်းပေးမယ်'); return; }
    const link = `${location.origin}${location.pathname}?plane3d=1&ghost=${encodeGhost(gh)}`;
    try { await navigator.clipboard.writeText(link); showToast('🔗 Challenge link ကူးပြီးပြီ — သူငယ်ချင်းကို ပို့ပါ'); }
    catch { showToast('Link ကူးမရဘူး'); }
  };
  /* aim drag */
  const aimDrag = useRef<{ y: number; x: number } | null>(null);
  const onAimDown = (e: React.PointerEvent) => { aimDrag.current = { y: e.clientY, x: e.clientX }; };
  const onAimMove = (e: React.PointerEvent) => {
    if (!aimDrag.current) return;
    const dy = e.clientY - aimDrag.current.y, dx = e.clientX - aimDrag.current.x;
    const power = Math.max(0, Math.min(100, dy * 0.55));
    const angle = Math.max(12, Math.min(58, 32 + dx * 0.12 + dy * 0.02));
    G.current.aimPower = power; G.current.aimAngle = angle; setAim({ power, angle });
  };
  const onAimUp = () => { if (aimDrag.current && G.current.aimPower > 8) launch(); aimDrag.current = null; };
  const onAimCancel = () => { aimDrag.current = null; G.current.aimPower = 0; setAim({ power: 0, angle: 32 }); };
  /* joystick */
  const joyRef = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const joyDown = (e: React.PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    joyRef.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; joyMove(e); };
  const joyMove = (e: React.PointerEvent) => { const j = joyRef.current; if (!j || e.pointerId !== j.id) return;
    let dx = (e.clientX - j.cx) / 52, dy = (e.clientY - j.cy) / 52;
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    G.current.joy = { x: dx, y: -dy }; setJoyPos({ x: dx * 38, y: dy * 38 }); };
  const joyUp = (e?: React.PointerEvent) => { if (e && joyRef.current && e.pointerId !== joyRef.current.id) return;
    joyRef.current = null; G.current.joy = { x: 0, y: 0 }; setJoyPos({ x: 0, y: 0 }); };

  const stage = stageOf(save.plane);
  const nextStage = stage < STAGES.length - 1 ? STAGES[stage + 1] : null;
  const progress = save.best > 0 ? Math.min(100, (hud.dist / save.best) * 100) : Math.min(100, hud.dist / 5);

  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', fontFamily: 'system-ui, sans-serif',
      userSelect: 'none', WebkitUserSelect: 'none', touchAction: 'none', background: '#8fd0f5' }}>
      <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />
      <style>{`@keyframes fall{0%{transform:translateY(-10vh) rotate(0)}100%{transform:translateY(110vh) rotate(720deg)}}
        @keyframes popIn{0%{transform:scale(.7);opacity:0}70%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}
        @keyframes floaty{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
        @keyframes bannerIn{0%{transform:translate(-50%,-24px) scale(.8);opacity:0}100%{transform:translate(-50%,0) scale(1);opacity:1}}`}</style>
      {confetti > 0 && <div key={confetti} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 40 }}>
        {Array.from({ length: 42 }).map((_, i) => <div key={i} style={{ position: 'absolute', left: `${(i * 37) % 100}%`, top: 0,
          width: 9, height: 14, borderRadius: 2, background: ['#e34f4f', '#f2c14e', '#4e9a3d', '#3d9fd6', '#e87ab0'][i % 5],
          animation: `fall ${1.6 + (i % 7) * 0.22}s ${i * 0.03}s ease-in forwards` }} />)}
      </div>}
      {banner && <div style={{ position: 'absolute', top: 'calc(64px + env(safe-area-inset-top, 0px))', left: '50%', transform: 'translateX(-50%)', zIndex: 35,
        maxWidth: 'min(88vw, 430px)', textAlign: 'center', lineHeight: 1.35,
        background: 'linear-gradient(180deg,#ffb52e,#f08c1e)', color: '#fff', fontWeight: 900, fontSize: 'clamp(15px,4.4vw,20px)',
        padding: '9px 18px', borderRadius: 20, boxShadow: '0 6px 20px rgba(0,0,0,.3)',
        animation: 'bannerIn .3s ease-out', textShadow: '0 2px 3px rgba(0,0,0,.35)' }}>{banner}</div>}
      {toast && <div style={{ position: 'absolute', bottom: '47%', left: '50%', transform: 'translateX(-50%)', zIndex: 36,
        background: 'rgba(20,30,50,.92)', color: '#fff', fontWeight: 700, fontSize: 15, padding: '10px 18px',
        borderRadius: 14, maxWidth: 'min(90vw, 430px)', textAlign: 'center', lineHeight: 1.55 }}>{toast}</div>}

      {/* top bar */}
      <div style={{ position: 'absolute', top: 'calc(10px + env(safe-area-inset-top, 0px))', left: 'calc(10px + env(safe-area-inset-left, 0px))', right: 'calc(10px + env(safe-area-inset-right, 0px))', display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', zIndex: 20 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ background: 'rgba(20,40,70,.55)', color: '#ffd94e', fontWeight: 900, fontSize: 17,
            padding: '6px 12px 6px 8px', borderRadius: 999, backdropFilter: 'blur(4px)', whiteSpace: 'nowrap' }}>🪙 {save.coins}</div>
          <div style={{ background: 'rgba(20,40,70,.55)', color: '#fff', fontWeight: 800, fontSize: 14,
            padding: '8px 10px', borderRadius: 999, whiteSpace: 'nowrap' }}>🏆 {save.best}m</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { muted = !muted; localStorage.setItem('plane3d-muted', muted ? '1' : '0'); setIsMuted(muted); }}
            style={iconBtn}>{isMuted ? '🔇' : '🔊'}</button>
          <button onClick={() => setShowMissions(v => !v)} style={iconBtn}>🎯</button>
          <button onClick={() => setShowAch(v => !v)} style={iconBtn}>🏅</button>
          <button onClick={() => setShowBoard(v => !v)} style={iconBtn}>📊</button>
          <button onClick={() => setShowStory(v => !v)} style={iconBtn}>📖</button>
        </div>
      </div>

      {showMissions && <div style={panel}>
        <div style={{ fontWeight: 900, fontSize: 18, marginBottom: 8 }}>🎯 နေ့စဉ်မစ်ရှင်</div>
        {MISSIONS.map(m => { const cur = Math.min(m.goal, save.missions[m.id] || 0); const done = cur >= m.goal;
          const claimed = save.claimed.includes(m.id);
          return <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid #e5e9f2' }}>
            <div style={{ flex: 1 }}><div style={{ fontWeight: 700 }}>{m.label}</div>
              <div style={{ height: 8, background: '#e5e9f2', borderRadius: 99, marginTop: 4 }}>
                <div style={{ width: `${(cur / m.goal) * 100}%`, height: '100%', borderRadius: 99, background: '#4e9a3d' }} /></div>
              <div style={{ fontSize: 12, color: '#667' }}>{cur}/{m.goal} · ဆု 🪙{m.reward}</div></div>
            <button disabled={!done || claimed} onClick={() => claimMission(m)}
              style={{ ...smallBtn, opacity: done && !claimed ? 1 : 0.45 }}>{claimed ? 'ယူပြီး' : 'ယူမယ်'}</button>
          </div>; })}
        <button onClick={() => setShowMissions(false)} style={{ ...smallBtn, marginTop: 8, width: '100%' }}>ပိတ်မယ်</button>
      </div>}
      {showAch && <div style={panel}>
        <div style={{ fontWeight: 900, fontSize: 18, marginBottom: 8 }}>🏅 အောင်မြင်မှုများ</div>
        {ACH.map(a => <div key={a.id} style={{ padding: '7px 0', borderTop: '1px solid #e5e9f2', fontWeight: 700,
          color: save.ach.includes(a.id) ? '#2e7d32' : '#99a' }}>
          {save.ach.includes(a.id) ? '✅' : '🔒'} {a.label}</div>)}
        <button onClick={() => setShowAch(false)} style={{ ...smallBtn, marginTop: 8, width: '100%' }}>ပိတ်မယ်</button>
      </div>}

      {showBoard && <div style={panel}>
        <div style={{ fontWeight: 900, fontSize: 18, marginBottom: 4 }}>📊 အဆင့်ဇယား</div>
        <div style={{ fontSize: 12, color: '#667', marginBottom: 6 }}>ကိုယ့်စံချိန်များ + Bot ပြိုင်ဘက်များ (ဖုန်းထဲမှာပဲ သိမ်းထားတာ)</div>
        {[...(save.board || []).map(b => ({ name: '🧑 ကိုယ်', d: b.d, me: true })),
          ...BOTS.map(b => ({ name: `🤖 ${b.name}`, d: b.dist, me: false }))]
          .sort((a, b) => b.d - a.d).slice(0, 10)
          .map((r, i) => <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0',
            borderTop: '1px solid #e5e9f2', fontWeight: r.me ? 900 : 700, color: r.me ? '#1a5fb4' : '#333' }}>
            <span>{['🥇','🥈','🥉'][i] || `${i + 1}.`} {r.name}</span><span>{r.d}m</span></div>)}
        {(save.board || []).length === 0 && <div style={{ padding: '8px 0', color: '#667' }}>ပျံပြီးရင် ကိုယ့်စံချိန် ဒီမှာ ပေါ်မယ်</div>}
        <button onClick={() => setShowBoard(false)} style={{ ...smallBtn, marginTop: 8, width: '100%' }}>ပိတ်မယ်</button>
      </div>}

{showStory && <div style={{ ...panel, maxHeight: '78vh', overflowY: 'auto' }}>
        <div style={{ fontWeight: 900, fontSize: 18 }}>📖 မြန်မာ့ကောင်းကင် စာပို့ခရီး</div>
        <div style={{ fontSize: 13, color: '#667', margin: '4px 0 8px' }}>
          လေယာဉ်မှူး မောင်လင်း · စက်ပြင် မစန္ဒာ · 📦 စုစုပေါင်း {save.parcels || 0} ထုပ် ပို့ပြီး</div>
        {CHAPTERS.map((c, i) => { const done = i < (save.chapter || 0); const cur = i === (save.chapter || 0);
          return <div key={c.title} style={{ padding: '9px 10px', borderRadius: 12, marginTop: 7,
            background: cur ? '#fff4d6' : done ? '#e8f6e8' : '#f2f4f8', opacity: done || cur ? 1 : 0.62 }}>
            <div style={{ fontWeight: 900 }}>{done ? '✅' : cur ? '▶️' : '🔒'} {c.title}</div>
            {(done || cur) && <><div style={{ fontSize: 13, marginTop: 3 }}><b>{c.who}:</b> “{c.line}”</div>
            <div style={{ fontSize: 12.5, color: '#556', marginTop: 3 }}>
              📦 စာထုပ် {c.need} ထုပ် ကောက် + {c.dist}m ပျံ → ဆု 🪙{c.reward}</div></>}
          </div>; })}
        <button onClick={() => setShowStory(false)} style={{ ...smallBtn, marginTop: 10, width: '100%' }}>ပိတ်မယ်</button>
      </div>}
      {phase === 'hangar' && <>
        <div style={{ position: 'absolute', top: 58, left: 12, zIndex: 15, background: 'linear-gradient(180deg,#d9b078,#b98a5a)',
          color: '#4a2f16', fontWeight: 900, padding: '8px 16px', borderRadius: 10, fontSize: 16,
          boxShadow: '0 4px 12px rgba(0,0,0,.25)' }}>✈️ {STAGES[stage].name} · Lv.{save.plane}</div>
        {nextStage && <div style={{ position: 'absolute', top: 152, left: 12, zIndex: 15, background: 'rgba(20,40,70,.55)', lineHeight: 1.4,
          color: '#cfe8ff', fontWeight: 700, padding: '6px 12px', borderRadius: 10, fontSize: 13 }}>
          နောက်တစ်ဆင့်: <span style={{ filter: 'brightness(0) opacity(.65)' }}>✈️</span> {nextStage.name} (Lv.{(stage + 1) * 2 + 1})</div>}
        <button onClick={startAim} style={{ position: 'absolute', top: '34%', left: '50%', transform: 'translateX(-50%)', zIndex: 15,
          background: 'none', border: 'none', color: '#fff', fontWeight: 900, fontSize: 34, letterSpacing: 1,
          textShadow: '0 3px 0 rgba(0,0,0,.35), 0 6px 18px rgba(0,0,0,.4)', animation: 'floaty 1.6s ease-in-out infinite', cursor: 'pointer' }}>
          ပျံဖို့ နှိပ်ပါ<br /><span style={{ fontSize: 15, fontWeight: 700 }}>TAP TO FLY</span></button>
        {offline > 0 && <div style={{ position: 'absolute', top: '52%', left: '50%', transform: 'translateX(-50%)', zIndex: 15,
          background: 'rgba(20,40,70,.75)', color: '#ffd94e', fontWeight: 800, padding: '8px 16px', borderRadius: 12 }}>
          🌙 မကစားတုန်း စုထားတာ +🪙{offline}</div>}
        {save.chest > 0 && <button onClick={openChest} style={{ position: 'absolute', right: 14, top: '42%', zIndex: 16,
          background: 'linear-gradient(180deg,#ffb52e,#f08c1e)', border: 'none', borderRadius: 16, color: '#fff',
          fontWeight: 900, fontSize: 15, padding: '12px 14px', boxShadow: '0 6px 16px rgba(0,0,0,.3)',
          animation: 'floaty 1.2s ease-in-out infinite', cursor: 'pointer' }}>🧰 ရတနာသေတ္တာ ×{save.chest}<br />ဖွင့်မယ်</button>}
        {chestOpen !== null && <div style={{ position: 'absolute', inset: 0, zIndex: 38, display: 'grid', placeItems: 'center',
          background: 'rgba(10,20,40,.45)' }} onClick={() => setChestOpen(null)}>
          <div style={{ background: '#fff', borderRadius: 22, padding: 26, textAlign: 'center', animation: 'popIn .35s' }}>
            <div style={{ fontSize: 56 }}>🧰✨</div>
            <div style={{ fontWeight: 900, fontSize: 22 }}>+🪙 {chestOpen}</div>
            <button style={{ ...smallBtn, marginTop: 12 }}>ကောင်းပြီ</button></div></div>}
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 'calc(132px + env(safe-area-inset-bottom, 0px))', zIndex: 15, display: 'flex', gap: 8, lineHeight: 1.4 }}>
          <div style={{ flex: 1.15, background: 'rgba(20,40,70,.72)', color: '#fff', borderRadius: 16, padding: '8px 11px',
            backdropFilter: 'blur(4px)' }}>
            <div style={{ fontWeight: 900, fontSize: 12.5, color: '#ffd94e', lineHeight: 1.35 }}>🎯 နောက်ပန်းတိုင် {nextMile(save.best)}m
              <span style={{ color: '#cfe8ff', fontWeight: 700 }}> · ဆု 🪙{Math.round(nextMile(save.best) / 5)}</span></div>
            <div style={{ fontWeight: 700, fontSize: 12, marginTop: 3, lineHeight: 1.35 }}>⚔️ စိန်ခေါ်မှု: {challengeOf(save.challenge || 0).label}
              <span style={{ color: '#7CFC9A' }}> +🪙{challengeOf(save.challenge || 0).reward}</span></div>
            <div style={{ fontSize: 12.5, color: '#ffe9a0', marginTop: 3, fontWeight: 800 }}>
              📖 {chapterOf(save.chapter || 0).title}: 📦{chapterOf(save.chapter || 0).need} + {chapterOf(save.chapter || 0).dist}m</div>
          </div>
          <div style={{ flex: 1, background: 'rgba(20,40,70,.72)', color: '#fff', borderRadius: 16, padding: '9px 12px',
            backdropFilter: 'blur(4px)' }}>
            <div style={{ fontWeight: 900, fontSize: 14, color: '#9fe8ff' }}>👻 Ghost ပြိုင်ပွဲ</div>
            <div style={{ fontWeight: 700, fontSize: 13, marginTop: 2 }}>
              {opponent ? `${opponent.name} · ${opponent.dist}m` : 'စံချိန်မရှိသေး — ပျံရင် ghost သိမ်းမယ်'}</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button onClick={() => { const opts = ghostOptions(); let n = ghostIdx;
                  for (let k = 0; k < opts.length; k++) { n = (n + 1) % opts.length; if (opts[n]) break; }
                  setGhostIdx(n); sfx.pop(); }}
                style={{ flex: 1, border: 'none', borderRadius: 10, padding: '7px 4px', fontWeight: 900, fontSize: 13,
                  background: '#3d9fd6', color: '#fff', cursor: 'pointer' }}>ပြိုင်ဘက် ပြောင်းမယ်</button>
              <button onClick={shareGhost}
                style={{ flex: 1, border: 'none', borderRadius: 10, padding: '7px 4px', fontWeight: 900, fontSize: 13,
                  background: '#8a3fd6', color: '#fff', cursor: 'pointer' }}>🔗 ပို့မယ်</button>
            </div>
            {sharedGhost && ghostIdx !== -1 && <button onClick={() => setGhostIdx(-1)}
              style={{ width: '100%', marginTop: 6, border: 'none', borderRadius: 10, padding: '7px 4px', fontWeight: 900,
                fontSize: 13, background: '#e87ab0', color: '#fff', cursor: 'pointer' }}>
              💌 {sharedGhost.name} ({sharedGhost.dist}m) နဲ့ ပြိုင်မယ်</button>}
          </div>
        </div>
        {/* upgrade cards */}
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', zIndex: 15, display: 'flex', gap: 10, justifyContent: 'center', lineHeight: 1.3 }}>
          {([
            { kind: 'sling' as const, icon: '🏹', label: 'လေးခွ', base: 180, grad: 'linear-gradient(180deg,#ffb52e,#f08c1e)' },
            { kind: 'plane' as const, icon: '✈️', label: 'လေယာဉ်', base: 180, grad: 'linear-gradient(180deg,#4fc3e8,#2b8fd6)' },
            { kind: 'income' as const, icon: '🪙', label: 'ဝင်ငွေ', base: 100, grad: 'linear-gradient(180deg,#b06ee8,#8a3fd6)' },
          ]).map(c => { const lv = save[c.kind]; const price = cost(lv, c.base); const max = lv >= MAXLV;
            return <button key={c.kind} onClick={() => buy(c.kind, c.base)} style={{ flex: 1, maxWidth: 132, border: 'none',
              borderRadius: 18, padding: 0, overflow: 'hidden', cursor: 'pointer', boxShadow: '0 8px 20px rgba(0,0,0,.3)',
              background: '#fff', fontFamily: 'inherit' }}>
              <div style={{ background: c.grad, color: '#fff', padding: '10px 6px 8px' }}>
                <div style={{ fontSize: 34, lineHeight: 1.1 }}>{c.icon}</div>
                <div style={{ fontWeight: 900, fontSize: 15 }}>{c.label} Lv.{lv}</div>
                <div style={{ display: 'flex', gap: 2, justifyContent: 'center', marginTop: 5 }}>
                  {Array.from({ length: MAXLV }).map((_, i) => <div key={i} style={{ width: 4, height: 5, borderRadius: 2,
                    background: i < lv ? '#7CFC9A' : 'rgba(255,255,255,.4)' }} />)}
                </div></div>
              <div style={{ padding: '8px 4px', fontWeight: 900, fontSize: 16, color: max ? '#999' : save.coins >= price ? '#b8860b' : '#c0392b' }}>
                {max ? 'MAX' : `🪙 ${price}`}</div>
            </button>; })}
        </div>
      </>}

      {phase === 'aim' && <div style={{ position: 'absolute', inset: 0, zIndex: 18 }}
        onPointerDown={onAimDown} onPointerMove={onAimMove} onPointerUp={onAimUp} onPointerCancel={onAimCancel}>
        <div style={{ position: 'absolute', top: '13%', left: '50%', transform: 'translateX(-50%)', color: '#fff',
          fontWeight: 900, fontSize: 22, textShadow: '0 2px 8px rgba(0,0,0,.5)', textAlign: 'center' }}>
          ⬇️ နောက်ကို ဆွဲပြီး လွှတ်ပါ<br /><span style={{ fontSize: 14, fontWeight: 700 }}>ဘယ်/ညာ ဆွဲရင် ထောင့်ပြောင်း · အား 85–95% + ထောင့် 28–42° = PERFECT</span></div>
        <div style={{ position: 'absolute', left: '50%', bottom: '17%', transform: 'translateX(-50%)', width: 240 }}>
          <div style={{ color: '#fff', fontWeight: 900, textAlign: 'center', textShadow: '0 2px 6px rgba(0,0,0,.5)' }}>
            အား {Math.round(aim.power)}% · ထောင့် {Math.round(aim.angle)}°</div>
          <div style={{ height: 18, background: 'rgba(0,0,0,.35)', borderRadius: 99, overflow: 'hidden', marginTop: 5,
            border: '2px solid rgba(255,255,255,.7)' }}>
            <div style={{ width: `${aim.power}%`, height: '100%',
              background: aim.power >= 82 && aim.power <= 96 ? 'linear-gradient(90deg,#4e9a3d,#7CFC9A)' : 'linear-gradient(90deg,#ffb52e,#e34f4f)' }} /></div>
        </div>
        <button onPointerDown={e => e.stopPropagation()} onClick={() => { G.current.resetToHangar?.(); setPhase('hangar'); }}
          style={{ position: 'absolute', bottom: 22, left: '50%', transform: 'translateX(-50%)', background: '#e34f4f',
            color: '#fff', border: 'none', borderRadius: 12, fontWeight: 900, fontSize: 17, padding: '12px 42px',
            boxShadow: '0 6px 16px rgba(0,0,0,.3)', cursor: 'pointer' }}>နောက်ပြန်</button>
      </div>}

      {phase === 'fly' && <>
        <div style={{ position: 'absolute', top: 56, left: 12, zIndex: 15, background: 'rgba(20,40,70,.55)',
          color: '#fff', borderRadius: 16, padding: '8px 14px', backdropFilter: 'blur(4px)', maxWidth: '62vw' }}>
          <div style={{ fontWeight: 900, fontSize: 24, lineHeight: 1.1 }}>{hud.dist}<span style={{ fontSize: 14 }}>m</span>
            <span style={{ fontSize: 13, fontWeight: 700 }}> · {hud.speed} km/h · {hud.alt}m</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 5 }}>
            <span style={{ fontSize: 12, fontWeight: 900 }}>{hud.energy > 25 ? '⚡' : '🪫'} {hud.energy}%</span>
            <div style={{ flex: 1, height: 9, background: 'rgba(255,255,255,.25)', borderRadius: 99, overflow: 'hidden', minWidth: 86 }}>
              <div style={{ width: `${hud.energy}%`, height: '100%', borderRadius: 99,
                background: hud.energy > 25 ? 'linear-gradient(90deg,#4e9a3d,#7CFC9A)' : 'linear-gradient(90deg,#e34f4f,#ffb52e)' }} /></div>
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 4, color: '#ffe9a0' }}>
            🪙 +{hud.coins} · 📦 {hud.parcels} · 🎯 {hud.target}m{hud.storm ? ' · ⛈️ မုန်တိုင်း' : ''}</div>
          {opponent && <div style={{ fontSize: 12.5, fontWeight: 900, color: hud.gap >= 0 ? '#7CFC9A' : '#ff9a9a' }}>
            👻 {hud.gap >= 0 ? `+${hud.gap}m` : `${hud.gap}m`}</div>}
        </div>
        <div style={{ position: 'absolute', top: 70, right: 16, zIndex: 15, width: 16, height: '38vh',
          background: 'rgba(20,40,70,.4)', borderRadius: 99, border: '2px solid rgba(255,255,255,.6)' }}>
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${progress}%`,
            background: 'linear-gradient(180deg,#7CFC9A,#4e9a3d)', borderRadius: 99 }} />
          <div style={{ position: 'absolute', bottom: `calc(${progress}% - 11px)`, left: '50%', transform: 'translateX(-50%)', fontSize: 19 }}>✈️</div>
          <div style={{ position: 'absolute', top: -24, left: '50%', transform: 'translateX(-50%)', fontSize: 17 }}>🏁</div>
        </div>
        <div onPointerDown={joyDown} onPointerMove={joyMove} onPointerUp={joyUp} onPointerCancel={joyUp}
          style={{ position: 'absolute', right: 'calc(26px + env(safe-area-inset-right, 0px))', bottom: 'calc(34px + env(safe-area-inset-bottom, 0px))', zIndex: 16, width: 138, height: 138, borderRadius: '50%',
            border: '3px solid rgba(255,255,255,.75)', background: 'rgba(255,255,255,.14)', touchAction: 'none' }}>
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: 56, height: 56, borderRadius: '50%',
            background: 'rgba(255,255,255,.92)', boxShadow: '0 4px 14px rgba(0,0,0,.3)',
            transform: `translate(calc(-50% + ${joyPos.x}px), calc(-50% + ${joyPos.y}px))` }} />
        </div>
        <div style={{ position: 'absolute', left: 'calc(14px + env(safe-area-inset-left, 0px))', bottom: 'calc(34px + env(safe-area-inset-bottom, 0px))', zIndex: 15, lineHeight: 1.6, color: '#fff', fontWeight: 700, fontSize: 13,
          textShadow: '0 2px 6px rgba(0,0,0,.6)' }}>Joystick: ⬆️တက် ⬇️ဆင်း<br />⬅️➡️ ကွေ့ · ဆင်းရင် အရှိန်ရ</div>
      </>}

      {phase === 'report' && report && <div style={{ position: 'absolute', inset: 0, zIndex: 22, display: 'grid',
        placeItems: 'center', background: 'rgba(10,25,50,.28)', padding: '64px 16px 16px', overflowY: 'auto' }}>
        <div style={{ width: 'min(390px,94vw)', animation: 'popIn .35s' }}>
          <div style={{ textAlign: 'center', color: '#ffb52e', fontWeight: 900, fontSize: 27, letterSpacing: 0, lineHeight: 1.3,
            textShadow: '0 3px 0 #b85c00, 0 6px 18px rgba(0,0,0,.45)' }}>ပျံသန်းမှု အစီရင်ခံစာ</div>
          <div style={{ background: 'linear-gradient(180deg,#2b8fd6,#1a5fb4)', borderRadius: 20, padding: 18, marginTop: 10,
            color: '#fff', boxShadow: '0 14px 34px rgba(0,0,0,.4)', border: '3px solid rgba(255,255,255,.35)' }}>
            <Row label="📍 ရောက်တဲ့အကွာအဝေး" value={`${report.dist}m`} />
            <Row label="🪙 အကွာအဝေး ဆု" value={`+${report.distCoins}`} />
            <Row label="⭐ ကောက်ရတာ" value={`+${report.got}`} />
            {report.perfectBonus > 0 && <Row label="🎯 Perfect Launch" value={`+${report.perfectBonus}`} />}
            {report.landBonus > 0 && <Row label="🛬 ချောမွေ့စွာ ဆင်း" value={`+${report.landBonus}`} />}
            <Row label={report.landed ? '🛬 ဆင်းသက်မှု' : '💥 ပျက်ကျမှု'} value={`🏆 အကောင်းဆုံး ${report.best}m`} />
            <div style={{ background: 'linear-gradient(90deg,#ffd94e,#ffb52e)', borderRadius: 14, padding: '10px 14px',
              marginTop: 10, display: 'flex', justifyContent: 'space-between', color: '#5a3a00', fontWeight: 900, fontSize: 21 }}>
              <span>စုစုပေါင်း</span><span>🪙 {report.total}</span></div>
            {report.newBest && <div style={{ textAlign: 'center', fontWeight: 900, marginTop: 10, fontSize: 17 }}>🏆 စံချိန်သစ် တင်နိုင်ပြီ!</div>}
            {report.nearMiss && <div style={{ textAlign: 'center', fontWeight: 800, marginTop: 10, color: '#ffe9a0' }}>
              😱 အကောင်းဆုံးနဲ့ {report.best - report.dist}m ပဲ ကွာတယ်! နောက်တစ်ကြိမ် ကျော်နိုင်တယ်</div>}
            {report.newAch.map((a: string) => <div key={a} style={{ textAlign: 'center', fontWeight: 800, marginTop: 6, color: '#b6ffb6' }}>🏅 {a}</div>)}
            {report.chest && <div style={{ textAlign: 'center', fontWeight: 800, marginTop: 6, color: '#ffe9a0' }}>🧰 ရတနာသေတ္တာ ရပြီ — hangar မှာ ဖွင့်ပါ</div>}
            {report.oppName && <div style={{ textAlign: 'center', fontWeight: 900, marginTop: 10, fontSize: 17,
              color: report.ghostWin ? '#7CFC9A' : '#ffb0b0' }}>
              {report.ghostWin ? `👻🏆 ${report.oppName} (${report.oppDist}m) ကို ${report.ghostMargin}m နဲ့ နိုင်ပြီ!`
                : `👻 ${report.oppName} (${report.oppDist}m) ကို ${-report.ghostMargin}m လိုသေးတယ် — ပြန်ပြိုင်မယ်!`}</div>}
            <div style={{ textAlign: 'center', fontWeight: 800, marginTop: 8, color: '#ffe9a0' }}>
              📦 စာထုပ် {report.parcelsGot}/{report.chapNeed} ထုပ် · {report.endReason}
              {report.chapDone ? <><br />📖 {report.chapTitle} အောင်ပြီ! +🪙{report.chapReward}<br />နောက်အခန်း: {report.nextChap}</>
                : <><br />📖 {report.chapTitle} — {report.chapDist}m + 📦{report.chapNeed} လိုတယ်</>}</div>
            <div style={{ textAlign: 'center', fontWeight: 800, marginTop: 8, color: report.chalDone ? '#7CFC9A' : '#cfe8ff' }}>
              {report.chalDone ? `⚔️ စိန်ခေါ်မှု အောင်ပြီ! +🪙${report.chalReward}` : `⚔️ စိန်ခေါ်မှု: ${report.chalLabel}`}
              <br />🎯 နောက်ပန်းတိုင် {report.nextTarget}m · နောက် Zone: {report.zoneNext}</div>
          </div>
          <button onClick={shareGhost} style={{ width: '100%', marginTop: 12, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(180deg,#b06ee8,#8a3fd6)', color: '#fff', fontWeight: 900, fontSize: 16,
            padding: '12px 0', borderRadius: 16, boxShadow: '0 8px 20px rgba(0,0,0,.3)' }}>
            🔗 ကိုယ့် Ghost Challenge Link ကူးမယ်</button>
          <button onClick={doSpin} disabled={spin !== null} style={{ width: '100%', marginTop: 12, border: 'none', cursor: 'pointer',
            background: 'linear-gradient(180deg,#e87ab0,#c94f8a)', color: '#fff', fontWeight: 900, fontSize: 17,
            padding: '13px 0', borderRadius: 16, boxShadow: '0 8px 20px rgba(0,0,0,.3)', opacity: spin !== null ? 0.65 : 1 }}>
            {spin === null ? '🎡 ကံစမ်းဘီး လှည့်မယ် (အခမဲ့)' : `🎡 ${[30, 60, 100, 50, 150, 40, 80, 250][spin]} ဒင်္ဂါး ရပြီ!`}</button>
          <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
            <button onClick={() => { G.current.resetToHangar?.(); setPhase('hangar'); }} style={{ flex: 1, border: 'none',
              background: 'rgba(255,255,255,.92)', color: '#1a5fb4', fontWeight: 900, fontSize: 17, padding: '14px 0',
              borderRadius: 16, cursor: 'pointer' }}>🏠 Hangar</button>
            <button onClick={startAim} style={{ flex: 1.4, border: 'none',
              background: 'linear-gradient(180deg,#5cab47,#3f8a34)', color: '#fff', fontWeight: 900, fontSize: 19,
              padding: '14px 0', borderRadius: 16, cursor: 'pointer', boxShadow: '0 8px 20px rgba(0,0,0,.3)' }}>
              ✈️ နောက်တစ်ကြိမ် ပျံမယ်</button>
          </div>
        </div>
      </div>}
    </div>
  );
}
const Row = ({ label, value }: { label: string; value: string }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 16, padding: '5px 2px' }}>
    <span>{label}</span><span>{value}</span></div>);
const iconBtn: React.CSSProperties = { width: 36, height: 36, borderRadius: '50%', border: 'none', cursor: 'pointer',
  background: 'rgba(20,40,70,.55)', color: '#fff', fontSize: 16, backdropFilter: 'blur(4px)' };
const smallBtn: React.CSSProperties = { border: 'none', cursor: 'pointer', background: 'linear-gradient(180deg,#5cab47,#3f8a34)',
  color: '#fff', fontWeight: 900, fontSize: 15, padding: '10px 18px', borderRadius: 12 };
const panel: React.CSSProperties = { position: 'absolute', top: 62, right: 12, zIndex: 30, width: 'min(330px,88vw)',
  background: '#fff', color: '#223', borderRadius: 18, padding: 16, boxShadow: '0 16px 40px rgba(0,0,0,.35)', animation: 'popIn .25s' };
