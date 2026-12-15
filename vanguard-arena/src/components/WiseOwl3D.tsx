import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface WiseOwl3DProps {
  mood: 'asking' | 'happy' | 'thinking';
  questionNumber?: number;
}

/**
 * Wise Owl — layered SVG with CSS-3D depth (ring behind, owl mid, runes front),
 * perched on a branch with a contact shadow so it belongs in the night scene.
 * Moods: asking = wing gesture + speaking beak, happy = wings up + bounce,
 * thinking = head tilt + eyes glancing up. Blink/bob/wing loops respect
 * prefers-reduced-motion.
 */
export const WiseOwl3D: React.FC<WiseOwl3DProps> = ({ mood, questionNumber = 1 }) => {
  const reduce = useReducedMotion();
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const happy = mood === 'happy';
  const thinking = mood === 'thinking';
  const asking = mood === 'asking';

  return (
    <div
      className="relative w-36 h-36 sm:w-40 sm:h-40 mx-auto select-none shrink-0 flex items-center justify-center"
      style={{ perspective: 950 }}
      role="img"
      aria-label={happy ? 'Wise Owl celebrating' : thinking ? 'Wise Owl thinking' : 'Wise Owl asking a question'}
    >
      {/* Rotating arcane ring — far layer */}
      <motion.div
        animate={reduce ? { rotate: 0 } : { rotate: 360 }}
        transition={{ duration: 18, repeat: reduce ? 0 : Infinity, ease: 'linear' }}
        className="absolute inset-0 rounded-full border border-dashed border-amber-400/35 pointer-events-none"
        style={{ transform: 'translateZ(-46px)' }}
      />
      <div
        className="absolute inset-2 rounded-full bg-amber-500/20 blur-xl animate-pulse pointer-events-none"
        style={{ transform: 'translateZ(-30px)' }}
      />
      {/* second counter-ring for depth */}
      <motion.div
        animate={reduce ? { rotate: 0 } : { rotate: -360 }}
        transition={{ duration: 26, repeat: reduce ? 0 : Infinity, ease: 'linear' }}
        className="absolute rounded-full border border-amber-200/15 pointer-events-none"
        style={{ inset: -7, transform: 'translateZ(-58px)' }}
      />

      {/* Floating sparkle runes — front layer */}
      <motion.span
        animate={reduce ? { y: 0, opacity: 0.85 } : { y: [-4, -14, -4], opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 2.2, repeat: reduce ? 0 : Infinity }}
        className="absolute -top-1 left-2 text-xs text-amber-300 font-bold pointer-events-none"
        style={{ transform: 'translateZ(56px)' }}
        aria-hidden="true"
      >
        ✦
      </motion.span>
      <motion.span
        animate={reduce ? { y: 0, opacity: 0.85 } : { y: [-2, -12, -2], opacity: [0.3, 0.95, 0.3] }}
        transition={{ duration: 2.8, repeat: reduce ? 0 : Infinity, delay: 0.7 }}
        className="absolute top-2 right-1 text-sm text-sky-300 font-bold pointer-events-none"
        style={{ transform: 'translateZ(56px)' }}
        aria-hidden="true"
      >
        ?
      </motion.span>
      {happy && (
        <motion.span
          initial={{ opacity: 0, scale: 0.5 }}
          animate={reduce ? { opacity: 1, scale: 1 } : { opacity: [0, 1, 1, 0.6], scale: [0.5, 1.25, 1], y: [4, -8, -12] }}
          transition={{ duration: 0.9, repeat: reduce ? 0 : Infinity, repeatDelay: 0.4 }}
          className="absolute -top-2 right-8 text-base text-amber-200 font-bold pointer-events-none"
          style={{ transform: 'translateZ(60px)', textShadow: '0 0 12px #f5a83c' }}
          aria-hidden="true"
        >
          ✦
        </motion.span>
      )}

      {/* Owl body — mid layer, gentle 3D sway */}
      <motion.div
        key={questionNumber}
        initial={reduce ? { opacity: 0 } : { scale: 0.88, rotateY: -18, opacity: 0 }}
        animate={{
          opacity: 1,
          scale: happy && !reduce ? [1, 1.05, 1] : 1,
          y: reduce ? 0 : happy ? [0, -9, 0, -6, 0] : [0, -5, 0],
          rotateZ: reduce ? (thinking ? -4 : 0) : asking ? [0, -3, 2, 0] : happy ? [0, 6, -6, 0] : [0, -5, -5, 0],
          rotateY: reduce ? 0 : happy ? [0, 14, -14, 0] : [0, 5, -5, 0],
        }}
        transition={{
          scale: { type: 'spring', stiffness: 320, damping: 18 },
          opacity: { duration: 0.25 },
          y: { duration: happy ? 0.9 : 2.8, repeat: reduce ? 0 : Infinity, ease: 'easeInOut' },
          rotateZ: { duration: happy ? 0.9 : 2.4, repeat: reduce ? 0 : Infinity, ease: 'easeInOut' },
          rotateY: { duration: happy ? 1.1 : 3.4, repeat: reduce ? 0 : Infinity, ease: 'easeInOut' },
        }}
        className="w-full h-full relative z-10"
        style={{ transformStyle: 'preserve-3d' }}
      >
        <svg viewBox="0 0 220 216" className="w-full h-full drop-shadow-[0_12px_20px_rgba(0,0,0,0.85)]" aria-hidden="true">
          <defs>
            <radialGradient id={`${uid}plumage`} cx="38%" cy="28%" r="72%">
              <stop offset="0%" stopColor="#c26a12" />
              <stop offset="48%" stopColor="#7c3a0d" />
              <stop offset="100%" stopColor="#291003" />
            </radialGradient>
            <radialGradient id={`${uid}chest`} cx="50%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fff7cc" />
              <stop offset="55%" stopColor="#f5b63c" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>
            <radialGradient id={`${uid}face`} cx="50%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#f7d774" />
              <stop offset="70%" stopColor="#c47a1e" />
              <stop offset="100%" stopColor="#7c3a0d" />
            </radialGradient>
            <linearGradient id={`${uid}gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
            <linearGradient id={`${uid}scroll`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="100%" stopColor="#f0bd4e" />
            </linearGradient>
            <linearGradient id={`${uid}branch`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7a4d22" />
              <stop offset="55%" stopColor="#4a2c11" />
              <stop offset="100%" stopColor="#241203" />
            </linearGradient>
          </defs>

          {/* tail feathers behind body */}
          <g fill={`url(#${uid}plumage)`} stroke="#572a08" strokeWidth="1.8">
            <path d="M88 168 l-6 30 q10 6 18 0 l-2 -28Z" />
            <path d="M106 172 l0 30 q9 5 16 -1 l-4 -29Z" />
            <path d="M124 168 l8 28 q9 2 14 -5 l-12 -26Z" />
          </g>

          {/* left wing — gestures while asking, raised when happy */}
          <motion.g
            animate={{
              rotate: reduce ? (happy ? -22 : 0) : asking ? [-14, 16, -14] : happy ? [-34, -12, -34] : [-4, 4, -4],
            }}
            transition={{ duration: asking ? 1.4 : 0.7, repeat: reduce ? 0 : Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '54px 108px' }}
          >
            <path
              d="M52 102 C16 92, 12 145, 54 166 C60 142, 58 118, 52 102 Z"
              fill={`url(#${uid}plumage)`}
              stroke="#fbbf24"
              strokeWidth="2.2"
            />
            <g fill="none" stroke="rgba(255,205,110,.45)" strokeWidth="2" strokeLinecap="round">
              <path d="M48 116 q-16 8 -18 26" />
              <path d="M50 132 q-13 7 -15 20" />
              <path d="M52 148 q-9 5 -11 12" />
            </g>
          </motion.g>

          {/* right wing holding the riddle scroll */}
          <motion.g
            animate={{ rotate: reduce ? (happy ? 20 : 0) : asking ? [6, -10, 6] : happy ? [26, 8, 26] : [0, -4, 0] }}
            transition={{ duration: happy ? 0.7 : 1.6, repeat: reduce ? 0 : Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '164px 112px' }}
          >
            <path
              d="M168 102 C202 108, 198 158, 162 168 C156 144, 160 118, 168 102 Z"
              fill={`url(#${uid}plumage)`}
              stroke="#fbbf24"
              strokeWidth="2.2"
            />
            <g fill="none" stroke="rgba(255,205,110,.45)" strokeWidth="2" strokeLinecap="round">
              <path d="M170 118 q14 8 15 24" />
              <path d="M168 134 q11 7 12 18" />
            </g>
            <rect x="166" y="112" width="34" height="44" rx="6" fill={`url(#${uid}scroll)`} stroke="#b45309" strokeWidth="2" />
            <rect x="166" y="112" width="34" height="7" rx="3.5" fill="#d99a35" opacity=".8" />
            <line x1="173" y1="127" x2="193" y2="127" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="173" y1="136" x2="190" y2="136" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
            <text x="183" y="152" fontSize="13" fontWeight="bold" fill="#b45309" textAnchor="middle">?</text>
          </motion.g>

          {/* body + chest */}
          <ellipse cx="110" cy="128" rx="56" ry="62" fill={`url(#${uid}plumage)`} stroke="#d97706" strokeWidth="2.5" />
          <ellipse cx="110" cy="138" rx="38" ry="44" fill={`url(#${uid}chest)`} />
          <g fill="none" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" opacity=".85">
            <path d="M94 118 Q102 125 110 118 Q118 125 126 118" />
            <path d="M90 132 Q100 140 110 132 Q120 140 130 132" />
            <path d="M92 146 Q101 153 110 146 Q119 153 128 146" />
            <path d="M97 159 Q103 165 110 159 Q117 165 123 159" />
          </g>
          {/* warm rim light down the lantern side */}
          <path d="M62 96 q-10 44 12 76" fill="none" stroke="rgba(255,205,110,.65)" strokeWidth="3.4" strokeLinecap="round" />

          {/* ear tufts + head + facial disc */}
          <polygon points="62,44 84,58 70,78" fill={`url(#${uid}plumage)`} stroke="#fbbf24" strokeWidth="2" />
          <polygon points="158,44 136,58 150,78" fill={`url(#${uid}plumage)`} stroke="#fbbf24" strokeWidth="2" />
          <polygon points="68,52 80,60 72,72" fill="#f5b63c" opacity=".55" />
          <polygon points="152,52 140,60 148,72" fill="#f5b63c" opacity=".55" />
          <circle cx="110" cy="78" r="46" fill={`url(#${uid}plumage)`} stroke="#fbbf24" strokeWidth="2.5" />
          <path
            d="M110 44 q30 0 34 30 q3 26 -20 40 q-7 4 -14 4 q-7 0 -14 -4 q-23 -14 -20 -40 q4 -30 34 -30Z"
            fill={`url(#${uid}face)`}
            opacity=".92"
          />
          <path d="M72 52 q-8 26 8 48" fill="none" stroke="rgba(255,220,150,.7)" strokeWidth="3" strokeLinecap="round" />

          {/* scholar mortarboard */}
          <polygon points="110,12 162,29 110,45 58,29" fill={`url(#${uid}gold)`} stroke="#fef08a" strokeWidth="1.5" />
          <polygon points="110,12 162,29 110,36 58,29" fill="#fff3c4" opacity=".45" />
          <rect x="86" y="34" width="48" height="11" rx="4" fill="#78350f" stroke="#fbbf24" strokeWidth="1.5" />
          <motion.line
            x1="156" y1="30" x2="167" y2="56"
            stroke="#fde047" strokeWidth="2.5"
            animate={reduce ? { rotate: 0 } : { rotate: [-6, 8, -6] }}
            transition={{ duration: 2, repeat: reduce ? 0 : Infinity }}
            style={{ transformOrigin: '156px 30px' }}
          />
          <circle cx="167" cy="58" r="4" fill="#fde047" />

          {/* brows by mood */}
          <g fill="none" stroke="#572a08" strokeWidth="3.4" strokeLinecap="round">
            {thinking ? (
              <>
                <path d="M74 58 l26 7" />
                <path d="M146 58 l-26 7" />
              </>
            ) : happy ? (
              <>
                <path d="M74 60 q14 -9 28 -2" />
                <path d="M118 58 q14 -7 28 2" />
              </>
            ) : (
              <>
                <path d="M74 59 q14 -6 28 -1" />
                <path d="M118 58 q14 -5 28 1" />
              </>
            )}
          </g>

          {/* spectacles */}
          <circle cx="89" cy="78" r="20" fill="#070b14" stroke={`url(#${uid}gold)`} strokeWidth="4" />
          <circle cx="131" cy="78" r="20" fill="#070b14" stroke={`url(#${uid}gold)`} strokeWidth="4" />
          <line x1="109" y1="78" x2="111" y2="78" stroke={`url(#${uid}gold)`} strokeWidth="4" />
          <path d="M76 66 q6 -6 14 -7" fill="none" stroke="rgba(190,230,255,.75)" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M118 66 q6 -6 14 -7" fill="none" stroke="rgba(190,230,255,.75)" strokeWidth="2.6" strokeLinecap="round" />

          {/* blinking eyes; pupils glance up while thinking, sparkle when happy */}
          <motion.g
            animate={reduce ? { scaleY: 1 } : { scaleY: [1, 1, 0.08, 1, 1] }}
            transition={{ duration: 3.8, repeat: reduce ? 0 : Infinity, times: [0, 0.46, 0.5, 0.54, 1] }}
            style={{ transformOrigin: '110px 78px' }}
          >
            <motion.g
              animate={{ x: thinking ? 3.5 : 0, y: thinking ? -3.5 : happy ? -1 : 0 }}
              transition={{ type: 'spring', stiffness: 200, damping: 16 }}
            >
              <circle cx="89" cy="78" r="11" fill="#fbbf24" />
              <circle cx="131" cy="78" r="11" fill="#fbbf24" />
              <circle cx="89" cy="78" r={happy ? 6.4 : 5.5} fill="#070b14" />
              <circle cx="131" cy="78" r={happy ? 6.4 : 5.5} fill="#070b14" />
              <circle cx="86" cy="74" r="2.8" fill="#ffffff" />
              <circle cx="128" cy="74" r="2.8" fill="#ffffff" />
              {happy && (
                <>
                  <circle cx="93" cy="82" r="1.7" fill="#ffffff" opacity=".9" />
                  <circle cx="135" cy="82" r="1.7" fill="#ffffff" opacity=".9" />
                </>
              )}
            </motion.g>
          </motion.g>

          {/* thanaka-cream cheeks, brighter when happy */}
          <ellipse cx="70" cy="98" rx="8" ry="5" fill="#fef3c7" opacity={happy ? 0.95 : 0.55} />
          <ellipse cx="150" cy="98" rx="8" ry="5" fill="#fef3c7" opacity={happy ? 0.95 : 0.55} />

          {/* beak — chatters while asking, open smile when happy */}
          <polygon points="102,91 118,91 110,104" fill={`url(#${uid}gold)`} stroke="#fef08a" strokeWidth="1" />
          <motion.polygon
            points="104,102 116,102 110,111"
            fill="#d97706"
            animate={{ y: reduce ? (happy ? 2.5 : 0) : asking ? [0, 3.5, 0, 2.5, 0] : happy ? [2.5, 4, 2.5] : [0, 1, 0] }}
            transition={{ duration: asking ? 0.65 : happy ? 0.5 : 2, repeat: reduce ? 0 : Infinity }}
          />

          {/* branch perch + leaves + contact shadow */}
          <ellipse cx="110" cy="210" rx="72" ry="7" fill="rgba(0,0,0,.5)" />
          <path
            d="M6 196 Q70 184 118 192 Q172 200 214 188 L216 200 Q160 214 104 206 Q48 199 4 208Z"
            fill={`url(#${uid}branch)`}
            stroke="#1d0e02"
            strokeWidth="1.6"
          />
          <path d="M14 197 Q80 187 140 195" fill="none" stroke="rgba(255,205,110,.5)" strokeWidth="2.4" strokeLinecap="round" />
          <g fill="#1e7a52" stroke="#0c4630" strokeWidth="1.4">
            <path d="M30 192 q-16 -12 -26 -8 q6 14 22 14Z" />
            <path d="M186 190 q14 -14 26 -12 q-4 15 -21 17Z" />
            <path d="M196 196 q16 -6 22 2 q-9 10 -22 6Z" />
          </g>
          <g>
            <ellipse cx="44" cy="190" rx="7" ry="10" fill="#f6b73c" opacity=".95" />
            <ellipse cx="44" cy="190" rx="3" ry="10" fill="#ffd97a" />
            <ellipse cx="44" cy="190" rx="12" ry="13" fill="rgba(246,183,60,.2)" />
          </g>

          {/* talons gripping the branch */}
          <g fill={`url(#${uid}gold)`} stroke="#7a4d14" strokeWidth="1.2">
            <ellipse cx="90" cy="193" rx="14" ry="6" />
            <ellipse cx="130" cy="193" rx="14" ry="6" />
          </g>
          <g fill="none" stroke="#7a4d14" strokeWidth="2" strokeLinecap="round">
            <path d="M82 196 q1 5 5 6 M90 197 q0 5 4 7 M98 196 q-1 5 -5 6" />
            <path d="M122 196 q1 5 5 6 M130 197 q0 5 4 7 M138 196 q-1 5 -5 6" />
          </g>
        </svg>
      </motion.div>
    </div>
  );
};
