import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Language, UserProfile } from '../types.ts';
import { OwlScene3D, PlayerCharacter, RpsKids3D, playerCharacterImage, useEquippedCharacter } from './CharacterSprites.tsx';
import type { OwlMood3D, RpsChoice3D } from './CharacterSprites.tsx';
import { soundEngine } from '../utils/sound.ts';
import { recordMission } from '../utils/daily.ts';
import { recordQuizAnswer } from '../utils/playerProgress.ts';
import { BAG_EVENT, itemCount, useItem } from '../utils/bag.ts';


/* Illustrated RPS hands (SVG) — replaces emoji/glyph hands everywhere. */
const RpsHand: React.FC<{ choice?: string; className?: string }> = ({ choice, className = 'w-10 h-10' }) => {
  const skin = '#f5cba7';
  const line = '#8a5a2b';
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {choice === 'paper' ? (
        <g fill={skin} stroke={line} strokeWidth="2.4" strokeLinejoin="round">
          <rect x="17" y="8" width="7" height="26" rx="3.5" />
          <rect x="26" y="5" width="7" height="29" rx="3.5" />
          <rect x="35" y="7" width="7" height="27" rx="3.5" />
          <rect x="44" y="12" width="7" height="22" rx="3.5" />
          <path d="M16 30 h36 v14 a14 14 0 0 1 -14 14 h-6 a16 16 0 0 1 -16 -16 Z" />
          <path d="M16 38 q-8 2 -6 9 q2 6 9 4" fill={skin} />
        </g>
      ) : choice === 'scissors' ? (
        <g fill={skin} stroke={line} strokeWidth="2.4" strokeLinejoin="round">
          <rect x="24" y="4" width="8" height="30" rx="4" transform="rotate(-14 28 34)" />
          <rect x="34" y="4" width="8" height="30" rx="4" transform="rotate(14 38 34)" />
          <path d="M18 34 h30 v10 a14 14 0 0 1 -14 14 h-2 a14 14 0 0 1 -14 -14 Z" />
          <path d="M20 44 q10 6 26 0" fill="none" stroke={line} strokeWidth="2" />
        </g>
      ) : (
        <g fill={skin} stroke={line} strokeWidth="2.4" strokeLinejoin="round">
          <circle cx="21" cy="24" r="6.5" /><circle cx="31" cy="21" r="6.5" />
          <circle cx="41" cy="21" r="6.5" /><circle cx="50" cy="25" r="6" />
          <path d="M15 28 h40 v16 a14 14 0 0 1 -14 14 h-12 a14 14 0 0 1 -14 -14 Z" />
          <path d="M15 40 q12 7 24 2 q10 -4 16 2" fill="none" stroke={line} strokeWidth="2" />
        </g>
      )}
    </svg>
  );
};

/* ============================================================================
   3D AAA VILLAGE-NIGHT KIT (CSS 3D + SVG, no WebGL)
   Scoped styles live here because cyberArena.css is owned elsewhere.
   All rules are prefixed .v3d- or hang off .v3d-root / .v3d-my.
============================================================================ */
const V3D_STYLE = `
.v3d-root{perspective:1200px}
.v3d-layer{position:absolute;inset:-4%;pointer-events:none;will-change:transform}
.v3d-preserve{transform-style:preserve-3d}
@keyframes v3dSway{0%,100%{transform:rotate(-2.4deg)}50%{transform:rotate(2.4deg)}}
@keyframes v3dTwinkle{0%,100%{opacity:.25}50%{opacity:1}}
@keyframes v3dBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes v3dShock{0%{transform:translate(-50%,-50%) scale(.25);opacity:.95}100%{transform:translate(-50%,-50%) scale(1.9);opacity:0}}
@keyframes v3dSpark{0%{transform:translate(-50%,-50%) rotate(var(--rot,0deg)) scale(1);opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--rot,0deg)) scale(.15);opacity:0}}
@keyframes v3dConfetti{0%{transform:translate(-50%,-50%) rotate(0deg);opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) rotate(var(--spin,540deg));opacity:0}}
@keyframes v3dGlowPulse{0%,100%{opacity:.55;transform:translate(-50%,-50%) scale(1)}50%{opacity:.95;transform:translate(-50%,-50%) scale(1.14)}}
@keyframes v3dLanternFlicker{0%,100%{opacity:.82}45%{opacity:1}70%{opacity:.9}}
.v3d-sway{transform-origin:50% 0;animation:v3dSway 5.5s ease-in-out infinite}
.v3d-sway-slow{transform-origin:50% 0;animation:v3dSway 8s ease-in-out infinite}
.v3d-twinkle{animation:v3dTwinkle 2.6s ease-in-out infinite}
.v3d-bob{animation:v3dBob 3.2s ease-in-out infinite}
.v3d-flicker{animation:v3dLanternFlicker 3.4s ease-in-out infinite}
.v3d-shockwave{position:absolute;left:50%;top:50%;width:150px;height:150px;border-radius:50%;border:3px solid rgba(255,214,130,.9);box-shadow:0 0 24px rgba(255,190,80,.65),inset 0 0 24px rgba(255,190,80,.45);pointer-events:none;animation:v3dShock .85s cubic-bezier(.16,.84,.44,1) forwards}
.v3d-spark{position:absolute;left:50%;top:50%;width:7px;height:7px;border-radius:2px;pointer-events:none;animation:v3dSpark .85s cubic-bezier(.16,.84,.44,1) forwards}
.v3d-confetti{position:absolute;left:50%;top:38%;width:8px;height:12px;border-radius:2px;pointer-events:none;animation:v3dConfetti 1.5s cubic-bezier(.2,.7,.4,1) forwards}
.v3d-winner-glow{position:absolute;left:50%;top:50%;width:118%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,rgba(255,205,95,.38),rgba(255,170,50,.12) 45%,transparent 70%);pointer-events:none;animation:v3dGlowPulse 1.6s ease-in-out infinite}
/* Floating plaque thickness: extruded bottom edge + contact shadow */
.v3d-plaque{transform-style:preserve-3d;box-shadow:inset 0 1px 0 rgba(255,240,200,.28),inset 0 -10px 18px rgba(0,0,0,.35),0 7px 0 rgba(24,14,6,.85),0 18px 30px rgba(0,0,0,.5),0 26px 44px rgba(0,0,0,.35)}
.v3d-plaque-edge{position:absolute;left:6px;right:6px;bottom:-7px;height:8px;border-radius:0 0 14px 14px;background:linear-gradient(180deg,#6b4a22,#2c1a0a);transform:rotateX(-58deg);transform-origin:top;pointer-events:none}
/* Carved-wood question sign with gold trim */
.v3d-wood{position:relative;background:linear-gradient(180deg,rgba(92,58,28,.97),rgba(58,36,17,.98) 55%,rgba(40,24,11,.99))!important;border:2px solid rgba(232,185,92,.75)!important;box-shadow:inset 0 1px 0 rgba(255,230,170,.35),inset 0 0 0 4px rgba(30,17,7,.55),inset 0 -14px 24px rgba(0,0,0,.4),0 7px 0 rgba(20,11,4,.9),0 20px 36px rgba(0,0,0,.5)!important}
.v3d-wood::after{content:"";position:absolute;inset:5px;border:1px solid rgba(255,214,130,.35);border-radius:13px;pointer-events:none}
.v3d-rivet{position:absolute;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe9b0,#d99a35 55%,#7a4d14);box-shadow:0 1px 3px rgba(0,0,0,.6);pointer-events:none;z-index:2}
.v3d-chain{position:absolute;top:-15px;width:5px;height:16px;border-radius:3px;background:repeating-linear-gradient(180deg,#e8b95c 0 3px,#7a4d14 3px 6px);opacity:.85;pointer-events:none}
.v3d-answer{overflow:visible!important;transform-style:preserve-3d}
.v3d-answer .quiz-answer-index{display:grid;place-items:center;width:38px;height:38px;flex:0 0 38px;border-radius:50%;color:#3a2408;background:radial-gradient(circle at 35% 30%,#ffedb5,#e8b95c 55%,#9a6a24);box-shadow:inset 0 -3px 6px rgba(90,55,10,.55),0 4px 10px rgba(0,0,0,.45);transform:translateZ(26px)}
.v3d-answer .quiz-answer-text{transform:translateZ(18px)}
.v3d-answer .quiz-answer-arrow{transform:translateZ(18px)}
.v3d-check-badge{position:absolute;top:-13px;right:-9px;z-index:5;width:30px;height:30px;display:grid;place-items:center;border-radius:50%;color:#06281a;font-size:16px;font-weight:1000;background:radial-gradient(circle at 35% 30%,#c9ffe2,#3ddc97 60%,#12995f);box-shadow:0 0 18px rgba(61,220,151,.75),0 5px 12px rgba(0,0,0,.45);pointer-events:none}
.v3d-cross-badge{position:absolute;top:-13px;right:-9px;z-index:5;width:30px;height:30px;display:grid;place-items:center;border-radius:50%;color:#fff;font-size:15px;font-weight:1000;background:radial-gradient(circle at 35% 30%,#ffc2cd,#f0446a 60%,#9c1230);box-shadow:0 0 18px rgba(240,68,106,.7),0 5px 12px rgba(0,0,0,.45);pointer-events:none}
.v3d-contact-shadow{position:absolute;left:50%;bottom:-9px;width:78%;height:16px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.62),transparent 70%);pointer-events:none}
.v3d-pips{display:flex;gap:5px;align-items:center}
.v3d-pip{width:11px;height:11px;border-radius:50%;border:1.5px solid rgba(255,214,130,.65);background:rgba(10,16,34,.85)}
.v3d-pip.on{background:radial-gradient(circle at 35% 30%,#fff3c4,#f5bd4e 60%,#a8741f);box-shadow:0 0 10px rgba(245,189,78,.85)}
/* Burmese: never below 12px, never letter-spaced (shaping safety) */
.v3d-my .rps-roundbar strong,.v3d-my .rps-competitor-meta b,.v3d-my .rps-competitor-meta em,
.v3d-my .rps-result-panel b,.v3d-my .rps-result-panel small,.v3d-my .rps-prompt,
.v3d-my .rps-choice-heading,.v3d-my .rps-choice-heading small,.v3d-my .rps-choice-card b,
.v3d-my .rps-choice-card small,.v3d-my .rps-arena-footnote,
.v3d-my .quiz-brandmark strong,.v3d-my .quiz-round-chip>span,.v3d-my .quiz-stage-caption,
.v3d-my .quiz-question-label,.v3d-my .quiz-answer-heading,.v3d-my .quiz-answer-heading small,
.v3d-my .quiz-waiting-card,.v3d-my .quiz-arena-footer,.v3d-my .quiz-contestant-name,
.v3d-my .quiz-you-tag,.v3d-my .quiz-finish-copy small,.v3d-my .quiz-finish-copy strong,
.v3d-my .quiz-finish-copy>span{font-size:12px!important;letter-spacing:normal!important;line-height:1.45}
.v3d-my .rps-choice-card small{overflow-wrap:anywhere}
@media (prefers-reduced-motion:reduce){
  .v3d-sway,.v3d-sway-slow,.v3d-twinkle,.v3d-bob,.v3d-flicker,.v3d-winner-glow{animation:none!important}
  .v3d-shockwave,.v3d-spark,.v3d-confetti{display:none!important}
}
`;

const V3DStyle: React.FC = () => <style>{V3D_STYLE}</style>;

/** Subtle pointer parallax (mouse/pen only; touch keeps native scrolling). */
const useParallax = (enabled: boolean) => {
  const [p, setP] = React.useState({ x: 0, y: 0 });
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    setP({
      x: ((e.clientX - r.left) / r.width - 0.5) * 2,
      y: ((e.clientY - r.top) / r.height - 0.5) * 2,
    });
  };
  const onPointerLeave = () => setP({ x: 0, y: 0 });
  const layer = (depth: number): React.CSSProperties => ({
    transform: `translate3d(${(p.x * depth).toFixed(1)}px, ${(p.y * depth * 0.55).toFixed(1)}px, 0) scale(1.07)`,
    transition: 'transform .45s cubic-bezier(.2,.8,.3,1)',
  });
  return { p, onPointerMove, onPointerLeave, layer };
};

/* Deterministic particle burst (sparks / confetti), replayed by remount key. */
const SPARK_COLORS = ['#ffd97a', '#f5a83c', '#fff3c4', '#7dd3fc', '#f9a8d4'];
const SparkBurst: React.FC<{ count?: number; spread?: number; confetti?: boolean }> = ({
  count = 16,
  spread = 92,
  confetti = false,
}) => (
  <span className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{ zIndex: 6 }}>
    {Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.37;
      const dist = spread * (0.55 + ((i * 37) % 10) / 16);
      const dx = confetti ? Math.cos(angle) * dist * 0.8 : Math.cos(angle) * dist;
      const dy = confetti ? 70 + ((i * 53) % 70) : Math.sin(angle) * dist - 14;
      return (
        <span
          key={i}
          className={confetti ? 'v3d-confetti' : 'v3d-spark'}
          style={
            {
              background: SPARK_COLORS[i % SPARK_COLORS.length],
              boxShadow: `0 0 9px ${SPARK_COLORS[i % SPARK_COLORS.length]}`,
              animationDelay: `${(i % 5) * 0.045}s`,
              '--dx': `${dx.toFixed(0)}px`,
              '--dy': `${dy.toFixed(0)}px`,
              '--rot': `${(i * 47) % 180}deg`,
              '--spin': `${360 + ((i * 71) % 360)}deg`,
            } as React.CSSProperties
          }
        />
      );
    })}
  </span>
);

/* Sculpted RPS emblems — faceted stone / layered parchment / metallic blades. */
const RpsEmblem: React.FC<{ choice?: string; className?: string }> = ({ choice, className = 'w-16 h-16' }) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  if (choice === 'paper') {
    return (
      <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}parch`} x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0%" stopColor="#fff6d8" /><stop offset="45%" stopColor="#f3d894" />
            <stop offset="100%" stopColor="#c99a4b" />
          </linearGradient>
          <linearGradient id={`${uid}parchBack`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d9b26a" /><stop offset="100%" stopColor="#8a5f27" />
          </linearGradient>
          <radialGradient id={`${uid}seal`} cx="38%" cy="32%" r="75%">
            <stop offset="0%" stopColor="#ff9d9d" /><stop offset="55%" stopColor="#d63a4e" />
            <stop offset="100%" stopColor="#7f1024" />
          </radialGradient>
        </defs>
        <ellipse cx="48" cy="88" rx="30" ry="5.5" fill="rgba(0,0,0,.45)" />
        <g transform="rotate(-9 48 48)">
          <path d="M24 14 h46 l8 10 v52 a6 6 0 0 1 -6 6 H24 a6 6 0 0 1 -6 -6 V20 a6 6 0 0 1 6 -6Z" fill={`url(#${uid}parchBack)`} stroke="#6e4a1c" strokeWidth="2" />
        </g>
        <g transform="rotate(4 48 48)">
          <path d="M26 10 h40 l12 13 v53 a6 6 0 0 1 -6 6 H26 a6 6 0 0 1 -6 -6 V16 a6 6 0 0 1 6 -6Z" fill={`url(#${uid}parch)`} stroke="#8a5f27" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M66 10 v13 h12Z" fill="#e8c87e" stroke="#8a5f27" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M66 10 l12 13 H70 a4 4 0 0 1 -4 -4Z" fill="#fff0c0" opacity=".75" />
          <g stroke="#9a6a24" strokeWidth="2.6" strokeLinecap="round" opacity=".72">
            <path d="M30 32 h34" /><path d="M30 42 h38" /><path d="M30 52 h30" />
          </g>
          <path d="M24 18 q24 -6 44 2" fill="none" stroke="#fffbe8" strokeWidth="3" strokeLinecap="round" opacity=".65" />
          <circle cx="62" cy="68" r="11" fill={`url(#${uid}seal)`} stroke="#6d0d1f" strokeWidth="1.8" />
          <path d="M62 61 l2.1 4.4 4.8.6 -3.5 3.3 1 4.7 -4.4 -2.4 -4.4 2.4 1 -4.7 -3.5 -3.3 4.8 -.6Z" fill="#ffe9a8" />
          <path d="M20 76 v-52" stroke="#fff6d8" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />
        </g>
      </svg>
    );
  }
  if (choice === 'scissors') {
    return (
      <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}blade`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f4f9ff" /><stop offset="42%" stopColor="#a9c2dc" />
            <stop offset="72%" stopColor="#5f7d9e" /><stop offset="100%" stopColor="#d7e6f5" />
          </linearGradient>
          <linearGradient id={`${uid}grip`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffe9a8" /><stop offset="55%" stopColor="#d99a35" />
            <stop offset="100%" stopColor="#7a4d14" />
          </linearGradient>
        </defs>
        <ellipse cx="48" cy="89" rx="29" ry="5.5" fill="rgba(0,0,0,.45)" />
        {/* rear blade */}
        <path d="M52 52 L84 8 q3 -4 2 2 L60 58Z" fill={`url(#${uid}blade)`} stroke="#42597a" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M55 50 L82 12" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity=".8" />
        {/* front blade */}
        <path d="M44 52 L12 8 q-3 -4 -2 2 L36 58Z" fill={`url(#${uid}blade)`} stroke="#42597a" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M41 50 L14 12" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity=".9" />
        <path d="M44 54 L34 66 M52 54 L62 66" stroke="#8a5f27" strokeWidth="6" strokeLinecap="round" />
        {/* finger rings */}
        <ellipse cx="30" cy="76" rx="13" ry="11" fill="none" stroke={`url(#${uid}grip)`} strokeWidth="6.5" transform="rotate(-18 30 76)" />
        <ellipse cx="66" cy="76" rx="13" ry="11" fill="none" stroke={`url(#${uid}grip)`} strokeWidth="6.5" transform="rotate(18 66 76)" />
        <ellipse cx="30" cy="76" rx="13" ry="11" fill="none" stroke="#fff3c4" strokeWidth="1.6" opacity=".65" transform="rotate(-18 30 76)" />
        {/* pivot screw */}
        <circle cx="48" cy="54" r="7" fill={`url(#${uid}grip)`} stroke="#6e4a1c" strokeWidth="1.8" />
        <path d="M44.5 54 h7" stroke="#5c3a10" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="45.5" cy="51.5" r="1.8" fill="#fffbe8" />
      </svg>
    );
  }
  /* rock — faceted stone */
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}stone`} x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#b8c7dd" /><stop offset="45%" stopColor="#7186a3" />
          <stop offset="100%" stopColor="#3c4c63" />
        </linearGradient>
        <linearGradient id={`${uid}stoneHi`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8f1fd" /><stop offset="100%" stopColor="#93a9c4" />
        </linearGradient>
      </defs>
      <ellipse cx="48" cy="87" rx="32" ry="6" fill="rgba(0,0,0,.5)" />
      <path d="M18 72 L12 44 L30 20 L56 10 L80 26 L86 54 L74 78 L40 84Z" fill={`url(#${uid}stone)`} stroke="#26344a" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M30 20 L56 10 L62 34 L42 44 L24 38Z" fill={`url(#${uid}stoneHi)`} opacity=".95" />
      <path d="M56 10 L80 26 L74 50 L62 34Z" fill="#8499b5" />
      <path d="M12 44 L24 38 L42 44 L38 70 L18 72Z" fill="#5a6f8c" />
      <path d="M42 44 L62 34 L74 50 L66 76 L38 70Z" fill="#46586f" />
      <path d="M74 50 L86 54 L74 78 L66 76Z" fill="#33445c" />
      <path d="M38 70 L66 76 L74 78 L40 84 L18 72Z" fill="#2b3a50" />
      <g stroke="#26344a" strokeWidth="1.7" strokeLinecap="round" opacity=".75" fill="none">
        <path d="M42 44 L48 58 L44 68" /><path d="M62 34 L58 48" /><path d="M30 20 L34 32" />
      </g>
      <path d="M24 34 L38 18" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity=".75" />
      <g fill="#ffd97a">
        <circle cx="52" cy="24" r="2" /><circle cx="68" cy="42" r="1.7" /><circle cx="34" cy="56" r="1.6" />
      </g>
      <path d="M14 66 q34 14 68 2" fill="none" stroke="#f5a83c" strokeWidth="2.4" strokeLinecap="round" opacity=".55" />
    </svg>
  );
};

/* Village-night backdrop layers: moon+stars / pagoda+hills / lantern strings.
   Each layer is parallax-shifted by depth from the parent. */
const LanternString: React.FC<{ className?: string; count?: number; sag?: number }> = ({
  className = '',
  count = 7,
  sag = 26,
}) => (
  <svg viewBox="0 0 400 90" className={className} aria-hidden="true" preserveAspectRatio="none">
    <path d={`M-6 4 Q200 ${4 + sag * 2} 406 4`} fill="none" stroke="rgba(20,14,8,.85)" strokeWidth="2.4" />
    {Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count;
      const x = -6 + t * 412;
      const y = 4 + 4 * sag * t * (1 - t);
      const warm = i % 3 !== 1;
      return (
        <g key={i} className="v3d-flicker" style={{ animationDelay: `${i * 0.45}s` }}>
          <line x1={x} y1={y} x2={x} y2={y + 7} stroke="rgba(20,14,8,.9)" strokeWidth="1.8" />
          <ellipse cx={x} cy={y + 19} rx="10" ry="12.5" fill={warm ? '#f6b73c' : '#e85d75'} opacity=".96" />
          <ellipse cx={x} cy={y + 19} rx="4.6" ry="12.5" fill={warm ? '#ffd97a' : '#ffb3c0'} />
          <ellipse cx={x} cy={y + 19} rx="16" ry="17" fill={warm ? 'rgba(246,183,60,.22)' : 'rgba(232,93,117,.2)'} />
          <rect x={x - 4} y={y + 5} width="8" height="3.4" rx="1.4" fill="#7a4d14" />
          <path d={`M${x} ${y + 31.5} v6`} stroke="#d99a35" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    })}
  </svg>
);

const PagodaSilhouette: React.FC<{ className?: string; fill?: string }> = ({
  className = '',
  fill = 'rgba(8,16,36,.92)',
}) => (
  <svg viewBox="0 0 200 190" className={className} aria-hidden="true">
    <g fill={fill}>
      <path d="M100 2 l3.5 16 h-7Z" />
      <circle cx="100" cy="24" r="4.5" />
      <path d="M100 28 q26 8 34 24 q-34 -9 -68 0 q8 -16 34 -24Z" />
      <rect x="82" y="52" width="36" height="14" rx="2" />
      <path d="M100 62 q34 10 44 30 q-44 -12 -88 0 q10 -20 44 -30Z" />
      <rect x="74" y="92" width="52" height="16" rx="2" />
      <path d="M100 104 q42 12 54 36 q-54 -14 -108 0 q12 -24 54 -36Z" />
      <path d="M64 140 h72 l8 50 h-88Z" />
    </g>
    <g fill="#ffd97a" opacity=".9">
      <rect x="95" y="150" width="10" height="16" rx="4" />
      <circle cx="78" cy="158" r="2.6" /><circle cx="122" cy="158" r="2.6" />
      <circle cx="100" cy="99" r="2.4" /><circle cx="100" cy="59" r="2.2" />
    </g>
    <path d="M100 28 q26 8 34 24 M100 62 q34 10 44 30 M100 104 q42 12 54 36" fill="none" stroke="rgba(255,205,110,.5)" strokeWidth="1.8" />
  </svg>
);

const VillageBackdrop: React.FC<{ layer: (depth: number) => React.CSSProperties }> = ({ layer }) => (
  <>
    {/* far: moon + stars */}
    <div className="v3d-layer" style={{ ...layer(-7), zIndex: 0 }} aria-hidden="true">
      <div
        className="absolute rounded-full"
        style={{
          top: '4%', right: '9%', width: 54, height: 54,
          background: 'radial-gradient(circle at 38% 34%,#fffbe8,#f7e3ac 58%,#d9b26a)',
          boxShadow: '0 0 34px 12px rgba(247,227,172,.35),0 0 90px 34px rgba(247,227,172,.16)',
        }}
      />
      {[
        [8, 12], [20, 6], [34, 16], [52, 8], [66, 18], [80, 6], [14, 30], [90, 26], [44, 26], [72, 34],
      ].map(([l, t], i) => (
        <span
          key={i}
          className="absolute v3d-twinkle"
          style={{
            left: `${l}%`, top: `${t}%`, width: i % 3 === 0 ? 4 : 2.6, height: i % 3 === 0 ? 4 : 2.6,
            borderRadius: '50%', background: '#ffe9b0', boxShadow: '0 0 8px #ffd97a',
            animationDelay: `${i * 0.35}s`,
          }}
        />
      ))}
    </div>
    {/* mid: pagoda + hills */}
    <div className="v3d-layer" style={{ ...layer(-13), zIndex: 0 }} aria-hidden="true">
      <svg viewBox="0 0 800 220" className="absolute bottom-0 left-0 w-full" style={{ height: '46%' }} preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 150 Q140 84 300 128 T620 108 T800 138 V220 H0Z" fill="rgba(10,26,44,.72)" />
        <path d="M0 186 Q180 128 380 164 T800 168 V220 H0Z" fill="rgba(6,18,34,.88)" />
      </svg>
      <div className="absolute" style={{ left: '6%', bottom: '19%', width: '15%', maxWidth: 118, opacity: 0.95 }}>
        <PagodaSilhouette className="w-full h-auto" />
      </div>
      <div className="absolute" style={{ right: '5%', bottom: '16%', width: '11%', maxWidth: 86, opacity: 0.8 }}>
        <PagodaSilhouette className="w-full h-auto" fill="rgba(10,22,46,.85)" />
      </div>
    </div>
    {/* near: lantern strings */}
    <div className="v3d-layer" style={{ ...layer(9), zIndex: 1 }} aria-hidden="true">
      <div className="v3d-sway absolute top-0 left-0" style={{ width: 'min(62%,560px)' }}>
        <LanternString className="w-full" count={6} sag={20} />
      </div>
      <div className="v3d-sway-slow absolute top-0 right-0" style={{ width: 'min(62%,560px)' }}>
        <LanternString className="w-full" count={6} sag={24} />
      </div>
    </div>
    {/* warm lantern wash + vignette so foreground belongs in the scene */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        zIndex: 1,
        background:
          'radial-gradient(ellipse at 50% 88%,rgba(245,168,60,.20),transparent 55%),radial-gradient(ellipse at 12% 8%,rgba(246,183,60,.13),transparent 42%),radial-gradient(ellipse at 88% 8%,rgba(246,183,60,.13),transparent 42%),linear-gradient(180deg,transparent 55%,rgba(3,8,20,.55))',
      }}
      aria-hidden="true"
    />
  </>
);

/* Raised circular stone duel platform (perspective ellipses + gold ring). */
const StonePlatform: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className = '', style }) => (
  <svg viewBox="0 0 640 210" className={className} style={style} aria-hidden="true">
    <defs>
      <radialGradient id="v3dStoneTop" cx="50%" cy="42%" r="65%">
        <stop offset="0%" stopColor="#4d5f7d" /><stop offset="55%" stopColor="#33445e" />
        <stop offset="100%" stopColor="#1d2a40" />
      </radialGradient>
      <linearGradient id="v3dStoneWall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2c3c56" /><stop offset="100%" stopColor="#101b2e" />
      </linearGradient>
    </defs>
    <ellipse cx="320" cy="188" rx="300" ry="20" fill="rgba(0,0,0,.55)" />
    <path d="M36 96 a284 74 0 0 0 568 0 l-14 52 a270 62 0 0 1 -540 0Z" fill="url(#v3dStoneWall)" />
    <g stroke="rgba(140,170,210,.28)" strokeWidth="2">
      <path d="M110 148 v34 M200 162 v34 M320 168 v34 M440 162 v34 M530 148 v34" />
    </g>
    <ellipse cx="320" cy="96" rx="284" ry="74" fill="url(#v3dStoneTop)" stroke="#5f789c" strokeWidth="2.5" />
    <ellipse cx="320" cy="96" rx="252" ry="63" fill="none" stroke="rgba(232,185,92,.9)" strokeWidth="3.5" />
    <ellipse cx="320" cy="96" rx="252" ry="63" fill="none" stroke="rgba(255,233,176,.85)" strokeWidth="7" strokeDasharray="3 26" />
    <ellipse cx="320" cy="96" rx="196" ry="47" fill="none" stroke="rgba(150,180,220,.4)" strokeWidth="2" />
    <ellipse cx="320" cy="96" rx="128" ry="30" fill="rgba(245,168,60,.10)" stroke="rgba(232,185,92,.55)" strokeWidth="2" />
    <g stroke="rgba(150,180,220,.3)" strokeWidth="2">
      <path d="M320 26 v18 M320 148 v18 M92 96 h34 M514 96 h34 M160 48 l22 12 M458 132 l22 12 M480 48 l-22 12 M182 132 l-22 12" />
    </g>
    <ellipse cx="320" cy="92" rx="210" ry="52" fill="rgba(255,214,140,.07)" />
  </svg>
);

/* ============================================================================
   HELPER: Cute 3D-Styled Myanmar Village Kid Character (Dance / Cry / Bonked)
============================================================================ */
const VillageKidSprite: React.FC<{
  name: string;
  shirtColor: string;
  longyiColor: string;
  state: 'idle' | 'thinking' | 'dancing' | 'crying' | 'bonked' | 'bonking';
  flip?: boolean;
  compact?: boolean;
}> = ({ name, shirtColor, longyiColor, state, flip = false, compact = false }) => {
  const isDancing = state === 'dancing';
  const isCrying = state === 'crying';
  const isBonked = state === 'bonked';
  const isBonking = state === 'bonking';

  return (
    <div className="flex flex-col items-center relative select-none">
      {/* Status Bubble Above Kid */}
      {state === 'thinking' && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: [0, -3, 0] }}
          transition={{ duration: 0.9, repeat: Infinity }}
          className="absolute -top-6 z-20 px-2 py-0.5 rounded-full bg-slate-900/95 border border-amber-400/50 text-xs font-bold text-amber-300 whitespace-nowrap shadow-lg"
        >
          စဉ်းစားနေ...
        </motion.div>
      )}
      {isDancing && (
        <motion.div
          animate={{ y: [-2, -10, -2], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 0.7, repeat: Infinity }}
          className="absolute -top-6 z-20 text-xs font-extrabold text-amber-300 whitespace-nowrap"
        >
          ✦ ဟေး! ✦
        </motion.div>
      )}
      {isBonked && (
        <motion.div
          initial={{ scale: 0.4, opacity: 1 }}
          animate={{ scale: [1.3, 1, 1.15], rotate: [0, 20, -20, 0] }}
          transition={{ duration: 0.55, repeat: 1 }}
          className="absolute -top-7 z-30 flex items-center gap-0.5 text-sm font-extrabold text-amber-300 drop-shadow-[0_0_8px_#f59e0b]"
        >
          <span aria-hidden="true">✦</span>
          <span className="text-xs bg-rose-600 text-white px-1.5 py-0.2 rounded-md">ခေါက်!</span>
          <span aria-hidden="true">✦</span>
        </motion.div>
      )}

      {/* Kid SVG Sprite */}
      <motion.div
        animate={
          isDancing
            ? { y: [0, -10, 0, -8, 0], rotate: [-8, 8, -8, 8, 0] }
            : isCrying
            ? { x: [-1.5, 1.5, -1.5, 1.5, 0], y: [0, 1.5, 0] }
            : isBonked
            ? { scaleY: [1, 0.78, 1.05, 1], y: [0, 6, 0] }
            : isBonking
            ? { x: flip ? [0, -34, 0] : [0, 34, 0], rotate: flip ? [0, -14, 0] : [0, 14, 0] }
            : { y: [0, -2, 0] }
        }
        transition={{
          duration: isDancing ? 0.55 : isBonked || isBonking ? 0.42 : isCrying ? 0.35 : 2.4,
          repeat: isDancing || isCrying || state === 'idle' ? Infinity : 0,
        }}
        className={`${compact ? 'w-14 h-16 sm:w-16 sm:h-18' : 'w-20 h-24 sm:w-24 sm:h-28'} relative`}
      >
        <svg
          viewBox="0 0 110 125"
          className={`w-full h-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)] ${flip ? 'scale-x-[-1]' : ''}`}
        >
          {/* Body / Shirt & Longyi */}
          <rect x="33" y="64" width="44" height="32" rx="14" fill={shirtColor} stroke="#fff" strokeOpacity="0.25" strokeWidth="2" />
          <path d="M35 92 L75 92 L72 118 L38 118 Z" fill={longyiColor} stroke="#000" strokeOpacity="0.3" strokeWidth="1.5" />
          {/* Left & Right Arms */}
          <motion.path
            d={isDancing ? 'M35 72 L12 46' : isBonked ? 'M35 74 L28 42' : 'M35 74 L18 90'}
            stroke="#f5cba7"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <motion.path
            d={
              isDancing
                ? 'M75 72 L98 46'
                : isBonking
                ? 'M75 70 L104 42'
                : isBonked
                ? 'M75 74 L82 42'
                : 'M75 74 L92 90'
            }
            stroke="#f5cba7"
            strokeWidth="9"
            strokeLinecap="round"
          />

          {/* Head */}
          <circle cx="55" cy="40" r="24" fill="#f5cba7" stroke="#d4a373" strokeWidth="2" />
          {/* Traditional Myanmar Hair & Topknot */}
          <path d="M31 36 C31 16, 79 16, 79 36 C70 25, 40 25, 31 36 Z" fill="#1e1b2e" />
          <circle cx="55" cy="14" r="7" fill="#1e1b2e" />
          <circle cx="55" cy="14" r="2.5" fill="#fbbf24" />

          {/* Thanaka Cheeks */}
          <ellipse cx="42" cy="46" rx="5.5" ry="3.8" fill="#fef08a" fillOpacity="0.82" />
          <ellipse cx="68" cy="46" rx="5.5" ry="3.8" fill="#fef08a" fillOpacity="0.82" />

          {/* Eyes */}
          {isCrying ? (
            <>
              <path d="M41 39 Q46 35 51 39" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M59 39 Q64 35 69 39" fill="none" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
              {/* Animated Teardrops */}
              <motion.circle
                cx="45"
                cy="44"
                r="3"
                fill="#38bdf8"
                animate={{ y: [0, 16], opacity: [1, 0] }}
                transition={{ duration: 0.7, repeat: Infinity }}
              />
              <motion.circle
                cx="65"
                cy="44"
                r="3"
                fill="#38bdf8"
                animate={{ y: [0, 16], opacity: [1, 0] }}
                transition={{ duration: 0.7, repeat: Infinity, delay: 0.35 }}
              />
            </>
          ) : isBonked ? (
            <>
              <text x="45" y="42" fontSize="11" fontWeight="bold" fill="#1e293b" textAnchor="middle">X</text>
              <text x="65" y="42" fontSize="11" fontWeight="bold" fill="#1e293b" textAnchor="middle">X</text>
            </>
          ) : (
            <>
              <circle cx="46" cy="38" r="3.4" fill="#1e293b" />
              <circle cx="64" cy="38" r="3.4" fill="#1e293b" />
              <circle cx="45" cy="37" r="1.2" fill="#fff" />
              <circle cx="63" cy="37" r="1.2" fill="#fff" />
            </>
          )}

          {/* Mouth */}
          {isDancing ? (
            <path d="M47 50 Q55 60 63 50 Z" fill="#e11d48" />
          ) : isCrying || isBonked ? (
            <path d="M48 55 Q55 48 62 55" fill="none" stroke="#9f1239" strokeWidth="2.5" strokeLinecap="round" />
          ) : (
            <path d="M48 51 Q55 56 62 51" fill="none" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
          )}
        </svg>
      </motion.div>

      <span className="mt-0.5 px-2 py-0.5 rounded-full bg-black/65 border border-white/10 text-xs font-bold text-white max-w-[96px] truncate">
        {name}
      </span>
    </div>
  );
};

/* ============================================================================
   1. VILLAGE KUT-PYIT TIC-TAC-TOE (Top-Down Bamboo Platform + Hand Scratching)
============================================================================ */
export const VillageTicTacToeScene: React.FC<{
  lang: Language;
  match: any;
  currentUser: UserProfile;
  isMyTurn: boolean;
  botThinking?: boolean;
  onCellClick: (idx: number) => void;
}> = ({ lang, match, currentUser, isMyTurn, botThinking, onCellClick }) => {
  const players = match.players || [currentUser];
  const p1 = players[0] || currentUser;
  const p2 = players[1] || { id: 'aegis_bot', displayName: 'Aegis Bot' };
  const board: Array<string | null> = match.tttBoard || Array(9).fill(null);
  const isFinished = match.status === 'finished';

  const [scratchHand, setScratchHand] = React.useState<{ actor: 'p1' | 'p2'; idx: number } | null>(null);
  const lastMoveTsRef = React.useRef<number>(0);

  // Animate hand reaching & scratching whenever a move lands
  React.useEffect(() => {
    const lm = match.lastMove;
    if (lm && typeof lm.index === 'number' && lm.ts !== lastMoveTsRef.current) {
      lastMoveTsRef.current = lm.ts;
      setScratchHand({ actor: lm.actor === 'p2' ? 'p2' : 'p1', idx: lm.index });
      const t = window.setTimeout(() => setScratchHand(null), 520);
      return () => window.clearTimeout(t);
    }
  }, [match.lastMove]);

  const p1State = isFinished
    ? match.isDraw
      ? 'idle'
      : match.winnerId === p1.id
      ? 'dancing'
      : 'crying'
    : 'idle';

  const p2State = isFinished
    ? match.isDraw
      ? 'idle'
      : match.winnerId === p2.id
      ? 'dancing'
      : 'crying'
    : botThinking
    ? 'thinking'
    : 'idle';

  const getCellCoords = (idx: number) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    return { left: `${col * 33.3 + 16.6}%`, top: `${row * 33.3 + 16.6}%` };
  };

  return (
    <div className="w-full max-w-[360px] sm:max-w-[420px] flex flex-col items-center gap-1.5 relative">
      {/* Top-Down Myanmar Village Kut-Pyit (ကွပ်ပျစ်) Stage */}
      <div
        className="w-full rounded-3xl p-3 sm:p-4 relative overflow-hidden border-2 border-amber-700/70 shadow-[0_18px_45px_rgba(0,0,0,0.7)]"
        style={{
          background:
            'repeating-linear-gradient(90deg, #5c3a21 0px, #6e472b 16px, #472b16 17px, #5c3a21 19px)',
        }}
      >
        {/* Village Lantern Ambient Warm Glow & Corner Leaves */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(251,191,36,0.16),rgba(10,14,23,0.45))] pointer-events-none" />
        <span className="absolute top-1.5 left-2 text-amber-300/70 pointer-events-none" aria-hidden="true">✦</span>
        <span className="absolute bottom-1.5 right-2 pointer-events-none" aria-hidden="true"><svg viewBox="0 0 24 32" className="w-5 h-7"><ellipse cx="12" cy="16" rx="8" ry="11" fill="#f6b73c"/><ellipse cx="12" cy="16" rx="3.5" ry="11" fill="#ffd97a"/></svg></span>

        <div className="relative z-10 flex flex-col items-center gap-2">
          {/* Top Child (Opponent / Bot — Top-Down View) */}
          <VillageKidSprite
            name={p2.displayName}
            shirtColor="#0ea5e9"
            longyiColor="#1e3a8a"
            state={p2State}
            compact
          />

          {/* Center Chalkboard Drawn Directly on Bamboo Kut-Pyit */}
          <div className="relative w-[210px] sm:w-[240px] aspect-square p-2 rounded-2xl bg-[#2c1a0e]/85 border-2 border-amber-300/40 shadow-inner">
            <div className="grid grid-cols-3 gap-1.5 w-full h-full">
              {board.map((cell, idx) => (
                <motion.button
                  key={idx}
                  whileHover={!cell && !isFinished && isMyTurn && !botThinking ? { scale: 1.05 } : {}}
                  whileTap={!cell && !isFinished && isMyTurn && !botThinking ? { scale: 0.92 } : {}}
                  type="button"
                  disabled={isFinished || !isMyTurn || Boolean(botThinking) || cell !== null}
                  onClick={() => onCellClick(idx)}
                  className="rounded-xl bg-[#3d2514]/90 hover:bg-[#4e301a] border border-amber-200/25 flex items-center justify-center p-2 cursor-pointer"
                >
                  {cell === 'X' && (
                    <svg viewBox="0 0 60 60" className="w-full h-full drop-shadow-[0_0_8px_rgba(254,240,138,0.85)]">
                      <motion.path
                        d="M12 12 L48 48"
                        stroke="#fef08a"
                        strokeWidth="8"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.25 }}
                      />
                      <motion.path
                        d="M48 12 L12 48"
                        stroke="#fbbf24"
                        strokeWidth="8"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.25, delay: 0.1 }}
                      />
                    </svg>
                  )}
                  {cell === 'O' && (
                    <svg viewBox="0 0 60 60" className="w-full h-full drop-shadow-[0_0_8px_rgba(56,189,248,0.9)]">
                      <motion.circle
                        cx="30"
                        cy="30"
                        r="19"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="8"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.32 }}
                      />
                    </svg>
                  )}
                </motion.button>
              ))}
            </div>

            {/* Animated Reaching Hand Scratching the Board */}
            <AnimatePresence>
              {scratchHand && (() => {
                const pos = getCellCoords(scratchHand.idx);
                const fromBottom = scratchHand.actor === 'p1';
                return (
                  <motion.div
                    key={`${scratchHand.actor}_${scratchHand.idx}`}
                    initial={{
                      left: pos.left,
                      top: fromBottom ? '115%' : '-15%',
                      scale: 0.7,
                      opacity: 0,
                    }}
                    animate={{
                      left: pos.left,
                      top: pos.top,
                      scale: 1.15,
                      opacity: 1,
                      rotate: fromBottom ? [-12, 12, -8] : [168, 192, 175],
                    }}
                    exit={{ opacity: 0, scale: 0.7 }}
                    transition={{ duration: 0.35 }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none text-3xl drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]"
                  >
                    <RpsHand choice="scissors" className="w-10 h-10" />
                  </motion.div>
                );
              })()}
            </AnimatePresence>
          </div>

          {/* Bottom Child (User — Top-Down View) */}
          <VillageKidSprite
            name={p1.displayName}
            shirtColor="#f59e0b"
            longyiColor="#991b1b"
            state={p1State}
            compact
          />
        </div>
      </div>

      <div className="text-center text-xs font-bold text-amber-300">
        {isFinished
          ? lang === 'my' ? 'ပွဲပြီးဆုံးပါပြီ' : 'Match Finished'
          : botThinking
          ? lang === 'my' ? 'ပြိုင်ဘက် စဉ်းစားနေပါသည်...' : 'Bot is thinking...'
          : isMyTurn
          ? lang === 'my' ? 'သင့်အလှည့် (X) — ကွပ်ပျစ်အကွက်ပေါ် နှိပ်ခြစ်ပါ' : 'Your Turn (X) — Tap to scratch'
          : lang === 'my' ? 'ပြိုင်ဘက် အလှည့်စောင့်နေပါသည်...' : "Opponent's Turn..."}
      </div>
    </div>
  );
};

/* ============================================================================
   2. WISE OWL TREE QUIZ — 3D village-night stage, owl perch, floating plaques
============================================================================ */
const QuizContestantAvatar: React.FC<{
  name: string;
  avatarUrl?: string;
  isBot?: boolean;
  state: 'idle' | 'dancing' | 'bonked';
}> = ({ name, avatarUrl, isBot = false, state }) => {
  const [imageFailed, setImageFailed] = React.useState(false);
  const reduce = useReducedMotion();
  React.useEffect(() => setImageFailed(false), [avatarUrl, isBot]);
  const portrait = avatarUrl || '';
  return (
    <div className="quiz-contestant relative">
      <motion.div
        className={`quiz-contestant-art relative ${state === 'bonked' ? 'is-bonked' : ''}`}
        animate={
          reduce
            ? { y: 0, rotate: 0 }
            : state === 'dancing'
            ? { y: [0, -9, 0, -6, 0], rotate: [-4, 4, -4, 4, 0] }
            : state === 'bonked'
            ? { y: [0, 5, -2, 0], rotate: [0, -8, 8, 0], scaleY: [1, 0.86, 1] }
            : { y: [0, -3, 0] }
        }
        transition={{ duration: state === 'dancing' ? 0.65 : state === 'bonked' ? 0.5 : 3, repeat: state === 'idle' && !reduce ? Infinity : 0, ease: 'easeInOut' }}
      >
        {portrait && !imageFailed ? (
          <img
            src={portrait}
            alt={name}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
            className="quiz-contestant-portrait"
          />
        ) : (
          <div className={`quiz-contestant-fallback ${isBot ? 'is-bot' : ''}`}>
            <span>{(name || 'P').trim().slice(0, 1).toUpperCase()}</span>
            <i>{isBot ? '✦' : '◆'}</i>
          </div>
        )}
        <span className="quiz-contestant-spark" aria-hidden="true">✦</span>
        {state === 'dancing' && !reduce && <SparkBurst count={10} spread={52} />}
      </motion.div>
      <span className="v3d-contact-shadow" aria-hidden="true" style={{ bottom: 22 }} />
      <span className="quiz-contestant-name">{name}</span>
    </div>
  );
};

export const WiseOwlTreeQuizScene: React.FC<{
  lang: Language;
  match: any;
  currentUser: UserProfile;
  isPvp: boolean;
  onAnswer: (oIdx: number) => void;
}> = ({ lang, match, currentUser, isPvp, onAnswer }) => {
  const equippedCharacter = useEquippedCharacter();
  const reduce = useReducedMotion();
  const parallax = useParallax(!reduce);
  const players: any[] = match.players || [currentUser];
  const riddles = match.riddles || [];
  const idx = Math.min(match.riddleIndex || 0, Math.max(0, riddles.length - 1));
  const current = riddles[idx];
  const [bonkingKidId, setBonkingKidId] = React.useState<string | null>(null);
  const [cheeringKidId, setCheeringKidId] = React.useState<string | null>(null);
  const [owlDiving, setOwlDiving] = React.useState(false);
  const [flashedOpt, setFlashedOpt] = React.useState<{ idx: number; correct: boolean | null } | null>(null);
  const [eliminated, setEliminated] = React.useState<{ q: number; opts: number[] }>({ q: -1, opts: [] });
  const [hints, setHints] = React.useState(() => itemCount('hint-token'));
  React.useEffect(() => {
    const onBag = () => setHints(itemCount('hint-token'));
    window.addEventListener(BAG_EVENT, onBag);
    return () => window.removeEventListener(BAG_EVENT, onBag);
  }, []);

  /* Display-only countdown ring, read from the same deadline MatchArena uses. */
  const turnDeadline: number | null = typeof match.turnDeadline === 'number' ? match.turnDeadline : null;
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!turnDeadline || match.status === 'finished') return;
    setNowMs(Date.now());
    const t = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [turnDeadline, match.status]);
  const secondsLeft = turnDeadline && match.status !== 'finished'
    ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000))
    : null;
  const timerTotal = typeof match.turnTimeLimit === 'number' && match.turnTimeLimit > 0 ? match.turnTimeLimit : 30;
  const timerFrac = secondsLeft === null ? 1 : Math.min(1, Math.max(0, secondsLeft / timerTotal));

  if (!current) return null;
  const questionText = lang === 'my' ? current.questionMy || current.question : current.questionEn || current.question;
  const opts: string[] = lang === 'my' ? current.optionsMy || current.options : current.optionsEn || current.options;
  const alreadyAnswered = Boolean(isPvp && typeof match.roundAnswers?.[currentUser.id] === 'number');
  const isFinished = match.status === 'finished';
  const score = match.scores?.[currentUser.id] ?? 0;

  const eliminatedOpts = eliminated.q === idx ? eliminated.opts : [];
  const canHint = !isPvp && !isFinished && !alreadyAnswered && !flashedOpt
    && typeof current.answerIndex === 'number' && hints > 0 && eliminatedOpts.length === 0;
  const useQuizHint = () => {
    if (!canHint || !useItem('hint-token')) return;
    const wrong = opts.map((_, i) => i).filter((i) => i !== current.answerIndex);
    // Eliminate two wrong options (keep at least one wrong + the answer).
    const shuffled = [...wrong].sort(() => Math.random() - 0.5);
    setEliminated({ q: idx, opts: shuffled.slice(0, Math.min(2, wrong.length - 1)) });
    soundEngine.playNotify();
    soundEngine.vibrate(12);
  };

  const handleSelectOption = (oIdx: number) => {
    if (flashedOpt || isFinished || alreadyAnswered || eliminatedOpts.includes(oIdx)) return;
    if (typeof current.answerIndex !== 'number') {
      setFlashedOpt({ idx: oIdx, correct: null });
      window.setTimeout(() => { setFlashedOpt(null); onAnswer(oIdx); }, 450);
      return;
    }
    const isCorrect = oIdx === current.answerIndex;
    recordQuizAnswer(isCorrect);
    if (isCorrect) { soundEngine.playQuizCorrect(); recordMission('quiz'); } else soundEngine.playQuizWrong();
    setFlashedOpt({ idx: oIdx, correct: isCorrect });
    if (isCorrect) {
      setCheeringKidId(currentUser.id);
      window.setTimeout(() => { setCheeringKidId(null); setFlashedOpt(null); onAnswer(oIdx); }, current.explanationMy || current.explanationEn ? 2100 : 650);
    } else {
      setOwlDiving(true);
      window.setTimeout(() => setBonkingKidId(currentUser.id), 220);
      window.setTimeout(() => {
        setOwlDiving(false); setBonkingKidId(null); setFlashedOpt(null); onAnswer(oIdx);
      }, current.explanationMy || current.explanationEn ? 2600 : 1050);
    }
  };

  const ringR = 15.5;
  const ringC = 2 * Math.PI * ringR;
  const timerUrgent = secondsLeft !== null && secondsLeft <= 5;

  return (
    <div className={`quiz-arena v3d-root ${lang === 'my' ? 'v3d-my' : ''}`}>
      <V3DStyle />
      <div className="quiz-topline">
        <div className="quiz-brandmark"><span>✦</span><div><small>MYANRENA · KNOWLEDGE ARENA</small><strong>{lang === 'my' ? 'ပညာရှိ ဇီးကွက် ဉာဏ်စမ်း' : 'WISE OWL CHALLENGE'}</strong></div></div>
        <div className="quiz-round-chip"><span>{lang === 'my' ? 'အဆင့်' : 'QUESTION'}</span><b>{idx + 1}<i>/{riddles.length}</i></b></div>
      </div>

      <section
        className="quiz-forest-stage"
        aria-label={lang === 'my' ? 'ပညာရှိဇီးကွက် ဉာဏ်စမ်းကွင်း' : 'Wise Owl knowledge arena'}
        onPointerMove={parallax.onPointerMove}
        onPointerLeave={parallax.onPointerLeave}
        style={{ perspective: 1100 }}
      >
        <OwlScene3D
          mood={(cheeringKidId || flashedOpt?.correct === true
            ? 'happy'
            : owlDiving || flashedOpt?.correct === false
              ? 'sad'
              : timerUrgent || alreadyAnswered
                ? 'thinking'
                : 'asking') as OwlMood3D}
          label={lang === 'my' ? 'ပညာရှိ ဇီးကွက် 3D' : 'Wise Owl 3D'}
          className="absolute inset-0 w-full h-full"
        />
        <div className="quiz-forest-vignette" aria-hidden="true" style={{ zIndex: 2, pointerEvents: 'none' }} />
        <div className="quiz-player-row" style={{ transform: 'translateZ(30px)', paddingTop: 8 }}>
          {players.slice(0, 8).map((pl) => (
            <div key={pl.id} className={`quiz-player-seat ${pl.id === currentUser.id ? 'is-you' : ''}`}>
              <QuizContestantAvatar
                name={pl.displayName}
                avatarUrl={pl.id === currentUser.id ? playerCharacterImage(equippedCharacter) : pl.avatarUrl}
                isBot={!isPvp && pl.id !== currentUser.id}
                state={bonkingKidId === pl.id ? 'bonked' : cheeringKidId === pl.id ? 'dancing' : 'idle'}
              />
              {pl.id === currentUser.id && <span className="quiz-you-tag">{lang === 'my' ? 'သင်' : 'YOU'}</span>}
            </div>
          ))}
        </div>
        <div className="quiz-stage-caption"><span>✧</span>{lang === 'my' ? 'ပညာရှိ ဇီးကွက်၏ စိန်ခေါ်မှု' : 'THE WISE OWL’S CHALLENGE'}<span>✧</span></div>
      </section>

      <AnimatePresence mode="wait">
        <motion.section
          key={idx}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, rotateX: -14 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, rotateX: 10 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          style={{ transformPerspective: 900 }}
          className="quiz-question-panel v3d-wood"
        >
          <span className="v3d-chain" style={{ left: 34 }} aria-hidden="true" />
          <span className="v3d-chain" style={{ right: 34 }} aria-hidden="true" />
          <span className="v3d-rivet" style={{ top: 8, left: 8 }} aria-hidden="true" />
          <span className="v3d-rivet" style={{ top: 8, right: 8 }} aria-hidden="true" />
          <span className="v3d-rivet" style={{ bottom: 8, left: 8 }} aria-hidden="true" />
          <span className="v3d-rivet" style={{ bottom: 8, right: 8 }} aria-hidden="true" />
          <div className="quiz-question-top relative" style={{ zIndex: 1 }}>
            {(() => {
              const catLabels: Record<string, [string, string]> = {
                myanmar: ['မြန်မာ', 'MYANMAR'], world: ['ကမ္ဘာ', 'WORLD'], science: ['သိပ္ပံ', 'SCIENCE'],
                history: ['သမိုင်း', 'HISTORY'], sports: ['အားကစား', 'SPORTS'], fun: ['စကားထာ', 'FUN RIDDLE'],
                riddle: ['စကားထာ', 'FUN RIDDLE'], general: ['ကမ္ဘာ', 'WORLD'],
              };
              const cat = catLabels[String(current.category || '')];
              return (
                <span className="quiz-question-label"><span>✦</span>
                  {cat ? (lang === 'my' ? cat[0] : cat[1]) : (lang === 'my' ? 'ဉာဏ်စမ်းမေးခွန်း' : 'BRAIN TEASER')}
                </span>
              );
            })()}
            <span className="flex items-center gap-2">
              {secondsLeft !== null && (
                <span
                  className="relative grid place-items-center"
                  role="timer"
                  aria-label={lang === 'my' ? `ကျန်ချိန် ${secondsLeft} စက္ကန့်` : `${secondsLeft} seconds left`}
                  style={{ width: 42, height: 42, filter: timerUrgent ? 'drop-shadow(0 0 9px rgba(240,68,106,.85))' : 'drop-shadow(0 3px 7px rgba(0,0,0,.5))' }}
                >
                  <svg viewBox="0 0 40 40" className="absolute inset-0 w-full h-full" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
                    <circle cx="20" cy="20" r={ringR} fill="rgba(20,12,4,.72)" stroke="rgba(255,220,150,.28)" strokeWidth="4" />
                    <circle
                      cx="20" cy="20" r={ringR} fill="none"
                      stroke={timerUrgent ? '#f0446a' : '#f5bd4e'} strokeWidth="4" strokeLinecap="round"
                      strokeDasharray={ringC} strokeDashoffset={ringC * (1 - timerFrac)}
                      style={{ transition: 'stroke-dashoffset .25s linear, stroke .3s' }}
                    />
                  </svg>
                  <motion.b
                    key={secondsLeft}
                    initial={reduce ? false : { scale: timerUrgent ? 1.35 : 1.12 }}
                    animate={{ scale: 1 }}
                    className="relative text-[13px] font-black tabular-nums"
                    style={{ color: timerUrgent ? '#ffb3c0' : '#ffe4a5' }}
                  >
                    {secondsLeft}
                  </motion.b>
                </span>
              )}
              <span className="quiz-score-pill">{score.toLocaleString()} <i>PTS</i></span>
            </span>
          </div>
          <p className="relative" style={{ zIndex: 1, textShadow: '0 2px 6px rgba(0,0,0,.55)' }}>{questionText}</p>
          <div className="quiz-progress-track relative" style={{ zIndex: 1, height: 6, borderRadius: 6, boxShadow: 'inset 0 1px 3px rgba(0,0,0,.6)' }}>
            <span style={{ width: `${riddles.length ? ((idx + 1) / riddles.length) * 100 : 0}%` }} />
          </div>
        </motion.section>
      </AnimatePresence>

      <section className="quiz-answer-section" style={{ perspective: 1000 }}>
        <div className="quiz-answer-heading"><span>{isFinished ? (lang === 'my' ? 'ပွဲရလဒ်' : 'MATCH RESULT') : lang === 'my' ? 'အဖြေမှန်ကို ရွေးချယ်ပါ' : 'CHOOSE YOUR ANSWER'}</span>
          {canHint ? (
            <button type="button" className="bag-quiz-hint" onClick={useQuizHint}
              aria-label={lang === 'my' ? `အကြံပေး တိုကင် သုံးမည် — အဖြေမှား ၂ ခု ဖယ်မည် (${hints} ခု ရှိ)` : `Use hint token — remove 2 wrong answers (${hints} left)`}>
              💡 {lang === 'my' ? 'အကြံပေး' : 'Hint'} ×{hints}
            </button>
          ) : (
            <small>{isFinished ? (lang === 'my' ? 'အောင်မြင်မှု' : 'FINAL STANDING') : lang === 'my' ? 'တစ်ခုသာ ရွေးပါ' : 'SELECT ONE OPTION'}</small>
          )}
        </div>
        {isFinished ? (
          <motion.div initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} className="quiz-finish-panel v3d-plaque relative">
            <div className="quiz-finish-medal"><span>♛</span></div>
            <div className="quiz-finish-copy">
              <small>{lang === 'my' ? 'ဉာဏ်စမ်း ပြီးဆုံးပါပြီ' : 'CHALLENGE COMPLETE'}</small>
              <strong>{match.isDraw ? (lang === 'my' ? 'သရေကျသည်' : 'DRAW MATCH') : match.winnerId === currentUser.id ? (lang === 'my' ? 'အောင်မြင်စွာ အနိုင်ရပါပြီ!' : 'VICTORY!') : (lang === 'my' ? 'ကောင်းမွန်တဲ့ ကြိုးစားမှုပါ!' : 'WELL PLAYED!')}</strong>
              <span>{lang === 'my' ? 'သင့်ရဲ့ စုစုပေါင်းရမှတ်' : 'YOUR FINAL SCORE'} · <b>{score.toLocaleString()} PTS</b></span>
            </div>
            <div className="quiz-finish-xp"><b>{match.isDraw ? '+25' : match.winnerId === currentUser.id ? '+75' : '-20'}</b><small>XP</small></div>
            {match.winnerId === currentUser.id && !reduce && <SparkBurst count={20} spread={130} confetti />}
          </motion.div>
        ) : alreadyAnswered ? (
          <div className="quiz-waiting-card"><span className="quiz-waiting-pulse" />{lang === 'my' ? 'အခြားကစားသမားများ ဖြေဆိုသည်ကို စောင့်နေပါသည်...' : 'Waiting for other players...'}</div>
        ) : (
          <div className="quiz-answer-grid">
            {opts.map((opt, oIdx) => {
              const flash = flashedOpt?.idx === oIdx;
              const cls = flash ? (flashedOpt.correct === true ? 'is-correct' : flashedOpt.correct === false ? 'is-wrong' : 'is-selected') : '';
              const isEliminated = eliminatedOpts.includes(oIdx);
              const dimmed = (Boolean(flashedOpt) && !flash) || isEliminated;
              return (
                <motion.button
                  key={`${idx}_${oIdx}`}
                  type="button"
                  disabled={Boolean(flashedOpt) || isEliminated}
                  aria-hidden={isEliminated || undefined}
                  onClick={() => handleSelectOption(oIdx)}
                  className={`quiz-answer-card v3d-answer v3d-plaque ${cls}`}
                  style={{ transformPerspective: 850, minHeight: 60 }}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, rotateX: -16 }}
                  animate={
                    flash && flashedOpt?.correct === false && !reduce
                      ? { opacity: 1, y: 2, x: [0, -9, 9, -6, 6, 0], rotateX: 4, scale: 0.985 }
                      : flash && flashedOpt?.correct === true
                      ? { opacity: 1, y: reduce ? 0 : -7, x: 0, rotateX: reduce ? 0 : -7, scale: reduce ? 1 : 1.035 }
                      : flash
                      ? { opacity: 1, y: reduce ? 0 : -4, x: 0, rotateX: reduce ? 0 : -5, scale: 1.015 }
                      : { opacity: dimmed ? 0.5 : 1, y: 0, x: 0, rotateX: 0, scale: dimmed ? 0.98 : 1, filter: dimmed ? 'saturate(.55)' : 'saturate(1)' }
                  }
                  transition={{ type: 'spring', stiffness: 320, damping: 22, delay: flashedOpt ? 0 : oIdx * 0.06 }}
                  whileHover={!flashedOpt && !reduce ? { y: -5, rotateX: -7, rotateY: oIdx % 2 === 0 ? 3 : -3, scale: 1.015 } : undefined}
                  whileTap={!flashedOpt ? { scale: 0.965, rotateX: 5, y: 2 } : undefined}
                >
                  <span className="v3d-plaque-edge" aria-hidden="true" />
                  <span className="quiz-answer-index">{String(oIdx + 1).padStart(2, '0')}</span>
                  <span className="quiz-answer-text">{opt}</span>
                  <span className="quiz-answer-arrow">↗</span>
                  {flash && flashedOpt?.correct === true && (
                    <>
                      <span className="v3d-check-badge" aria-hidden="true">✓</span>
                      {!reduce && <SparkBurst count={16} spread={86} />}
                    </>
                  )}
                  {flash && flashedOpt?.correct === false && <span className="v3d-cross-badge" aria-hidden="true">✕</span>}
                </motion.button>
              );
            })}
          </div>
        )}
      </section>
      {flashedOpt && (current.explanationMy || current.explanationEn) ? (
        <motion.div className="s2-explain quiz-explain" role="status"
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <strong>{flashedOpt.correct ? (lang === 'my' ? 'မှန်ပါပြီ!' : 'Correct!') : (lang === 'my' ? 'အဖြေမှန်ကို မှတ်ထားပါ' : 'Remember the right answer')}</strong>
          <span>{lang === 'my' ? current.explanationMy || current.explanationEn : current.explanationEn || current.explanationMy}</span>
        </motion.div>
      ) : (
        <div className="quiz-arena-footer"><span>✦</span>{lang === 'my' ? 'ဗဟုသုတက သင့်ရဲ့ အင်အားပါ' : 'KNOWLEDGE IS YOUR POWER'}<span>✦</span></div>
      )}
    </div>
  );
};

/* ============================================================================
   3. VILLAGE RPS — 3D duel arena: stone platform, sculpted emblems, clash FX
============================================================================ */
export const VillageRpsScene: React.FC<{
  lang: Language;
  match: any;
  currentUser: UserProfile;
  isPvp: boolean;
  onPick: (choice: string) => void;
}> = ({ lang, match, currentUser, isPvp, onPick }) => {
  const reduce = useReducedMotion();
  const parallax = useParallax(!reduce);
  const players = match.players || [currentUser];
  const p1 = players[0] || currentUser;
  const rawP2 = players[1] || { id: 'aegis_bot', displayName: 'မပုတု' };
  const p2 = isPvp ? rawP2 : { ...rawP2, displayName: lang === 'my' ? 'မပုတု' : 'Ma Pu Tu' };
  const isFinished = match.status === 'finished';
  const myPicked = Boolean(isPvp && match.rpsPicks?.[currentUser.id]);
  const myChoice = typeof match.rpsPicks?.[currentUser.id] === 'string' ? match.rpsPicks[currentUser.id] : null;
  const [shaking, setShaking] = React.useState(false);
  const [pendingChoice, setPendingChoice] = React.useState<string | null>(null);

  const lastRevealRef = React.useRef<string>('');
  React.useEffect(() => {
    const lr = match.rpsLastRound;
    if (!lr) return;
    const key = `${match.round || 1}:${lr.p1Choice}:${lr.p2Choice}:${lr.winnerId || ''}`;
    if (key !== lastRevealRef.current) {
      lastRevealRef.current = key;
      soundEngine.playClash();
    }
  }, [match.rpsLastRound, match.round]);

  const handleChoose = (choice: string) => {
    if (shaking || isFinished || myPicked) return;
    soundEngine.playClick();
    [0, 300, 600].forEach((ms) => window.setTimeout(() => soundEngine.playRpsShake(), ms));
    setPendingChoice(choice);
    setShaking(true);
    window.setTimeout(() => {
      setShaking(false);
      setPendingChoice(null);
      onPick(choice);
    }, 950);
  };

  const labelOf = (choice: string) =>
    choice === 'rock' ? (lang === 'my' ? 'ကျောက်တုံး' : 'Rock')
      : choice === 'paper' ? (lang === 'my' ? 'စက္ကူ' : 'Paper')
      : (lang === 'my' ? 'ကတ်ကြေး' : 'Scissors');
  const lr = match.rpsLastRound;
  const isDrawRound = Boolean(lr && (lr.winnerId === 'draw' || lr.isDraw));
  const p1Wins = Boolean(lr && !isDrawRound && lr.winnerId === p1.id);
  const p2Wins = Boolean(lr && !isDrawRound && lr.winnerId === p2.id);
  const round = match.round || 1;
  const bestOf = match.bestOf || 3;
  const winsNeeded = Math.ceil(bestOf / 2);
  const p1RoundWins = match.scores?.[p1.id] ?? 0;
  const p2RoundWins = match.scores?.[p2.id] ?? 0;
  const p1Avatar = p1.avatarUrl || currentUser.avatarUrl || '';
  const p2Avatar = isPvp ? (p2.avatarUrl || '') : '';
  const revealKey = lr ? `${round}:${lr.p1Choice}:${lr.p2Choice}:${lr.winnerId || ''}` : '';

  const ResultEmblem = ({ choice, state, flip }: { choice?: string; state: 'winner' | 'loser' | 'draw' | 'idle'; flip?: boolean }) => (
    <motion.span
      className="rps-result-icon relative grid place-items-center v3d-preserve"
      style={{ width: 74, height: 74, transformPerspective: 700 }}
      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, y: 16, rotateY: flip ? -70 : 70 }}
      animate={
        reduce
          ? { opacity: state === 'loser' ? 0.55 : 1, scale: 1, y: 0, rotateY: 0 }
          : state === 'winner'
          ? { opacity: 1, scale: [0.4, 1.28, 1.08], y: [16, -14, -8], rotateY: 0 }
          : state === 'loser'
          ? { opacity: 0.5, scale: [0.4, 1.05, 0.86], y: [16, 2, 12], rotateY: flip ? 24 : -24, filter: 'saturate(.45)' }
          : { opacity: 1, scale: [0.4, 1.15, 1], y: [16, -4, 0], rotateY: 0 }
      }
      transition={{ duration: 0.62, ease: [0.16, 0.84, 0.44, 1] }}
    >
      {state === 'winner' && !reduce && <span className="v3d-winner-glow" aria-hidden="true" />}
      <span
        className="absolute inset-0 rounded-full"
        aria-hidden="true"
        style={{
          background: state === 'winner'
            ? 'radial-gradient(circle at 38% 30%,rgba(255,240,190,.95),rgba(232,185,92,.85) 58%,rgba(122,77,20,.9))'
            : 'radial-gradient(circle at 38% 30%,rgba(70,92,128,.95),rgba(26,40,66,.95) 62%,rgba(10,18,36,.98))',
          border: `2px solid ${state === 'winner' ? '#ffe9a8' : 'rgba(150,180,220,.5)'}`,
          boxShadow: state === 'winner'
            ? '0 0 30px rgba(255,195,80,.8),0 14px 26px rgba(0,0,0,.55),inset 0 -8px 14px rgba(122,77,20,.55)'
            : '0 12px 22px rgba(0,0,0,.55),inset 0 -8px 14px rgba(0,0,0,.5)',
          transform: 'translateZ(-14px)',
        }}
      />
      <span style={{ transform: `translateZ(30px) ${flip ? 'scaleX(-1)' : ''}`, filter: 'drop-shadow(0 8px 10px rgba(0,0,0,.5))' }}>
        <RpsEmblem choice={choice} className="w-14 h-14 sm:w-16 sm:h-16" />
      </span>
      <span className="v3d-contact-shadow" aria-hidden="true" style={{ bottom: -12 }} />
    </motion.span>
  );

  return (
    <div className={`rps-arena v3d-root w-full ${lang === 'my' ? 'v3d-my' : ''}`} aria-label="Rock Paper Scissors arena">
      <V3DStyle />
      <div className="rps-roundbar v3d-plaque">
        <span className="rps-round-kicker">{lang === 'my' ? 'ပွဲတိုးတက်မှု' : 'MATCH PROGRESS'}</span>
        <strong>{lang === 'my' ? `အချီ ${round}` : `ROUND ${round}`} <i>·</i> BEST OF {bestOf}</strong>
        <div className="rps-round-dots">
          {Array.from({ length: bestOf }, (_, index) => (
            <span key={index} className={index < (match.round || 1) - 1 ? 'complete' : index === (match.round || 1) - 1 ? 'current' : ''} />
          ))}
        </div>
      </div>

      <section
        className="rps-battle-stage"
        onPointerMove={parallax.onPointerMove}
        onPointerLeave={parallax.onPointerLeave}
        style={{ perspective: 1150 }}
      >
        <div className="relative flex-1 min-h-0 w-full" style={{ zIndex: 3 }}>
          <RpsKids3D
            phase={shaking ? 'pumping' : lr ? 'reveal' : 'idle'}
            p1Choice={(lr?.p1Choice as RpsChoice3D) || null}
            p2Choice={(lr?.p2Choice as RpsChoice3D) || null}
            winner={lr ? (isDrawRound ? 'draw' : p1Wins ? 'p1' : p2Wins ? 'p2' : null) : null}
            label={lang === 'my' ? '3D ကလေးနှစ်ယောက် ကျောက်တုံး စက္ကူ ကတ်ကြေး ဆော့နေသည်' : 'Two 3D kids playing rock paper scissors'}
            className="absolute inset-0 w-full h-full"
          />
          {/* Name plates over the 3D kids */}
          <div className="match-player-side match-player-side-rps" data-match-player>
            <PlayerCharacter
              reaction={lr && !isDrawRound ? (p1Wins ? 'win' : 'lose') : shaking ? 'think' : 'idle'}
              className="match-player-pose" label={lang === 'my' ? 'သင့်ဇာတ်ကောင်' : 'Your character'} />
          </div>
          <div className="absolute left-2 sm:left-5 bottom-1.5 flex flex-col items-start gap-1 pointer-events-none" style={{ zIndex: 4 }}>
            <span className="px-3 py-1 rounded-full bg-[#0c1734]/85 border border-sky-300/50 text-xs sm:text-[13px] font-bold text-sky-50 backdrop-blur-md shadow-[0_8px_20px_rgba(0,0,0,.55)]">
              {p1.displayName || (lang === 'my' ? 'သင်' : 'You')}
            </span>
            <span className="v3d-pips ml-1" aria-label={`${p1RoundWins}/${winsNeeded}`}>
              {Array.from({ length: winsNeeded }, (_, i) => (
                <span key={i} className={`v3d-pip ${i < p1RoundWins ? 'on' : ''}`} />
              ))}
            </span>
          </div>
          <div className="absolute right-2 sm:right-5 bottom-1.5 flex flex-col items-end gap-1 pointer-events-none" style={{ zIndex: 4 }}>
            <span className="px-3 py-1 rounded-full bg-[#0c1734]/85 border border-pink-300/50 text-xs sm:text-[13px] font-bold text-pink-50 backdrop-blur-md shadow-[0_8px_20px_rgba(0,0,0,.55)]">
              {p2.displayName || (lang === 'my' ? 'မပုတု' : 'Ma Pu Tu')}
            </span>
            <span className="v3d-pips mr-1" aria-label={`${p2RoundWins}/${winsNeeded}`}>
              {Array.from({ length: winsNeeded }, (_, i) => (
                <span key={i} className={`v3d-pip ${i < p2RoundWins ? 'on' : ''}`} />
              ))}
            </span>
          </div>
          <motion.div
            className={`rps-versus absolute left-1/2 top-2 -translate-x-1/2 ${shaking ? 'is-shaking' : ''}`}
            style={{ transformPerspective: 700, transformStyle: 'preserve-3d', zIndex: 4, boxShadow: '0 0 0 5px rgba(11,23,56,.8),0 14px 28px rgba(0,0,0,.55),0 0 34px rgba(255,180,72,.5),inset 0 -8px 14px rgba(122,77,20,.6)' }}
            animate={
              reduce
                ? { rotateY: 0, scale: 1 }
                : shaking
                ? { rotateY: [0, 180, 360], scale: [1, 1.18, 1] }
                : lr
                ? { rotateY: [0, 360], scale: [1, 1.22, 1] }
                : { rotateY: [0, 14, -14, 0], scale: 1 }
            }
            transition={{ duration: shaking ? 0.9 : lr ? 0.7 : 4.5, repeat: !shaking && !lr && !reduce ? Infinity : 0, ease: 'easeInOut' }}
            key={shaking ? 'shake' : revealKey || 'idle'}
          >
            <span style={{ transform: 'translateZ(20px)' }}>VS</span>
            <i />
          </motion.div>
        </div>
        <div className="rps-result-panel v3d-plaque" aria-live="polite" style={{ zIndex: 4, overflow: 'visible' }}>
          {shaking ? (
            <motion.div
              className="relative flex items-center justify-center"
              style={{ gap: 18 }}
              animate={reduce ? {} : { scale: [1, 1.06, 1, 1.06, 1] }}
              transition={{ duration: 0.45 }}
            >
              <motion.span
                animate={reduce ? {} : { y: [0, -13, 0, -13, 0], rotate: [-7, 5, -7, 5, 0] }}
                transition={{ duration: 0.45 }}
                style={{ filter: 'drop-shadow(0 10px 12px rgba(0,0,0,.55))' }}
              >
                <RpsEmblem choice="rock" className="w-12 h-12 sm:w-14 sm:h-14" />
              </motion.span>
              <b>{lang === 'my' ? 'အသင့်ပြင်…' : 'READY…'}</b>
              <motion.span
                animate={reduce ? {} : { y: [0, -13, 0, -13, 0], rotate: [7, -5, 7, -5, 0] }}
                transition={{ duration: 0.45, delay: 0.05 }}
                style={{ filter: 'drop-shadow(0 10px 12px rgba(0,0,0,.55))' }}
              >
                <span className="block" style={{ transform: 'scaleX(-1)' }}>
                  <RpsEmblem choice="rock" className="w-12 h-12 sm:w-14 sm:h-14" />
                </span>
              </motion.span>
            </motion.div>
          ) : lr ? (
            <motion.div
              key={revealKey}
              className="relative flex items-center justify-center"
              style={{ gap: 'clamp(10px,3vw,26px)' }}
              initial={reduce ? { opacity: 0 } : { scale: 1.14 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 17 }}
            >
              {!reduce && <span className="v3d-shockwave" aria-hidden="true" />}
              {!reduce && <SparkBurst count={18} spread={104} />}
              <ResultEmblem choice={lr.p1Choice} state={isDrawRound ? 'draw' : p1Wins ? 'winner' : 'loser'} />
              <div className="relative text-center" style={{ zIndex: 2 }}>
                <b>{isDrawRound ? (lang === 'my' ? 'သရေကျသည်' : 'DRAW ROUND') : (lang === 'my' ? 'အချီရလဒ်' : 'ROUND RESULT')}</b>
                <small>{labelOf(lr.p1Choice)} <i>VS</i> {labelOf(lr.p2Choice)}</small>
              </div>
              <ResultEmblem choice={lr.p2Choice} state={isDrawRound ? 'draw' : p2Wins ? 'winner' : 'loser'} flip />
            </motion.div>
          ) : (
            <div className="rps-prompt">
              <span>✦</span>
              <b>{myPicked ? (lang === 'my' ? 'ပြိုင်ဘက်ကို စောင့်နေသည်…' : 'WAITING FOR OPPONENT…') : (lang === 'my' ? 'သင့်လှည့် — တစ်ခုရွေးပါ' : 'YOUR TURN — MAKE YOUR MOVE')}</b>
              <span>✦</span>
            </div>
          )}
        </div>
      </section>

      <section className="rps-choice-section" style={{ perspective: 1050 }}>
        <div className="rps-choice-heading">
          <span>{lang === 'my' ? 'သင်၏ လက်နက်ကို ရွေးချယ်ပါ' : 'CHOOSE YOUR WEAPON'}</span>
          <small>{myPicked ? (lang === 'my' ? 'ရွေးချယ်ပြီးပါပြီ' : 'CHOICE LOCKED') : (lang === 'my' ? 'တစ်ခုရွေးပါ' : 'SELECT ONE')}</small>
        </div>
        <div className="rps-choice-grid">
          {[
            { id: 'rock', label: lang === 'my' ? 'ကျောက်တုံး' : 'ROCK', sub: lang === 'my' ? 'ခိုင်မာသောအား' : 'POWER', tilt: 9 },
            { id: 'paper', label: lang === 'my' ? 'စက္ကူ' : 'PAPER', sub: lang === 'my' ? 'ကာကွယ်မှု' : 'DEFENSE', tilt: 0 },
            { id: 'scissors', label: lang === 'my' ? 'ကတ်ကြေး' : 'SCISSORS', sub: lang === 'my' ? 'တိကျသောဖြတ်ချက်' : 'PRECISION', tilt: -9 },
          ].map((item, i) => {
            const isPending = pendingChoice === item.id;
            const isLockedChoice = myChoice === item.id;
            const dimmed = (myPicked && myChoice !== null && !isLockedChoice) || (shaking && !isPending);
            return (
              <motion.button
                key={item.id}
                type="button"
                disabled={isFinished || myPicked || shaking}
                onClick={() => handleChoose(item.id)}
                className={`rps-choice-card rps-choice-${item.id} v3d-plaque`}
                aria-label={item.label}
                aria-pressed={isLockedChoice || isPending}
                style={{
                  transformPerspective: 850,
                  overflow: 'visible',
                  ...(isLockedChoice || isPending
                    ? { borderColor: '#ffe9a8', boxShadow: 'inset 0 1px 0 rgba(255,240,200,.4),0 0 0 2px rgba(255,217,122,.65),0 7px 0 rgba(24,14,6,.85),0 20px 36px rgba(0,0,0,.55),0 0 34px rgba(255,195,80,.45)' }
                    : {}),
                }}
                animate={
                  reduce
                    ? { y: 0, rotateX: 0, rotateY: 0, scale: 1, opacity: dimmed ? 0.55 : 1 }
                    : isPending
                    ? { y: -12, rotateX: -10, rotateY: item.tilt, scale: 1.06, opacity: 1 }
                    : { y: 0, rotateX: 0, rotateY: item.tilt * 0.45, scale: 1, opacity: dimmed ? 0.55 : 1 }
                }
                transition={{ type: 'spring', stiffness: 300, damping: 21 }}
                whileHover={!isFinished && !myPicked && !shaking && !reduce
                  ? { y: -10, rotateX: -9, rotateY: item.tilt, scale: 1.04 }
                  : undefined}
                whileTap={!isFinished && !myPicked && !shaking ? { scale: 0.95, rotateX: 6, y: 3 } : undefined}
              >
                <span className="v3d-plaque-edge" aria-hidden="true" />
                <span className="rps-choice-number">{item.id === 'rock' ? '01' : item.id === 'paper' ? '02' : '03'}</span>
                <span
                  className={`rps-choice-symbol relative ${reduce ? '' : 'v3d-bob'}`}
                  style={{
                    transform: 'translateZ(42px)',
                    animationDelay: `${i * 0.55}s`,
                    filter: 'drop-shadow(0 14px 14px rgba(0,0,0,.55))',
                  }}
                >
                  <RpsEmblem choice={item.id} className="w-[68px] h-[68px] sm:w-24 sm:h-24" />
                </span>
                <b style={{ transform: 'translateZ(28px)' }}>{item.label}</b>
                <small style={{ transform: 'translateZ(22px)' }}>{item.sub}</small>
                <span className="v3d-contact-shadow" aria-hidden="true" style={{ bottom: 6, width: '62%' }} />
              </motion.button>
            );
          })}
        </div>
      </section>
      <div className="rps-arena-footnote">
        <span>✦</span>
        {lang === 'my' ? 'အနိုင်ရရန် အချီ ၂ ချီ အရင်ရယူပါ' : 'WIN 2 ROUNDS TO CLAIM THE MATCH'}
        <span>✦</span>
      </div>
    </div>
  );
};
