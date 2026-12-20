import { useEffect, useState } from 'react';
import './lanternLaunchDesign.css';

/* Design-preview only (?evo=launch|pad|flight|upgrade|report, &t=0..1 freeze).
   Real-code 2.5D camera-follow scene with the assets intended to ship. Not live. */

export function Lantern({ stage, size }: { stage: 1 | 2 | 3; size: number }) {
  const body = stage === 3 ? '#f6c453' : stage === 2 ? '#ff9d45' : '#ffd98a';
  const trim = stage === 3 ? '#8a5a12' : '#b3541e';
  return (
    <svg width={size} height={size * 1.22} viewBox="0 0 100 122" aria-label={`lantern stage ${stage}`}>
      {stage === 3 && <path d="M4 80 Q50 58 96 80 L86 100 Q50 86 14 100 Z" fill="#7a4a16" stroke="#f6c453" strokeWidth="3" />}
      <path d="M50 4 C84 14 96 38 92 64 C88 90 70 104 50 104 C30 104 12 90 8 64 C4 38 16 14 50 4Z"
        fill={body} stroke={trim} strokeWidth="3" />
      <path d="M50 4 C66 30 66 80 50 104 M50 4 C34 30 34 80 50 104 M12 42 Q50 56 88 42 M14 74 Q50 88 86 74"
        fill="none" stroke={trim} strokeWidth="2" opacity=".65" />
      <ellipse cx="50" cy="60" rx="13" ry="20" fill="#fff3c4" opacity=".92" />
      <path d="M50 44 q8 12 0 24 q-8-12 0-24" fill="#ff7a1a" />
      <rect x="38" y="100" width="24" height="8" rx="3" fill={trim} />
      {stage >= 2 && <path d="M16 66 q-15 4-11 19 M84 66 q15 4 11 19" stroke="#f6c453" strokeWidth="4" fill="none" strokeLinecap="round" />}
      {stage === 3 && <path d="M50 4 l6-6 4 8 8-3-4 9 H36 l-4-9 8 3 4-8z" fill="#ffe08a" stroke="#8a5a12" strokeWidth="2" transform="translate(0,4)" />}
    </svg>
  );
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
const lerp = (a: number, b: number, v: number) => a + (b - a) * v;
const my = (n: number) => n.toLocaleString('en-US').replace(/[0-9]/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[+d]);

/* deterministic pseudo-random from seed */
const rnd = (s: number) => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };

function Stars({ t }: { t: number }) {
  return (
    <div className="ll-stars">
      {Array.from({ length: 70 }).map((_, i) => {
        const y = ((rnd(i) * 120 + t * (6 + rnd(i + 90) * 10)) % 120) - 10;
        return <i key={i} style={{ left: `${rnd(i + 40) * 100}%`, top: `${y}%`, width: 2 + rnd(i + 7) * 2.5, height: 2 + rnd(i + 7) * 2.5, opacity: 0.35 + rnd(i + 3) * 0.65 }} />;
      })}
    </div>
  );
}

/* distant hills + village silhouette, moves slowest (parallax) */
function FarLayer({ t }: { t: number }) {
  const y = ease(clamp(t / 0.25)) * 46; // recedes downward as camera rises
  return (
    <svg className="ll-far" viewBox="0 0 600 300" preserveAspectRatio="none" style={{ transform: `translateY(${y}%)` }}>
      <path d="M0 210 Q110 130 230 185 T470 165 T600 200 V300 H0Z" fill="#16265c" />
      <path d="M0 250 Q150 190 300 235 T600 230 V300 H0Z" fill="#101d47" />
      {Array.from({ length: 26 }).map((_, i) => (
        <circle key={i} cx={20 + rnd(i + 200) * 560} cy={215 + rnd(i + 300) * 55} r={2.2 + rnd(i) * 2} fill="#ffca6a" opacity=".9" />
      ))}
    </svg>
  );
}

/* ground: fields + river perspective, scrolls toward viewer = forward flight */
function Ground({ t }: { t: number }) {
  const lift = ease(clamp(t / 0.22));
  const scroll = (t * 900) % 90;
  return (
    <div className="ll-ground" style={{ transform: `translateY(${lift * 34}%) scale(${1 - lift * 0.18})`, opacity: 1 - lift * 0.25 }}>
      <svg viewBox="0 0 600 420" preserveAspectRatio="none">
        <defs>
          <linearGradient id="llg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1d3a2e" /><stop offset="1" stopColor="#0d2419" />
          </linearGradient>
        </defs>
        <rect width="600" height="420" fill="url(#llg)" />
        {Array.from({ length: 8 }).map((_, i) => {
          const yy = ((i * 90 + scroll) % 720) / 720; // 0 horizon -> 1 near
          const y = Math.pow(yy, 1.7) * 420;
          return <path key={i} d={`M0 ${y} Q300 ${y - 14 - yy * 30} 600 ${y}`} stroke="#2e5c40" strokeWidth={1 + yy * 7} fill="none" opacity={0.25 + yy * 0.6} />;
        })}
        <path d={`M285 0 C ${300 + Math.sin(t * 9) * 60} 140, ${260 - Math.sin(t * 7) * 80} 280, 310 420 L370 420 C ${330 - Math.sin(t * 7) * 70} 280, ${360 + Math.sin(t * 9) * 50} 140, 330 0Z`}
          fill="#1c4d7a" opacity=".85" />
        {Array.from({ length: 40 }).map((_, i) => {
          const yy = ((rnd(i + 500) + t * 1.6) % 1);
          const y = Math.pow(yy, 1.7) * 420;
          const x = 300 + (rnd(i + 600) - 0.5) * (140 + yy * 620);
          return <circle key={i} cx={x} cy={y} r={1 + yy * 4.5} fill="#ffca6a" opacity={0.3 + yy * 0.7} />;
        })}
      </svg>
    </div>
  );
}

/* huts + lantern strings near launch pad, fall away on launch */
function Village({ t }: { t: number }) {
  const lift = ease(clamp(t / 0.2));
  return (
    <div className="ll-village" style={{ transform: `translateY(${lift * 62}%) scale(${1 - lift * 0.35})`, opacity: 1 - lift }}>
      <svg viewBox="0 0 600 260" preserveAspectRatio="xMidYMax meet">
        {[30, 120, 430, 515].map((x, i) => (
          <g key={i}>
            <rect x={x} y={150} width="72" height="62" fill="#3a2a1a" />
            <path d={`M${x - 10} 152 L${x + 36} 112 L${x + 82} 152Z`} fill="#5c3d1e" />
            <rect x={x + 12} y={172} width="16" height="20" fill="#ffca6a" />
            <rect x={x + 42} y={172} width="16" height="20" fill="#ffb84d" />
          </g>
        ))}
        <path d="M0 60 Q150 110 300 70 T600 60" stroke="#8a6a2a" strokeWidth="2.5" fill="none" />
        {Array.from({ length: 13 }).map((_, i) => {
          const x = 18 + i * 47; const y = 66 + Math.sin(i / 12 * Math.PI * 2) * 12 + (i % 2) * 8;
          return <g key={i}><line x1={x} y1={y - 8} x2={x} y2={y} stroke="#8a6a2a" strokeWidth="2" />
            <ellipse cx={x} cy={y + 9} rx="8" ry="10" fill={i % 3 ? '#ff9d45' : '#ffd98a'} /></g>;
        })}
        <rect x="0" y="210" width="600" height="50" fill="#241a10" />
      </svg>
    </div>
  );
}

function Slingshot({ t }: { t: number }) {
  const pull = t < 0.12 ? ease(t / 0.12) : 0;
  const gone = ease(clamp((t - 0.12) / 0.1));
  const pouchY = pull * 46;
  return (
    <div className="ll-sling" style={{ transform: `translate(-50%,${gone * 130}%) scale(${1 - gone * 0.3})`, opacity: 1 - gone }}>
      <svg viewBox="0 0 220 240">
        <path d="M110 238 L104 120 M110 238 L118 120" stroke="#5c3d1e" strokeWidth="13" strokeLinecap="round" />
        <path d="M106 128 L52 44 M116 128 L170 44" stroke="#6e4a24" strokeWidth="15" strokeLinecap="round" fill="none" />
        <path d={`M52 44 L110 ${86 + pouchY} L170 44`} stroke="#d9c9a8" strokeWidth="6" fill="none" strokeLinecap="round" />
        <ellipse cx="110" cy={92 + pouchY} rx="26" ry="12" fill="#7a4a16" />
      </svg>
    </div>
  );
}

/* pickups + storm approach from horizon, scale up, pass camera */
function Objects({ t }: { t: number }) {
  const items = [
    { at: 0.30, x: -0.34, icon: '⭐', s: 30 }, { at: 0.40, x: 0.30, icon: '🔥', s: 32 },
    { at: 0.50, x: -0.18, icon: '⭐', s: 30 }, { at: 0.60, x: 0.42, icon: '⛈️', s: 74 },
    { at: 0.70, x: -0.40, icon: '🔥', s: 32 }, { at: 0.80, x: 0.16, icon: '⭐', s: 30 },
    { at: 0.90, x: -0.26, icon: '🔥', s: 32 },
  ];
  return (
    <>
      {items.map((it, i) => {
        const p = (t - it.at) / 0.16; // 0 appears far, 1 passes camera
        if (p < 0 || p > 1) return null;
        const scale = 0.25 + Math.pow(p, 1.6) * 1.9;
        const y = lerp(30, 96, Math.pow(p, 1.35));
        const x = 50 + it.x * (18 + p * 85);
        return (
          <div key={i} className="ll-obj" style={{ left: `${x}%`, top: `${y}%`, fontSize: it.s * scale, opacity: p > 0.92 ? 1 - (p - 0.92) * 10 : 1 }}>
            {it.icon}
          </div>
        );
      })}
    </>
  );
}

function FlightScene({ t }: { t: number }) {
  const launch = ease(clamp((t - 0.12) / 0.16));
  const dist = Math.round(ease(clamp((t - 0.12) / 0.88)) * 1240);
  const steer = Math.sin(clamp((t - 0.2) / 0.8) * Math.PI * 2.2) * 13 * launch;
  const heroY = lerp(64, 46, launch) + Math.sin(t * 40) * 0.7 * launch;
  const heroScale = lerp(0.72, 1.12, launch);
  const tilt = Math.cos(clamp((t - 0.2) / 0.8) * Math.PI * 2.2) * 9 * launch;
  const pull = t < 0.12 ? ease(t / 0.12) : 0;
  return (
    <div className="ll-root">
      <div className="ll-sky" />
      <Stars t={t} />
      <div className="ll-moon" style={{ transform: `translateY(${ease(clamp(t / 0.3)) * 30}px)` }} />
      <FarLayer t={t} />
      <Ground t={t} />
      <Village t={t} />
      <Slingshot t={t} />
      {launch > 0.1 && Array.from({ length: 6 }).map((_, i) => {
        const p = ((rnd(i + 1100) + t * 1.35) % 1);
        const sc = 0.4 + p * 1.7;
        return <div key={i} className="ll-cloud" style={{ left: `${8 + rnd(i + 1200) * 84}%`, top: `${p * 108 - 6}%`, transform: `translate(-50%,-50%) scale(${sc})`, opacity: 0.16 + p * 0.3 }} />;
      })}
      <Objects t={t} />
      {launch > 0.05 && launch < 0.98 && (
        <div className="ll-speed">{Array.from({ length: 12 }).map((_, i) => (
          <i key={i} style={{ left: `${6 + rnd(i + 800) * 88}%`, top: `${(rnd(i + 900) * 100 + t * 260) % 100}%`, height: 40 + rnd(i) * 70 }} />
        ))}</div>
      )}
      {/* hero lantern, camera follows behind it */}
      <div className="ll-hero" style={{
        left: `${50 + steer}%`, top: `${heroY + pull * 5}%`,
        transform: `translate(-50%,-50%) scale(${heroScale}) rotate(${tilt}deg)`,
      }}>
        <div className="ll-glow" />
        <Lantern stage={2} size={128} />
        {launch > 0.1 && <div className="ll-trail">{Array.from({ length: 7 }).map((_, i) => (
          <i key={i} style={{ top: 118 + i * 17, opacity: 0.75 - i * 0.1, width: 34 - i * 3.6, left: `calc(50% - ${(34 - i * 3.6) / 2}px + ${Math.sin(t * 30 + i) * 4}px)` }} />
        ))}</div>}
      </div>
      {/* HUD */}
      <div className="ll-hud">
        <div className="ll-chip">🪙 {my(128 + Math.round(dist / 18))}</div>
        <div className="ll-dist"><b>{my(dist)}</b><span>မီတာ</span></div>
        <div className="ll-chip">Level ၃</div>
      </div>
      <div className="ll-evo">
        <Lantern stage={1} size={24} /><i className="done" />
        <Lantern stage={2} size={32} /><i><b style={{ width: `${Math.min(96, 20 + dist / 16)}%` }} /></i>
        <Lantern stage={3} size={40} />
      </div>
      {t < 0.12
        ? <div className="ll-hint">👆 ဆွဲချပြီး လွှတ်ပါ!</div>
        : <div className="ll-hint dim">👆 ဘယ် · ညာ ထိန်းပါ</div>}
      {t > 0.56 && t < 0.68 && <div className="ll-warn">⛈️ မုန်တိုင်း ရှောင်ပါ!</div>}
    </div>
  );
}

function Upgrade() {
  const rows = [
    { icon: '🏹', name: 'လွှတ်အား', en: 'LAUNCH POWER', lv: 4, desc: 'ပိုဝေးဝေး ပစ်လွှတ်နိုင်မယ်', cost: 240 },
    { icon: '🏮', name: 'မီးပုံး', en: 'LANTERN', lv: 3, desc: 'ပိုကြာကြာ ပျံနိုင်ပြီး အဆင့်တက်မြန်မယ်', cost: 320 },
    { icon: '🪙', name: 'ဝင်ငွေ', en: 'INCOME', lv: 5, desc: 'မီတာတိုင်းက coin ပိုရမယ်', cost: 180 },
  ];
  return (
    <div className="ll-root ll-panel-root">
      <div className="ll-sky" /><Stars t={0.4} /><FarLayer t={0.05} /><Ground t={0.02} /><Village t={0} />
      <div className="ll-panel">
        <div className="ll-kicker">ရှင်သန်ရေး · SURVIVAL</div>
        <h1>မီးပုံးပျံ Launch</h1>
        <div className="ll-best">အကောင်းဆုံး <b>၁,၂၄၀ မီတာ</b> · 🪙 ၁,၈၅၀</div>
        <div className="ll-pad-hero"><Lantern stage={2} size={92} /></div>
        {rows.map((r) => (
          <div className="ll-up" key={r.name}>
            <div className="ll-up-icon">{r.icon}</div>
            <div className="ll-up-main">
              <div className="ll-up-name">{r.name} <small>{r.en}</small></div>
              <div className="ll-pips">{Array.from({ length: 8 }).map((_, i) => <i key={i} className={i < r.lv ? 'on' : ''} />)}</div>
              <div className="ll-up-desc">{r.desc}</div>
            </div>
            <button className="ll-up-btn">⬆ Lv.{my(r.lv + 1)}<span>🪙 {my(r.cost)}</span></button>
          </div>
        ))}
        <button className="ll-start">🏹 ပစ်လွှတ်မယ်</button>
      </div>
    </div>
  );
}

function Report() {
  return (
    <div className="ll-root ll-panel-root">
      <div className="ll-sky" /><Stars t={0.7} /><FarLayer t={0.2} /><Ground t={0.5} />
      <div className="ll-panel">
        <div className="ll-kicker">ပျံသန်းမှု အစီရင်ခံစာ</div>
        <h1>Flight Report</h1>
        <div className="ll-pad-hero"><Lantern stage={2} size={84} /></div>
        <div className="ll-report-grid">
          <div><b>၁,၂၄၀</b><span>မီတာ ပျံခဲ့တယ်</span></div>
          <div><b>⭐ ၉</b><span>ရွှေကြယ် စုမိတယ်</span></div>
          <div><b>🔥 ၁၄</b><span>မီးတောက် စုမိတယ်</span></div>
          <div><b>🪙 +၂၁၆</b><span>coin ရတယ်</span></div>
        </div>
        <div className="ll-newbest">🏆 စံချိန်သစ်! အရင်အကောင်းဆုံး ၉၈၀ မီတာ</div>
        <div className="ll-evo big">
          <Lantern stage={1} size={28} /><i className="done" />
          <Lantern stage={2} size={38} /><i><b style={{ width: '78%' }} /></i>
          <Lantern stage={3} size={48} />
          <span>ရွှေမီးပုံးယာဉ်အထိ ၇၈%</span>
        </div>
        <button className="ll-start">🏹 ထပ်ပစ်လွှတ်မယ်</button>
        <button className="ll-ghost">⬆ Upgrade လုပ်မယ်</button>
      </div>
    </div>
  );
}

export default function LanternLaunchDesign({ mode }: { mode: string }) {
  const freeze = new URLSearchParams(location.search).get('t');
  const [t, setT] = useState(freeze ? parseFloat(freeze) : 0);
  useEffect(() => {
    if (freeze || (mode !== 'launch' && mode !== 'flight')) return;
    let raf = 0; const start = performance.now();
    const loop = (now: number) => { setT(((now - start) / 9000) % 1); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [freeze, mode]);

  if (mode === 'upgrade' || mode === 'pad') return <Upgrade />;
  if (mode === 'report') return <Report />;
  return <FlightScene t={mode === 'flight' && !freeze ? 0.55 : t} />;
}
