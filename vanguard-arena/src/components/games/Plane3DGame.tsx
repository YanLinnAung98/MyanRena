import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/* မြန်မာလေယာဉ် Evolution — true 3D (Three.js) plane evolution, ?plane3d=1 preview.
   Hangar TAP TO FLY -> slingshot drag aim/power -> camera-follow flight, joystick pitch/roll,
   coins/stars/rings, zones ရွာ->မြစ်->ပုဂံ, upgrades, evolution, retention loop. No ads/pay. */

type Phase = 'hangar' | 'aim' | 'fly' | 'report';
type Save = { coins: number; sling: number; plane: number; income: number; best: number; flights: number;
  lastDay: string; streak: number; lastSeen: number; missions: Record<string, number>; claimed: string[];
  chest: number; ach: string[]; totalCoins: number; totalRings: number };
const DEF: Save = { coins: 350, sling: 1, plane: 1, income: 1, best: 0, flights: 0, lastDay: '', streak: 0,
  lastSeen: Date.now(), missions: {}, claimed: [], chest: 0, ach: [], totalCoins: 0, totalRings: 0 };
const load = (): Save => { try { return { ...DEF, ...JSON.parse(localStorage.getItem('plane3d-save') || '{}') }; } catch { return DEF; } };
const STAGES = [
  { name: 'စက္ကူလေယာဉ်', body: 0xf5f0e0, wing: 0xe8e0c8, accent: 0xd94f4f, scale: 0.8, prop: false },
  { name: 'ဝါးလေယာဉ်', body: 0xc9a86a, wing: 0xa8c686, accent: 0x6b8e4e, scale: 0.92, prop: true },
  { name: 'သစ်သားလေယာဉ်', body: 0x9a6b42, wing: 0xb98a5a, accent: 0x7a4a2a, scale: 1.05, prop: true },
  { name: 'သံလေယာဉ်', body: 0xb8c4cc, wing: 0x8fa8b8, accent: 0xd94f4f, scale: 1.18, prop: true },
  { name: 'ရွှေလေယာဉ်', body: 0xf2c14e, wing: 0xffd97a, accent: 0xb8860b, scale: 1.32, prop: true },
];
const stageOf = (lv: number) => Math.min(4, Math.floor((lv - 1) / 2));
const cost = (lv: number, base: number) => Math.round(base * Math.pow(1.55, lv - 1));
const MISSIONS = [
  { id: 'fly3', label: '၃ ကြိမ် ပျံပါ', goal: 3, reward: 150 },
  { id: 'coin20', label: 'ဒင်္ဂါး ၂၀ ကောက်ပါ', goal: 20, reward: 200 },
  { id: 'ring2', label: 'ကွင်း ၂ ကွင်း ဖြတ်ပါ', goal: 2, reward: 250 },
];
const ACH = [
  { id: 'd250', label: '၂၅၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 250 },
  { id: 'd600', label: '၆၀၀m ပျံနိုင်ပြီ', test: (s: Save) => s.best >= 600 },
  { id: 'd1200', label: '၁၂၀၀m ပုဂံရောက်ပြီ', test: (s: Save) => s.best >= 1200 },
  { id: 'c500', label: 'ဒင်္ဂါး ၅၀၀ စုနိုင်ပြီ', test: (s: Save) => s.totalCoins >= 500 },
  { id: 'r10', label: 'ကွင်း ၁၀ ကွင်း ဖြတ်နိုင်ပြီ', test: (s: Save) => s.totalRings >= 10 },
  { id: 'evo', label: 'လေယာဉ် evolution တက်ပြီ', test: (s: Save) => s.plane >= 3 },
];
const today = () => new Date().toDateString();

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
const M = (c: number, r = 0.75, extra: object = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
function shadowed(g: THREE.Group) { g.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }

function buildPlane(stage: number): THREE.Group {
  const s = STAGES[stage], g = new THREE.Group();
  const bodyM = M(s.body, stage >= 3 ? 0.35 : 0.8, stage === 4 ? { metalness: 0.55 } : {});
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
  if (stage === 4) { // gold trim + gems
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
function buildHouse(): THREE.Group {
  const g = new THREE.Group();
  for (const [x, z] of [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]]) {
    const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.8), M(0x7a5a3a, 0.95));
    stilt.position.set(x, 0.9, z); g.add(stilt); }
  const walls = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.1, 3), M(0xc9a06a, 0.9));
  walls.position.y = 2.85; g.add(walls);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.7, 4), M(0x9a6b35, 0.95, { flatShading: true }));
  roof.position.y = 4.75; roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.95); g.add(roof);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.06), M(0x3a4a55, 0.4));
  win.position.set(-0.8, 3, 1.53); g.add(win);
  const win2 = win.clone(); win2.position.x = 0.9; g.add(win2);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.06), M(0x6b4a2a, 0.9));
  door.position.set(0, 2.55, 1.53); g.add(door);
  return shadowed(g);
}
function buildPagoda(big = false): THREE.Group {
  const g = new THREE.Group(); const gold = M(0xd9a83c, 0.45, { metalness: 0.35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.9, 1.2, 8), M(0xb8a888, 0.9));
  base.position.y = 0.6; g.add(base);
  let y = 1.2; [2.9, 2.4, 1.9, 1.45].forEach(r => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, 1.05, 16), gold);
    t.position.y = y + 0.52; y += 1.05; g.add(t); });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), gold);
  bell.position.y = y; bell.scale.y = 1.25; g.add(bell);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 10), gold);
  spire.position.y = y + 2.2; g.add(spire);
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), M(0xffe9a0, 0.2, { metalness: 0.8, emissive: 0x554400 }));
  tip.position.y = y + 3.6; g.add(tip);
  if (big) g.scale.setScalar(1.9);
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
  const cols = ['#7fbf57', '#84c35c', '#7ab851', '#8ac963', '#76b54e', '#90cc68'];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    x.fillStyle = cols[(i * 3 + j * 5) % cols.length]; x.fillRect(i * 64, j * 64, 64, 64);
    x.strokeStyle = 'rgba(90,130,60,.55)'; x.lineWidth = 3; x.strokeRect(i * 64, j * 64, 64, 64);
    if ((i * 7 + j * 3) % 11 === 0) { x.fillStyle = 'rgba(150,210,235,.75)'; x.fillRect(i * 64 + 5, j * 64 + 5, 54, 54); }
  }
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${40 + Math.random() * 60},${130 + Math.random() * 70},40,.5)`;
    x.fillRect(Math.random() * 512, Math.random() * 512, 2, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(38, 38);
  t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default function Plane3DGame() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [save, setSave] = useState<Save>(load);
  const [phase, setPhase] = useState<Phase>('hangar');
  const [hud, setHud] = useState({ dist: 0, speed: 0, alt: 0, coins: 0, combo: 0, zone: 'ရွာ' });
  const [aim, setAim] = useState({ power: 0, angle: 32 });
  const [report, setReport] = useState<any>(null);
  const [toast, setToast] = useState('');
  const [banner, setBanner] = useState('');
  const [showMissions, setShowMissions] = useState(false);
  const [showAch, setShowAch] = useState(false);
  const [spin, setSpin] = useState<number | null>(null);
  const [chestOpen, setChestOpen] = useState<number | null>(null);
  const [offline, setOffline] = useState(0);
  const [isMuted, setIsMuted] = useState(muted);
  const [confetti, setConfetti] = useState(0);
  const G = useRef<any>({ phase: 'hangar', save });
  G.current.save = save;

  const persist = (s: Save) => { setSave(s); localStorage.setItem('plane3d-save', JSON.stringify(s)); };
  const showToast = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2600); };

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
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xbfe3f5, 90, 340);
    const camera = new THREE.PerspectiveCamera(58, mount.clientWidth / mount.clientHeight, 0.1, 900);
    // sky dome gradient
    const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 20, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h=normalize(vP).y*0.5+0.5;' +
        ' vec3 c=mix(vec3(0.92,0.97,1.0), vec3(0.25,0.62,0.95), smoothstep(0.45,0.95,h));' +
        ' c=mix(vec3(1.0,0.9,0.75), c, smoothstep(0.32,0.5,h)); gl_FragColor=vec4(c,1.0); }',
    }));
    scene.add(sky);
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(17, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false }));
    sunBall.position.set(330, 340, -560); scene.add(sunBall);
    scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x7fae56, 0.95));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.3);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -45; sun.shadow.camera.right = 45; sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
    sun.shadow.camera.far = 260; sun.shadow.bias = -0.0004;
    scene.add(sun); scene.add(sun.target);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900),
      new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1 }));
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
    for (let i = 0; i < 16; i++) { const o = buildHouse(); scatter(o, -420, 20); scene.add(o); env.push({ obj: o, kind: 'house' }); }
    for (let i = 0; i < 7; i++) { const o = buildPagoda(i % 3 === 0); scatter(o, -460, -60, 170); scene.add(o); env.push({ obj: o, kind: 'pagoda' }); }
    for (let i = 0; i < 22; i++) { const o = buildCloud(); o.position.set((Math.random() - 0.5) * 340, 42 + Math.random() * 45, -Math.random() * 460);
      o.scale.setScalar(1.6 + Math.random() * 2.2); scene.add(o); env.push({ obj: o, kind: 'cloud' }); }
    // mountains ring
    const mountains = new THREE.Group();
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2;
      const mt = new THREE.Mesh(new THREE.ConeGeometry(70 + Math.random() * 50, 55 + Math.random() * 45, 6),
        M(i % 2 ? 0x6f9e7a : 0x5d8f74, 1, { flatShading: true }));
      mt.position.set(Math.cos(a) * 430, 0, Math.sin(a) * 430); mountains.add(mt); }
    scene.add(mountains);
    // grass tufts instanced
    const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.32, 0.95, 5), M(0x4e9a3d, 0.95), 420);
    const dummy = new THREE.Object3D(); const grassPos: THREE.Vector3[] = [];
    for (let i = 0; i < 420; i++) { const p = new THREE.Vector3((Math.random() - 0.5) * 240, 0.45, 30 - Math.random() * 460);
      grassPos.push(p); dummy.position.copy(p); dummy.rotation.y = Math.random() * 3; dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix); }
    scene.add(grass);
    // birds
    const birds: THREE.Group[] = [];
    for (let i = 0; i < 7; i++) { const b = new THREE.Group();
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.4), M(0x445566, 0.9));
        w.position.x = s * 0.55; w.name = s < 0 ? 'wl' : 'wr'; b.add(w); }
      b.position.set((Math.random() - 0.5) * 160, 26 + Math.random() * 22, -Math.random() * 380);
      scene.add(b); birds.push(b); }

    // collectibles pool
    type Item = { obj: THREE.Object3D; kind: 'coin' | 'star' | 'ring' | 'balloon'; taken: boolean };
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

    let plane: THREE.Group | null = null;
    const setPlane = (stage: number) => {
      if (plane) scene.remove(plane);
      plane = buildPlane(stage); scene.add(plane); g.plane = plane;
    };
    setPlane(stageOf(g.save.plane));

    Object.assign(g, { renderer, scene, camera, env, items, dots, bands, ground, river, mountains, grass, grassPos, birds, sun, sky, setPlane,
      pos: new THREE.Vector3(0, 1.35, 0), vel: new THREE.Vector3(), heading: 0, pitch: 0, roll: 0,
      joy: { x: 0, y: 0 }, aimPower: 0, aimAngle: 32, dist: 0, maxDist: 0, coinsGot: 0, ringsGot: 0, combo: 0,
      spawnZ: -60, zone: 0, milestones: new Set<number>(), perfect: false, time: 0, fpsAcc: 0, fpsN: 0, quality: 1 });

    const resetToHangar = () => {
      g.pos.set(0, 1.35, 0); g.vel.set(0, 0, 0); g.heading = 0; g.pitch = 0; g.roll = 0;
      g.dist = 0; g.maxDist = 0; g.coinsGot = 0; g.ringsGot = 0; g.combo = 0; g.spawnZ = -60; g.zone = 0;
      g.milestones = new Set(); g.perfect = false;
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
        } else if (roll < 0.88) {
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
        if (avg > 0.028 && g.quality > 0.55) { g.quality -= 0.2; renderer.setPixelRatio(Math.min(2, devicePixelRatio) * g.quality);
          if (g.quality < 0.75) sun.shadow.mapSize.set(1024, 1024); }
        else if (avg < 0.015 && g.quality < 1) { g.quality += 0.15; renderer.setPixelRatio(Math.min(2, devicePixelRatio) * g.quality); } }

      const phaseNow = g.phase as Phase;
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
          setHud({ dist: Math.floor(g.maxDist), speed: Math.round(g.vel.length() * 3.6),
            alt: Math.max(0, Math.round(g.pos.y)), coins: g.coinsGot, combo: g.combo,
            zone: ['ရွာ', 'မြစ်', 'ပုဂံ'][g.zone] }); }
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
      river.position.x = g.zone >= 1 ? 55 : 85;
      mountains.position.z = pz - 60; sky.position.set(g.pos.x, 0, pz);
      sun.position.set(g.pos.x + 70, 95, pz - 60); sun.target.position.copy(g.pos);
      env.forEach(e => {
        if (e.obj.position.z > pz + 55) {
          e.obj.position.z -= 480;
          if (e.kind === 'cloud') { e.obj.position.x = g.pos.x + (Math.random() - 0.5) * 340; }
          else { let x = g.pos.x + (Math.random() - 0.5) * 300; if (Math.abs(x - g.pos.x) < 13) x += 18;
            e.obj.position.x = x;
            if (e.kind === 'pagoda' && g.zone === 2) e.obj.scale.setScalar(1.6 + Math.random()); }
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
        if (it.obj.position.z > pz + 30) { it.taken = true; it.obj.visible = false; } } });

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => { camera.aspect = mount.clientWidth / mount.clientHeight; camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight); };
    addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onResize);
      renderer.dispose(); mount.removeChild(renderer.domElement); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function launchVel(g: any) {
    const s = g.save as Save;
    const power = 17 + (g.aimPower / 100) * (29 + s.sling * 3.4);
    const a = THREE.MathUtils.degToRad(g.aimAngle);
    return new THREE.Vector3(0, Math.sin(a) * power, -Math.cos(a) * power);
  }

  function stepFlight(g: any, dt: number) {
    const s = g.save as Save; const stage = stageOf(s.plane);
    const speed = g.vel.length();
    // joystick: x roll/yaw, y pitch (up = climb)
    g.roll = THREE.MathUtils.lerp(g.roll, -g.joy.x * 0.95, 1 - Math.pow(0.002, dt));
    g.heading -= g.joy.x * dt * (0.55 + stage * 0.06);
    const targetPitch = g.joy.y * 0.62;
    g.pitch = THREE.MathUtils.lerp(g.pitch, targetPitch, 1 - Math.pow(0.01, dt));
    // velocity direction follows heading+pitch, speed physics
    const lift = 5.9 + s.plane * 0.55;
    let sp = (g.sp ?? speed) - dt * (1.05 + (g.sp ?? speed) * 0.011)
      - Math.sin(g.pitch) * dt * 6.1;
    if (stage >= 1) sp += dt * (0.55 + stage * 0.35);
    sp = Math.max(0, sp); g.sp = sp;
    const sink = Math.max(0, 9.8 - lift * Math.min(1, sp / 22));
    const targetVy = Math.sin(g.pitch) * sp - sink * 0.85;
    g.vy = THREE.MathUtils.lerp(g.vy ?? 0, targetVy, 1 - Math.pow(0.02, dt));
    g.vel.set(-Math.sin(g.heading) * sp, g.vy, -Math.cos(g.heading) * sp);
    g.pos.x += g.vel.x * dt; g.pos.z += g.vel.z * dt; g.pos.y += g.vy * dt;
    if (g.pos.y > 85) { g.pos.y = 85; }
    g.dist = Math.hypot(g.pos.x, g.pos.z);
    g.maxDist = Math.max(g.maxDist, g.dist);
    // zones
    const zone = g.maxDist >= 900 ? 2 : g.maxDist >= 400 ? 1 : 0;
    if (zone !== g.zone) { g.zone = zone;
      setBanner(zone === 1 ? '🌊 မြစ်ကမ်းရောက်ပြီ!' : '🛕 ပုဂံရောက်ပြီ!');
      sfx.fanfare(); setTimeout(() => setBanner(''), 2400); }
    [250, 500, 750, 1000, 1500, 2000].forEach(m => {
      if (g.maxDist >= m && !g.milestones.has(m)) { g.milestones.add(m);
        setBanner(`🎯 ${m}m ပြည့်ပြီ! +${m / 5} ဒင်္ဂါး`); g.coinsGot += m / 5; sfx.ring(3);
        setTimeout(() => setBanner(''), 2000); } });
    if (g.maxDist > s.best && s.best > 50 && !g.milestones.has(-1)) { g.milestones.add(-1);
      setBanner('🏆 စံချိန်သစ်!'); sfx.fanfare(); setTimeout(() => setBanner(''), 2200); }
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
        g.sp = (g.sp || 0) * 1.12; setBanner('⭐ ကြယ်! +25 အရှိန်တက်'); sfx.ring(2); setTimeout(() => setBanner(''), 1300); }
      else if (it.kind === 'ring' && d < 3.4) { it.taken = true; it.obj.visible = false;
        g.combo++; g.ringsGot++; const bonus = 20 * g.combo; g.coinsGot += bonus;
        g.sp = (g.sp || 0) * 1.16; sfx.ring(g.combo);
        setBanner(`⭕ ကွင်း Combo x${g.combo}! +${bonus}`); setTimeout(() => setBanner(''), 1400); }
      else if (it.kind === 'balloon' && d < 3.2) { it.taken = true; it.obj.visible = false;
        g.sp = (g.sp || 0) * 0.55; g.combo = 0; sfx.crash();
        setBanner('🎈 မီးပုံးပျံ တိုက်မိပြီ! အရှိန်ကျ'); setTimeout(() => setBanner(''), 1500); }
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
    const newAch = ACH.filter(a => !s.ach.includes(a.id) && a.test(s));
    newAch.forEach(a => s.ach.push(a.id));
    s.lastSeen = Date.now();
    persist(s);
    if (landed) sfx.land(); else sfx.crash();
    if (newBest) { sfx.fanfare(); setConfetti(c => c + 1); }
    setReport({ dist, distCoins, got: g.coinsGot, perfectBonus, landBonus, total, landed, newBest, nearMiss,
      best: s.best, rings: g.ringsGot, combo: g.combo, newAch: newAch.map(a => a.label), chest: s.chest > 0 });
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
    sfx.launch(); setPhase('fly'); g.phase = 'fly'; g.spawnAhead?.();
  };
  const buy = (kind: 'sling' | 'plane' | 'income', base: number) => {
    const s = { ...save }; const lv = s[kind]; if (lv >= 10) return;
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
  /* joystick */
  const joyRef = useRef<{ id: number; cx: number; cy: number } | null>(null);
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const joyDown = (e: React.PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    joyRef.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; joyMove(e); };
  const joyMove = (e: React.PointerEvent) => { const j = joyRef.current; if (!j || e.pointerId !== j.id) return;
    let dx = (e.clientX - j.cx) / 52, dy = (e.clientY - j.cy) / 52;
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    G.current.joy = { x: dx, y: -dy }; setJoyPos({ x: dx * 38, y: dy * 38 }); };
  const joyUp = () => { joyRef.current = null; G.current.joy = { x: 0, y: 0 }; setJoyPos({ x: 0, y: 0 }); };

  const stage = stageOf(save.plane);
  const nextStage = stage < 4 ? STAGES[stage + 1] : null;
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
      {banner && <div style={{ position: 'absolute', top: '15%', left: '50%', transform: 'translateX(-50%)', zIndex: 35,
        background: 'linear-gradient(180deg,#ffb52e,#f08c1e)', color: '#fff', fontWeight: 900, fontSize: 21,
        padding: '10px 22px', borderRadius: 999, boxShadow: '0 6px 20px rgba(0,0,0,.3)', whiteSpace: 'nowrap',
        animation: 'bannerIn .3s ease-out', textShadow: '0 2px 3px rgba(0,0,0,.35)' }}>{banner}</div>}
      {toast && <div style={{ position: 'absolute', bottom: '24%', left: '50%', transform: 'translateX(-50%)', zIndex: 36,
        background: 'rgba(20,30,50,.92)', color: '#fff', fontWeight: 700, fontSize: 15, padding: '10px 18px',
        borderRadius: 14, whiteSpace: 'nowrap' }}>{toast}</div>}

      {/* top bar */}
      <div style={{ position: 'absolute', top: 10, left: 10, right: 10, display: 'flex', justifyContent: 'space-between', zIndex: 20 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ background: 'rgba(20,40,70,.55)', color: '#ffd94e', fontWeight: 900, fontSize: 17,
            padding: '6px 14px 6px 8px', borderRadius: 999, backdropFilter: 'blur(4px)' }}>🪙 {save.coins}</div>
          <div style={{ background: 'rgba(20,40,70,.55)', color: '#fff', fontWeight: 800, fontSize: 14,
            padding: '8px 12px', borderRadius: 999 }}>🏆 {save.best}m</div>
          {save.streak > 1 && <div style={{ background: 'rgba(20,40,70,.55)', color: '#ffb52e', fontWeight: 800,
            fontSize: 14, padding: '8px 12px', borderRadius: 999 }}>🔥 {save.streak} ရက်</div>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { muted = !muted; localStorage.setItem('plane3d-muted', muted ? '1' : '0'); setIsMuted(muted); }}
            style={iconBtn}>{isMuted ? '🔇' : '🔊'}</button>
          <button onClick={() => setShowMissions(v => !v)} style={iconBtn}>🎯</button>
          <button onClick={() => setShowAch(v => !v)} style={iconBtn}>🏅</button>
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

      {phase === 'hangar' && <>
        <div style={{ position: 'absolute', top: 58, left: 12, zIndex: 15, background: 'linear-gradient(180deg,#d9b078,#b98a5a)',
          color: '#4a2f16', fontWeight: 900, padding: '8px 16px', borderRadius: 10, fontSize: 16,
          boxShadow: '0 4px 12px rgba(0,0,0,.25)' }}>✈️ {STAGES[stage].name} · Lv.{save.plane}</div>
        {nextStage && <div style={{ position: 'absolute', top: 104, left: 12, zIndex: 15, background: 'rgba(20,40,70,.55)',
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
        {/* upgrade cards */}
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 14, zIndex: 15, display: 'flex', gap: 10, justifyContent: 'center' }}>
          {([
            { kind: 'sling' as const, icon: '🏹', label: 'လေးခွ', base: 180, grad: 'linear-gradient(180deg,#ffb52e,#f08c1e)' },
            { kind: 'plane' as const, icon: '✈️', label: 'လေယာဉ်', base: 180, grad: 'linear-gradient(180deg,#4fc3e8,#2b8fd6)' },
            { kind: 'income' as const, icon: '🪙', label: 'ဝင်ငွေ', base: 100, grad: 'linear-gradient(180deg,#b06ee8,#8a3fd6)' },
          ]).map(c => { const lv = save[c.kind]; const price = cost(lv, c.base); const max = lv >= 10;
            return <button key={c.kind} onClick={() => buy(c.kind, c.base)} style={{ flex: 1, maxWidth: 132, border: 'none',
              borderRadius: 18, padding: 0, overflow: 'hidden', cursor: 'pointer', boxShadow: '0 8px 20px rgba(0,0,0,.3)',
              background: '#fff', fontFamily: 'inherit' }}>
              <div style={{ background: c.grad, color: '#fff', padding: '10px 6px 8px' }}>
                <div style={{ fontSize: 34, lineHeight: 1.1 }}>{c.icon}</div>
                <div style={{ fontWeight: 900, fontSize: 15 }}>{c.label} Lv.{lv}</div>
                <div style={{ display: 'flex', gap: 3, justifyContent: 'center', marginTop: 5 }}>
                  {Array.from({ length: 10 }).map((_, i) => <div key={i} style={{ width: 8, height: 5, borderRadius: 2,
                    background: i < lv ? '#7CFC9A' : 'rgba(255,255,255,.4)' }} />)}
                </div></div>
              <div style={{ padding: '8px 4px', fontWeight: 900, fontSize: 16, color: max ? '#999' : save.coins >= price ? '#b8860b' : '#c0392b' }}>
                {max ? 'MAX' : `🪙 ${price}`}</div>
            </button>; })}
        </div>
      </>}

      {phase === 'aim' && <div style={{ position: 'absolute', inset: 0, zIndex: 18 }}
        onPointerDown={onAimDown} onPointerMove={onAimMove} onPointerUp={onAimUp} onPointerCancel={onAimUp}>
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
          color: '#fff', borderRadius: 16, padding: '8px 14px', backdropFilter: 'blur(4px)' }}>
          <div style={{ fontWeight: 900, fontSize: 24 }}>{hud.dist}<span style={{ fontSize: 14 }}>m</span></div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>🚀 {hud.speed} km/h · ⬆️ {hud.alt}m · 📍{hud.zone}</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#ffd94e' }}>🪙 +{hud.coins}{hud.combo > 1 ? ` · Combo x${hud.combo}` : ''}</div>
        </div>
        <div style={{ position: 'absolute', top: 70, right: 16, zIndex: 15, width: 16, height: '38vh',
          background: 'rgba(20,40,70,.4)', borderRadius: 99, border: '2px solid rgba(255,255,255,.6)' }}>
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${progress}%`,
            background: 'linear-gradient(180deg,#7CFC9A,#4e9a3d)', borderRadius: 99 }} />
          <div style={{ position: 'absolute', bottom: `calc(${progress}% - 11px)`, left: '50%', transform: 'translateX(-50%)', fontSize: 19 }}>✈️</div>
          <div style={{ position: 'absolute', top: -24, left: '50%', transform: 'translateX(-50%)', fontSize: 17 }}>🏁</div>
        </div>
        <div onPointerDown={joyDown} onPointerMove={joyMove} onPointerUp={joyUp} onPointerCancel={joyUp}
          style={{ position: 'absolute', right: 26, bottom: 34, zIndex: 16, width: 138, height: 138, borderRadius: '50%',
            border: '3px solid rgba(255,255,255,.75)', background: 'rgba(255,255,255,.14)', touchAction: 'none' }}>
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: 56, height: 56, borderRadius: '50%',
            background: 'rgba(255,255,255,.92)', boxShadow: '0 4px 14px rgba(0,0,0,.3)',
            transform: `translate(calc(-50% + ${joyPos.x}px), calc(-50% + ${joyPos.y}px))` }} />
        </div>
        <div style={{ position: 'absolute', left: 14, bottom: 34, zIndex: 15, color: '#fff', fontWeight: 700, fontSize: 13,
          textShadow: '0 2px 6px rgba(0,0,0,.6)' }}>Joystick: ⬆️တက် ⬇️ဆင်း<br />⬅️➡️ ကွေ့ · ဆင်းရင် အရှိန်ရ</div>
      </>}

      {phase === 'report' && report && <div style={{ position: 'absolute', inset: 0, zIndex: 22, display: 'grid',
        placeItems: 'center', background: 'rgba(10,25,50,.28)', padding: 16 }}>
        <div style={{ width: 'min(390px,94vw)', animation: 'popIn .35s' }}>
          <div style={{ textAlign: 'center', color: '#ffb52e', fontWeight: 900, fontSize: 32, letterSpacing: 1,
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
          </div>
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
const iconBtn: React.CSSProperties = { width: 42, height: 42, borderRadius: '50%', border: 'none', cursor: 'pointer',
  background: 'rgba(20,40,70,.55)', color: '#fff', fontSize: 19, backdropFilter: 'blur(4px)' };
const smallBtn: React.CSSProperties = { border: 'none', cursor: 'pointer', background: 'linear-gradient(180deg,#5cab47,#3f8a34)',
  color: '#fff', fontWeight: 900, fontSize: 15, padding: '10px 18px', borderRadius: 12 };
const panel: React.CSSProperties = { position: 'absolute', top: 62, right: 12, zIndex: 30, width: 'min(330px,88vw)',
  background: '#fff', borderRadius: 18, padding: 16, boxShadow: '0 16px 40px rgba(0,0,0,.35)', animation: 'popIn .25s' };
