/* ============================================================================
   MyanRena REAL-TIME 3D CHARACTERS & ENVIRONMENTS (Three.js / WebGL)
   Procedurally sculpted stylized AAA characters: Ma Pu Tu (X/O bot),
   two RPS kids, Maung Pho Thar (Connect Four) and the Wise Owl in a
   village-night environment. Lazy-loaded only inside match screens.
   No PNG/JPG character art is used anywhere in this module.
============================================================================ */
import React from 'react';
import * as THREE from 'three';

/* ------------------------------------------------------------------ types */
export type KidMood3D = 'idle' | 'thinking' | 'placing' | 'win' | 'lose' | 'draw';
export type PhoTharMood3D = 'idle' | 'thinking' | 'dropping' | 'happy' | 'crying';
export type OwlMood3D = 'asking' | 'happy' | 'sad' | 'thinking';
export type RpsChoice3D = 'rock' | 'paper' | 'scissors';

/* ------------------------------------------------------------- materials */
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: number, rough = 0.72, metal = 0.02): THREE.MeshStandardMaterial {
  const key = `${color}|${rough}|${metal}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    matCache.set(key, m);
  }
  return m;
}
function emissiveMat(color: number, glow: number, intensity = 1.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.5, metalness: 0,
    emissive: new THREE.Color(glow), emissiveIntensity: intensity,
  });
}
const GOLD = () => mat(0xd9a441, 0.34, 0.72);
const GOLD_LIGHT = () => mat(0xf3cf7d, 0.3, 0.66);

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
  mesh(new THREE.SphereGeometry(r, 36, 28), material, x, y, z, sx, sy, sz);
const capsule = (r: number, len: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.CapsuleGeometry(r, len, 8, 20), material, x, y, z);
const cyl = (rt: number, rb: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, seg = 28) =>
  mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z);
const cone = (r: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0, seg = 28) =>
  mesh(new THREE.ConeGeometry(r, h, seg), material, x, y, z);
const torus = (r: number, tube: number, material: THREE.Material, x = 0, y = 0, z = 0, arc = Math.PI * 2) =>
  mesh(new THREE.TorusGeometry(r, tube, 14, 40, arc), material, x, y, z);
const box = (w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);

/* ============================================================================
   KID CHARACTER — chibi Myanmar kid, sculpted from rounded forms.
   Local space: feet at y=0, total height ~2.15, faces +Z.
============================================================================ */
interface KidRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  foreL: THREE.Group; foreR: THREE.Group;
  handAnchorL: THREE.Group; handAnchorR: THREE.Group;
  eyeL: THREE.Group; eyeR: THREE.Group;
  mouthSmile: THREE.Mesh; mouthFrown: THREE.Mesh; mouthOpen: THREE.Mesh;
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

function buildEye(irisColor = 0x4a2c14): THREE.Group {
  const eye = new THREE.Group();
  const white = sph(0.085, mat(0xffffff, 0.22), 0, 0, 0, 0.92, 1.18, 0.55);
  const iris = sph(0.052, mat(irisColor, 0.18), 0, -0.004, 0.036, 1, 1.15, 0.5);
  const pupil = sph(0.028, mat(0x140b06, 0.15), 0, -0.004, 0.058, 1, 1.2, 0.5);
  const hi1 = sph(0.016, emissiveMat(0xffffff, 0xffffff, 0.9), -0.018, 0.028, 0.075, 1, 1, 0.5);
  const hi2 = sph(0.008, emissiveMat(0xffffff, 0xffffff, 0.8), 0.02, -0.026, 0.075, 1, 1, 0.5);
  hi1.castShadow = hi2.castShadow = false;
  eye.add(white, iris, pupil, hi1, hi2);
  return eye;
}

function buildHand(choice: RpsChoice3D | 'open' | 'fist', skin: number): THREE.Group {
  const hand = new THREE.Group();
  const skinMat = mat(skin, 0.58);
  if (choice === 'paper' || choice === 'open') {
    // Open palm with four fingers + thumb
    hand.add(sph(0.105, skinMat, 0, 0, 0, 1.05, 1.18, 0.52));
    const fingerX = [-0.072, -0.025, 0.024, 0.07];
    const fingerLen = [0.1, 0.13, 0.12, 0.09];
    fingerX.forEach((fx, i) => {
      const f = capsule(0.026, fingerLen[i], skinMat, fx, 0.14 + fingerLen[i] / 2, 0.005);
      f.rotation.z = (i - 1.5) * 0.07;
      hand.add(f);
      hand.add(sph(0.027, skinMat, fx + (i - 1.5) * -0.008, 0.15 + fingerLen[i], 0.005));
    });
    const thumb = capsule(0.03, 0.09, skinMat, -0.115, 0.015, 0.02);
    thumb.rotation.z = 0.85;
    hand.add(thumb);
  } else if (choice === 'scissors') {
    hand.add(sph(0.1, skinMat, 0, -0.01, 0, 1.05, 1.1, 0.55));
    const f1 = capsule(0.027, 0.16, skinMat, -0.045, 0.17, 0.01);
    f1.rotation.z = 0.3;
    const f2 = capsule(0.027, 0.16, skinMat, 0.045, 0.17, 0.01);
    f2.rotation.z = -0.3;
    hand.add(f1, f2);
    hand.add(sph(0.028, skinMat, -0.095, 0.27, 0.01));
    hand.add(sph(0.028, skinMat, 0.095, 0.27, 0.01));
    // folded fingers
    hand.add(sph(0.045, skinMat, 0.045, 0.055, 0.045, 1, 0.85, 0.8));
    hand.add(sph(0.042, skinMat, -0.01, 0.045, 0.05, 1, 0.85, 0.8));
    const thumb = capsule(0.028, 0.07, skinMat, -0.09, -0.02, 0.03);
    thumb.rotation.z = 1.0;
    hand.add(thumb);
  } else {
    // Rock / fist: rounded fist with knuckle bumps + thumb wrap
    hand.add(sph(0.115, skinMat, 0, 0, 0, 1.08, 0.98, 0.92));
    [-0.07, -0.024, 0.024, 0.068].forEach((fx) => {
      hand.add(sph(0.042, skinMat, fx, 0.085, 0.045, 1, 0.9, 0.9));
    });
    const thumb = capsule(0.032, 0.08, skinMat, -0.055, -0.045, 0.085);
    thumb.rotation.z = 1.25;
    thumb.rotation.x = -0.3;
    hand.add(thumb);
  }
  return hand;
}

function buildKid(o: KidOptions): KidRig {
  const skinMat = mat(o.skin, 0.58);
  const hairMat = mat(o.hair, 0.46);
  const shirtMat = mat(o.shirt, 0.78);
  const trimMat = mat(o.shirtTrim, 0.6);
  const longyiMat = mat(o.longyi, 0.82);
  const stripeMat = mat(o.longyiStripe, 0.7);

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  /* ---- longyi (tapered wrap skirt) + stripes + front fold ---- */
  const longyi = cyl(0.295, 0.4, 0.66, longyiMat, 0, 0.47, 0, 36);
  longyi.scale.z = 0.88;
  body.add(longyi);
  [0.2, 0.34, 0.62].forEach((y, i) => {
    const r = 0.4 - (y - 0.14) * 0.16;
    const ring = torus(r, 0.016, i === 1 ? GOLD() : stripeMat, 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(1, 0.88, 1);
    body.add(ring);
  });
  const fold = box(0.13, 0.58, 0.035, stripeMat, 0.1, 0.46, 0.315);
  fold.rotation.x = 0.06;
  body.add(fold);
  const knot = sph(0.075, stripeMat, 0.16, 0.8, 0.24, 1.15, 0.8, 0.8);
  body.add(knot);

  /* ---- feet + sandals ---- */
  [-1, 1].forEach((s) => {
    const sandal = sph(0.11, mat(0x8a5a2b, 0.85), s * 0.16, 0.035, 0.07, 0.95, 0.32, 1.55);
    const foot = sph(0.085, skinMat, s * 0.16, 0.085, 0.05, 0.9, 0.62, 1.35);
    body.add(sandal, foot);
    [-0.045, 0, 0.045].forEach((dx) => {
      body.add(sph(0.026, skinMat, s * 0.16 + dx, 0.07, 0.19));
    });
    const strap = torus(0.07, 0.014, GOLD(), s * 0.16, 0.1, 0.1, Math.PI);
    strap.rotation.set(0.4, 0, 0);
    body.add(strap);
  });

  /* ---- torso (shirt) ---- */
  const torso = capsule(0.3, 0.3, shirtMat, 0, 1.06, 0);
  torso.scale.set(1.02, 1, 0.84);
  body.add(torso);
  const belly = sph(0.29, shirtMat, 0, 0.92, 0.02, 1.02, 0.9, 0.86);
  body.add(belly);
  // collar + gold buttons + sash
  const collar = torus(0.16, 0.045, trimMat, 0, 1.33, 0.03);
  collar.rotation.x = Math.PI / 2 - 0.25;
  body.add(collar);
  [1.22, 1.08, 0.94].forEach((y) => body.add(sph(0.028, GOLD_LIGHT(), 0, y, 0.262)));
  const sash = box(0.13, 0.62, 0.03, trimMat, -0.05, 1.08, 0.245);
  sash.rotation.z = 0.62;
  body.add(sash);
  const hem = torus(0.315, 0.028, trimMat, 0, 0.8, 0);
  hem.rotation.x = Math.PI / 2;
  hem.scale.set(1, 0.86, 1);
  body.add(hem);
  if (o.girl) {
    const necklace = torus(0.17, 0.016, GOLD(), 0, 1.3, 0.06);
    necklace.rotation.x = Math.PI / 2 - 0.5;
    body.add(necklace);
    body.add(sph(0.035, emissiveMat(0xff8fab, 0xff5c8a, 0.55), 0, 1.16, 0.27, 1, 1.25, 0.7));
  }

  /* ---- arms (shoulder pivot -> upper arm -> forearm pivot -> hand) ---- */
  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.32, 1.24, 0);
    const sleeve = sph(0.145, shirtMat, side * 0.03, -0.05, 0, 1, 1.1, 1);
    const sleeveTrim = torus(0.115, 0.026, trimMat, side * 0.045, -0.16, 0);
    sleeveTrim.rotation.x = Math.PI / 2;
    sleeveTrim.rotation.z = side * 0.18;
    const upper = capsule(0.088, 0.17, skinMat, side * 0.05, -0.2, 0);
    upper.rotation.z = side * 0.16;
    shoulder.add(sleeve, sleeveTrim, upper);
    const fore = new THREE.Group();
    fore.position.set(side * 0.085, -0.36, 0);
    const forearm = capsule(0.075, 0.15, skinMat, 0, -0.13, 0);
    fore.add(forearm);
    if (o.girl) {
      const bracelet = torus(0.082, 0.018, GOLD(), 0, -0.22, 0);
      bracelet.rotation.x = Math.PI / 2;
      fore.add(bracelet);
    }
    const handAnchor = new THREE.Group();
    handAnchor.position.set(0, -0.32, 0.01);
    const hand = buildHand('open', o.skin);
    hand.scale.setScalar(0.82);
    hand.rotation.x = 0.25;
    handAnchor.add(hand);
    fore.add(handAnchor);
    shoulder.add(fore);
    shoulder.rotation.z = side * 0.22;
    body.add(shoulder);
    return { shoulder, fore, handAnchor };
  };
  const armL = buildArm(-1);
  const armR = buildArm(1);

  /* ---- head ---- */
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  body.add(head);
  const neck = cyl(0.11, 0.13, 0.16, skinMat, 0, -0.36, 0);
  head.add(neck);
  const skull = sph(0.42, skinMat, 0, 0, 0, 1, 0.95, 0.96);
  head.add(skull);
  const jaw = sph(0.34, skinMat, 0, -0.14, 0.05, 0.94, 0.82, 0.9);
  head.add(jaw);
  [-1, 1].forEach((s) => {
    head.add(sph(0.095, skinMat, s * 0.41, -0.02, 0, 0.45, 0.85, 0.7)); // ears
    if (o.girl) {
      const earring = torus(0.045, 0.013, GOLD(), s * 0.44, -0.16, 0.01);
      head.add(earring);
    }
    // blush + thanaka cheek patches
    const blush = sph(0.085, new THREE.MeshStandardMaterial({
      color: 0xff9e9e, roughness: 0.9, transparent: true, opacity: 0.55,
    }), s * 0.26, -0.13, 0.315, 1.15, 0.72, 0.32);
    blush.castShadow = false;
    head.add(blush);
    const thanaka = sph(0.105, mat(0xf3e3bc, 0.95), s * 0.285, -0.05, 0.29, 1.05, 1.18, 0.3);
    thanaka.castShadow = false;
    head.add(thanaka);
  });
  // forehead thanaka leaf
  const leaf = sph(0.09, mat(0xf3e3bc, 0.95), 0, 0.24, 0.355, 0.75, 1.25, 0.28);
  leaf.castShadow = false;
  head.add(leaf);
  // nose
  head.add(sph(0.045, skinMat, 0, -0.07, 0.41, 0.9, 0.75, 0.8));
  // eyes + brows
  const eyeL = buildEye(); eyeL.position.set(-0.155, 0.045, 0.365);
  const eyeR = buildEye(); eyeR.position.set(0.155, 0.045, 0.365);
  head.add(eyeL, eyeR);
  [-1, 1].forEach((s) => {
    const brow = torus(0.085, 0.02, hairMat, s * 0.16, 0.185, 0.375, Math.PI * 0.85);
    brow.rotation.z = Math.PI * 0.08 + (s < 0 ? 0.12 : -0.12);
    brow.scale.set(1.15, 0.75, 0.6);
    head.add(brow);
    if (o.girl) {
      // eyelashes
      [-0.05, 0, 0.05].forEach((dx, i) => {
        const lash = capsule(0.009, 0.035, hairMat, s * 0.155 + dx + s * 0.012, 0.155, 0.4);
        lash.rotation.z = s * (0.5 - i * 0.35);
        head.add(lash);
      });
    }
  });
  // mouths (smile / frown / open) — toggled by mood
  const lipMat = mat(0xc25e63, 0.5);
  const mouthSmile = torus(0.085, 0.024, lipMat, 0, -0.175, 0.385, Math.PI * 0.9);
  mouthSmile.rotation.z = Math.PI * 1.05;
  mouthSmile.scale.set(1.15, 0.85, 0.55);
  const mouthFrown = torus(0.07, 0.022, lipMat, 0, -0.27, 0.385, Math.PI * 0.85);
  mouthFrown.rotation.z = Math.PI * 0.075;
  mouthFrown.scale.set(1.1, 0.8, 0.55);
  mouthFrown.visible = false;
  const mouthOpen = sph(0.062, mat(0x7c2d35, 0.45), 0, -0.215, 0.375, 1, 1.3, 0.55);
  const tongue = sph(0.04, mat(0xff8fa3, 0.5), 0, -0.245, 0.4, 1, 0.55, 0.5);
  mouthOpen.visible = false;
  tongue.visible = false;
  head.add(mouthSmile, mouthFrown, mouthOpen, tongue);
  (mouthOpen as any).userData.tongue = tongue;
  // tears (hidden unless crying)
  const tears: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 3; i++) {
      const tear = sph(0.026, new THREE.MeshStandardMaterial({
        color: 0x7dd3fc, roughness: 0.15, transparent: true, opacity: 0.9,
        emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.35,
      }), s * 0.17, -0.06 - i * 0.16, 0.42, 0.8, 1.35, 0.8);
      tear.visible = false;
      tear.castShadow = false;
      tear.userData = { side: s, phase: i / 3 };
      head.add(tear);
      tears.push(tear);
    }
  });

  /* ---- hair ---- */
  const hairCap = sph(0.445, hairMat, 0, 0.1, -0.055, 1.02, 0.92, 1);
  head.add(hairCap);
  // fringe scallops across the forehead
  [-0.26, -0.13, 0, 0.13, 0.26].forEach((x, i) => {
    const f = sph(0.115, hairMat, x, 0.3 - Math.abs(i - 2) * 0.028, 0.32, 1.05, 0.85, 0.72);
    head.add(f);
  });
  if (o.hairStyle === 'bun') {
    // side hair curtains + top bun + flower
    [-1, 1].forEach((s) => {
      const side = capsule(0.11, 0.34, hairMat, s * 0.4, -0.14, -0.04);
      side.rotation.z = s * 0.1;
      head.add(side);
    });
    const bun = sph(0.19, hairMat, 0.1, 0.52, -0.08, 1, 0.92, 1);
    head.add(bun);
    const bunWrap = torus(0.15, 0.035, mat(o.flower ?? 0xff8fab, 0.6), 0.1, 0.44, -0.06);
    bunWrap.rotation.x = Math.PI / 2 - 0.35;
    head.add(bunWrap);
    // flower on the bun
    const flower = new THREE.Group();
    flower.position.set(0.27, 0.56, 0.06);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      flower.add(sph(0.05, mat(o.flower ?? 0xff8fab, 0.55),
        Math.cos(a) * 0.062, Math.sin(a) * 0.062, 0, 1, 1, 0.55));
    }
    flower.add(sph(0.04, GOLD_LIGHT(), 0, 0, 0.03, 1, 1, 0.7));
    flower.rotation.set(-0.4, 0.5, 0);
    head.add(flower);
    const pin = capsule(0.014, 0.16, GOLD(), -0.12, 0.5, 0.02);
    pin.rotation.z = 1.1;
    head.add(pin);
    head.add(sph(0.032, emissiveMat(0xffd166, 0xffb703, 0.6), -0.2, 0.55, 0.02));
  } else if (o.hairStyle === 'spiky') {
    [-0.24, -0.12, 0, 0.12, 0.24].forEach((x, i) => {
      const spike = cone(0.1, 0.3, hairMat, x, 0.52 - Math.abs(i - 2) * 0.05, -0.02);
      spike.rotation.z = -x * 1.1;
      spike.rotation.x = -0.18;
      head.add(spike);
    });
  } else {
    const tuft = sph(0.13, hairMat, 0.08, 0.47, 0.12, 1.2, 0.7, 0.9);
    tuft.rotation.z = -0.35;
    head.add(tuft);
  }

  return {
    group, body, head,
    armL: armL.shoulder, armR: armR.shoulder,
    foreL: armL.fore, foreR: armR.fore,
    handAnchorL: armL.handAnchor, handAnchorR: armR.handAnchor,
    eyeL, eyeR, mouthSmile, mouthFrown, mouthOpen, tears,
    skin: o.skin,
  };
}

/* Character presets — the MyanRena cast */
const MA_PU_TU: KidOptions = {
  skin: 0xf2c49b, hair: 0x2b1a12, hairStyle: 'bun', girl: true,
  shirt: 0xe75480, shirtTrim: 0xffd166, longyi: 0x7c3aed, longyiStripe: 0xf472b6,
  flower: 0xff8fab,
};
const PHO_THAR: KidOptions = {
  skin: 0xe8b07e, hair: 0x1f130c, hairStyle: 'short',
  shirt: 0x0ea5a4, shirtTrim: 0xfacc15, longyi: 0x1d4ed8, longyiStripe: 0x38bdf8,
};
const RPS_PLAYER_KID: KidOptions = {
  skin: 0xf2c49b, hair: 0x241611, hairStyle: 'spiky',
  shirt: 0x2563eb, shirtTrim: 0xfacc15, longyi: 0x0f766e, longyiStripe: 0xfacc15,
};
const RPS_RIVAL_KID: KidOptions = {
  skin: 0xe8b07e, hair: 0x2b1a12, hairStyle: 'bun', girl: true,
  shirt: 0xdb2777, shirtTrim: 0xffe4a5, longyi: 0x9333ea, longyiStripe: 0xfb923c,
  flower: 0xfbbf24,
};

/* ============================================================================
   WISE OWL — full 3D character perched on a branch.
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

function buildOwl(): OwlRig {
  const feather = mat(0x8a5a33, 0.85);
  const featherDark = mat(0x6b4423, 0.88);
  const cream = mat(0xf6e7c8, 0.9);
  const goldFeather = mat(0xc98f3d, 0.8);

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // Egg-shaped body (lathe profile for a sculpted silhouette)
  const profile: THREE.Vector2[] = [];
  const pts: Array<[number, number]> = [
    [0.02, 0], [0.34, 0.06], [0.52, 0.3], [0.58, 0.62], [0.54, 0.95],
    [0.46, 1.22], [0.34, 1.4], [0.16, 1.5], [0.02, 1.54],
  ];
  pts.forEach(([x, y]) => profile.push(new THREE.Vector2(x, y)));
  const torso = mesh(new THREE.LatheGeometry(profile, 40), feather, 0, 0.12, 0);
  torso.scale.z = 0.88;
  body.add(torso);
  // Cream belly with scalloped feather arcs
  const belly = sph(0.44, cream, 0, 0.72, 0.2, 0.88, 1.18, 0.62);
  body.add(belly);
  for (let row = 0; row < 4; row++) {
    for (let col = -1; col <= 1; col++) {
      const arc = torus(0.085, 0.014, goldFeather,
        col * 0.17 + (row % 2 ? 0.08 : 0), 0.42 + row * 0.19, 0.475 - Math.abs(col) * 0.045,
        Math.PI);
      arc.rotation.z = Math.PI;
      arc.scale.set(1, 0.72, 0.5);
      body.add(arc);
    }
  }
  // Tail feathers fanning behind the branch
  [-0.22, -0.11, 0, 0.11, 0.22].forEach((x, i) => {
    const tail = box(0.13, 0.52, 0.045, i % 2 ? featherDark : feather, x, 0.02, -0.34);
    tail.rotation.x = 0.5;
    tail.rotation.z = -x * 0.7;
    body.add(tail);
  });
  // Feet gripping the branch
  [-1, 1].forEach((s) => {
    body.add(sph(0.11, goldFeather, s * 0.2, 0.16, 0.08, 1, 0.75, 1.1));
    [-0.07, 0, 0.07].forEach((dx) => {
      const toe = capsule(0.032, 0.1, mat(0xe8a33d, 0.6), s * 0.2 + dx, 0.05, 0.16);
      toe.rotation.x = 1.15;
      body.add(toe);
      const claw = cone(0.02, 0.07, mat(0x3a2a18, 0.5), s * 0.2 + dx, -0.015, 0.22);
      claw.rotation.x = 2.2;
      body.add(claw);
    });
  });

  /* Wings — layered teardrop feathers on shoulder pivots */
  const buildWing = (side: 1 | -1) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.5, 1.18, -0.02);
    const main = sph(0.34, featherDark, side * 0.1, -0.34, -0.04, 0.62, 1.45, 0.42);
    main.rotation.z = side * 0.16;
    wing.add(main);
    for (let i = 0; i < 4; i++) {
      const f = sph(0.16, i % 2 ? feather : goldFeather,
        side * (0.12 + i * 0.015), -0.2 - i * 0.17, 0.05 - i * 0.012, 0.55, 1.25, 0.3);
      f.rotation.z = side * (0.12 + i * 0.05);
      wing.add(f);
    }
    const tip = cone(0.13, 0.42, featherDark, side * 0.17, -0.88, -0.06);
    tip.rotation.z = Math.PI + side * 0.18;
    tip.scale.z = 0.45;
    wing.add(tip);
    wing.rotation.z = side * 0.14;
    body.add(wing);
    return wing;
  };
  const wingL = buildWing(-1);
  const wingR = buildWing(1);

  /* Head — heart-shaped face disc, huge amber eyes, ear tufts */
  const head = new THREE.Group();
  head.position.set(0, 1.52, 0.02);
  body.add(head);
  const skull = sph(0.47, feather, 0, 0, 0, 1.08, 0.94, 0.94);
  head.add(skull);
  [-1, 1].forEach((s) => {
    // face disc lobes
    const disc = sph(0.27, cream, s * 0.19, 0.02, 0.3, 1, 1.12, 0.5);
    head.add(disc);
    const rim = torus(0.26, 0.028, goldFeather, s * 0.19, 0.02, 0.36);
    rim.scale.set(1, 1.12, 0.6);
    head.add(rim);
    // ear tufts
    const tuft = cone(0.13, 0.42, featherDark, s * 0.34, 0.44, -0.02);
    tuft.rotation.z = -s * 0.42;
    tuft.scale.z = 0.55;
    head.add(tuft);
    const tuft2 = cone(0.09, 0.3, feather, s * 0.22, 0.48, 0.02);
    tuft2.rotation.z = -s * 0.18;
    tuft2.scale.z = 0.55;
    head.add(tuft2);
    // wise brow ridges (white V)
    const brow = capsule(0.035, 0.2, cream, s * 0.17, 0.3, 0.4);
    brow.rotation.z = s * 0.85;
    head.add(brow);
    // blush
    const blush = sph(0.075, new THREE.MeshStandardMaterial({
      color: 0xff9e9e, roughness: 0.9, transparent: true, opacity: 0.5,
    }), s * 0.36, -0.14, 0.33, 1.1, 0.7, 0.35);
    blush.castShadow = false;
    head.add(blush);
  });
  const buildOwlEye = (s: 1 | -1) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.19, 0.05, 0.42);
    eye.add(sph(0.115, mat(0xffffff, 0.2), 0, 0, 0, 1, 1.08, 0.55));
    eye.add(sph(0.082, emissiveMat(0xd97706, 0xb45309, 0.35), 0, 0, 0.045, 1, 1.05, 0.5));
    eye.add(sph(0.045, mat(0x140b06, 0.15), 0, 0, 0.08, 1, 1.1, 0.5));
    const hi = sph(0.022, emissiveMat(0xffffff, 0xffffff, 1), -0.03, 0.04, 0.105, 1, 1, 0.5);
    hi.castShadow = false;
    eye.add(hi);
    const hi2 = sph(0.011, emissiveMat(0xffffff, 0xffffff, 0.9), 0.035, -0.035, 0.105, 1, 1, 0.5);
    hi2.castShadow = false;
    eye.add(hi2);
    head.add(eye);
    return eye;
  };
  const eyeL = buildOwlEye(-1);
  const eyeR = buildOwlEye(1);
  // Beak
  const beak = cone(0.085, 0.2, mat(0xe8871e, 0.45), 0, -0.14, 0.44);
  beak.rotation.x = Math.PI * 0.82;
  beak.scale.set(1.15, 1, 0.8);
  head.add(beak);
  const beakLow = cone(0.06, 0.13, mat(0xc96a12, 0.5), 0, -0.21, 0.42);
  beakLow.rotation.x = Math.PI * 0.78;
  head.add(beakLow);
  // Spectacles — the Wise Owl's round gold glasses
  [-1, 1].forEach((s) => {
    const lens = torus(0.155, 0.016, GOLD(), s * 0.19, 0.05, 0.5);
    head.add(lens);
    const arm = capsule(0.012, 0.3, GOLD(), s * 0.42, 0.14, 0.3);
    arm.rotation.x = Math.PI / 2 - 0.15;
    arm.rotation.z = s * 0.25;
    head.add(arm);
  });
  const bridge = capsule(0.014, 0.09, GOLD(), 0, 0.1, 0.5);
  bridge.rotation.z = Math.PI / 2;
  head.add(bridge);
  // Scholar cap tassel jewel
  head.add(sph(0.045, emissiveMat(0x38bdf8, 0x0284c7, 0.7), 0, 0.46, 0.18, 1, 1.3, 0.8));

  return { group, body, head, wingL, wingR, eyeL, eyeR, beak };
}

/* ============================================================================
   VILLAGE-NIGHT ENVIRONMENT — pagoda, huts, lanterns, trees, moon, stars.
============================================================================ */
function buildLantern(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const glow = emissiveMat(0xffc46b, 0xff9d2e, 1.9);
  const body = sph(0.16, glow, 0, 0, 0, 1, 1.18, 1);
  body.castShadow = false;
  g.add(body);
  [-0.09, -0.045, 0, 0.045, 0.09].forEach((y) => {
    const rib = torus(0.155 - Math.abs(y) * 0.35, 0.006, mat(0xb45309, 0.7), 0, y, 0);
    rib.rotation.x = Math.PI / 2;
    rib.castShadow = false;
    g.add(rib);
  });
  g.add(cyl(0.07, 0.09, 0.045, mat(0x7c4a16, 0.8), 0, 0.2, 0));
  g.add(cyl(0.09, 0.07, 0.045, mat(0x7c4a16, 0.8), 0, -0.2, 0));
  const tassel = cone(0.035, 0.16, mat(0xdc2626, 0.7), 0, -0.31, 0);
  tassel.rotation.x = Math.PI;
  g.add(tassel);
  g.scale.setScalar(scale);
  return g;
}

function buildPagoda(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(0x8a6a42, 0.9);
  const stoneDark = mat(0x6e5433, 0.92);
  const goldMat = mat(0xc9973f, 0.45, 0.55);
  // terraced base
  [[2.6, 0.34, 0.17], [2.15, 0.32, 0.5], [1.72, 0.3, 0.81]].forEach(([w, h, y], i) => {
    g.add(box(w, h, w, i % 2 ? stoneDark : stone, 0, y, 0));
  });
  // bell dome (lathe)
  const profile = [
    [0.78, 0], [0.8, 0.18], [0.72, 0.55], [0.55, 0.92], [0.36, 1.18], [0.2, 1.34], [0.1, 1.44],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(profile, 36), goldMat, 0, 0.96, 0));
  // spire rings + hti umbrella
  for (let i = 0; i < 5; i++) {
    const ring = torus(0.16 - i * 0.022, 0.028, GOLD(), 0, 2.48 + i * 0.13, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  g.add(cone(0.2, 0.34, GOLD(), 0, 3.28, 0));
  g.add(sph(0.07, emissiveMat(0xffe9a8, 0xffc94d, 1.2), 0, 3.52, 0));
  // corner stupas
  [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]].forEach(([x, z]) => {
    g.add(cyl(0.2, 0.26, 0.3, stoneDark, x, 0.5, z));
    g.add(cone(0.24, 0.62, goldMat, x, 0.96, z));
    g.add(sph(0.045, GOLD_LIGHT(), x, 1.32, z));
  });
  // warm doorway glow
  const door = box(0.42, 0.62, 0.06, emissiveMat(0xffb84d, 0xff8c1a, 1.1), 0, 0.62, 1.09);
  door.castShadow = false;
  g.add(door);
  g.scale.setScalar(scale);
  return g;
}

function buildHut(wall: number, roof: number): THREE.Group {
  const g = new THREE.Group();
  const stilts = mat(0x5b3f1e, 0.92);
  [[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]].forEach(([x, z]) => {
    g.add(cyl(0.045, 0.055, 0.55, stilts, x, 0.27, z));
  });
  g.add(box(1.15, 0.72, 0.9, mat(wall, 0.9), 0, 0.9, 0));
  const roofMesh = cone(0.95, 0.62, mat(roof, 0.92), 0, 1.56, 0, 4);
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.scale.set(1.18, 1, 0.95);
  g.add(roofMesh);
  const ridge = capsule(0.045, 0.7, mat(0x7c4a16, 0.9), 0, 1.88, 0);
  ridge.rotation.z = Math.PI / 2;
  g.add(ridge);
  // glowing windows + door
  [-0.3, 0.3].forEach((x) => {
    const win = box(0.24, 0.28, 0.04, emissiveMat(0xffc46b, 0xff9d2e, 1.5), x, 0.95, 0.46);
    win.castShadow = false;
    g.add(win);
    g.add(box(0.28, 0.035, 0.05, stilts, x, 1.11, 0.46));
  });
  const door = box(0.3, 0.55, 0.04, mat(0x4e3418, 0.92), 0, 0.82, 0.46);
  g.add(door);
  return g;
}

function buildTree(scale = 1, foliage = 0x14532d): THREE.Group {
  const g = new THREE.Group();
  const trunk = cyl(0.09, 0.16, 1.15, mat(0x4e3418, 0.95), 0, 0.57, 0);
  trunk.rotation.z = 0.06;
  g.add(trunk);
  const leafMat = mat(foliage, 0.95);
  const leafMat2 = mat(0x1b6b3a, 0.95);
  [[0, 1.5, 0, 0.62], [-0.42, 1.25, 0.08, 0.45], [0.42, 1.3, -0.05, 0.48],
   [-0.18, 1.78, -0.1, 0.42], [0.24, 1.82, 0.12, 0.4]].forEach(([x, y, z, r], i) => {
    g.add(sph(r, i % 2 ? leafMat2 : leafMat, x, y, z, 1, 0.86, 1));
  });
  g.scale.setScalar(scale);
  return g;
}

interface EnvRefs {
  group: THREE.Group;
  lanterns: THREE.Group[];
  fireflies: THREE.Points;
  moon: THREE.Mesh;
}

function buildEnvironment(opts: {
  radius?: number;
  pagodaScale?: number;
  withRiver?: boolean;
  groundColor?: number;
} = {}): EnvRefs {
  const g = new THREE.Group();
  const radius = opts.radius ?? 7;
  // ground disc + warm arena pool
  const ground = mesh(
    new THREE.CircleGeometry(radius, 48),
    mat(opts.groundColor ?? 0x17301f, 0.98), 0, 0, 0,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  g.add(ground);
  const pool = mesh(
    new THREE.CircleGeometry(radius * 0.42, 40),
    new THREE.MeshStandardMaterial({
      color: 0x8a6428, roughness: 0.95, transparent: true, opacity: 0.34,
      emissive: new THREE.Color(0x7c4a16), emissiveIntensity: 0.35,
    }), 0, 0.012, 0.3,
  );
  pool.rotation.x = -Math.PI / 2;
  pool.castShadow = false;
  g.add(pool);
  // stone arena ring
  const ring = torus(radius * 0.4, 0.07, mat(0x5b6478, 0.9), 0, 0.03, 0.3);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1, 0.82, 1);
  g.add(ring);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const stone = sph(0.14, mat(i % 2 ? 0x6b7280 : 0x4b5568, 0.92),
      Math.cos(a) * radius * 0.4, 0.07, 0.3 + Math.sin(a) * radius * 0.4 * 0.82,
      1.15, 0.62, 0.9);
    stone.rotation.y = -a;
    g.add(stone);
  }
  if (opts.withRiver) {
    const river = mesh(
      new THREE.PlaneGeometry(radius * 2.1, 1.5),
      new THREE.MeshStandardMaterial({
        color: 0x155e8a, roughness: 0.18, metalness: 0.35,
        emissive: new THREE.Color(0x0c3a5c), emissiveIntensity: 0.5,
        transparent: true, opacity: 0.92,
      }), 0, 0.02, radius * 0.72,
    );
    river.rotation.x = -Math.PI / 2;
    river.castShadow = false;
    g.add(river);
  }
  // pagoda backdrop (left), huts (right + far left), trees
  const pagoda = buildPagoda(opts.pagodaScale ?? 0.85);
  pagoda.position.set(-radius * 0.52, 0, -radius * 0.62);
  pagoda.rotation.y = 0.5;
  g.add(pagoda);
  const hut1 = buildHut(0x9a6a3a, 0x7c2d12);
  hut1.position.set(radius * 0.58, 0, -radius * 0.5);
  hut1.rotation.y = -0.45;
  hut1.scale.setScalar(0.95);
  g.add(hut1);
  const hut2 = buildHut(0x8a5f33, 0x5b3a1a);
  hut2.position.set(radius * 0.3, 0, -radius * 0.78);
  hut2.rotation.y = -0.15;
  hut2.scale.setScalar(0.72);
  g.add(hut2);
  const hut3 = buildHut(0xa1743f, 0x6d3410);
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
    post.add(cyl(0.035, 0.05, 1.7, mat(0x3a2611, 0.92), 0, 0.85, 0));
    const arm = capsule(0.028, 0.34, mat(0x3a2611, 0.92), x < 0 ? 0.18 : -0.18, 1.68, 0);
    arm.rotation.z = Math.PI / 2;
    post.add(arm);
    const lantern = buildLantern(i < 2 ? 1.05 : 0.85);
    lantern.position.set(x < 0 ? 0.36 : -0.36, 1.38, 0);
    lantern.userData.phase = i * 1.37;
    post.add(lantern);
    lanterns.push(lantern);
    g.add(post);
  });
  // hanging lantern strings across the back
  for (let s = 0; s < 2; s++) {
    const yBase = 3.1 - s * 0.55;
    const zBase = -radius * (0.55 + s * 0.18);
    for (let i = 0; i < 7; i++) {
      const x = -radius * 0.66 + (i / 6) * radius * 1.32;
      const sag = Math.sin((i / 6) * Math.PI) * 0.42;
      const lantern = buildLantern(0.62);
      lantern.position.set(x, yBase - sag, zBase);
      lantern.userData.phase = i * 0.9 + s * 2.1;
      lanterns.push(lantern);
      g.add(lantern);
    }
  }
  // moon + halo
  const moon = sph(0.55, emissiveMat(0xfde9b8, 0xf6d98a, 1.15), radius * 0.62, 4.6, -radius * 1.15);
  moon.castShadow = false;
  g.add(moon);
  const halo = mesh(
    new THREE.CircleGeometry(1.05, 40),
    new THREE.MeshBasicMaterial({
      color: 0xfde9b8, transparent: true, opacity: 0.16, depthWrite: false,
    }), radius * 0.62, 4.6, -radius * 1.16,
  );
  halo.castShadow = false;
  g.add(halo);
  // stars
  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [];
  for (let i = 0; i < 260; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = radius * (1.1 + Math.random() * 0.9);
    starPos.push(Math.cos(a) * r, 2.2 + Math.random() * 6.5, -Math.abs(Math.sin(a)) * r - 2);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xffe9b8, size: 0.055, transparent: true, opacity: 0.85, depthWrite: false,
  }));
  g.add(stars);
  // fireflies
  const ffGeo = new THREE.BufferGeometry();
  const ffPos: number[] = [];
  for (let i = 0; i < 42; i++) {
    ffPos.push(
      (Math.random() - 0.5) * radius * 1.5,
      0.35 + Math.random() * 1.9,
      (Math.random() - 0.5) * radius * 1.1,
    );
  }
  ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffPos, 3));
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({
    color: 0xffd166, size: 0.075, transparent: true, opacity: 0.9, depthWrite: false,
  }));
  g.add(fireflies);
  return { group: g, lanterns, fireflies, moon };
}

function animateEnvironment(env: EnvRefs, t: number) {
  env.lanterns.forEach((l) => {
    const phase = (l.userData.phase as number) || 0;
    l.rotation.z = Math.sin(t * 1.15 + phase) * 0.09;
    l.rotation.x = Math.cos(t * 0.9 + phase) * 0.05;
  });
  env.fireflies.position.y = Math.sin(t * 0.7) * 0.14;
  env.fireflies.position.x = Math.sin(t * 0.23) * 0.3;
  const ffMat = env.fireflies.material as THREE.PointsMaterial;
  ffMat.opacity = 0.65 + Math.sin(t * 2.1) * 0.3;
}

/* ============================================================================
   ANIMATION — procedural idle / reaction choreography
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
  // defaults (idle)
  let rootY = Math.sin(t * 2.1) * 0.022;
  let rootRotY = Math.sin(t * 0.55) * 0.07;
  let rootRotZ = Math.sin(t * 1.05) * 0.016;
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
    eyeScaleY = blinkScale(t, 1.2) * 0.82;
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
    mouth = 'open';
  } else if (mood === 'win') {
    const bounce = Math.abs(Math.sin(t * 5.2));
    rootY = bounce * 0.2;
    rootRotY = Math.sin(t * 2.6) * 0.34;
    rootRotZ = Math.sin(t * 5.2) * 0.07;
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
  } else if (mood === 'lose') {
    rootY = -0.035 + Math.sin(t * 6.5) * 0.012; // sobbing shake
    headX = 0.34;
    headZ = Math.sin(t * 6.5) * 0.045;
    headY = Math.sin(t * 0.8) * 0.05;
    // both hands wiping eyes
    armLX = -1.15 + Math.sin(t * 6.5) * 0.14;
    armRX = -1.15 - Math.sin(t * 6.5) * 0.14;
    armLZ = -0.12;
    armRZ = 0.12;
    foreLX = -2.25 + Math.sin(t * 6.5) * 0.22;
    foreRX = -2.25 - Math.sin(t * 6.5) * 0.22;
    mouth = 'frown';
    eyeScaleY = 0.34;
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
  }

  const L = 9;
  g.position.y = damp(g.position.y, rootY, L, dt);
  g.rotation.y = damp(g.rotation.y, rootRotY, L, dt);
  g.rotation.z = damp(g.rotation.z, rootRotZ, L, dt);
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
  kid.eyeR.scale.y = eyeScaleY;
  kid.mouthSmile.visible = mouth === 'smile';
  kid.mouthFrown.visible = mouth === 'frown';
  kid.mouthOpen.visible = mouth === 'open';
  const tongue = (kid.mouthOpen as any).userData.tongue as THREE.Mesh | undefined;
  if (tongue) tongue.visible = mouth === 'open';
  kid.tears.forEach((tear) => {
    if (mood !== 'lose') { tear.visible = false; return; }
    tear.visible = true;
    const phase = ((t * 0.85 + (tear.userData.phase as number)) % 1);
    tear.position.y = -0.08 - phase * 0.42;
    tear.position.x = (tear.userData.side as number) * (0.17 + phase * 0.05);
    const s = 0.7 + phase * 0.6;
    tear.scale.set(0.8 * s, 1.35 * s, 0.8 * s);
    (tear.material as THREE.MeshStandardMaterial).opacity = 0.95 - phase * 0.55;
  });
  // breathing
  const breath = 1 + Math.sin(t * 2.1) * 0.008;
  kid.body.scale.set(breath, 1, breath);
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
    // asking: occasional wing point
    const point = Math.max(0, Math.sin(t * 0.9)) ** 6;
    wingR = 0.14 + point * 0.85;
  }
  const L = 8;
  owl.body.position.y = damp(owl.body.position.y, bodyY, L, dt);
  owl.body.rotation.z = damp(owl.body.rotation.z, Math.sin(t * 0.9) * 0.02, L, dt);
  owl.head.rotation.y = damp(owl.head.rotation.y, headY, 6, dt);
  owl.head.rotation.x = damp(owl.head.rotation.x, headX, L, dt);
  owl.head.rotation.z = damp(owl.head.rotation.z, headZ, L, dt);
  owl.wingL.rotation.z = damp(owl.wingL.rotation.z, wingL, 10, dt);
  owl.wingR.rotation.z = damp(owl.wingR.rotation.z, wingR, 10, dt);
  owl.eyeL.scale.y = eyeScaleY;
  owl.eyeR.scale.y = eyeScaleY;
}

/* ============================================================================
   STAGE ENGINE — renderer lifecycle, resize, pause, dispose, fallback
============================================================================ */
interface StageHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (t: number, dt: number) => void;
}

function setupLighting(scene: THREE.Scene, warm = true) {
  scene.add(new THREE.HemisphereLight(0x8fb7ff, 0x2a1c10, 0.75));
  const key = new THREE.DirectionalLight(warm ? 0xffd9a0 : 0xfff2d8, 2.1);
  key.position.set(3.2, 5.2, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4.5;
  key.shadow.camera.right = 4.5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -2;
  key.shadow.camera.far = 16;
  key.shadow.bias = -0.0006;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fb2ff, 1.05);
  rim.position.set(-4, 3.2, -3.5);
  scene.add(rim);
  const lantern = new THREE.PointLight(0xff9d2e, 14, 9, 1.9);
  lantern.position.set(-1.9, 1.7, 1.6);
  scene.add(lantern);
  const lantern2 = new THREE.PointLight(0xffb84d, 9, 8, 1.9);
  lantern2.position.set(2.1, 1.5, 1.2);
  scene.add(lantern2);
  scene.fog = new THREE.Fog(0x0a1128, 9, 22);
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
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    const handle = buildRef.current();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = performance.now();
    let elapsed = Math.random() * 10;
    let visible = true;
    let lastStateJson = '';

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

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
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
      elapsed += dt;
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
            // shared cached materials survive across stages
            if (![...matCache.values()].includes(m as THREE.MeshStandardMaterial)) m.dispose();
          });
        }
      });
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
    new THREE.CylinderGeometry(radius, radius * 1.14, 0.16, 44),
    mat(0x4a3a26, 0.92), 0, -0.08, 0,
  );
  group.add(disc);
  const rim = torus(radius * 0.99, 0.035, GOLD(), 0, 0.005, 0);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);
  const top = mesh(
    new THREE.CircleGeometry(radius * 0.96, 44),
    mat(0x6b4a24, 0.95), 0, 0.005, 0,
  );
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  group.add(top);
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
        camera.position.x = 0.18 + Math.sin(t * 0.32) * 0.12;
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
        camera.position.x = -0.5 + Math.sin(t * 0.3) * 0.15;
        camera.lookAt(0, 1.12, 0);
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
    kidA.group.rotation.y = 0.62;
    scene.add(kidA.group);
    const kidB = buildKid(RPS_RIVAL_KID);
    kidB.group.position.set(1.12, 0.02, 0.25);
    kidB.group.rotation.y = -0.62;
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
      color: 0xffd166, size: 0.085, transparent: true, opacity: 0, depthWrite: false,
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
        kid.mouthOpen.visible = true;
        const tongue = (kid.mouthOpen as any).userData.tongue as THREE.Mesh | undefined;
        if (tongue) tongue.visible = true;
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

    // Great tree with the owl's branch
    const tree = new THREE.Group();
    const trunk = cyl(0.24, 0.42, 3.4, mat(0x4e3418, 0.95), -2.15, 1.7, -0.7);
    trunk.rotation.z = 0.07;
    tree.add(trunk);
    const branch = cyl(0.09, 0.16, 3.1, mat(0x5b3f1e, 0.95), -0.55, 2.02, -0.35);
    branch.rotation.z = Math.PI / 2 - 0.1;
    branch.rotation.y = 0.18;
    tree.add(branch);
    const branch2 = cyl(0.05, 0.09, 1.5, mat(0x5b3f1e, 0.95), 0.95, 2.3, -0.55);
    branch2.rotation.z = Math.PI / 2 - 0.55;
    tree.add(branch2);
    const leafMat = mat(0x14532d, 0.95);
    const leafMat2 = mat(0x1b6b3a, 0.95);
    [[-2.3, 3.9, -0.8, 1.05], [-1.35, 4.25, -0.6, 0.85], [-3.1, 3.45, -0.5, 0.8],
     [1.9, 3.2, -0.9, 0.5], [-1.1, 4.6, -1.0, 0.65]].forEach(([x, y, z, r], i) => {
      tree.add(sph(r, i % 2 ? leafMat2 : leafMat, x, y, z, 1, 0.82, 1));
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

