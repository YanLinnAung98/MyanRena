import React from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import type { GameType } from '../types.ts';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  glowColor?: string;
  ariaLabel?: string;
}

/**
 * Interactive 3D perspective tilt card with live holographic light sheen
 */
export const TiltCard3D: React.FC<TiltCard3DProps> = ({
  children,
  className = '',
  onClick,
  disabled = false,
  glowColor = 'rgba(251, 191, 36, 0.28)',
  ariaLabel,
}) => {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);

  const smoothX = useSpring(mouseX, { stiffness: 260, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 260, damping: 24 });

  const rotateX = useTransform(smoothY, [0, 1], [10, -10]);
  const rotateY = useTransform(smoothX, [0, 1], [-10, 10]);
  const sheenX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const sheenY = useTransform(smoothY, [0, 1], ['0%', '100%']);

  const sheenBackground = useMotionTemplate`radial-gradient(280px circle at ${sheenX} ${sheenY}, ${glowColor}, transparent 70%)`;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    mouseX.set(x);
    mouseY.set(y);
  };

  const handleLeave = () => {
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  return (
    <div style={{ perspective: 1100 }} className="w-full h-full">
      <motion.div
        ref={cardRef}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        onClick={disabled ? undefined : onClick}
        role={onClick ? 'button' : undefined}
        aria-label={ariaLabel}
        aria-disabled={disabled || undefined}
        tabIndex={onClick && !disabled ? 0 : undefined}
        onKeyDown={
          onClick && !disabled
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        whileHover={disabled ? undefined : { scale: 1.025 }}
        whileTap={disabled ? undefined : { scale: 0.985 }}
        style={{
          rotateX: disabled ? 0 : rotateX,
          rotateY: disabled ? 0 : rotateY,
          transformStyle: 'preserve-3d',
        }}
        className={`relative w-full h-full rounded-2xl transition-shadow duration-300 ${
          disabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
        } ${className}`}
      >
        {/* Dynamic 3D Specular Sheen Layer */}
        <motion.div
          style={{ background: sheenBackground }}
          className="pointer-events-none absolute inset-0 z-20 rounded-2xl opacity-0 hover:opacity-100 transition-opacity duration-300"
        />
        {children}
      </motion.div>
    </div>
  );
};

/**
 * Custom 3D Animated Showcase Stage for each of the 4 Games
 */
const GameStage3DInner: React.FC<{ gameType: GameType; compact?: boolean }> = ({
  gameType,
  compact = false,
}) => {
  const heightCls = compact ? 'h-44' : 'h-56 sm:h-64';

  // 1. CONNECT 4 — 3D Floating Acrylic Rack with Dropping Metallic Discs
  if (gameType === 'connect4') {
    const discs = [
      { col: 0, row: 3, color: 'from-rose-400 to-rose-600', delay: 0.1 },
      { col: 1, row: 3, color: 'from-amber-300 to-amber-500', delay: 0.25 },
      { col: 1, row: 2, color: 'from-amber-300 to-amber-500', delay: 0.4 },
      { col: 2, row: 3, color: 'from-rose-400 to-rose-600', delay: 0.2 },
      { col: 2, row: 2, color: 'from-amber-300 to-amber-500', delay: 0.55 },
      { col: 2, row: 1, color: 'from-amber-300 to-amber-500', delay: 0.7 },
      { col: 3, row: 3, color: 'from-amber-300 to-amber-500', delay: 0.3 },
      { col: 3, row: 2, color: 'from-rose-400 to-rose-600', delay: 0.45 },
      { col: 3, row: 1, color: 'from-rose-400 to-rose-600', delay: 0.6 },
      { col: 3, row: 0, color: 'from-amber-300 to-amber-500', delay: 0.85 },
      { col: 4, row: 3, color: 'from-rose-400 to-rose-600', delay: 0.35 },
    ];

    return (
      <div
        style={{ perspective: 950 }}
        className={`relative ${heightCls} w-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#081226] via-[#0c1d3d] to-[#070b14]`}
      >
        <div className="absolute w-64 h-64 rounded-full bg-blue-500/20 blur-3xl animate-pulse" />
        <motion.div
          animate={{ rotateY: [-14, 14, -14], rotateX: [10, 4, 10], y: [-4, 4, -4] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative p-3 rounded-2xl bg-gradient-to-br from-blue-600/90 via-blue-700/90 to-indigo-900/95 border-2 border-blue-300/50 shadow-[0_24px_45px_rgba(0,0,0,0.65),0_0_30px_rgba(59,130,246,0.4)]"
        >
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: 20 }).map((_, idx) => {
              const r = Math.floor(idx / 5);
              const c = idx % 5;
              const disc = discs.find((d) => d.row === r && d.col === c);
              return (
                <div
                  key={idx}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#060b16] shadow-inner border border-blue-300/20 flex items-center justify-center overflow-hidden"
                >
                  {disc && (
                    <motion.div
                      initial={{ y: -110, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{
                        delay: disc.delay,
                        type: 'spring',
                        stiffness: 220,
                        damping: 14,
                        repeat: Infinity,
                        repeatDelay: 4.5,
                      }}
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br ${disc.color} shadow-[inset_0_2px_4px_rgba(255,255,255,0.65),0_0_12px_rgba(251,191,36,0.5)]`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {/* 3D Base Stand */}
          <div className="mt-2 h-2 rounded-full bg-gradient-to-r from-blue-400 via-sky-200 to-blue-400 opacity-75" />
        </motion.div>
      </div>
    );
  }

  // 2. TIC-TAC-TOE — 3D Tilted Cyber Neon Hologram Grid
  if (gameType === 'tictactoe') {
    const cells = ['X', 'O', null, null, 'X', 'O', null, null, 'X'];
    return (
      <div
        style={{ perspective: 950 }}
        className={`relative ${heightCls} w-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#05162b] via-[#0a2342] to-[#070b14]`}
      >
        <div className="absolute w-64 h-64 rounded-full bg-sky-500/20 blur-3xl animate-pulse" />
        <motion.div
          animate={{ rotateX: [26, 18, 26], rotateZ: [-10, 10, -10], y: [-5, 5, -5] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative grid grid-cols-3 gap-2 p-3 rounded-2xl bg-[#091224]/90 border-2 border-sky-400/50 shadow-[0_25px_45px_rgba(0,0,0,0.7),0_0_32px_rgba(56,189,248,0.35)]"
        >
          {cells.map((v, i) => (
            <motion.div
              key={i}
              animate={v === 'X' ? { scale: [1, 1.08, 1] } : undefined}
              transition={{ duration: 2.2, delay: i * 0.12, repeat: Infinity }}
              style={{ transform: v ? 'translateZ(18px)' : 'translateZ(2px)' }}
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center font-display font-black text-xl sm:text-2xl ${
                v === 'X'
                  ? 'bg-sky-500/20 border-sky-300/70 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.6)]'
                  : v === 'O'
                  ? 'bg-amber-500/20 border-amber-300/70 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.5)]'
                  : 'bg-[#070b14]/80 border-white/10'
              }`}
            >
              {v || ''}
            </motion.div>
          ))}
        </motion.div>
      </div>
    );
  }

  // 3. ROCK PAPER SCISSORS — 3D Orbiting Prism Triad
  if (gameType === 'rps') {
    const orbs = [
      { label: 'ROCK', color: 'from-orange-400 to-rose-600', border: 'border-orange-300', x: -64, y: 26 },
      { label: 'PAPER', color: 'from-sky-400 to-blue-600', border: 'border-sky-300', x: 0, y: -42 },
      { label: 'SCISSORS', color: 'from-fuchsia-400 to-pink-600', border: 'border-pink-300', x: 64, y: 26 },
    ];
    return (
      <div
        style={{ perspective: 950 }}
        className={`relative ${heightCls} w-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#1f0a28] via-[#2b1037] to-[#070b14]`}
      >
        <div className="absolute w-64 h-64 rounded-full bg-fuchsia-500/20 blur-3xl animate-pulse" />
        {/* Rotating 3D Energy Ring */}
        <motion.div
          animate={{ rotateZ: 360 }}
          transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
          style={{ transform: 'rotateX(62deg)' }}
          className="absolute w-44 h-44 rounded-full border-2 border-dashed border-amber-400/50 shadow-[0_0_24px_rgba(244,114,182,0.35)]"
        />
        <div className="relative flex items-center justify-center">
          {orbs.map((o, idx) => (
            <motion.div
              key={o.label}
              animate={{
                y: [o.y - 7, o.y + 7, o.y - 7],
                rotateY: [-18, 18, -18],
              }}
              transition={{ duration: 3.4, delay: idx * 0.45, repeat: Infinity, ease: 'easeInOut' }}
              style={{ x: o.x }}
              className={`absolute w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br ${o.color} border-2 ${o.border} shadow-[0_14px_28px_rgba(0,0,0,0.55)] flex flex-col items-center justify-center`}
            >
              <span className="text-xs font-display font-black tracking-wide text-white drop-shadow">
                {o.label}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  // 4. SAKAR-HTAR (WISE OWL QUIZ) — 3D Floating Holographic Wise Owl + Celestial Halo
  return (
    <div
      style={{ perspective: 950 }}
      className={`relative ${heightCls} w-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#2b1304] via-[#1c0f08] to-[#070b14]`}
    >
      <div className="absolute w-64 h-64 rounded-full bg-amber-500/20 blur-3xl animate-pulse" />

      {/* Rotating Golden Halo Ring */}
      <motion.div
        animate={{ rotateZ: 360 }}
        transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
        className="absolute w-40 h-40 sm:w-44 sm:h-44 rounded-full border border-dashed border-amber-300/45"
      />
      <motion.div
        animate={{ rotateZ: -360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
        className="absolute w-48 h-48 sm:w-52 sm:h-52 rounded-full border border-amber-500/25"
      />

      {/* Floating 3D Wise Owl Crest */}
      <motion.div
        animate={{ y: [-7, 7, -7], rotateY: [-14, 14, -14] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative z-10 flex flex-col items-center"
      >
        <svg viewBox="0 0 180 180" className="w-32 h-32 sm:w-36 sm:h-36 drop-shadow-[0_18px_28px_rgba(245,158,11,0.45)]">
          <defs>
            <linearGradient id="owl3dGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
            <linearGradient id="owlBody3d" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#090d16" />
            </linearGradient>
          </defs>
          {/* Outer Medallion */}
          <circle cx="90" cy="90" r="74" fill="url(#owlBody3d)" stroke="url(#owl3dGold)" strokeWidth="4.5" />
          {/* Owl Silhouette */}
          <path
            d="M46 58 L64 73 L116 73 L134 58 L130 112 C128 138 111 152 90 152 C69 152 52 138 50 112 Z"
            fill="#111827"
            stroke="#fbbf24"
            strokeWidth="3"
          />
          {/* Eyes */}
          <circle cx="70" cy="96" r="16" fill="#070b14" stroke="#fde047" strokeWidth="3" />
          <circle cx="110" cy="96" r="16" fill="#070b14" stroke="#fde047" strokeWidth="3" />
          <motion.circle
            cx="70"
            cy="96"
            r="6.5"
            fill="#fbbf24"
            animate={{ scaleY: [1, 1, 0.1, 1] }}
            transition={{ duration: 4, repeat: Infinity, times: [0, 0.9, 0.95, 1] }}
          />
          <motion.circle
            cx="110"
            cy="96"
            r="6.5"
            fill="#fbbf24"
            animate={{ scaleY: [1, 1, 0.1, 1] }}
            transition={{ duration: 4, repeat: Infinity, times: [0, 0.9, 0.95, 1] }}
          />
          {/* Beak */}
          <polygon points="90,106 82,122 98,122" fill="url(#owl3dGold)" />
          {/* Crown Jewel */}
          <polygon points="90,46 96,58 90,66 84,58" fill="#fef08a" />
        </svg>
        {/* Soft 3D Ground Shadow */}
        <motion.div
          animate={{ scaleX: [0.85, 1.05, 0.85], opacity: [0.35, 0.6, 0.35] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="w-24 h-3 rounded-full bg-amber-500/35 blur-md -mt-2"
        />
      </motion.div>
    </div>
  );
};

/**
 * Myanmar village-night dressing: pagoda silhouette, rooftops, hanging
 * lanterns and stars. Pure inline SVG (no raster/IP art). Decorative only.
 */
export const VillageNightBackdrop: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 800 300"
    preserveAspectRatio="xMidYMax slice"
    className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
  >
    <defs>
      <radialGradient id="aaaLanternGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffe9b8" stopOpacity="0.95" />
        <stop offset="45%" stopColor="#f2c878" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#f2c878" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="aaaPagoda" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1d3357" />
        <stop offset="100%" stopColor="#0a1428" />
      </linearGradient>
    </defs>

    {/* Stars */}
    {[
      [60, 42], [150, 26], [255, 58], [360, 30], [470, 48], [575, 24], [665, 52], [745, 34], [420, 78], [205, 88],
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2.2 : 1.4} fill="#ffe9b8" className="aaa-star" style={{ animationDelay: `${i * 0.37}s` }} />
    ))}
    {/* Moon */}
    <circle cx="712" cy="58" r="26" fill="#fff3d6" opacity="0.9" />
    <circle cx="700" cy="50" r="23" fill="#0e1c36" opacity="0.55" />

    {/* Distant pagoda silhouette (right) */}
    <g fill="url(#aaaPagoda)" opacity="0.92">
      <path d="M648 300 L656 236 L664 236 L670 196 L676 196 L681 158 L686 122 L690 92 L694 122 L699 158 L704 196 L710 196 L716 236 L724 236 L732 300 Z" />
      <rect x="688" y="66" width="4" height="30" rx="2" />
      <circle cx="690" cy="62" r="5" fill="#f2c878" />
      <path d="M600 300 L606 258 L614 258 L619 228 L624 258 L632 258 L638 300 Z" opacity="0.8" />
      <path d="M742 300 L748 262 L755 262 L760 236 L765 262 L772 262 L778 300 Z" opacity="0.8" />
    </g>
    {/* Village rooftops (left) */}
    <g fill="#0a1428" opacity="0.95">
      <path d="M-10 300 L-10 262 L52 236 L118 262 L118 300 Z" />
      <path d="M96 300 L96 272 L158 248 L224 272 L224 300 Z" opacity="0.88" />
      <path d="M206 300 L206 280 L262 260 L318 280 L318 300 Z" opacity="0.75" />
    </g>
    {/* Warm windows */}
    {[[38, 272], [76, 272], [140, 282], [182, 282], [248, 288]].map(([x, y], i) => (
      <rect key={i} x={x} y={y} width="9" height="12" rx="2" fill="#f2c878" opacity="0.85" />
    ))}

    {/* Hanging lanterns */}
    {[
      { x: 96, len: 52, slow: false },
      { x: 300, len: 38, slow: true },
      { x: 512, len: 58, slow: false },
    ].map((l, i) => (
      <g key={i} className={l.slow ? 'aaa-lantern aaa-lantern-slow' : 'aaa-lantern'} style={{ transformOrigin: `${l.x}px 0px` }}>
        <line x1={l.x} y1="0" x2={l.x} y2={l.len} stroke="#c98c3b" strokeWidth="1.6" opacity="0.8" />
        <circle cx={l.x} cy={l.len + 16} r="30" fill="url(#aaaLanternGlow)" />
        <ellipse cx={l.x} cy={l.len + 16} rx="11" ry="14" fill="#f6b352" stroke="#ffe1a0" strokeWidth="1.6" />
        <path d={`M${l.x - 11} ${l.len + 10} Q${l.x} ${l.len + 15} ${l.x + 11} ${l.len + 10} M${l.x - 11} ${l.len + 22} Q${l.x} ${l.len + 27} ${l.x + 11} ${l.len + 22}`} fill="none" stroke="#b97f2e" strokeWidth="1.4" />
        <line x1={l.x} y1={l.len + 30} x2={l.x} y2={l.len + 40} stroke="#e0aa4e" strokeWidth="2" strokeLinecap="round" />
      </g>
    ))}
  </svg>
);

/**
 * Character presence medallion per game — flat SVG portraits in the
 * village-night identity (Maung Pho Thar, Ma Pu Tu, RPS rival, Wise Owl).
 * No raster art, no third-party IP.
 */
export const CharacterPresence: React.FC<{
  gameType: GameType;
  className?: string;
}> = ({ gameType, className = 'h-20 w-20' }) => {
  const norm = gameType === 'ttt' ? 'tictactoe' : gameType === 'sakar_htar' ? 'sakarhtar' : gameType;
  return (
    <svg aria-hidden="true" viewBox="0 0 120 120" className={className}>
      <defs>
        <radialGradient id={`aaaCharBg-${norm}`} cx="50%" cy="34%" r="75%">
          <stop offset="0%" stopColor="#2a4066" />
          <stop offset="62%" stopColor="#12233f" />
          <stop offset="100%" stopColor="#081120" />
        </radialGradient>
        <linearGradient id={`aaaCharGold-${norm}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe9b8" />
          <stop offset="55%" stopColor="#e0aa4e" />
          <stop offset="100%" stopColor="#8a5a1d" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill={`url(#aaaCharBg-${norm})`} stroke={`url(#aaaCharGold-${norm})`} strokeWidth="3.5" />
      <circle cx="60" cy="60" r="49" fill="none" stroke="rgba(255,225,160,.35)" strokeWidth="1.2" strokeDasharray="3 5" />
      {/* ground shadow */}
      <ellipse cx="60" cy="104" rx="30" ry="6" fill="#000" opacity="0.4" />

      {norm === 'connect4' && (
        <g>
          {/* Maung Pho Thar — boy with cap holding a gold disc */}
          <path d="M34 104 C36 84 46 76 60 76 C74 76 84 84 86 104 Z" fill="#1d4e6e" stroke="#7dd3fc" strokeWidth="2" />
          <circle cx="60" cy="56" r="21" fill="#f2c49b" />
          <path d="M39 52 C40 36 50 30 60 30 C71 30 80 37 81 52 L72 46 L48 46 Z" fill="#123a5c" />
          <path d="M38 52 Q60 42 84 52 L86 57 Q60 49 36 57 Z" fill="#e0aa4e" />
          <circle cx="52" cy="58" r="2.6" fill="#1c1410" />
          <circle cx="68" cy="58" r="2.6" fill="#1c1410" />
          <path d="M52 68 Q60 74 68 68" fill="none" stroke="#8a4b2a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="45" cy="65" r="4" fill="#f6a97c" opacity="0.65" />
          <circle cx="75" cy="65" r="4" fill="#f6a97c" opacity="0.65" />
          <circle cx="90" cy="86" r="13" fill="#f2c878" stroke="#fff3d6" strokeWidth="2.5" />
          <circle cx="90" cy="86" r="7.5" fill="none" stroke="#b97f2e" strokeWidth="2" />
        </g>
      )}

      {norm === 'tictactoe' && (
        <g>
          {/* Ma Pu Tu — girl with hair bun + thanaka, holding an X tile */}
          <path d="M34 104 C36 84 46 76 60 76 C74 76 84 84 86 104 Z" fill="#7c2d4e" stroke="#fda4af" strokeWidth="2" />
          <circle cx="60" cy="57" r="21" fill="#f6cfa8" />
          <path d="M39 56 C38 38 48 31 60 31 C72 31 82 38 81 56 C76 44 70 40 60 40 C50 40 44 44 39 56 Z" fill="#241318" />
          <circle cx="60" cy="29" r="8" fill="#241318" />
          <circle cx="60" cy="29" r="3" fill="#f2c878" />
          <circle cx="46" cy="62" r="5.5" fill="#fdf3d8" opacity="0.9" />
          <circle cx="74" cy="62" r="5.5" fill="#fdf3d8" opacity="0.9" />
          <circle cx="52" cy="57" r="2.6" fill="#1c1410" />
          <circle cx="68" cy="57" r="2.6" fill="#1c1410" />
          <path d="M53 68 Q60 73 67 68" fill="none" stroke="#a34a3a" strokeWidth="2.4" strokeLinecap="round" />
          <g transform="rotate(-10 90 86)">
            <rect x="78" y="74" width="24" height="24" rx="6" fill="#0d2138" stroke="#7dd3fc" strokeWidth="2.5" />
            <path d="M84 80 L96 92 M96 80 L84 92" stroke="#bae6fd" strokeWidth="3.4" strokeLinecap="round" />
          </g>
        </g>
      )}

      {norm === 'rps' && (
        <g>
          {/* Village rival — longyi sash + raised fist, paper/scissors tiles */}
          <path d="M34 104 C36 84 46 76 60 76 C74 76 84 84 86 104 Z" fill="#3b2a5e" stroke="#c4b5fd" strokeWidth="2" />
          <path d="M44 80 L76 100 L70 104 L40 86 Z" fill="#e0aa4e" opacity="0.9" />
          <circle cx="60" cy="56" r="21" fill="#e8b48c" />
          <path d="M39 54 C40 38 50 32 60 32 C70 32 80 38 81 54 C74 43 68 41 60 41 C52 41 46 43 39 54 Z" fill="#17100c" />
          <path d="M39 46 Q60 36 81 46 L81 51 Q60 42 39 51 Z" fill="#b91c3f" />
          <circle cx="52" cy="58" r="2.6" fill="#1c1410" />
          <circle cx="68" cy="58" r="2.6" fill="#1c1410" />
          <path d="M52 69 Q60 64 68 69" fill="none" stroke="#8a4b2a" strokeWidth="2.4" strokeLinecap="round" />
          {/* raised fist */}
          <g>
            <rect x="84" y="52" width="18" height="17" rx="6" fill="#e8b48c" stroke="#b97f5a" strokeWidth="1.6" />
            <path d="M88 52 v6 M93 52 v6 M98 52 v6" stroke="#b97f5a" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <circle cx="26" cy="88" r="11" fill="#0d2138" stroke="#f2c878" strokeWidth="2.2" />
          <path d="M20 88 h12 M26 82 v12" stroke="#ffe1a0" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}

      {norm === 'sakarhtar' && (
        <g>
          {/* Wise Owl on a branch */}
          <path d="M22 100 Q60 90 98 100 L98 106 Q60 97 22 106 Z" fill="#4a2f18" />
          <path d="M38 44 L50 54 L70 54 L82 44 L79 84 C77 98 69 104 60 104 C51 104 43 98 41 84 Z" fill="#16263f" stroke="#f2c878" strokeWidth="2.6" />
          <circle cx="51" cy="70" r="10" fill="#081120" stroke="#ffe9b8" strokeWidth="2.4" />
          <circle cx="69" cy="70" r="10" fill="#081120" stroke="#ffe9b8" strokeWidth="2.4" />
          <circle cx="51" cy="70" r="4" fill="#f2c878" />
          <circle cx="69" cy="70" r="4" fill="#f2c878" />
          <polygon points="60,76 55,86 65,86" fill="#e0aa4e" />
          <path d="M48 92 Q60 98 72 92" fill="none" stroke="#c98c3b" strokeWidth="2" strokeLinecap="round" />
          <polygon points="60,34 65,44 60,50 55,44" fill="#ffe9b8" />
        </g>
      )}
    </svg>
  );
};

/**
 * Public stage: inner diorama framed by the village-night scene and the
 * game's character medallion, so every card face has art presence.
 */
export const GameStage3D: React.FC<{ gameType: GameType; compact?: boolean }> = ({
  gameType,
  compact = false,
}) => (
  <div className="aaa-night relative h-full w-full overflow-hidden">
    <GameStage3DInner gameType={gameType} compact={compact} />
    <VillageNightBackdrop className="opacity-70" />
    <div className="aaa-floaty pointer-events-none absolute bottom-1 right-1 z-10 drop-shadow-[0_10px_18px_rgba(0,0,0,.55)]">
      <CharacterPresence gameType={gameType} className={compact ? 'h-16 w-16 sm:h-20 sm:w-20' : 'h-24 w-24'} />
    </div>
    <div className="pointer-events-none absolute inset-0 z-[5] bg-gradient-to-t from-[#070d1a]/55 via-transparent to-transparent" />
  </div>
);
