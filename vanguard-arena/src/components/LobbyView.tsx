import React from 'react';
import { motion } from 'motion/react';
import { Lock, Play, Users } from 'lucide-react';
import type { GameType, LandingContent, Language, UserProfile } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { GameBadgeIcon } from './PremiumIcons.tsx';
import { GameArenaSetupView } from './GameArenaSetupView.tsx';

type Difficulty = 'easy' | 'medium' | 'hard';
type TurnTimeLimit = 15 | 20 | 30;

interface LobbyViewProps {
  lang: Language;
  landingContent?: LandingContent;
  currentUser?: UserProfile | null;
  onlinePlayers?: UserProfile[];
  frames: any[];
  featureLocks: Record<string, boolean>;
  matchmakingSettings?: any;
  queuedGame: GameType | null;
  sakarQuickCount?: number;
  openRooms: any[];
  onStartBot: (gameType: GameType, difficulty: Difficulty, bestOf: 3 | 5, turnTimeLimit: TurnTimeLimit) => void | Promise<void>;
  onJoinQueue: (gameType: GameType, bestOf: 3 | 5, turnTimeLimit: TurnTimeLimit) => void | Promise<void>;
  onLeaveQueue: () => void | Promise<void>;
  onStartSakarSolo: () => void | Promise<void>;
  onJoinSakarQuick?: () => void;
  onStartSakarQuickNow?: () => void;
  onCreateSakarRoom: (title: string, maxPlayers: number, gameType: GameType) => void | Promise<void>;
  onJoinSakarRoom: (roomIdOrCode: string) => void | Promise<void>;
  onSendChallenge?: (userId: string, gameType: GameType) => void;
  onInspectPlayer: (userId: string) => void;
  onAddFriend?: (userId: string) => void;
}

const FULL_GAME_CARDS = [
  { id: 'connect4', titleMy: '၄ လုံးတန်း', titleEn: '4 in a Row', taglineMy: 'ဗျူဟာကျကျ အကွက်ချပြီး အနိုင်ယူပါ', taglineEn: 'Own the board. Connect four to win.', badgeMy: 'ဗျူဟာပွဲ', badgeEn: 'TACTICAL DUEL', accent: 'from-blue-500/25 via-blue-500/5', glow: 'rgba(59, 130, 246, 0.28)', playersMy: '၁ နှင့် ၁', playersEn: '1 VS 1', paceMy: 'ဗျူဟာ', paceEn: 'STRATEGY' },
  { id: 'tictactoe', titleMy: 'X / O အကွက်ချ', titleEn: 'Tic-Tac-Toe', taglineMy: 'အချိန်တိုအတွင်း ဉာဏ်စမ်းယှဉ်ပြိုင်ပါ', taglineEn: 'A quick 3×3 battle of sharp decisions.', badgeMy: 'မြန်ဆန်ပွဲ', badgeEn: 'QUICK MATCH', accent: 'from-cyan-500/25 via-cyan-500/5', glow: 'rgba(56, 189, 248, 0.28)', playersMy: '၁ နှင့် ၁', playersEn: '1 VS 1', paceMy: 'မြန်ဆန်', paceEn: 'QUICK PLAY' },
  { id: 'rps', titleMy: 'ကျောက်တုံး စက္ကူ ကတ်ကြေး', titleEn: 'Rock Paper Scissors', taglineMy: 'ပြိုင်ဘက်ရဲ့ စိတ်ကို ဖတ်ပြီး အနိုင်ယူပါ', taglineEn: 'Read the rival. Predict the next move.', badgeMy: 'စိတ်ဖတ်ပွဲ', badgeEn: 'MIND GAME', accent: 'from-fuchsia-500/25 via-fuchsia-500/5', glow: 'rgba(244, 114, 182, 0.28)', playersMy: '၁ နှင့် ၁', playersEn: '1 VS 1', paceMy: 'တုံ့ပြန်မြန်', paceEn: 'REFLEX' },
  { id: 'sakarhtar', titleMy: 'ပညာရှိ ဇီးကွက် ဉာဏ်စမ်း', titleEn: 'Wise Owl Quiz', taglineMy: 'မြန်မာ့စကားထာနှင့် ဗဟုသုတကို စမ်းသပ်ပါ', taglineEn: 'Myanmar riddles and trivia for up to 8.', badgeMy: 'မြန်မာဉာဏ်စမ်း', badgeEn: 'MYANMAR QUIZ', accent: 'from-amber-500/25 via-amber-500/5', glow: 'rgba(251, 191, 36, 0.3)', playersMy: '၁–၈ ဦး', playersEn: '1–8 PLAYERS', paceMy: 'ဗဟုသုတ', paceEn: 'KNOWLEDGE' },
] as const;

function pressFeedback() {
  soundEngine.playClick?.();
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12);
}

/* ---- Standing characters for the Design B no-scroll scene hall ---- */
const HallCharacter: React.FC<{ gameType: string }> = ({ gameType }) => {
  if (gameType === 'connect4') return (
    <svg viewBox="0 0 160 190" className="hall-char-svg" aria-hidden="true">
      <ellipse cx="80" cy="180" rx="46" ry="8" fill="#000" opacity=".45"/>
      <path d="M58 118 L52 172 L70 172 L76 132 L84 132 L90 172 L108 172 L102 118 Z" fill="#14532d"/>
      <path d="M58 118 L102 118 L100 132 L60 132 Z" fill="#166534"/><path d="M60 140 L100 140 M59 154 L101 154" stroke="#f2c878" strokeWidth="2" opacity=".7"/>
      <ellipse cx="60" cy="176" rx="13" ry="5" fill="#7c4a21"/><ellipse cx="100" cy="176" rx="13" ry="5" fill="#7c4a21"/>
      <path d="M52 66 C52 52 64 46 80 46 C96 46 108 52 108 66 L104 122 L56 122 Z" fill="#1d4e6e" stroke="#7dd3fc" strokeWidth="2"/>
      <path d="M54 74 L34 104 L46 112 L60 92 Z" fill="#1d4e6e"/><circle cx="40" cy="110" r="8" fill="#f2c49b"/>
      <path d="M106 74 L126 96 L116 106 L100 90 Z" fill="#1d4e6e"/><circle cx="122" cy="102" r="8" fill="#f2c49b"/>
      <circle cx="128" cy="88" r="17" fill="#f2c878" stroke="#fff3d6" strokeWidth="3"/><circle cx="128" cy="88" r="9" fill="none" stroke="#b97f2e" strokeWidth="2.5"/>
      <circle cx="80" cy="34" r="24" fill="#f2c49b"/>
      <path d="M56 32 C57 14 68 8 80 8 C93 8 103 15 104 32 L94 25 L66 25 Z" fill="#123a5c"/>
      <path d="M54 33 Q80 22 108 33 L110 39 Q80 30 52 39 Z" fill="#e0aa4e"/>
      <circle cx="71" cy="37" r="3" fill="#1c1410"/><circle cx="89" cy="37" r="3" fill="#1c1410"/>
      <path d="M71 48 Q80 54 89 48" fill="none" stroke="#8a4b2a" strokeWidth="2.6" strokeLinecap="round"/>
      <circle cx="63" cy="45" r="4.5" fill="#f6a97c" opacity=".65"/><circle cx="97" cy="45" r="4.5" fill="#f6a97c" opacity=".65"/>
    </svg>);
  if (gameType === 'tictactoe') return (
    <svg viewBox="0 0 160 190" className="hall-char-svg" aria-hidden="true">
      <ellipse cx="80" cy="180" rx="46" ry="8" fill="#000" opacity=".45"/>
      <path d="M58 118 L52 172 L70 172 L76 132 L84 132 L90 172 L108 172 L102 118 Z" fill="#831843"/>
      <path d="M58 118 L102 118 L100 132 L60 132 Z" fill="#9d174d"/><path d="M60 142 L100 142 M59 156 L101 156" stroke="#f2c878" strokeWidth="2" opacity=".8"/>
      <ellipse cx="60" cy="176" rx="13" ry="5" fill="#7c4a21"/><ellipse cx="100" cy="176" rx="13" ry="5" fill="#7c4a21"/>
      <path d="M52 66 C52 52 64 46 80 46 C96 46 108 52 108 66 L104 122 L56 122 Z" fill="#be185d" stroke="#fda4af" strokeWidth="2"/>
      <path d="M54 74 L36 100 L47 108 L60 90 Z" fill="#be185d"/><circle cx="41" cy="105" r="8" fill="#f6cfa8"/>
      <path d="M106 74 L124 94 L114 104 L100 88 Z" fill="#be185d"/><circle cx="120" cy="100" r="8" fill="#f6cfa8"/>
      <g transform="rotate(-10 128 84)"><rect x="112" y="68" width="32" height="32" rx="8" fill="#0d2138" stroke="#7dd3fc" strokeWidth="3"/><path d="M120 76 L136 92 M136 76 L120 92" stroke="#bae6fd" strokeWidth="4" strokeLinecap="round"/></g>
      <circle cx="80" cy="35" r="24" fill="#f6cfa8"/>
      <path d="M55 38 C53 16 65 9 80 9 C95 9 107 16 105 38 C99 24 92 19 80 19 C68 19 61 24 55 38 Z" fill="#241318"/>
      <circle cx="80" cy="8" r="9" fill="#241318"/><circle cx="80" cy="8" r="3.5" fill="#f2c878"/>
      <circle cx="64" cy="43" r="6" fill="#fdf3d8" opacity=".92"/><circle cx="96" cy="43" r="6" fill="#fdf3d8" opacity=".92"/>
      <circle cx="71" cy="37" r="3" fill="#1c1410"/><circle cx="89" cy="37" r="3" fill="#1c1410"/>
      <path d="M72 49 Q80 54 88 49" fill="none" stroke="#a34a3a" strokeWidth="2.6" strokeLinecap="round"/>
    </svg>);
  if (gameType === 'rps') return (
    <svg viewBox="0 0 190 190" className="hall-char-svg" aria-hidden="true">
      <ellipse cx="95" cy="180" rx="70" ry="8" fill="#000" opacity=".45"/>
      {/* left kid */}
      <path d="M34 118 L30 172 L46 172 L52 132 L58 132 L64 172 L80 172 L76 118 Z" fill="#14532d"/>
      <ellipse cx="38" cy="176" rx="11" ry="5" fill="#7c4a21"/><ellipse cx="72" cy="176" rx="11" ry="5" fill="#7c4a21"/>
      <path d="M30 68 C30 54 42 48 55 48 C68 48 80 54 80 68 L77 122 L33 122 Z" fill="#0f766e" stroke="#5eead4" strokeWidth="2"/>
      <path d="M78 76 L98 92 L90 102 L72 90 Z" fill="#0f766e"/>
      <rect x="92" y="84" width="20" height="19" rx="7" fill="#f2c49b" stroke="#b97f5a" strokeWidth="1.8"/><path d="M97 84 v7 M102 84 v7 M107 84 v7" stroke="#b97f5a" strokeWidth="1.8" strokeLinecap="round"/>
      <circle cx="55" cy="36" r="22" fill="#f2c49b"/>
      <path d="M33 34 C34 17 44 11 55 11 C67 11 76 18 77 34 C71 23 64 19 55 19 C46 19 39 23 33 34 Z" fill="#17100c"/>
      <path d="M33 26 Q55 17 77 26 L77 32 Q55 24 33 32 Z" fill="#b91c3f"/>
      <circle cx="47" cy="39" r="2.8" fill="#1c1410"/><circle cx="63" cy="39" r="2.8" fill="#1c1410"/>
      <path d="M47 50 Q55 45 63 50" fill="none" stroke="#8a4b2a" strokeWidth="2.4" strokeLinecap="round"/>
      {/* right kid */}
      <path d="M114 118 L110 172 L126 172 L132 132 L138 132 L144 172 L160 172 L156 118 Z" fill="#7c2d12"/>
      <ellipse cx="118" cy="176" rx="11" ry="5" fill="#7c4a21"/><ellipse cx="152" cy="176" rx="11" ry="5" fill="#7c4a21"/>
      <path d="M110 68 C110 54 122 48 135 48 C148 48 160 54 160 68 L157 122 L113 122 Z" fill="#b45309" stroke="#fcd34d" strokeWidth="2"/>
      <path d="M112 76 L94 90 L102 100 L118 88 Z" fill="#b45309"/>
      <path d="M84 82 L78 66 M90 84 L88 66 M96 86 L98 68" stroke="#e8b48c" strokeWidth="6" strokeLinecap="round"/>
      <circle cx="135" cy="36" r="22" fill="#e8b48c"/>
      <path d="M113 36 C111 16 122 10 135 10 C148 10 159 16 157 36 C151 23 144 19 135 19 C126 19 119 23 113 36 Z" fill="#241318"/>
      <circle cx="135" cy="9" r="8" fill="#241318"/><circle cx="135" cy="9" r="3" fill="#f2c878"/>
      <circle cx="119" cy="44" r="5.5" fill="#fdf3d8" opacity=".9"/><circle cx="151" cy="44" r="5.5" fill="#fdf3d8" opacity=".9"/>
      <circle cx="127" cy="39" r="2.8" fill="#1c1410"/><circle cx="143" cy="39" r="2.8" fill="#1c1410"/>
      <path d="M127 50 Q135 55 143 50" fill="none" stroke="#8a4b2a" strokeWidth="2.4" strokeLinecap="round"/>
      <path d="M95 58 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#ffe9b8"/>
    </svg>);
  return (
    <svg viewBox="0 0 160 190" className="hall-char-svg" aria-hidden="true">
      <ellipse cx="80" cy="180" rx="50" ry="8" fill="#000" opacity=".45"/>
      <path d="M18 164 Q80 150 142 164 L142 174 Q80 162 18 174 Z" fill="#4a2f18"/>
      <path d="M34 166 q10 -8 18 -2 M108 164 q10 -6 18 0" stroke="#2f7d4f" strokeWidth="4" fill="none" strokeLinecap="round"/>
      <path d="M40 52 L58 66 L102 66 L120 52 L114 132 C111 154 97 164 80 164 C63 164 49 154 46 132 Z" fill="#16263f" stroke="#f2c878" strokeWidth="3"/>
      <path d="M48 96 C40 116 44 136 56 146 M112 96 C120 116 116 136 104 146" fill="none" stroke="#2a4066" strokeWidth="7" strokeLinecap="round"/>
      <path d="M58 128 q22 12 44 0 M62 142 q18 9 36 0" fill="none" stroke="#c98c3b" strokeWidth="2.4" strokeLinecap="round"/>
      <circle cx="64" cy="92" r="15" fill="#081120" stroke="#ffe9b8" strokeWidth="3"/>
      <circle cx="96" cy="92" r="15" fill="#081120" stroke="#ffe9b8" strokeWidth="3"/>
      <circle cx="64" cy="92" r="6" fill="#f2c878"/><circle cx="96" cy="92" r="6" fill="#f2c878"/>
      <circle cx="66" cy="90" r="2" fill="#fff"/><circle cx="98" cy="90" r="2" fill="#fff"/>
      <polygon points="80,102 72,116 88,116" fill="#e0aa4e"/>
      <polygon points="80,34 88,50 80,60 72,50" fill="#ffe9b8"/>
      <path d="M62 156 l-4 10 M72 158 l-2 10 M88 158 l2 10 M98 156 l4 10" stroke="#e0aa4e" strokeWidth="3.4" strokeLinecap="round"/>
    </svg>);
};

const HallSceneBackdrop: React.FC = () => (
  <svg viewBox="0 0 420 720" preserveAspectRatio="xMidYMid slice" className="hall-scene-bg" aria-hidden="true">
    <defs>
      <linearGradient id="hallSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0b1a33"/><stop offset="45%" stopColor="#10264a"/>
        <stop offset="78%" stopColor="#1a2f4d"/><stop offset="100%" stopColor="#241a12"/>
      </linearGradient>
      <radialGradient id="hallGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffe9b8" stopOpacity=".95"/><stop offset="45%" stopColor="#f2c878" stopOpacity=".5"/>
        <stop offset="100%" stopColor="#f2c878" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="hallGround" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1c2b1e"/><stop offset="100%" stopColor="#0a120c"/>
      </linearGradient>
    </defs>
    <rect width="420" height="720" fill="url(#hallSky)"/>
    {[[30,40],[80,70],[140,34],[205,58],[268,30],[330,64],[392,38],[110,110],[310,112],[55,150],[370,150],[180,96],[240,130]].map(([x,y],i)=>(
      <circle key={i} cx={x} cy={y} r={i%3===0?2.2:1.4} fill="#ffe9b8" className="aaa-star" style={{animationDelay:`${i*.37}s`}}/>
    ))}
    <circle cx="356" cy="74" r="30" fill="#fff3d6" opacity=".92"/><circle cx="343" cy="65" r="27" fill="#10264a" opacity=".55"/>
    {/* central pagoda */}
    <g>
      <path d="M138 440 L152 322 L168 322 L178 268 L190 268 L198 214 L210 160 L222 214 L230 268 L242 268 L252 322 L268 322 L282 440 Z" fill="#274b7a"/>
      <path d="M138 440 L152 322 L168 322 L178 268 L190 268 L198 214 L210 160 L222 214 L230 268 L242 268 L252 322 L268 322 L282 440" fill="none" stroke="#f2c878" strokeWidth="2.2" opacity=".8"/>
      <rect x="207" y="118" width="6" height="46" rx="3" fill="#c98c3b"/><circle cx="210" cy="110" r="8" fill="#f2c878"/>
      {[228,282,336,392].map((y,i)=>(<path key={i} d={`M${188-i*13} ${y} Q210 ${y+14} ${232+i*13} ${y}`} fill="none" stroke="#e0aa4e" strokeWidth="2.4" opacity=".8"/>))}
      <ellipse cx="210" cy="330" rx="90" ry="120" fill="url(#hallGlow)" opacity=".35"/>
    </g>
    {/* side huts */}
    <g fill="#0a1729">
      <path d="M-10 470 L-10 380 L58 340 L126 380 L126 470 Z"/><path d="M-16 384 L58 332 L132 384 L120 392 L58 352 L4 392 Z" fill="#12263f"/>
      <path d="M294 470 L294 380 L362 340 L430 380 L430 470 Z"/><path d="M288 384 L362 332 L436 384 L424 392 L362 352 L300 392 Z" fill="#12263f"/>
    </g>
    {[[34,414],[72,414],[330,414],[368,414]].map(([x,y],i)=>(<rect key={i} x={x} y={y} width="14" height="19" rx="3" fill="#f6b352" opacity=".92"/>))}
    {/* lantern strings */}
    <path d="M0 120 Q210 190 420 110" fill="none" stroke="#c98c3b" strokeWidth="1.6" opacity=".65"/>
    <path d="M0 250 Q210 315 420 240" fill="none" stroke="#c98c3b" strokeWidth="1.4" opacity=".45"/>
    {[[52,140],[128,162],[210,168],[292,158],[368,132],[70,272],[350,262]].map(([x,y],i)=>(
      <g key={i} className={i%2?'aaa-lantern aaa-lantern-slow':'aaa-lantern'} style={{transformOrigin:`${x}px ${y-16}px`}}>
        <circle cx={x} cy={y} r="26" fill="url(#hallGlow)"/>
        <ellipse cx={x} cy={y} rx="10" ry="13" fill="#f6b352" stroke="#ffe1a0" strokeWidth="1.5"/>
        <line x1={x} y1={y+13} x2={x} y2={y+22} stroke="#e0aa4e" strokeWidth="2" strokeLinecap="round"/>
      </g>
    ))}
    {/* ground + path */}
    <path d="M0 430 Q210 398 420 430 L420 720 L0 720 Z" fill="url(#hallGround)"/>
    <path d="M178 720 L198 452 L222 452 L244 720 Z" fill="#3a2c1c" opacity=".8"/>
    {[[60,560],[120,640],[310,600],[365,670],[40,680],[210,540]].map(([x,y],i)=>(
      <g key={i} stroke="#2f7d4f" strokeWidth="2.6" strokeLinecap="round"><path d={`M${x} ${y} q-4 -14 -10 -18 M${x} ${y} q0 -15 3 -20 M${x} ${y} q5 -12 11 -16`} fill="none"/></g>
    ))}
    {[[88,600],[330,540],[150,690],[280,690]].map(([x,y],i)=>(<circle key={i} cx={x} cy={y} r="3.4" fill="#f6b352" opacity=".85" className="aaa-star" style={{animationDelay:`${i*.8}s`}}/>))}
  </svg>
);

const CHAR_NAMES: Record<string, { my: string; en: string }> = {
  connect4: { my: 'မောင်ဖိုးသားနှင့်', en: 'vs Maung Pho Thar' },
  tictactoe: { my: 'မပုတုနှင့်', en: 'vs Ma Pu Tu' },
  rps: { my: 'ကလေးနှစ်ယောက်', en: 'Two kids duel' },
  sakarhtar: { my: 'ပညာရှိ ဇီးကွက်', en: 'The Wise Owl' },
};

export const LobbyView: React.FC<LobbyViewProps> = ({
  lang, currentUser, onlinePlayers = [], featureLocks, queuedGame, openRooms,
  onStartBot, onJoinQueue, onLeaveQueue, onStartSakarSolo, onCreateSakarRoom, onJoinSakarRoom,
}) => {
  const [selectedGame, setSelectedGame] = React.useState<GameType | null>(null);
  const isMy = lang === 'my';
  const onlineCount = onlinePlayers.filter((player) => player?.online).length;
  const totalRooms = Array.isArray(openRooms) ? openRooms.length : 0;

  if (selectedGame) return (
    <GameArenaSetupView lang={lang} gameType={selectedGame} featureLocks={featureLocks}
      openRooms={Array.isArray(openRooms) ? openRooms : []} queuedGame={queuedGame}
      onBack={() => setSelectedGame(null)} onJoinQueue={onJoinQueue} onLeaveQueue={onLeaveQueue}
      onStartBot={onStartBot} onStartSakarSolo={onStartSakarSolo}
      onCreateRoom={onCreateSakarRoom} onJoinRoom={onJoinSakarRoom} />
  );

  return (
    <section className="hall-scene" aria-label={isMy ? 'ဂိမ်းခန်းမ' : 'Game Hall'}>
      <HallSceneBackdrop />
      <div className="hall-scene-inner">
        <header className="hall-titlebar">
          <div className="min-w-0">
            <h1 className="aaa-gold-text hall-title">{isMy ? 'ဂိမ်းခန်းမ' : 'Game Hall'}</h1>
            <p className="hall-subtitle">
              {currentUser?.displayName
                ? isMy ? `ကြိုဆိုပါတယ် ${currentUser.displayName}` : `Welcome, ${currentUser.displayName}`
                : isMy ? 'ဂိမ်းရွေးပြီး ကစားပါ' : 'Choose a game'}
            </p>
          </div>
          <div className="hall-chips">
            <span className="aaa-chip hall-chip">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.9)]" />
              {onlineCount} {isMy ? 'အွန်လိုင်း' : 'online'}
            </span>
            <span className="aaa-chip hall-chip">
              <Users className="h-4 w-4 text-amber-300" />
              {totalRooms} {isMy ? 'အခန်း' : 'rooms'}
            </span>
          </div>
        </header>

        <div className="hall-zones">
          {FULL_GAME_CARDS.map((game, index) => {
            const locked = Boolean(featureLocks?.[game.id]);
            const title = isMy ? game.titleMy : game.titleEn;
            const charName = isMy ? CHAR_NAMES[game.id].my : CHAR_NAMES[game.id].en;
            return (
              <motion.button
                key={game.id}
                type="button"
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.06 + index * 0.09, ease: 'easeOut' }}
                disabled={locked}
                aria-label={locked ? `${title} — ${isMy ? 'ပိတ်ထားသည်' : 'locked'}` : `${isMy ? 'ကစားမည်' : 'Play'} ${title}`}
                onClick={() => { if (locked) return; pressFeedback(); setSelectedGame(game.id); }}
                className="hall-zone"
              >
                <span className="hall-zone-char aaa-floaty" style={{ animationDelay: `${index * 0.7}s` }}>
                  <HallCharacter gameType={game.id} />
                </span>
                <span className="hall-nameplate">
                  <GameBadgeIcon gameType={game.id} className="hall-nameplate-icon" />
                  <span className="min-w-0">
                    <span className="hall-game-title">{title}</span>
                    <span className="hall-char-name">{charName}</span>
                  </span>
                </span>
                <span aria-hidden="true" className={`aaa-btn-gold hall-play ${locked ? 'opacity-50 saturate-50' : ''}`}>
                  {locked ? <Lock className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                  {locked ? (isMy ? 'ပိတ်ထားသည်' : 'Locked') : isMy ? 'ကစားမည်' : 'PLAY'}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
