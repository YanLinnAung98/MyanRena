import React from 'react';
import { motion } from 'motion/react';
import { Award, Flag, MessageSquare, Pause, RotateCcw, Send, SlidersHorizontal, X } from 'lucide-react';
import { normalizeGameId } from '../lib/serverlessApi.ts';
import type { Language, UserProfile } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import {
  Connect4Board,
  getConnect4BotName,
  KID_BOT_AVATAR_DATA_URI,
} from './Connect4Board.tsx';
import {
  TicTacToeBoard,
  getTicTacToeBotName,
  TTT_KID_BOT_AVATAR_DATA_URI,
} from './TicTacToeBoard.tsx';
import {
  VillageRpsScene,
  WiseOwlTreeQuizScene,
} from './VillageScenes3D.tsx';
import { ConfirmDialog, HelpButton, HowToPlayOverlay, PauseMenu, useHowTo } from './GameChrome.tsx';

interface MatchArenaProps {
  lang: Language;
  token: string;
  match: any;
  currentUser: UserProfile;
  frames: any[];
  featureLocks: Record<string, boolean>;
  chatMessages: any[];
  botThinking?: boolean;
  onMove: (move: any) => void;
  onForfeit: () => void;
  onSendChat: (text: string) => void;
  onLeaveFinished: () => void;
  onRematch?: () => void;
  onChangeSettings?: () => void;
  onNotify: (level: string, message: string) => void;
}

export const MatchArena: React.FC<MatchArenaProps> = ({
  lang,
  match,
  currentUser,
  frames,
  chatMessages,
  onMove,
  onForfeit,
  onSendChat,
  onLeaveFinished,
  onRematch,
  onChangeSettings,
}) => {
  const [chatOpen, setChatOpen] = React.useState(false);
  const [pauseOpen, setPauseOpen] = React.useState(false);
  const [surrenderOpen, setSurrenderOpen] = React.useState(false);
  const [chatText, setChatText] = React.useState('');

  const gType = normalizeGameId(match.gameType);
  const { howToOpen, openHowTo, closeHowTo } = useHowTo(gType, false);
  const isFullBleed = gType === 'tictactoe' || gType === 'rps' || gType === 'sakarhtar';
  const players: any[] = match.players || [currentUser];
  const p1 = players[0] || currentUser;
  const rawP2 = players[1] || { id: 'aegis_bot', displayName: 'Aegis Bot', avatarUrl: '' };
  const isPvp = Boolean(match.isRealtimePvp && players.length >= 2);

  // 4-Row တွင် မောင်ဖိုးသား၊ Tic-Tac-Toe တွင် မပုတု၏ Profile ပုံနှင့် နာမည်ကို သုံးမည်
  const p2 =
    gType === 'connect4' && !isPvp
      ? {
          ...rawP2,
          displayName: getConnect4BotName(lang, match.difficulty || 'medium'),
          avatarUrl: KID_BOT_AVATAR_DATA_URI,
        }
      : (gType === 'tictactoe' || gType === 'rps') && !isPvp
      ? {
          ...rawP2,
          displayName: getTicTacToeBotName(lang, match.difficulty || 'medium'),
          avatarUrl: TTT_KID_BOT_AVATAR_DATA_URI,
        }
      : rawP2;

  const turnUserId: string | undefined = match.turnUserId;
  const turnDeadline: number | null =
    typeof match.turnDeadline === 'number' ? match.turnDeadline : null;
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!turnDeadline || match.status === 'finished') return;
    const t = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [turnDeadline, match.status]);
  const secondsLeft =
    turnDeadline && match.status !== 'finished'
      ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000))
      : null;

  const p1Score = match.scores?.[p1.id] ?? 0;
  const p2Score = match.scores?.[p2.id] ?? 0;
  const isFinished = match.status === 'finished';
  const didWin = match.winnerId === currentUser.id;
  const myTurn = !isFinished && turnUserId === currentUser.id;
  const rivalTurn = !isFinished && Boolean(turnUserId) && turnUserId !== currentUser.id;
  // RPS scores are round wins toward ceil(bestOf/2) — show as pips.
  const pipTarget = gType === 'rps' ? Math.ceil((match.bestOf || 3) / 2) : 0;
  const gameLabel =
    gType === 'connect4'
      ? lang === 'my' ? '၄ လုံးတန်း' : '4 in a Row'
      : gType === 'tictactoe'
      ? lang === 'my' ? 'ကျေးလက် Tic-Tac-Toe' : 'Village Tic-Tac-Toe'
      : gType === 'rps'
      ? lang === 'my' ? `ကျေးလက် RPS (Bo${match.bestOf || 3})` : `Village RPS (Bo${match.bestOf || 3})`
      : lang === 'my' ? 'ဉာဏ်စမ်းပဟေဠိ' : 'Wise Owl Quiz';
  const scorePips = (score: number, activeClass: string) =>
    pipTarget > 0 ? (
      <span className="flex items-center gap-1" aria-label={`${score}/${pipTarget}`}>
        {Array.from({ length: pipTarget }, (_, i) => (
          <span
            key={i}
            className={`aaa-score-pip h-2 w-2 rounded-full border ${i < score ? activeClass : 'border-white/25 bg-white/5'}`}
          />
        ))}
      </span>
    ) : null;

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  return (
    <div
      className={
        isFullBleed
          ? 'fixed inset-x-0 top-[4.25rem] bottom-0 z-20 pt-2 w-screen flex flex-col justify-between overflow-hidden overscroll-none bg-[radial-gradient(ellipse_at_50%_38%,rgba(29,78,216,.13),transparent_58%),linear-gradient(180deg,#0b1322,#070b13)]'
          : 'fixed inset-x-0 top-[4.25rem] bottom-0 max-w-5xl mx-auto px-3 sm:px-5 pt-3 sm:pt-4 pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col justify-between gap-3 overflow-hidden overscroll-none bg-[radial-gradient(ellipse_at_50%_38%,rgba(29,78,216,.13),transparent_58%),linear-gradient(180deg,#0b1322,#070b13)]'
      }
    >
      {/* Cyber Scoreboard Header */}
      <div
        className={
          isFullBleed
            ? 'relative z-10 w-full max-w-6xl mx-auto cyber-panel mr-match-scoreboard bg-slate-950/75 backdrop-blur-md flex items-center justify-between gap-2 px-3 py-1.5 rounded-2xl border border-amber-500/35 shadow-xl shrink-0'
            : 'cyber-panel mr-match-scoreboard flex items-center justify-between gap-3 px-3 sm:px-5 py-3 rounded-2xl border border-amber-300/20 shrink-0 shadow-[0_12px_36px_rgba(0,0,0,.24)]'
        }
      >
        <div className="aaa-versus-plate flex items-center gap-2.5 min-w-0 flex-1">
          <div className={myTurn ? 'rounded-full ring-2 ring-amber-300 ring-offset-2 ring-offset-slate-950 shadow-[0_0_18px_rgba(251,191,36,.55)]' : 'rounded-full'}>
            <AvatarWithFrame
              avatarUrl={p1.avatarUrl}
              frameId={p1.frameId}
              frames={frames}
              displayName={p1.displayName}
              size="md"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] sm:text-sm font-bold text-white truncate max-w-[26vw] sm:max-w-[190px]" title={p1.displayName}>
              {p1.displayName}
            </div>
            <div className="flex items-center gap-2">
              <motion.span
                key={p1Score}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                className="mr-player-score text-sm font-mono font-extrabold text-amber-300"
              >
                {p1Score}
              </motion.span>
              {scorePips(p1Score, 'border-amber-300 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,.8)]')}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1 shrink-0">
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-300 whitespace-nowrap">
            {gameLabel}
          </span>
          {!isFinished && (myTurn || rivalTurn || secondsLeft !== null) && (
            <span
              className={`aaa-turn-chip px-2.5 py-0.5 rounded-full border text-xs font-bold tabular-nums ${secondsLeft !== null && secondsLeft <= 5 ? 'aaa-timer-urgent ' : ''}${
                secondsLeft !== null && secondsLeft <= 5
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-200 animate-pulse'
                  : myTurn
                  ? 'border-amber-300/50 bg-amber-400/15 text-amber-200'
                  : 'border-white/15 bg-white/5 text-slate-300'
              }`}
              aria-live="polite"
            >
              {myTurn
                ? lang === 'my' ? 'သင့်အလှည့်' : 'Your turn'
                : rivalTurn
                ? lang === 'my' ? 'ပြိုင်ဘက်အလှည့်' : 'Rival turn'
                : ''}
              {secondsLeft !== null ? ` · ${secondsLeft}s` : ''}
            </span>
          )}
        </div>

        <div className="aaa-versus-plate flex items-center gap-2.5 min-w-0 flex-1 justify-end">
          <div className="text-right min-w-0">
            <div className="text-[13px] sm:text-sm font-bold text-white truncate max-w-[26vw] sm:max-w-[190px]" title={p2.displayName}>
              {p2.displayName}
            </div>
            <div className="flex items-center gap-2 justify-end">
              {scorePips(p2Score, 'border-sky-300 bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,.8)]')}
              <motion.span
                key={p2Score}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                className="mr-player-score text-sm font-mono font-extrabold text-sky-300"
              >
                {p2Score}
              </motion.span>
            </div>
          </div>
          <div className={rivalTurn ? 'rounded-full ring-2 ring-sky-300 ring-offset-2 ring-offset-slate-950 shadow-[0_0_18px_rgba(56,189,248,.55)]' : 'rounded-full'}>
            <AvatarWithFrame
              avatarUrl={p2.avatarUrl}
              frameId={p2.frameId}
              frames={frames}
              displayName={p2.displayName}
              size="md"
            />
          </div>
        </div>
      </div>

      {/* Game Stage */}
      <div
        className={
          isFullBleed
            ? 'relative flex-1 min-h-0 w-full'
            : 'relative flex-1 min-h-0 flex items-center justify-center py-2 sm:py-3 overflow-hidden rounded-[1.5rem] border border-white/[0.08] bg-[radial-gradient(ellipse_at_50%_15%,rgba(232,185,92,.08),transparent_52%),linear-gradient(145deg,rgba(18,30,49,.72),rgba(7,12,21,.92))] shadow-[inset_0_1px_0_rgba(255,255,255,.04),0_18px_45px_rgba(0,0,0,.2)]'
        }
      >
        {/* 1. FULL-SCREEN VILLAGE DIRT TIC-TAC-TOE WITH MA PU TU */}
        {gType === 'tictactoe' && (
          <TicTacToeBoard
            lang={lang}
            match={match}
            currentUserId={currentUser.id}
            onCellClick={(idx) => onMove({ index: idx })}
            onLeaveFinished={onLeaveFinished}
          />
        )}

        {/* 2. 3D CONNECT 4 WITH MG PHO THAR */}
        {gType === 'connect4' && (
          <Connect4Board
            lang={lang}
            match={match}
            currentUserId={currentUser.id}
            onDropColumn={(col) => onMove({ col })}
            onLeaveFinished={onLeaveFinished}
          />
        )}

        {/* 3. VILLAGE RPS 3D WITH HEAD BONK */}
        {gType === 'rps' && (
          <VillageRpsScene
            lang={lang}
            match={match}
            currentUser={currentUser}
            isPvp={isPvp}
            onPick={(choice) => {
              soundEngine.playClash();
              onMove({ choice });
            }}
          />
        )}

        {/* 4. WISE OWL TREE QUIZ */}
        {gType === 'sakarhtar' && (
          <WiseOwlTreeQuizScene
            lang={lang}
            match={match}
            currentUser={currentUser}
            isPvp={isPvp}
            onAnswer={(answerIndex) => onMove({ answerIndex })}
          />
        )}
      </div>

      {/* Bottom Bar */}
      <div
        className={
          isFullBleed
            ? 'mr-match-actions relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between gap-2 shrink-0 px-2 pb-[max(8px,env(safe-area-inset-bottom))]'
            : 'mr-match-actions flex items-center justify-between gap-2 shrink-0 rounded-2xl border border-white/[0.08] bg-[#111b2b]/90 p-2 shadow-[0_12px_30px_rgba(0,0,0,.22)]'
        }
      >
        <span className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => { soundEngine.playClick(); setPauseOpen(true); }}
          aria-label={lang === 'my' ? 'ခဏရပ်မည်' : 'Pause'}
          className="min-h-[44px] min-w-[44px] rounded-xl cyber-panel bg-slate-950/80 backdrop-blur-md text-slate-200 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <Pause className="w-4 h-4 text-amber-400" />
        </button>
        <HelpButton lang={lang} onClick={openHowTo} />
        <button
          type="button"
          onClick={() => { soundEngine.playClick(); setChatOpen((v) => !v); }}
          className="min-h-[44px] px-4 rounded-xl cyber-panel bg-slate-950/80 backdrop-blur-md text-[13px] font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
        >
          <MessageSquare className="w-4 h-4 text-amber-400" />
          <span>{lang === 'my' ? 'စကားပြော' : 'Chat'} ({chatMessages.length})</span>
        </button>
        </span>

        {isFinished ? (
          <span className="flex items-center gap-1.5">
            {onChangeSettings && (
              <button type="button" onClick={onChangeSettings}
                className="min-h-[44px] px-3 rounded-xl cyber-panel bg-slate-950/80 text-slate-200 font-bold text-[13px] flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform">
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">{lang === 'my' ? 'ဆက်တင်' : 'Settings'}</span>
              </button>
            )}
            {onRematch && (
              <button type="button" onClick={onRematch}
                className="min-h-[44px] px-4 rounded-xl cyber-cta-gold text-slate-950 font-bold text-[13px] flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform">
                <RotateCcw className="w-4 h-4" />
                <span>{lang === 'my' ? 'ထပ်ကစားမည်' : 'Rematch'}</span>
              </button>
            )}
            <button type="button" onClick={onLeaveFinished}
              className="min-h-[44px] px-4 rounded-xl cyber-panel bg-slate-950/80 text-slate-200 font-bold text-[13px] flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform">
              <span>{lang === 'my' ? 'ဂိမ်းခန်းမ' : 'Lobby'}</span>
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setSurrenderOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-rose-950/80 hover:bg-rose-900/85 active:bg-rose-900 backdrop-blur-md border border-rose-500/45 text-[13px] font-semibold text-rose-200 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{lang === 'my' ? 'အရှုံးပေးထွက်မည်' : 'Forfeit'}</span>
          </button>
        )}
      </div>

      {/* In-Match Chat */}
      {chatOpen && (
        <div className="absolute inset-x-3 bottom-14 z-50 max-w-3xl mx-auto rounded-2xl cyber-panel border border-amber-400/30 p-3 shadow-2xl space-y-2">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="text-sm font-bold text-white">{lang === 'my' ? 'ပွဲအတွင်း စကားပြော' : 'In-Match Chat'}</span>
            <button type="button" onClick={() => setChatOpen(false)} aria-label={lang === 'my' ? 'ပိတ်မည်' : 'Close chat'} className="p-1.5 -m-1 text-slate-400 cursor-pointer active:scale-90 transition-transform">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="h-24 overflow-y-auto space-y-1 text-[13px] leading-relaxed">
            {chatMessages.map((m, idx) => (
              <div key={m.id || idx}>
                <span className="font-bold text-amber-400">{m.sender}: </span>
                <span className="text-slate-200">{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleChatSubmit} className="flex gap-1.5">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={lang === 'my' ? 'GG ပြောပါ...' : 'Say GG...'}
              className="flex-1 h-10 px-3 rounded-lg bg-[#070b13] border border-white/10 text-base sm:text-sm text-white"
            />
            <button type="submit" aria-label={lang === 'my' ? 'ပို့မည်' : 'Send'} className="px-3.5 h-10 rounded-lg cyber-cta-gold text-slate-950 font-bold text-sm cursor-pointer active:scale-95 transition-transform">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Match Result Banner (Non-Connect4 & Non-TicTacToe Games) */}
      {isFinished && gType !== 'connect4' && gType !== 'tictactoe' && gType !== 'sakarhtar' && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="aaa-result absolute inset-x-4 bottom-16 z-20 rounded-2xl cyber-panel border border-amber-400/60 px-4 py-3 flex items-center justify-between gap-3 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <span className="relative grid place-items-center w-14 h-14 shrink-0" aria-hidden="true">
              <motion.svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full"
                animate={didWin && !match.isDraw ? { rotate: 360 } : { rotate: 0 }}
                transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <path
                    key={i}
                    d="M50 2 L55 30 L45 30 Z"
                    fill={match.isDraw ? '#94a3b8' : didWin ? '#f6b73c' : '#64748b'}
                    opacity={i % 2 ? 0.35 : 0.8}
                    transform={`rotate(${i * 30} 50 50)`}
                  />
                ))}
              </motion.svg>
              <Award className={`aaa-trophy-glow relative w-8 h-8 ${match.isDraw ? 'text-slate-300' : didWin ? 'text-amber-300' : 'text-slate-400'}`} />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-display font-bold text-white">
                {match.isDraw
                  ? lang === 'my' ? 'သရေပွဲ!' : 'Draw Match!'
                  : didWin
                  ? lang === 'my' ? 'အနိုင်ရရှိပါသည်!' : 'Victory!'
                  : lang === 'my' ? 'ရှုံးနိမ့်သွားပါသည်' : 'Defeat'}
              </h3>
              <p className="text-sm font-mono font-extrabold text-amber-400">
                {match.isDraw ? '+25 XP' : didWin ? '+75 XP' : '-20 XP'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLeaveFinished}
            className="px-5 h-11 rounded-xl cyber-cta-gold text-slate-950 font-extrabold text-sm cursor-pointer shrink-0 active:scale-95 transition-transform"
          >
            {lang === 'my' ? 'ဆက်လက်ကစားမည်' : 'Continue'}
          </button>
        </motion.div>
      )}

      <PauseMenu lang={lang} open={pauseOpen}
        onResume={() => setPauseOpen(false)}
        onRestart={!isPvp && onRematch ? () => { setPauseOpen(false); onRematch(); } : undefined}
        onQuit={() => { setPauseOpen(false); if (isFinished) onLeaveFinished(); else setSurrenderOpen(true); }}
        onHowTo={() => { setPauseOpen(false); openHowTo(); }}
        noteMy={isPvp ? 'အွန်လိုင်းပွဲဖြစ်လို့ အချိန်က ဆက်သွားနေပါမည်။' : undefined}
        noteEn={isPvp ? 'This is a live online match — the timer keeps running.' : undefined} />
      <ConfirmDialog lang={lang} open={surrenderOpen}
        titleMy="အရှုံးပေးထွက်မလား?" titleEn="Surrender this match?"
        bodyMy="ဒီပွဲကို အရှုံးအဖြစ် သတ်မှတ်ပါမည်။ သေချာပါသလား?"
        bodyEn="This match will be counted as a loss. Are you sure?"
        confirmMy="အရှုံးပေးမည်" confirmEn="Surrender"
        onConfirm={() => { setSurrenderOpen(false); onForfeit(); }}
        onCancel={() => setSurrenderOpen(false)} />
      <HowToPlayOverlay lang={lang} game={gType} open={howToOpen} onClose={closeHowTo} />
    </div>
  );
};
