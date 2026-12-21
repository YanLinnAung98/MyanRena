import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/* True 3D (Three.js / WebGL) bullock-cart test scene — ?cart3d=1
   Low-poly stylized models built from primitives. Wheels are real 3D
   torus+spoke assemblies rotating about their axle; oxen legs trot in
   diagonal pairs. Drag to orbit, toggle auto-follow camera. */

const M = (c: number, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.02, flatShading: true });
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
const box = (w: number, h: number, d: number, c: number, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), M(c), x, y, z);
const sph = (r: number, c: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 14, 11), M(c), x, y, z); m.scale.set(sx, sy, sz); return m; };
const cyl = (r1: number, r2: number, h: number, c: number, x = 0, y = 0, z = 0, seg = 10) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), M(c), x, y, z);

type Leg = { hip: THREE.Group; knee: THREE.Group; phase: number };
function makeOx(color: number, accent: number) {
  const g = new THREE.Group();
  const body = sph(0.62, color, 0, 1.32, 0, 0.82, 0.86, 1.55); g.add(body);
  g.add(sph(0.34, color, 0, 1.72, -0.62, 0.9, 0.8, 1)); // hump
  const head = new THREE.Group(); head.position.set(0, 1.52, -1.12); g.add(head);
  head.add(sph(0.34, color, 0, 0, 0, 0.82, 0.95, 1.05));
  head.add(sph(0.2, 0xe8b7a0, 0, -0.14, -0.3, 1.05, 0.75, 0.8)); // muzzle
  head.add(sph(0.045, 0x2b1a12, -0.09, -0.12, -0.47)); head.add(sph(0.045, 0x2b1a12, 0.09, -0.12, -0.47));
  head.add(sph(0.055, 0x1a120c, -0.24, 0.1, -0.22)); head.add(sph(0.055, 0x1a120c, 0.24, 0.1, -0.22));
  for (const s of [-1, 1]) { // horns: curved via torus arc
    const horn = mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 14, Math.PI * 0.85), M(0xf3e5c8, 0.5), s * 0.3, 0.28, 0.02);
    horn.rotation.set(0, s * 0.5, s > 0 ? -0.4 : Math.PI + 0.4 - Math.PI * 0.85 + 0.8); head.add(horn);
    const ear = sph(0.13, color, s * 0.38, 0.02, 0.08, 1.5, 0.45, 0.8); ear.rotation.z = s * -0.5; head.add(ear); ear.name = 'ear' + s;
  }
  // garland + bells around neck
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(sph(0.07, i % 2 ? 0xffd23f : 0xff7b54, Math.cos(a) * 0.42, 1.38 + Math.sin(a) * 0.42, -0.86)); }
  for (let i = -2; i <= 2; i++) g.add(sph(0.06, 0xffc93c, i * 0.16, 0.92, -0.9));
  const blanket = box(0.95, 0.1, 0.9, accent, 0, 1.82, 0.25); blanket.rotation.x = 0.04; g.add(blanket);
  g.add(box(0.98, 0.34, 0.08, accent, 0, 1.66, 0.68));
  const legs: Leg[] = [];
  const pos: [number, number, number][] = [[-0.34, -0.62, 0], [0.34, -0.62, Math.PI], [-0.34, 0.66, Math.PI], [0.34, 0.66, 0]];
  for (const [x, z, ph] of pos) {
    const hip = new THREE.Group(); hip.position.set(x, 1.08, z); g.add(hip);
    hip.add(cyl(0.11, 0.085, 0.58, color, 0, -0.29, 0));
    const knee = new THREE.Group(); knee.position.set(0, -0.58, 0); hip.add(knee);
    knee.add(cyl(0.075, 0.055, 0.5, color, 0, -0.25, 0));
    knee.add(box(0.13, 0.09, 0.18, 0x3a2a1e, 0, -0.5, -0.02));
    legs.push({ hip, knee, phase: ph });
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.62, 0.92); g.add(tail);
  tail.add(cyl(0.035, 0.025, 0.85, color, 0, -0.42, 0.06));
  tail.add(sph(0.09, 0x3a2a1e, 0, -0.88, 0.1, 0.8, 1.4, 0.8));
  return { g, legs, head, tail };
}

function makeWheel(r: number) {
  const w = new THREE.Group();
  const rim = mesh(new THREE.TorusGeometry(r, 0.07, 10, 28), M(0xb8352a, 0.6)); w.add(rim);
  const rim2 = mesh(new THREE.TorusGeometry(r * 0.72, 0.035, 8, 24), M(0xd9a441, 0.55)); w.add(rim2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const sp = cyl(0.032, 0.032, r * 0.96, 0xe8c877, Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48, 0, 6);
    sp.rotation.z = a - Math.PI / 2; w.add(sp);
  }
  const hub = cyl(0.16, 0.16, 0.22, 0x7a4a22, 0, 0, 0, 12); hub.rotation.x = Math.PI / 2; w.add(hub);
  w.add(sph(0.09, 0xffc93c, 0, 0, 0.12));
  return w;
}

function makeTree(s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.14 * s, 0.2 * s, 1.6 * s, 0x6b4423, 0, 0.8 * s, 0, 7));
  g.add(sph(0.95 * s, 0x3e8e41, 0, 2.1 * s, 0));
  g.add(sph(0.7 * s, 0x57a84b, 0.55 * s, 1.75 * s, 0.25 * s));
  g.add(sph(0.65 * s, 0x2f7a38, -0.55 * s, 1.8 * s, -0.2 * s));
  return g;
}
function makePalm(s = 1) {
  const g = new THREE.Group();
  const trunk = cyl(0.1 * s, 0.16 * s, 3.4 * s, 0x8a6a42, 0, 1.7 * s, 0, 7); trunk.rotation.z = 0.08; g.add(trunk);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const fr = box(0.16 * s, 0.04 * s, 1.5 * s, 0x3f9e4d, Math.cos(a) * 0.7 * s, 3.55 * s, Math.sin(a) * 0.7 * s);
    fr.rotation.y = -a + Math.PI / 2; fr.rotation.z = 0.35; g.add(fr);
  }
  g.add(sph(0.16 * s, 0x7a4a22, 0.15 * s, 3.3 * s, 0));
  return g;
}
function makeHouse(c: number) {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]] as const) g.add(cyl(0.07, 0.07, 1, 0x6b4423, x, 0.5, z, 6));
  g.add(box(2, 1.2, 1.6, c, 0, 1.6, 0));
  const roof = mesh(new THREE.ConeGeometry(1.75, 0.95, 4), M(0x9c4a2f), 0, 2.68, 0); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.82); g.add(roof);
  g.add(box(0.5, 0.8, 0.06, 0x4a2e18, 0, 1.45, 0.83));
  g.add(box(0.45, 0.45, 0.06, 0xffe9a8, -0.6, 1.75, 0.83)); g.add(box(0.45, 0.45, 0.06, 0xffe9a8, 0.6, 1.75, 0.83));
  return g;
}

export default function Cart3DTest() {
  const mount = useRef<HTMLDivElement>(null);
  const [follow, setFollow] = useState(true);
  const [fps, setFps] = useState(0);
  const followRef = useRef(true); followRef.current = follow;

  useEffect(() => {
    const el = mount.current!; const W = el.clientWidth, H = el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fd4f2);
    scene.fog = new THREE.Fog(0xbfe3f5, 26, 70);
    const camera = new THREE.PerspectiveCamera(52, W / H, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xcfeaff, 0x8a7a52, 0.95));
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.2);
    sun.position.set(10, 16, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16; sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
    scene.add(sun);

    // ground + dirt road (world scrolls +z, recycled)
    const ground = mesh(new THREE.PlaneGeometry(90, 160), M(0x77b255, 1), 0, -0.02, -40);
    ground.rotation.x = -Math.PI / 2; ground.castShadow = false; scene.add(ground);
    const road = mesh(new THREE.PlaneGeometry(5.4, 160), M(0xc9a06a, 1), 0, 0, -40);
    road.rotation.x = -Math.PI / 2; road.castShadow = false; scene.add(road);
    const scrollers: { o: THREE.Object3D; }[] = [];
    for (let i = 0; i < 26; i++) { // wheel ruts dashes
      const d = box(0.32, 0.015, 1.1, 0xa87f4e, i % 2 ? 1.05 : -1.05, 0.012, -i * 3); d.castShadow = false; scene.add(d); scrollers.push({ o: d });
    }
    const scenery: THREE.Object3D[] = [];
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1; const z = -i * 4.2 - 2;
      const kind = i % 5;
      const o = kind === 0 ? makeHouse([0xf2d492, 0xe8b4a0, 0xb8d4e8][i % 3]) : kind === 1 ? makePalm(1 + (i % 3) * 0.18) : makeTree(0.9 + (i % 4) * 0.22);
      o.position.set(side * (5.2 + (i % 4) * 1.5), 0, z); o.rotation.y = (i * 1.7) % 3; scene.add(o); scenery.push(o);
      const fence = box(0.09, 0.75, 0.09, 0x8a6a42, side * 3.3, 0.37, z + 1.4); scene.add(fence); scenery.push(fence);
    }
    for (let i = 0; i < 8; i++) { const hill = sph(9 + i * 2, 0x6fae7e, (i % 2 ? 1 : -1) * (22 + i * 3), -2.5, -45 - i * 6, 1.4, 0.42, 1); hill.castShadow = false; scene.add(hill); }

    // ---- cart rig (faces -z) ----
    const rig = new THREE.Group(); scene.add(rig);
    const oxA = makeOx(0xf0e6d8, 0xc23b4e); oxA.g.position.set(-0.78, 0, -2.5); rig.add(oxA.g);
    const oxB = makeOx(0xb98a63, 0x2a6db0); oxB.g.position.set(0.78, 0, -2.5); rig.add(oxB.g);
    const yoke = cyl(0.06, 0.06, 2.3, 0x7a4a22, 0, 1.78, -3.35, 8); yoke.rotation.z = Math.PI / 2; rig.add(yoke);
    for (const s of [-1, 1]) { const shaft = cyl(0.045, 0.045, 2.6, 0x8a5a2e, s * 0.78, 1.35, -1.15, 7); shaft.rotation.x = Math.PI / 2 - 0.16; rig.add(shaft); }
    const cart = new THREE.Group(); cart.position.set(0, 0, 0.55); rig.add(cart);
    for (let i = 0; i < 6; i++) cart.add(box(0.34, 0.09, 2.5, i % 2 ? 0xa06a34 : 0xb57e42, -0.9 + i * 0.36, 1.32, 0));
    for (const s of [-1, 1]) { // side rails painted
      cart.add(box(0.08, 0.55, 2.5, 0xc23b4e, s * 1.08, 1.66, 0));
      cart.add(box(0.1, 0.12, 2.56, 0xffd23f, s * 1.08, 1.97, 0));
      for (let i = 0; i < 7; i++) cart.add(sph(0.065, 0xffc93c, s * 1.16, 1.42, -1.1 + i * 0.37)); // bells row
      for (let i = 0; i < 9; i++) cart.add(sph(0.075, i % 2 ? 0xff7b54 : 0xffd23f, s * 1.14, 2.02 - Math.abs(i - 4) * 0.035, -1.15 + i * 0.29)); // garland
    }
    cart.add(box(2.2, 0.55, 0.08, 0x2a6db0, 0, 1.66, 1.25));
    cart.add(sph(0.42, 0xe8d9b0, -0.5, 1.72, 0.75, 1, 0.85, 1)); cart.add(sph(0.38, 0xd9c48f, 0.45, 1.7, 0.8, 1, 0.85, 1));
    cart.add(cyl(0.3, 0.36, 0.55, 0xc98a4b, 0.55, 1.68, 0.05, 10)); // basket
    const flags: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      cart.add(cyl(0.03, 0.03, 1.5, 0x7a4a22, s * 1.02, 2.6, 1.15, 6));
      const f = box(0.02, 0.34, 0.62, s < 0 ? 0xffd23f : 0x3fae5a, s * 1.02, 3.18, 1.48); cart.add(f); flags.push(f);
    }
    const axle = cyl(0.07, 0.07, 2.7, 0x5a3a1e, 0, 1.02, 0.25, 9); axle.rotation.z = Math.PI / 2; cart.add(axle);
    const wheelL = makeWheel(1.02); wheelL.position.set(-1.32, 1.02, 0.25); wheelL.rotation.y = Math.PI / 2; cart.add(wheelL);
    const wheelR = makeWheel(1.02); wheelR.position.set(1.32, 1.02, 0.25); wheelR.rotation.y = Math.PI / 2; cart.add(wheelR);
    // driver
    const driver = new THREE.Group(); driver.position.set(0, 1.4, -0.85); cart.add(driver);
    driver.add(cyl(0.2, 0.26, 0.62, 0xf2f0e6, 0, 0.55, 0, 10));
    driver.add(box(0.46, 0.3, 0.4, 0x3a5a8c, 0, 0.12, 0.05)); // longyi seat
    driver.add(sph(0.21, 0xc98a5e, 0, 1.08, 0));
    driver.add(cyl(0.23, 0.24, 0.16, 0xe8dcc0, 0, 1.27, 0, 12)); // head wrap
    driver.add(sph(0.1, 0xe8dcc0, 0.16, 1.38, 0));
    const armL = new THREE.Group(); armL.position.set(-0.26, 0.78, 0); driver.add(armL);
    armL.add(cyl(0.065, 0.055, 0.55, 0xc98a5e, 0, -0.26, 0, 7)); armL.rotation.x = -0.9;
    const armR = new THREE.Group(); armR.position.set(0.26, 0.78, 0); driver.add(armR);
    armR.add(cyl(0.065, 0.055, 0.55, 0xc98a5e, 0, -0.26, 0, 7)); armR.rotation.x = -2.4; // raised stick arm
    const stick = cyl(0.02, 0.02, 0.8, 0x7a4a22, 0, -0.75, 0, 5); armR.add(stick);
    // dust
    const dustGeo = new THREE.BufferGeometry(); const dn = 140; const dp = new Float32Array(dn * 3);
    for (let i = 0; i < dn; i++) { dp[i * 3] = (Math.random() - 0.5) * 3.4; dp[i * 3 + 1] = Math.random() * 1.1; dp[i * 3 + 2] = Math.random() * 7; }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xe6cf9e, size: 0.09, transparent: true, opacity: 0.75 }));
    scene.add(dust);

    // orbit drag
    let theta = 0.95 + parseFloat(new URLSearchParams(location.search).get('t') || '0') * 0.22, phi = 1.08, dist = 13.5, dragging = false, px = 0, py = 0, autoT = 0;
    const dom = renderer.domElement; dom.style.touchAction = 'none';
    const down = (e: PointerEvent) => { dragging = true; px = e.clientX; py = e.clientY; };
    const move = (e: PointerEvent) => { if (!dragging) return; theta -= (e.clientX - px) * 0.008; phi = THREE.MathUtils.clamp(phi - (e.clientY - py) * 0.006, 0.35, 1.45); px = e.clientX; py = e.clientY; };
    const up = () => { dragging = false; };
    dom.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up);

    let raf = 0; const clock = new THREE.Clock(); let t = parseFloat(new URLSearchParams(location.search).get('t') || '0'), frames = 0, fpsT = 0;
    const speed = 4.6;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05); t += dt;
      frames++; fpsT += dt; if (fpsT >= 0.5) { setFps(Math.round(frames / fpsT)); frames = 0; fpsT = 0; }
      const trot = t * 7.2;
      for (const ox of [oxA, oxB]) {
        for (const leg of ox.legs) {
          const p = trot + leg.phase + (ox === oxB ? 0.35 : 0);
          leg.hip.rotation.x = Math.sin(p) * 0.52;
          leg.knee.rotation.x = Math.max(0, Math.sin(p + 0.9)) * 0.65;
        }
        ox.g.position.y = Math.abs(Math.sin(trot + (ox === oxB ? 0.35 : 0))) * 0.055;
        ox.head.rotation.x = Math.sin(trot * 0.5) * 0.07; ox.head.rotation.y = Math.sin(t * 0.7 + (ox === oxB ? 2 : 0)) * 0.12;
        ox.tail.rotation.z = Math.sin(t * 3.1 + (ox === oxB ? 1.4 : 0)) * 0.45;
      }
      const wr = (speed / 1.02) * dt; wheelL.rotation.x -= wr; wheelR.rotation.x -= wr;
      cart.position.y = Math.sin(t * 14) * 0.018; cart.rotation.z = Math.sin(t * 7) * 0.012; cart.rotation.x = Math.sin(t * 9.3) * 0.01;
      armR.rotation.x = -2.4 + Math.sin(t * 3.6) * 0.35;
      driver.position.y = 1.4 + Math.abs(Math.sin(t * 7.2)) * 0.03;
      flags.forEach((f, i) => { f.rotation.y = Math.sin(t * 9 + i * 2) * 0.35; f.scale.z = 1 + Math.sin(t * 13 + i) * 0.12; });
      for (const s of scrollers) { s.o.position.z += speed * dt; if (s.o.position.z > 8) s.o.position.z -= 78; }
      for (const o of scenery) { o.position.z += speed * dt; if (o.position.z > 12) o.position.z -= 142; }
      const pos = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dn; i++) { let z = pos.getZ(i) + speed * dt * 0.85; if (z > 8) z = -2; pos.setZ(i, z); pos.setY(i, pos.getY(i) + Math.sin(t * 2 + i) * 0.0015); }
      pos.needsUpdate = true;
      if (followRef.current && !dragging) { autoT += dt; theta = 0.95 + Math.sin(autoT * 0.22) * 0.8; phi = 1.08 + Math.sin(autoT * 0.16) * 0.14; }
      camera.position.set(Math.sin(phi) * Math.sin(theta) * dist, Math.cos(phi) * dist + 1.2, Math.sin(phi) * Math.cos(theta) * dist - 0.6);
      camera.lookAt(0, 1.35, -0.9);
      renderer.render(scene, camera);
    };
    tick();
    const onResize = () => { camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight); };
    addEventListener('resize', onResize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', onResize); removeEventListener('pointermove', move); removeEventListener('pointerup', up); renderer.dispose(); el.removeChild(dom); };
  }, []);

  return (
    <div style={{ position: 'fixed', inset: 0, fontFamily: 'sans-serif', overflow: 'hidden', background: '#9fd4f2' }}>
      <div ref={mount} style={{ position: 'absolute', inset: 0 }} />
      <div style={{ position: 'absolute', top: 14, left: 14, right: 14, display: 'flex', justifyContent: 'space-between', pointerEvents: 'none' }}>
        <div style={{ background: 'rgba(20,32,52,.82)', color: '#fff', borderRadius: 14, padding: '10px 14px' }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>🐂 နွားလှည်း 3D Test</div>
          <div style={{ fontSize: 12.5, opacity: .85 }}>True 3D (Three.js) · low-poly stylized</div>
        </div>
        <div style={{ background: 'rgba(20,32,52,.82)', color: '#7dff9a', borderRadius: 14, padding: '10px 14px', fontWeight: 800, height: 'fit-content' }}>{fps} FPS</div>
      </div>
      <div style={{ position: 'absolute', bottom: 18, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div style={{ background: 'rgba(20,32,52,.75)', color: '#fff', borderRadius: 999, padding: '7px 16px', fontSize: 13.5 }}>👆 ဆွဲပြီး camera လှည့်ကြည့်ပါ</div>
        <button onClick={() => setFollow(!follow)} style={{ background: follow ? '#f5b921' : 'rgba(20,32,52,.85)', color: follow ? '#231a05' : '#fff', border: 'none', borderRadius: 999, padding: '12px 26px', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>
          {follow ? '🎥 Auto camera: ဖွင့်ထား' : '🎥 Auto camera: ပိတ်ထား'}
        </button>
      </div>
    </div>
  );
}
