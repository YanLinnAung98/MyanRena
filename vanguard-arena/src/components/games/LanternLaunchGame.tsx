import { useEffect, useRef, useState } from 'react';
import { Lantern } from './LanternLaunchDesign.tsx';
import './lanternLaunchDesign.css';
import './lanternLaunchGame.css';

/* မီးပုံးပျံ Launch — playable grey-box preview (?launch=1).
   Drag slingshot aim/power -> launch -> camera-follow flight, steer by drag,
   gravity/lift/drag physics, star/flame pickups, storm obstacles, distance,
   landing -> flight report coins -> upgrades -> repeat. Not in Survival yet. */

const my = (n: number) => Math.round(n).toLocaleString('en-US').replace(/[0-9]/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[+d]);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type UpKey = 'power' | 'lantern' | 'income';
interface Save { coins: number; best: number; up: Record<UpKey, number>; evo: number }
const KEY = 'myanrena-lantern-launch-v1';
const loadSave = (): Save => {
  try { const s = JSON.parse(localStorage.getItem(KEY) || ''); if (s && s.up) return s; } catch { /* fresh */ }
  return { coins: 150, best: 0, up: { power: 1, lantern: 1, income: 1 }, evo: 0 };
};
const cost = (lv: number) => Math.round(60 * Math.pow(1.75, lv - 1));
const stageOf = (evo: number): 1 | 2 | 3 => (evo >= 2200 ? 3 : evo >= 700 ? 2 : 1);

interface Obj { z: number; x: number; y: number; kind: 'star' | 'flame' | 'storm'; taken: boolean }
interface Flight {
  z: number; x: number; y: number; vz: number; vy: number; vx: number;
  stars: number; flames: number; storms: number; t: number; shake: number; boost: number;
  objs: Obj[]; nextSpawn: number; msg: string; msgT: number;
}

export default function LanternLaunchGame() {
  const [save, setSave] = useState<Save>(loadSave);
  const [phase, setPhase] = useState<'pad' | 'flight' | 'report'>('pad');
  const [aim, setAim] = useState<{ dx: number; dy: number } | null>(null);
  const [hud, setHud] = useState({ dist: 0, alt: 0, stars: 0, flames: 0, msg: '' });
  const [report, setReport] = useState({ dist: 0, stars: 0, flames: 0, coins: 0, newBest: false });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flightRef = useRef<Flight | null>(null);
  const steerRef = useRef(0);
  const saveRef = useRef(save);
  saveRef.current = save;

  const persist = (s: Save) => { setSave(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } };

  const buy = (k: UpKey) => {
    const lv = save.up[k]; const c = cost(lv);
    if (lv >= 10 || save.coins < c) return;
    persist({ ...save, coins: save.coins - c, up: { ...save.up, [k]: lv + 1 } });
  };

  const launch = (power01: number, angleDeg: number) => {
    const up = saveRef.current.up;
    const speed = (24 + up.power * 6) * (0.45 + power01 * 0.75);
    const a = (angleDeg * Math.PI) / 180;
    flightRef.current = {
      z: 0, x: 0, y: 2, vz: speed * Math.cos(a), vy: speed * Math.sin(a), vx: 0,
      stars: 0, flames: 0, storms: 0, t: 0, shake: 0, boost: 0,
      objs: [], nextSpawn: 55, msg: '', msgT: 0,
    };
    steerRef.current = 0;
    setPhase('flight');
  };

  /* ---- flight loop + canvas render ---- */
  useEffect(() => {
    if (phase !== 'flight') return;
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0; let last = performance.now(); let hudTick = 0;

    const spawn = (f: Flight) => {
      while (f.nextSpawn < f.z + 420) {
        const r = Math.random();
        const kind: Obj['kind'] = r < 0.16 ? 'storm' : r < 0.52 ? 'flame' : 'star';
        f.objs.push({
          z: f.nextSpawn, x: (Math.random() * 2 - 1) * 0.82,
          y: kind === 'storm' ? 12 + Math.random() * 42 : 7 + Math.random() * 46,
          kind, taken: false,
        });
        // occasional star trail of 3 — satisfying line to steer through
        if (kind === 'star' && Math.random() < 0.45) {
          const bx = f.objs[f.objs.length - 1].x, by = f.objs[f.objs.length - 1].y;
          for (let i = 1; i <= 2; i++) f.objs.push({ z: f.nextSpawn + i * 16, x: clamp(bx + (Math.random() - 0.5) * 0.15, -0.9, 0.9), y: by + (Math.random() - 0.5) * 6, kind: 'star', taken: false });
        }
        f.nextSpawn += 26 + Math.random() * 24;
      }
      f.objs = f.objs.filter((o) => !o.taken && o.z > f.z - 12);
    };

    const step = (now: number) => {
      const f = flightRef.current; if (!f) return;
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      const up = saveRef.current.up;
      f.t += dt;
      // physics: gravity, lantern lift (hot air), air drag, steering
      const lift = (3.0 + up.lantern * 0.24 + (f.boost > 0 ? 4.6 : 0)) * Math.exp(-Math.max(0, f.y) / 75);
      f.boost = Math.max(0, f.boost - dt);
      f.vy += (lift - 6.4) * dt;
      f.vy *= 1 - 0.26 * dt;
      f.vz *= 1 - (0.009 + Math.max(0, f.vy) * 0.0012) * dt * 3.2;
      f.vx += (steerRef.current * 2.6 - f.vx) * Math.min(1, dt * 5);
      f.x = clamp(f.x + f.vx * dt, -1, 1);
      f.y += f.vy * dt;
      f.z += Math.max(0, f.vz) * dt;
      f.shake = Math.max(0, f.shake - dt * 2.2);
      f.msgT = Math.max(0, f.msgT - dt);
      spawn(f);
      for (const o of f.objs) {
        if (o.taken || Math.abs(o.z - f.z) > 5) continue;
        if (Math.abs(o.x - f.x) < 0.27 && Math.abs(o.y - f.y) < 11) {
          o.taken = true;
          if (o.kind === 'star') { f.stars++; f.msg = '⭐ +၅'; }
          else if (o.kind === 'flame') { f.flames++; f.boost = 1.6; f.vy += 2.4; f.msg = '🔥 မီးအားတက်ပြီ!'; }
          else { f.storms++; f.vz *= 0.55; f.vy -= 4.5; f.shake = 1; f.msg = '⛈️ မုန်တိုင်းထိပြီ!'; }
          f.msgT = 1.1;
          try { navigator.vibrate?.(o.kind === 'storm' ? 90 : 25); } catch { /* ignore */ }
        }
      }
      draw(ctx, cv, f, up.lantern);
      if (++hudTick % 5 === 0) setHud({ dist: f.z, alt: Math.max(0, f.y), stars: f.stars, flames: f.flames, msg: f.msgT > 0 ? f.msg : '' });

      if ((f.y <= 0 && f.vy < 0 && f.t > 1.2) || f.vz < 2.2) {
        const dist = Math.floor(f.z);
        const coins = Math.round(dist * 0.16 * (1 + (up.income - 1) * 0.35)) + f.stars * 5 + f.flames * 3;
        const s = saveRef.current;
        const newBest = dist > s.best;
        persist({ ...s, coins: s.coins + coins, best: Math.max(s.best, dist), evo: s.evo + dist });
        setReport({ dist, stars: f.stars, flames: f.flames, coins, newBest });
        setPhase('report');
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const stage = stageOf(save.evo);
  const evoPct = stage === 3 ? 100 : stage === 2 ? ((save.evo - 700) / 1500) * 100 : (save.evo / 700) * 100;

  if (phase === 'flight') {
    return (
      <div className="ll-root lg-root"
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); steerRef.current = clamp(((e.clientX / innerWidth) - 0.5) * 2.4, -1, 1); }}
        onPointerMove={(e) => { if (e.buttons) steerRef.current = clamp(((e.clientX / innerWidth) - 0.5) * 2.4, -1, 1); }}
        onPointerUp={() => { steerRef.current = 0; }} onPointerCancel={() => { steerRef.current = 0; }}>
        <canvas ref={canvasRef} className="lg-canvas" />
        <div className="ll-hud">
          <div className="ll-chip">⭐ {my(hud.stars)} · 🔥 {my(hud.flames)}</div>
          <div className="ll-dist"><b>{my(hud.dist)}</b><span>မီတာ · အမြင့် {my(hud.alt)}m</span></div>
          <div className="ll-chip">🪙 {my(save.coins)}</div>
        </div>
        {hud.msg && <div className="lg-msg">{hud.msg}</div>}
        <div className="ll-hint dim">👆 ဖိဆွဲပြီး ဘယ် · ညာ ထိန်းပါ</div>
      </div>
    );
  }

  if (phase === 'report') {
    return (
      <div className="ll-root ll-panel-root">
        <div className="ll-sky" />
        <div className="ll-panel">
          <div className="ll-kicker">ပျံသန်းမှု အစီရင်ခံစာ</div>
          <h1>Flight Report</h1>
          <div className="ll-pad-hero"><Lantern stage={stage} size={84} /></div>
          <div className="ll-report-grid">
            <div><b>{my(report.dist)}</b><span>မီတာ ပျံခဲ့တယ်</span></div>
            <div><b>⭐ {my(report.stars)}</b><span>ရွှေကြယ် စုမိတယ်</span></div>
            <div><b>🔥 {my(report.flames)}</b><span>မီးတောက် စုမိတယ်</span></div>
            <div><b>🪙 +{my(report.coins)}</b><span>coin ရတယ် (စုစုပေါင်း {my(save.coins)})</span></div>
          </div>
          {report.newBest
            ? <div className="ll-newbest">🏆 စံချိန်သစ်! {my(report.dist)} မီတာ</div>
            : <div className="ll-best">အကောင်းဆုံး {my(save.best)} မီတာ</div>}
          <div className="ll-evo big">
            <Lantern stage={1} size={28} /><i className={stage >= 2 ? 'done' : ''}><b style={{ width: stage === 1 ? `${evoPct}%` : '100%' }} /></i>
            <Lantern stage={2} size={38} /><i className={stage >= 3 ? 'done' : ''}><b style={{ width: stage === 2 ? `${evoPct}%` : stage === 3 ? '100%' : '0%' }} /></i>
            <Lantern stage={3} size={48} />
          </div>
          <button className="ll-start" onClick={() => setPhase('pad')}>🏹 ထပ်ပစ်လွှတ်မယ်</button>
        </div>
      </div>
    );
  }

  /* pad: upgrades + slingshot aim */
  const rows: { k: UpKey; icon: string; name: string; en: string; desc: string }[] = [
    { k: 'power', icon: '🏹', name: 'လွှတ်အား', en: 'LAUNCH POWER', desc: 'ပိုဝေးဝေး ပစ်လွှတ်နိုင်မယ်' },
    { k: 'lantern', icon: '🏮', name: 'မီးပုံး', en: 'LANTERN', desc: 'ပိုကြာကြာ ပျံနိုင်မယ်' },
    { k: 'income', icon: '🪙', name: 'ဝင်ငွေ', en: 'INCOME', desc: 'မီတာတိုင်းက coin ပိုရမယ်' },
  ];
  const pull = aim ? clamp(Math.hypot(aim.dx, aim.dy) / 170, 0, 1) : 0;
  const angle = aim ? clamp(30 + aim.dy * 0.16, 18, 62) : 38;

  return (
    <div className="ll-root ll-panel-root lg-pad">
      <div className="ll-sky" />
      <div className="ll-panel lg-panel">
        <div className="ll-kicker">PREVIEW · GREY-BOX</div>
        <h1>မီးပုံးပျံ Launch</h1>
        <div className="ll-best">အကောင်းဆုံး <b>{my(save.best)} မီတာ</b> · 🪙 {my(save.coins)}</div>
        <div className="lg-sling-zone"
          onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); setAim({ dx: 0, dy: 0 }); (e.currentTarget as HTMLElement).dataset.sx = String(e.clientX); (e.currentTarget as HTMLElement).dataset.sy = String(e.clientY); }}
          onPointerMove={(e) => { if (!aim) return; const el = e.currentTarget as HTMLElement; setAim({ dx: e.clientX - Number(el.dataset.sx || e.clientX), dy: e.clientY - Number(el.dataset.sy || e.clientY) }); }}
          onPointerUp={() => { if (aim && pull > 0.12) launch(pull, angle); setAim(null); }}
          onPointerCancel={() => setAim(null)}>
          <div className="lg-aim-lantern" style={{ transform: `translate(calc(-50% + ${aim ? clamp(aim.dx, -90, 90) : 0}px), ${aim ? clamp(aim.dy, -10, 110) : 0}px)` }}>
            <div className="ll-glow" /><Lantern stage={stage} size={104} />
          </div>
          <svg className="lg-sling-svg" viewBox="0 0 220 150">
            <path d="M110 148 L104 70 M110 148 L118 70" stroke="#5c3d1e" strokeWidth="12" strokeLinecap="round" />
            <path d="M106 78 L46 14 M116 78 L176 14" stroke="#6e4a24" strokeWidth="14" strokeLinecap="round" fill="none" />
            <path d={`M46 14 L${110 + (aim ? clamp(aim.dx, -90, 90) * 0.55 : 0)} ${44 + (aim ? clamp(aim.dy, -10, 110) * 0.55 : 0)} L176 14`} stroke="#d9c9a8" strokeWidth="5" fill="none" strokeLinecap="round" />
          </svg>
          {aim && pull > 0.05 && (
            <div className="lg-power">
              <div className="lg-power-bar"><b style={{ width: `${pull * 100}%` }} /></div>
              <span>အား {my(pull * 100)}% · ထောင့် {my(angle)}° — လွှတ်လိုက်ပါ!</span>
            </div>
          )}
          {!aim && <div className="ll-hint lg-hint">👆 မီးပုံးကို ဆွဲချပြီး လွှတ်ပါ!</div>}
        </div>
        {rows.map((r) => {
          const lv = save.up[r.k]; const c = cost(lv);
          return (
            <div className="ll-up" key={r.k}>
              <div className="ll-up-icon">{r.icon}</div>
              <div className="ll-up-main">
                <div className="ll-up-name">{r.name} <small>{r.en} · Lv.{my(lv)}</small></div>
                <div className="ll-pips">{Array.from({ length: 10 }).map((_, i) => <i key={i} className={i < lv ? 'on' : ''} />)}</div>
                <div className="ll-up-desc">{r.desc}</div>
              </div>
              <button className="ll-up-btn" disabled={lv >= 10 || save.coins < c} onClick={() => buy(r.k)}>
                {lv >= 10 ? 'MAX' : <>⬆ Lv.{my(lv + 1)}<span>🪙 {my(c)}</span></>}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---- canvas scene: camera behind lantern, world moves toward viewer ---- */
function draw(ctx: CanvasRenderingContext2D, cv: HTMLCanvasElement, f: Flight, lanternLv: number) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const shakeX = f.shake ? (Math.random() - 0.5) * 14 * f.shake : 0;
  const shakeY = f.shake ? (Math.random() - 0.5) * 10 * f.shake : 0;
  ctx.translate(shakeX, shakeY);

  const horizon = H * clamp(0.52 - f.y * 0.004, 0.24, 0.52);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#070d2e'); sky.addColorStop(0.45, '#1b2f6e'); sky.addColorStop(0.72, '#7a4a63'); sky.addColorStop(1, '#c96f3d');
  ctx.fillStyle = sky; ctx.fillRect(-20, -20, W + 40, H + 40);
  // stars
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 137.5) % W + W) % W;
    const sy = ((i * 89.3 + f.z * (0.6 + (i % 5) * 0.35)) % (horizon + 60));
    ctx.globalAlpha = 0.35 + (i % 7) / 12;
    ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.7, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon
  ctx.fillStyle = '#f7e7bb'; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.13, 22, 0, 7); ctx.fill();
  // far hills
  ctx.fillStyle = '#16265c';
  ctx.beginPath(); ctx.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 24) ctx.lineTo(x, horizon - 26 - Math.sin((x + f.z * 1.5) * 0.012) * 22 - Math.sin(x * 0.03) * 8);
  ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
  // ground perspective with scrolling field lines
  const gnd = ctx.createLinearGradient(0, horizon, 0, H);
  gnd.addColorStop(0, '#1d3a2e'); gnd.addColorStop(1, '#0a1f14');
  ctx.fillStyle = gnd; ctx.fillRect(-20, horizon, W + 40, H - horizon + 20);
  ctx.strokeStyle = 'rgba(80,180,110,.5)';
  for (let i = 0; i < 9; i++) {
    const p = ((i / 9) + (f.z % 46) / 46 / 9) % 1;
    const y = horizon + Math.pow(p, 1.8) * (H - horizon);
    ctx.lineWidth = 1 + p * 6; ctx.globalAlpha = 0.2 + p * 0.55;
    ctx.beginPath(); ctx.moveTo(-20, y); ctx.quadraticCurveTo(W / 2, y - 8 - p * 26, W + 20, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // village lights on ground rushing past
  for (let i = 0; i < 34; i++) {
    const p = ((i * 0.618 + f.z / 300) % 1);
    const y = horizon + Math.pow(p, 1.8) * (H - horizon);
    const x = W / 2 + (((i * 271) % 100) / 100 - 0.5) * (120 + p * W * 1.5) - f.x * p * 90;
    ctx.fillStyle = 'rgba(255,202,106,.9)';
    ctx.beginPath(); ctx.arc(x, y, 1 + p * 4, 0, 7); ctx.fill();
  }
  // distance markers every 100m
  ctx.textAlign = 'center';
  for (let m = Math.ceil(f.z / 100) * 100; m < f.z + 380; m += 100) {
    const dz = m - f.z; if (dz < 4) continue;
    const p = 1 - dz / 400; const y = horizon + Math.pow(p, 2.1) * (H - horizon) * 0.92;
    ctx.fillStyle = `rgba(255,233,176,${0.25 + p * 0.7})`;
    ctx.font = `900 ${10 + p * 22}px sans-serif`;
    ctx.fillText(`${m}m`, W / 2 - f.x * p * 70, y);
  }
  // objects far -> near
  const sorted = [...f.objs].filter((o) => !o.taken && o.z > f.z - 6 && o.z < f.z + 400).sort((a, b) => b.z - a.z);
  for (const o of sorted) {
    const dz = Math.max(1, o.z - f.z);
    const p = 1 - dz / 400;
    const scale = 0.14 + Math.pow(p, 2.4) * 2.3;
    const x = W / 2 + (o.x - f.x) * (46 + Math.pow(p, 1.7) * W * 0.62);
    const yBase = horizon + Math.pow(p, 1.9) * (H - horizon) * 0.94;
    const y = yBase - (o.y - f.y) * (1.1 + p * 3.4);
    if (y < -90 || y > H + 90) continue;
    const size = (o.kind === 'storm' ? 66 : 34) * scale;
    ctx.font = `${size}px serif`;
    ctx.shadowColor = o.kind === 'storm' ? 'rgba(120,140,255,.9)' : 'rgba(255,180,60,.95)';
    ctx.shadowBlur = 18 * scale;
    ctx.fillText(o.kind === 'storm' ? '⛈️' : o.kind === 'flame' ? '🔥' : '⭐', x, y);
    ctx.shadowBlur = 0;
  }
  // speed lines
  if (f.vz > 16) {
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 10; i++) {
      const x = ((i * 173 + f.z * 7) % W);
      const y = ((i * 211 + f.z * 26) % H);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34 + f.vz); ctx.stroke();
    }
  }
  // hero lantern (camera follows behind)
  const hx = W / 2 + f.x * W * 0.30;
  const hy = H * 0.60 - clamp(f.vy, -14, 14) * 3.2;
  const hs = 58 + lanternLv * 2.2;
  const glow = ctx.createRadialGradient(hx, hy, 4, hx, hy, hs * 1.9);
  glow.addColorStop(0, 'rgba(255,175,70,.75)'); glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(hx, hy, hs * 1.9, 0, 7); ctx.fill();
  // flame trail
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `rgba(255,${165 - i * 14},60,${0.55 - i * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(hx + Math.sin(f.t * 22 + i) * 4 - f.vx * i * 5, hy + hs * 0.78 + i * 15, hs * (0.30 - i * 0.035), 9, 0, 0, 7);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(clamp(f.vx * 0.16, -0.32, 0.32));
  const body = ctx.createRadialGradient(-hs * 0.25, -hs * 0.3, 6, 0, 0, hs);
  body.addColorStop(0, '#ffe9b0'); body.addColorStop(0.6, '#ffb84d'); body.addColorStop(1, '#e07a1e');
  ctx.fillStyle = body; ctx.strokeStyle = '#b3541e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, hs * 0.72, hs * 0.86, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(179,84,30,.65)'; ctx.lineWidth = 2;
  for (const k of [-0.42, 0, 0.42]) { ctx.beginPath(); ctx.ellipse(0, 0, hs * 0.72 * Math.abs(k) + 2, hs * 0.86, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(0, hs * 0.08, hs * 0.20, hs * 0.30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.moveTo(0, -hs * 0.16); ctx.quadraticCurveTo(hs * 0.14, hs * 0.1, 0, hs * 0.3); ctx.quadraticCurveTo(-hs * 0.14, hs * 0.1, 0, -hs * 0.16); ctx.fill();
  ctx.fillStyle = '#8a4a12'; ctx.fillRect(-hs * 0.26, hs * 0.82, hs * 0.52, 9);
  ctx.restore();
}
