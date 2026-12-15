import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { getPrimaryAssetBase, type ResolvedAsset } from '../config/connect4Assets.ts';

export interface TicTacToeBoardProps {
  lang?: 'my' | 'en' | string;
  match: any;
  currentUserId: string;
  onSelectCell?: (index: number) => void;
  onCellClick?: (index: number) => void;
  onMove?: (move: { index: number }) => void;
  onLeaveFinished?: () => void;
}

const TTT_ASSET_BASE = getPrimaryAssetBase();
export const TTT_KID_BOT_AVATAR_DATA_URI = `${TTT_ASSET_BASE}ttt-girl-idle.png`;
export function getTicTacToeBotName(lang: string, difficulty?: string): string {
  const base = lang === 'my' ? 'မပုတု' : 'Ma Pu Tu';
  return difficulty ? `${base} (${difficulty.toUpperCase()})` : base;
}

const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const EMPTY: ResolvedAsset = { kind: 'none', url: null };
const STARS = [
  [6,8],[14,20],[22,6],[31,14],[42,5],[55,11],[63,4],[71,16],[80,7],[88,18],
  [94,9],[10,32],[90,30],[36,22],[67,26],[48,18],[26,28],[76,34],
] as const;
const SPARKS = [
  { x: -34, y: -40, d: 0 }, { x: 30, y: -46, d: 0.12 }, { x: 42, y: -14, d: 0.24 },
  { x: -44, y: -8, d: 0.36 }, { x: 12, y: -56, d: 0.48 }, { x: -16, y: -52, d: 0.6 },
] as const;

/** Village-night backdrop: moon, pagoda silhouette, hanging lanterns (parallax layers). */
const VillageBackdrop: React.FC<{ reduced: boolean; driftX: any; driftY: any }> = ({ reduced, driftX, driftY }) => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,#2a3f74_0%,#16244a_42%,#0a1128_72%,#050914_100%)]" />
    {STARS.map(([x, y], i) => (
      <span key={i} className="absolute rounded-full bg-amber-100" style={{ left: `${x}%`, top: `${y}%`, width: i % 3 === 0 ? 3 : 2, height: i % 3 === 0 ? 3 : 2, opacity: 0.35 + (i % 4) * 0.14 }} />
    ))}
    {/* Moon with warm halo */}
    <motion.div style={{ x: driftX, y: driftY }} className="absolute right-[9%] top-[5%] w-14 h-14 sm:w-20 sm:h-20">
      <div className="absolute -inset-8 rounded-full bg-[radial-gradient(circle,rgba(253,230,180,0.34)_0%,rgba(253,230,180,0.10)_45%,transparent_70%)]" />
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_36%_32%,#fffbe8_0%,#fde9b8_55%,#e8c987_100%)] shadow-[0_0_36px_rgba(253,230,180,0.55)]" />
      <div className="absolute left-[18%] top-[30%] w-[16%] h-[16%] rounded-full bg-[#e3c184]/50" />
      <div className="absolute left-[52%] top-[58%] w-[12%] h-[12%] rounded-full bg-[#e3c184]/45" />
    </motion.div>
    {/* Distant pagoda + village rooftops silhouette */}
    <svg className="absolute bottom-0 left-0 w-full h-[46%] min-h-[180px]" viewBox="0 0 1000 320" preserveAspectRatio="xMidYMax slice">
      <path fill="#0d1734" opacity="0.92" d="M0 320 L0 262 L70 262 L92 238 L150 238 L168 262 L250 262 L250 320 Z M700 320 L700 252 L760 226 L830 252 L830 320 Z M860 320 L860 268 L930 244 L1000 268 L1000 320 Z" />
      <path fill="#0a1229" d="M470 320 L470 238 L452 238 L486 206 L486 188 L462 188 L494 152 L494 128 L474 128 L500 84 L500 58 L494 58 L500 22 L506 58 L500 58 L500 84 L526 128 L506 128 L506 152 L538 188 L514 188 L514 206 L548 238 L530 238 L530 320 Z" />
      <path fill="#081020" d="M0 320 L0 292 Q180 268 360 288 T720 286 T1000 292 L1000 320 Z" />
      {[[120,272],[205,282],[735,272],[795,282],[905,280],[492,252],[508,252]].map(([x,y],i) => (
        <rect key={i} x={x} y={y} width="7" height="9" rx="1.5" fill="#fbbf24" opacity="0.75" />
      ))}
    </svg>
    {/* Hanging lanterns, warm light from above */}
    {[
      { side: 'left-[4%]', top: 'top-[7%]', size: 'w-8 h-10 sm:w-11 sm:h-14', delay: 0 },
      { side: 'left-[13%]', top: 'top-[15%]', size: 'w-6 h-8 sm:w-8 sm:h-10', delay: 0.7 },
      { side: 'right-[4%]', top: 'top-[13%]', size: 'w-8 h-10 sm:w-11 sm:h-14', delay: 0.35 },
      { side: 'right-[15%]', top: 'top-[6%]', size: 'w-6 h-8 sm:w-8 sm:h-10', delay: 1.05 },
    ].map((l, i) => (
      <motion.div
        key={i}
        className={`absolute ${l.side} ${l.top} flex flex-col items-center origin-top`}
        animate={reduced ? undefined : { rotate: [2.2, -2.2, 2.2] }}
        transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut', delay: l.delay }}
      >
        <div className="w-px h-8 sm:h-12 bg-gradient-to-b from-transparent to-amber-200/50" />
        <div className={`relative ${l.size}`}>
          <div className="absolute -inset-5 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.42)_0%,rgba(251,146,60,0.16)_48%,transparent_72%)]" />
          <div className="absolute inset-0 rounded-[46%] bg-[radial-gradient(ellipse_at_50%_34%,#fff3c4_0%,#fcd34d_38%,#f59e0b_72%,#b45309_100%)] shadow-[0_0_22px_rgba(251,191,36,0.75),inset_0_-6px_10px_rgba(146,64,14,0.55)]" />
          <div className="absolute inset-x-[22%] top-0 h-full border-x border-amber-800/35 rounded-[46%]" />
          <div className="absolute left-1/2 -translate-x-1/2 -top-1 w-[42%] h-1.5 rounded bg-[#7c4a16]" />
          <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-[42%] h-1.5 rounded bg-[#7c4a16]" />
        </div>
      </motion.div>
    ))}
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,transparent_46%,rgba(3,6,16,0.55)_100%)]" />
  </div>
);

/** Carved gold X / jade O piece with extruded depth. */
const PieceMark: React.FC<{ symbol: 'X' | 'O'; ghost?: boolean }> = ({ symbol, ghost }) => (
  <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true" style={ghost ? { opacity: 0.38 } : undefined}>
    <defs>
      <linearGradient id="ttt-gold" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0%" stopColor="#fff3c4" /><stop offset="42%" stopColor="#f6c453" />
        <stop offset="78%" stopColor="#d99a2b" /><stop offset="100%" stopColor="#9a6414" />
      </linearGradient>
      <linearGradient id="ttt-jade" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0%" stopColor="#d9fbe8" /><stop offset="42%" stopColor="#4ade80" />
        <stop offset="78%" stopColor="#16a34a" /><stop offset="100%" stopColor="#14532d" />
      </linearGradient>
    </defs>
    {symbol === 'X' ? (
      <>
        <path d="M11 13 L37 39 M37 13 L11 39" stroke="#5b3a08" strokeWidth="9.5" strokeLinecap="round" fill="none" transform="translate(0 2.6)" />
        <path d="M11 11 L37 37 M37 11 L11 37" stroke="url(#ttt-gold)" strokeWidth="8.5" strokeLinecap="round" fill="none" />
        <path d="M13.5 9.5 L24 20 M34.5 9.5 L24 20" stroke="#fffbe8" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.85" />
      </>
    ) : (
      <>
        <circle cx="24" cy="26.6" r="14.5" fill="none" stroke="#052e16" strokeWidth="9.5" />
        <circle cx="24" cy="24" r="14.5" fill="none" stroke="url(#ttt-jade)" strokeWidth="8.5" />
        <path d="M14.5 15.5 A14.5 14.5 0 0 1 30 10.6" fill="none" stroke="#ecfdf5" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
      </>
    )}
  </svg>
);

const CharacterMedia: React.FC<{ asset: ResolvedAsset; fallback?: string; mood: 'idle'|'win'|'lose'; reduced: boolean }> = ({ asset, fallback, mood, reduced }) => (
  <motion.div
    className="relative w-full flex items-end justify-center"
    animate={reduced ? undefined : mood === 'win' ? { y:[0,-10,0], rotate:[0,-2,2,0] } : mood === 'lose' ? { y:[0,3,0] } : { y:[0,-4,0] }}
    transition={{ duration: mood === 'idle' ? 3.8 : 0.8, repeat: mood === 'idle' ? Infinity : 0, ease: 'easeInOut' }}
  >
    {mood !== 'idle'
      ? <img src={mood === 'win' ? `${TTT_ASSET_BASE}ttt-girl-dance.jpg` : `${TTT_ASSET_BASE}ttt-girl-cry.jpg`} alt="" className="w-full max-h-[34dvh] sm:max-h-[44dvh] object-contain object-bottom rounded-2xl drop-shadow-[0_16px_22px_rgba(0,0,0,0.65)]" />
      : asset.kind === 'video' && asset.url
        ? <video src={asset.url} autoPlay muted loop playsInline className="w-full max-h-[34dvh] sm:max-h-[44dvh] object-contain object-bottom drop-shadow-[0_16px_22px_rgba(0,0,0,0.65)]" />
        : asset.kind === 'image' && asset.url
          ? <img src={asset.url} alt="" className="w-full max-h-[34dvh] sm:max-h-[44dvh] object-contain object-bottom drop-shadow-[0_16px_22px_rgba(0,0,0,0.65)]" />
          : fallback
            ? <img src={fallback} alt="" className="w-full max-h-[34dvh] sm:max-h-[44dvh] object-contain object-bottom drop-shadow-[0_16px_22px_rgba(0,0,0,0.65)]" />
            : <div className="text-4xl text-amber-300">✦</div>}
  </motion.div>
);

export const TicTacToeBoard: React.FC<TicTacToeBoardProps> = ({ lang='my', match, currentUserId, onSelectCell, onCellClick, onMove, onLeaveFinished }) => {
  const [scene, setScene] = useState<ResolvedAsset>(EMPTY);
  const [kid, setKid] = useState<ResolvedAsset>(EMPTY);
  const reduced = useReducedMotion() ?? false;

  // Pointer parallax tilt (subtle; off for reduced motion / touch drag).
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 90, damping: 18, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 90, damping: 18, mass: 0.6 });
  const tiltY = useTransform(sx, [-1, 1], [-5, 5]);
  const tiltX = useTransform(sy, [-1, 1], [3.5, -3.5]);
  const driftX = useTransform(sx, [-1, 1], [7, -7]);
  const driftY = useTransform(sy, [-1, 1], [4, -4]);
  const stageRef = useRef<HTMLElement | null>(null);
  const onPointerMove = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse' || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onPointerLeave = () => { px.set(0); py.set(0); };

  useEffect(() => {
    // Tic-Tac-Toe owns its own art direction and never borrows Connect 4 media.
    setScene({ kind: 'image', url: `${TTT_ASSET_BASE}ttt-village-bg.jpg` });
    setKid({ kind: 'image', url: TTT_KID_BOT_AVATAR_DATA_URI });
  }, []);

  const board: Array<string|null> = useMemo(() => Array.isArray(match?.tttBoard) && match.tttBoard.length === 9 ? match.tttBoard : Array(9).fill(null), [match?.tttBoard]);
  const players = Array.isArray(match?.players) ? match.players : [];
  const opponent = players.find((p:any) => p?.id !== currentUserId);
  const currentPlayer = players.find((p:any) => p?.id === currentUserId);
  const isPvp = Boolean(match?.isRealtimePvp && players.length >= 2);
  const opponentName = isPvp ? (opponent?.displayName || getTicTacToeBotName(lang, match?.difficulty)) : getTicTacToeBotName(lang, match?.difficulty);
  const currentName = currentPlayer?.displayName || (lang === 'my' ? 'သင်' : 'You');
  const isFinished = match?.status === 'finished';
  const isMyTurn = !isFinished && (!isPvp || match?.turnUserId === currentUserId);
  const isDraw = Boolean(match?.isDraw);
  const didWin = match?.winnerId === currentUserId;
  const mySymbol: 'X' | 'O' = players[0]?.id && players[0].id !== currentUserId ? 'O' : 'X';
  const winning = useMemo(() => {
    for (const [a,b,c] of WIN_LINES) if (board[a] && board[a] === board[b] && board[a] === board[c]) return new Set([a,b,c]);
    return new Set<number>();
  }, [board]);
  const winLine = useMemo(() => {
    const idx = [...winning].sort((a, b) => a - b);
    if (idx.length < 3) return null;
    const pt = (i: number) => ({ x: (i % 3) * 100 + 50, y: Math.floor(i / 3) * 100 + 50 });
    const a = pt(idx[0]); const b = pt(idx[2]);
    const dx = b.x - a.x; const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x1: a.x - (dx / len) * 34, y1: a.y - (dy / len) * 34, x2: b.x + (dx / len) * 34, y2: b.y + (dy / len) * 34 };
  }, [winning]);
  const status = isFinished
    ? isDraw ? (lang === 'my' ? 'သရေကျသွားပါပြီ' : "It's a draw!")
      : didWin ? (lang === 'my' ? 'သင် အနိုင်ရရှိပါပြီ' : 'You won!')
      : (lang === 'my' ? 'ပြိုင်ဘက် အနိုင်ရသွားပါပြီ' : 'Opponent won!')
    : isMyTurn ? (lang === 'my' ? 'သင့်အလှည့် — အကွက်တစ်ခု ရွေးပါ' : 'Your turn — choose a tile')
    : (lang === 'my' ? 'ပြိုင်ဘက် ကစားနေပါသည်' : "Opponent's turn");
  // Mood is Ma Pu Tu's (the opponent), i.e. opposite the player's result:
  // player wins -> she cries ('lose'); player loses -> she dances ('win');
  // draw -> idle. (Previously inverted: she danced when beaten.)
  const mood = isFinished ? isDraw ? 'idle' : didWin ? 'lose' : 'win' : 'idle';
  const handlePress = (index:number) => {
    if (!isMyTurn || board[index] !== null) return;
    if (onSelectCell) onSelectCell(index);
    else if (onCellClick) onCellClick(index);
    else onMove?.({ index });
  };
  const my = lang === 'my';

  return (
    <section
      ref={stageRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative isolate flex flex-col w-full h-full min-h-0 overflow-hidden select-none text-amber-50 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:px-6 sm:pt-5"
      aria-label="Tic-Tac-Toe game"
    >
      {scene.url && (
        <div
          className="absolute inset-0 -z-20 bg-center bg-cover saturate-[0.9]"
          style={{ backgroundImage: `linear-gradient(180deg,rgba(10,17,40,.42),rgba(10,17,40,.30) 40%,rgba(6,10,24,.72)),url("${scene.url}")` }}
        />
      )}
      <div className="absolute inset-0 -z-10"><VillageBackdrop reduced={reduced} driftX={driftX} driftY={driftY} /></div>

      <header className="relative z-10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="grid place-items-center w-9 h-9 sm:w-11 sm:h-11 rounded-xl text-lg sm:text-xl text-[#412c1d] bg-gradient-to-br from-[#f5d28b] to-[#ad753c] shadow-[0_5px_16px_rgba(0,0,0,0.55),inset_0_1px_0_#fff8d4]">✦</span>
          <div className="min-w-0">
            <b className="block text-[13px] sm:text-[15px] tracking-[0.17em] [text-shadow:0_2px_6px_rgba(0,0,0,0.8)]">TIC TAC TOE</b>
            <small className={`block text-xs text-amber-100/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.8)] ${my ? '' : 'tracking-[0.12em]'}`}>{my ? 'မပုတုနှင့် ကစားမည်' : 'VILLAGE DUEL'}</small>
          </div>
        </div>
        <div className={`flex items-center gap-2 shrink-0 px-3 py-1.5 rounded-full border text-xs sm:text-[13px] font-bold backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.5)] ${isFinished ? 'bg-amber-400/90 text-[#3a2708] border-amber-200' : isMyTurn ? 'bg-[#101c3d]/85 text-amber-100 border-amber-300/70' : 'bg-[#101c3d]/70 text-sky-100/85 border-sky-300/40'}`}>
          <motion.i
            className={`block w-2.5 h-2.5 rounded-full ${isFinished ? 'bg-[#7c4a16]' : isMyTurn ? 'bg-amber-300 shadow-[0_0_10px_#fcd34d]' : 'bg-sky-300 shadow-[0_0_8px_#7dd3fc]'}`}
            animate={reduced || isFinished ? undefined : { scale: [1, 1.45, 1], opacity: [1, 0.65, 1] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          />
          {isFinished ? (isDraw ? (my?'သရေ':'DRAW') : didWin ? (my?'အနိုင်ရပြီ':'VICTORY') : (my?'ပြီးဆုံးပြီ':'FINISHED')) : isMyTurn ? (my?'သင့်အလှည့်':'YOUR TURN') : (my?'ပြိုင်ဘက်အလှည့်':'RIVAL TURN')}
        </div>
      </header>

      {/* Player identities are shown once in the persistent match scoreboard. */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1020px] mx-auto flex items-center justify-center gap-1.5 sm:gap-7" style={{ perspective: 1150 }}>
        {/* Player medallion */}
        <div className="flex flex-col items-center gap-2 w-14 sm:w-32 shrink-0 self-center" aria-label={currentName}>
          <motion.div
            className="relative w-12 h-12 sm:w-24 sm:h-24 rounded-full p-[3px] bg-gradient-to-b from-[#f3d48c] via-[#c79d4b] to-[#8c6827] shadow-[0_14px_28px_rgba(0,0,0,0.65)]"
            animate={reduced ? undefined : { y:[0,-4,0] }}
            transition={{ duration:4.2, repeat:Infinity, ease:'easeInOut' }}
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-[#16244a] grid place-items-center shadow-[inset_0_4px_12px_rgba(0,0,0,0.6)]">
              {currentPlayer?.avatarUrl
                ? <img src={currentPlayer.avatarUrl} alt="" className="w-full h-full object-cover" />
                : <span className="text-lg sm:text-3xl font-black text-amber-200">{currentName.slice(0,1).toUpperCase()}</span>}
            </div>
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#101c3d] border border-amber-300/80 p-1 shadow-[0_4px_10px_rgba(0,0,0,0.6)]"><PieceMark symbol={mySymbol} /></span>
          </motion.div>
          <span className="max-w-full truncate px-2.5 py-1 rounded-full bg-[#0c1734]/80 border border-amber-200/30 text-xs font-semibold text-amber-50">{currentName}</span>
          <div className="w-12 sm:w-24 h-2 rounded-full bg-black/55 blur-[5px]" />
        </div>

        {/* 3D stone/wood platform */}
        <motion.div
          className="relative flex flex-col items-center gap-2.5 sm:gap-3.5 min-w-0 max-w-full"
          style={{ rotateY: reduced ? 0 : tiltY, rotateX: reduced ? 0 : tiltX, transformStyle: 'preserve-3d' }}
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-[13px] font-bold text-amber-100 [text-shadow:0_2px_6px_rgba(0,0,0,0.85)]">
            <span className="h-px w-7 sm:w-10 bg-gradient-to-r from-transparent to-amber-300/80" />
            {my ? 'ကစားကွက်' : 'GAME BOARD'}
            <small className="text-amber-200/80 font-semibold">3 × 3</small>
            <span className="h-px w-7 sm:w-10 bg-gradient-to-l from-transparent to-amber-300/80" />
          </div>

          <div className="relative" style={{ transformStyle: 'preserve-3d', width: 'min(56vw, 412px, 50dvh)' }}>
            {/* Warm lantern light pool + contact shadow on the ground */}
            <div className="absolute left-1/2 -translate-x-1/2 -bottom-9 w-[118%] h-16 rounded-[50%] bg-[radial-gradient(ellipse,rgba(251,191,36,0.28)_0%,rgba(251,146,60,0.10)_48%,transparent_72%)] blur-md pointer-events-none" />
            <div className="absolute left-1/2 -translate-x-1/2 -bottom-7 w-[104%] h-11 rounded-[50%] bg-black/70 blur-lg pointer-events-none" />

            {/* Ground-plane tilt: board lies back like a tabletop in the village square */}
            <div className="relative" style={{ transform: 'rotateX(17deg)', transformStyle: 'preserve-3d' }}>
              {/* Extruded slab thickness (side + bottom faces) */}
              <div className="absolute inset-0 translate-y-[15px] rounded-[26px] bg-gradient-to-b from-[#3d2a16] to-[#1d1208] shadow-[0_26px_44px_rgba(0,0,0,0.75)]" aria-hidden="true" />
              <div className="absolute inset-x-3 -bottom-[13px] h-[15px] bg-gradient-to-b from-[#5b3f1e] to-[#2a1a0b] [clip-path:polygon(2%_0,98%_0,100%_100%,0_100%)]" aria-hidden="true" />
              <div className="absolute -right-[11px] inset-y-3 w-[13px] bg-gradient-to-r from-[#4a3319] to-[#241608] [clip-path:polygon(0_2%,100%_0,100%_100%,0_98%)]" aria-hidden="true" />

              {/* Lacquered wood frame with gold trim */}
              <div className="relative rounded-[26px] p-[5px] bg-gradient-to-b from-[#f3d48c] via-[#c79d4b] to-[#8c6827] shadow-[0_-8px_26px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,248,212,0.8)]" style={{ transform: 'translateZ(14px)', transformStyle: 'preserve-3d' }}>
                <div className="relative rounded-[21px] p-2 sm:p-3 bg-[linear-gradient(160deg,#6b4a24_0%,#4e3418_38%,#3a2611_72%,#2b1b0c_100%)] shadow-[inset_0_5px_16px_rgba(0,0,0,0.7),inset_0_-2px_6px_rgba(255,214,140,0.18)]">
                  {/* Wood grain sheen */}
                  <div className="absolute inset-0 rounded-[21px] pointer-events-none bg-[repeating-linear-gradient(93deg,transparent_0_26px,rgba(0,0,0,0.13)_26px_27px,transparent_27px_54px,rgba(255,220,160,0.05)_54px_55px)]" />
                  <div className="absolute inset-0 rounded-[21px] pointer-events-none bg-[radial-gradient(ellipse_at_50%_-12%,rgba(255,224,160,0.30)_0%,transparent_55%)]" />

                  <div className="relative grid grid-cols-3 gap-2 sm:gap-3" style={{ transformStyle: 'preserve-3d' }}>
                    {board.map((cell, idx) => {
                      const won = winning.has(idx);
                      const playable = isMyTurn && !cell;
                      return (
                        <motion.button
                          key={idx}
                          type="button"
                          disabled={!isMyTurn || cell !== null}
                          onClick={() => handlePress(idx)}
                          whileTap={playable && !reduced ? { scale: 0.94 } : undefined}
                          whileHover={playable && !reduced ? { y: -5 } : undefined}
                          transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                          className={`group relative aspect-square rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#2b1b0c] ${playable ? 'cursor-pointer' : 'cursor-default'}`}
                          style={{
                            transformStyle: 'preserve-3d',
                            background: won
                              ? 'linear-gradient(155deg,#8a6428 0%,#6e4f1c 45%,#4c3510 100%)'
                              : 'linear-gradient(155deg,#7d5a30 0%,#5d401e 48%,#402a12 100%)',
                            boxShadow: won
                              ? '0 7px 0 #241608, 0 14px 26px rgba(0,0,0,0.65), inset 0 2px 3px rgba(255,240,200,0.55), inset 0 -6px 10px rgba(0,0,0,0.5), 0 0 26px rgba(251,191,36,0.65)'
                              : '0 7px 0 #241608, 0 13px 22px rgba(0,0,0,0.6), inset 0 2px 3px rgba(255,240,200,0.42), inset 0 -6px 10px rgba(0,0,0,0.52)',
                          }}
                          aria-label={`Cell ${idx+1}`}
                        >
                          {/* Carved inner bevel */}
                          <span className="absolute inset-[7%] rounded-xl border border-black/35 shadow-[inset_0_3px_9px_rgba(0,0,0,0.55),inset_0_-1px_2px_rgba(255,226,170,0.28)] pointer-events-none" />
                          <span className="absolute top-1 left-1.5 text-xs font-bold text-amber-100/45 pointer-events-none">{idx+1}</span>
                          {playable && (
                            <span className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,224,160,0.34)_0%,transparent_62%)] shadow-[inset_0_0_0_2px_rgba(252,211,77,0.75),0_0_22px_rgba(251,191,36,0.45)] pointer-events-none" />
                          )}
                          <span className="absolute inset-[13%] block" style={{ transform: 'translateZ(20px)' }}>
                            <AnimatePresence mode="wait">
                              {cell === 'X' || cell === 'O' ? (
                                <motion.span
                                  key={cell}
                                  className="relative block w-full h-full"
                                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.75, y: -34, rotateX: 42 }}
                                  animate={reduced ? { opacity: 1 } : { opacity: 1, scale: [1.75, 0.94, 1.05, 1], y: [-34, 2, -3, 0], rotateX: [42, 0, 0, 0] }}
                                  exit={{ scale: 0.7, opacity: 0 }}
                                  transition={reduced ? { duration: 0.18 } : { duration: 0.46, times: [0, 0.55, 0.8, 1], ease: 'easeOut' }}
                                  style={{ filter: won ? 'drop-shadow(0 0 12px rgba(252,211,77,0.95))' : 'drop-shadow(0 7px 7px rgba(0,0,0,0.55))' }}
                                >
                                  <PieceMark symbol={cell} />
                                  {won && !reduced && SPARKS.map((s, si) => (
                                    <motion.span
                                      key={si}
                                      className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_#fcd34d] pointer-events-none"
                                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                                      animate={{ x: s.x, y: s.y, opacity: [0, 1, 0], scale: [0.4, 1.15, 0.3] }}
                                      transition={{ duration: 1.15, delay: s.d, repeat: Infinity, repeatDelay: 0.9, ease: 'easeOut' }}
                                    />
                                  ))}
                                </motion.span>
                              ) : (
                                <motion.span
                                  key="empty"
                                  className="block w-full h-full opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150"
                                  initial={{ opacity: 0 }}
                                  exit={{ opacity: 0 }}
                                >
                                  {playable && <PieceMark symbol={mySymbol} ghost />}
                                </motion.span>
                              )}
                            </AnimatePresence>
                          </span>
                          {won && <span className="absolute -top-2 -right-1.5 text-base text-amber-200 [text-shadow:0_0_10px_rgba(252,211,77,0.95)] pointer-events-none">✦</span>}
                        </motion.button>
                      );
                    })}

                    {/* Glowing win beam across the winning tiles */}
                    {winLine && (
                      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true" style={{ transform: 'translateZ(34px)' }}>
                        <motion.line
                          x1={winLine.x1} y1={winLine.y1} x2={winLine.x2} y2={winLine.y2}
                          stroke="rgba(251,191,36,0.35)" strokeWidth="17" strokeLinecap="round"
                          initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }}
                          transition={{ duration: reduced ? 0 : 0.55, ease: 'easeOut' }}
                        />
                        <motion.line
                          x1={winLine.x1} y1={winLine.y1} x2={winLine.x2} y2={winLine.y2}
                          stroke="#fde68a" strokeWidth="5.5" strokeLinecap="round"
                          style={{ filter: 'drop-shadow(0 0 7px rgba(252,211,77,0.95))' }}
                          initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }}
                          transition={{ duration: reduced ? 0 : 0.55, ease: 'easeOut' }}
                        />
                      </svg>
                    )}
                  </div>
                </div>
              </div>

              {/* Stone step below the platform */}
              <div className="relative mx-auto mt-[19px] w-[86%] h-3.5 rounded-md bg-gradient-to-b from-[#4b5568] via-[#333d52] to-[#1c2438] border-t border-slate-300/35 shadow-[0_10px_20px_rgba(0,0,0,0.65)]" aria-hidden="true" />
            </div>
          </div>

          <motion.div
            key={status}
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className={`relative z-10 flex items-center gap-2.5 max-w-full px-4 py-2 rounded-full border backdrop-blur-md shadow-[0_10px_26px_rgba(0,0,0,0.55)] ${isFinished ? 'bg-amber-400/90 border-amber-100 text-[#3a2708]' : isMyTurn ? 'bg-[#101c3d]/88 border-amber-300/70 text-amber-50' : 'bg-[#101c3d]/75 border-sky-300/40 text-sky-50'}`}
          >
            <span className={`grid place-items-center w-6 h-6 shrink-0 rounded-full text-[13px] font-black ${isFinished ? 'bg-[#7c4a16] text-amber-100' : 'bg-gradient-to-br from-[#f5d28b] to-[#ad753c] text-[#412c1d]'}`}>
              {isFinished ? (isDraw ? '=' : didWin ? '★' : '✦') : '✦'}
            </span>
            <b className="text-[13px] sm:text-sm font-bold whitespace-nowrap overflow-hidden text-ellipsis min-w-0">{status}</b>
            {!isFinished && (
              <span className="w-6 h-6 shrink-0 rounded-full bg-black/30 border border-white/25 p-[3px]">
                <PieceMark symbol={isMyTurn ? mySymbol : mySymbol === 'X' ? 'O' : 'X'} />
              </span>
            )}
          </motion.div>
        </motion.div>

        {/* Ma Pu Tu standing in the scene */}
        <div className="flex flex-col items-center gap-2 w-16 sm:w-44 shrink-0 self-center">
          <CharacterMedia asset={kid} fallback={TTT_KID_BOT_AVATAR_DATA_URI} mood={mood as any} reduced={reduced} />
          <div className="w-[78%] h-2.5 -mt-1 rounded-[50%] bg-black/60 blur-[6px]" />
          <span className="max-w-full truncate px-2.5 py-1 rounded-full bg-[#0c1734]/80 border border-amber-200/30 text-xs font-semibold text-amber-50">{opponentName}</span>
        </div>
      </main>

      <footer className="relative z-10 flex items-center justify-between gap-3 shrink-0 pt-2">
        <span className="text-xs sm:text-[13px] font-semibold text-amber-100/90 [text-shadow:0_1px_5px_rgba(0,0,0,0.85)]">{my ? 'စဉ်းစားပြီးမှ ရွှေ့ပါ — ပျော်ရွှင်စွာ ကစားပါ' : 'Think ahead. Have fun!'}</span>
        {isFinished && onLeaveFinished && (
          <motion.button
            initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }}
            type="button" onClick={onLeaveFinished}
            className={`shrink-0 min-h-10 px-4 py-2 rounded-xl border border-amber-100 bg-gradient-to-br from-[#f4d99e] to-[#b77b3e] text-[#382417] text-[13px] font-black shadow-[0_8px_20px_rgba(0,0,0,0.5)] hover:brightness-110 transition cursor-pointer ${my ? '' : 'tracking-[0.06em]'}`}
          >
            {my ? 'Lobby သို့ ပြန်သွားမည်' : 'BACK TO LOBBY'} <b className="pl-1.5">↗</b>
          </motion.button>
        )}
      </footer>
    </section>
  );
};

export default TicTacToeBoard;
