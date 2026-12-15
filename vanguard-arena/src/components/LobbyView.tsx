import React from 'react';
import { motion } from 'motion/react';
import { ChevronRight, Lock, Play, Swords, Users, Zap } from 'lucide-react';
import type { GameType, LandingContent, Language, UserProfile } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { GameStage3D, TiltCard3D, VillageNightBackdrop } from './Game3DVisuals.tsx';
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
    <div className="aaa-screen mx-auto max-w-7xl space-y-4 px-3 pb-6 pt-3 sm:space-y-5 sm:px-6 sm:pt-5">
      {/* Village-night hall banner */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="aaa-frame aaa-night relative overflow-hidden rounded-3xl px-4 py-5 sm:px-7 sm:py-7"
      >
        <VillageNightBackdrop />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-extrabold uppercase tracking-[.22em] text-amber-300">
              {isMy ? 'မြန်မာရွာည • ဂိမ်းခန်းမ' : 'MYANRENA • GAME HALL'}
            </div>
            <h1 className="aaa-gold-text mt-1.5 text-3xl font-black leading-tight tracking-tight drop-shadow-[0_3px_10px_rgba(0,0,0,.6)] sm:text-4xl">
              {isMy ? 'ဂိမ်းခန်းမ' : 'Game Hall'}
            </h1>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-300">
              {currentUser?.displayName
                ? isMy
                  ? `ကြိုဆိုပါတယ် ${currentUser.displayName} — ဂိမ်းရွေးပြီး ချက်ချင်းကစားပါ။`
                  : `Welcome, ${currentUser.displayName} — choose a game and jump straight in.`
                : isMy
                  ? 'ဂိမ်းရွေးပြီး ချက်ချင်းကစားပါ။'
                  : 'Choose a game and jump straight in.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="aaa-chip">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.9)]" />
              {onlineCount} {isMy ? 'အွန်လိုင်း' : 'online'}
            </span>
            <span className="aaa-chip">
              <Users className="h-4 w-4 text-amber-300" />
              {totalRooms} {isMy ? 'အခန်းဖွင့်ထား' : 'open rooms'}
            </span>
          </div>
        </div>
      </motion.section>

      <section id="game-selection" className="scroll-mt-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-[.2em] text-amber-300">
              {isMy ? 'ရွေးချယ်ပြီး စတင်ပါ' : 'PICK YOUR BATTLE'}
            </div>
            <h2 className="mt-1 flex items-center gap-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
              <Swords className="h-6 w-6 text-amber-300" />
              {isMy ? 'သင့်ရဲ့ ပြိုင်ပွဲကွင်း' : 'Choose your arena'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {isMy ? 'ဂိမ်းတစ်ခုကို ရွေးပြီး ကစားမည့်ပုံစံကို သတ်မှတ်ပါ။' : 'Select a game to configure your match.'}
            </p>
          </div>
          <div className="aaa-chip hidden sm:inline-flex">
            <Zap className="h-4 w-4 text-amber-300" />
            {isMy ? 'ဂိမ်း ၄ မျိုး ရရှိနိုင်သည်' : '4 ARENAS AVAILABLE'}
          </div>
        </div>

        <div className="mr-game-grid xl:grid-cols-4">
          {FULL_GAME_CARDS.map((game, index) => {
            const locked = Boolean(featureLocks?.[game.id]);
            const title = isMy ? game.titleMy : game.titleEn;
            return (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 26, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.42, delay: 0.08 + index * 0.09, ease: 'easeOut' }}
                className="h-full"
              >
                <TiltCard3D
                  disabled={locked}
                  glowColor={game.glow}
                  ariaLabel={locked ? `${title} — ${isMy ? 'ပိတ်ထားသည်' : 'locked'}` : `${isMy ? 'ကစားမည်' : 'Play'} ${title}`}
                  onClick={() => {
                    if (locked) return;
                    pressFeedback();
                    setSelectedGame(game.id);
                  }}
                  className="mr-interactive-card mr-game-card aaa-frame-soft group relative block overflow-hidden rounded-3xl text-left"
                >
                  <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${game.accent} to-transparent opacity-70`} />
                  <div className="relative overflow-hidden">
                    <div className="mr-game-card-media h-[150px] overflow-hidden bg-[#080e19] sm:h-[168px] lg:h-[182px]">
                      <GameStage3D gameType={game.id} compact />
                    </div>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a1322] via-transparent to-transparent" />
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-2">
                      <span className="aaa-chip !py-1">
                        <GameBadgeIcon gameType={game.id} className="h-6 w-6" />
                        {isMy ? game.badgeMy : game.badgeEn}
                      </span>
                      <span className="aaa-chip !py-1">{isMy ? game.playersMy : game.playersEn}</span>
                    </div>
                    {locked && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-lg">
                        <Lock className="h-4 w-4" />
                        {isMy ? 'ပိတ်ထား' : 'LOCKED'}
                      </span>
                    )}
                    <div className="absolute bottom-2.5 left-3 right-3">
                      <div className="mb-0.5 text-xs font-extrabold tracking-[.2em] text-amber-200/90">
                        {String(index + 1).padStart(2, '0')} / {isMy ? 'ပြိုင်ပွဲကွင်း' : 'ARENA'}
                      </div>
                      <h3 className="mr-game-card-title text-lg font-black leading-snug text-white drop-shadow-[0_2px_8px_rgba(0,0,0,.8)] sm:text-xl">
                        {title}
                      </h3>
                    </div>
                  </div>

                  <div className="relative space-y-3 border-t border-amber-200/15 bg-[#0d1830]/95 px-3.5 py-3.5">
                    <div className="flex flex-col items-start gap-2">
                      <p className="min-w-0 text-sm leading-snug text-slate-200">
                        {isMy ? game.taglineMy : game.taglineEn}
                      </p>
                      <span className="aaa-chip shrink-0 self-start !px-2.5 !py-1">{isMy ? game.paceMy : game.paceEn}</span>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`aaa-btn-gold aaa-play-cta flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black tracking-wide ${
                        locked ? 'opacity-50 saturate-50' : ''
                      }`}
                    >
                      {locked ? <Lock className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
                      {locked ? (isMy ? 'ပိတ်ထားသည်' : 'Unavailable') : isMy ? 'ကစားမည်' : 'PLAY'}
                      {!locked && <ChevronRight className="h-5 w-5" />}
                    </span>
                  </div>
                </TiltCard3D>
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
