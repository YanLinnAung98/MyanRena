import React from 'react';
import { motion } from 'motion/react';
import { Bot, Radar, ShieldCheck, Sparkles, Swords, Users, X } from 'lucide-react';
import { GAME_REGISTRY } from '../games/registry.ts';
import { TRANSLATIONS } from '../i18n/translations.ts';
import type { Language, QueueStatus, UserProfile } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { CharacterPresence, VillageNightBackdrop } from './Game3DVisuals.tsx';

interface MatchmakingOverlayProps {
  lang: Language;
  queueStatus: QueueStatus;
  sakarCount: number;
  onCancel: () => void;
  onStartSakarNow: () => void;
  /** Optional: when provided, the VS splash shows the real player plate. */
  currentUser?: UserProfile | null;
  frames?: any[];
}

function pressFeedback() {
  soundEngine.playClick?.();
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12);
}

export const MatchmakingOverlay: React.FC<MatchmakingOverlayProps> = ({
  lang,
  queueStatus,
  sakarCount,
  onCancel,
  onStartSakarNow,
  currentUser,
  frames,
}) => {
  const t = TRANSLATIONS[lang];
  const plugin = GAME_REGISTRY[queueStatus.gameType];
  const gameTitle = lang === 'my' ? plugin.nameMy : plugin.name;
  const isMy = lang === 'my';

  const maxSec = Math.max(1, queueStatus.maxSearchSeconds);
  const elapsed = Math.min(maxSec, Math.max(0, queueStatus.elapsedSec));
  const progressPct = Math.min(100, Math.round((elapsed / maxSec) * 100));
  const botCountdown = Math.max(0, queueStatus.botFillDelaySeconds - elapsed);
  const liveSakarCount = Math.max(1, sakarCount || queueStatus.count);
  const rivalFound = queueStatus.autoBotFill && botCountdown <= 0;

  const handleCancel = () => {
    pressFeedback();
    onCancel();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.lobby.searchingOpponent}
      className="safe-bottom-bar fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04070f]/90 p-3 backdrop-blur-md sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="aaa-frame aaa-night relative w-full max-w-md space-y-5 overflow-hidden rounded-[1.75rem] p-5 sm:p-7"
      >
        <VillageNightBackdrop className="opacity-60" />

        {/* Header Row */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Radar className="h-4 w-4 shrink-0 animate-pulse" />
              <span>{t.lobby.searchingOpponent}</span>
            </div>
            <h2 className="mt-1 truncate text-xl font-black text-white sm:text-2xl">{gameTitle}</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-300">{t.lobby.matchingNearTier}</p>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label={t.lobby.cancelSearch}
            className="aaa-icon-btn shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* VS splash: player plate vs searching rival */}
        <div className="aaa-vs-stage relative flex items-center justify-between gap-2 px-1 py-1 sm:px-3">
          <motion.div
            initial={{ opacity: 0, x: -44 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.08 }}
            className="aaa-vs-plate flex w-[38%] flex-col items-center gap-2 text-center"
          >
            <div className="aaa-medallion flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28">
              <AvatarWithFrame
                avatarUrl={currentUser?.avatarUrl}
                frameId={currentUser?.frameId}
                frames={frames}
                displayName={currentUser?.displayName || (isMy ? 'သင်' : 'You')}
                size="lg"
              />
            </div>
            <div className="w-full min-w-0">
              <div className="truncate text-sm font-extrabold text-white">
                {currentUser?.displayName || (isMy ? 'သင်' : 'You')}
              </div>
              <div className="text-xs font-bold text-amber-300">{isMy ? 'အသင့်ဖြစ်ပြီ' : 'READY'}</div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.4, rotate: -14 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 17, delay: 0.22 }}
            className="aaa-medallion aaa-vs-medallion z-10 flex h-16 w-16 shrink-0 items-center justify-center sm:h-[4.5rem] sm:w-[4.5rem]"
            aria-hidden="true"
          >
            <span className="bg-gradient-to-b from-[#fff3d6] via-[#f2c878] to-[#b97f2e] bg-clip-text text-2xl font-black italic tracking-tight text-transparent drop-shadow">
              VS
            </span>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 44 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.08 }}
            className="aaa-vs-plate flex w-[38%] flex-col items-center gap-2 text-center"
          >
            <div
              className={`aaa-medallion flex h-24 w-24 items-center justify-center sm:h-28 sm:w-28 ${
                rivalFound ? '' : 'aaa-searching'
              }`}
            >
              {rivalFound ? (
                <CharacterPresence gameType={queueStatus.gameType} className="h-20 w-20 sm:h-24 sm:w-24" />
              ) : (
                <span className="text-4xl font-black text-amber-200/90" aria-hidden="true">?</span>
              )}
            </div>
            <div className="w-full min-w-0">
              <div className="truncate text-sm font-extrabold text-white">
                {rivalFound
                  ? isMy
                    ? 'ပြိုင်ဘက် တွေ့ပြီ'
                    : 'Rival found'
                  : isMy
                    ? 'ပြိုင်ဘက် ရှာနေသည်'
                    : 'Searching rival'}
                {!rivalFound && (
                  <span aria-hidden="true">
                    <span className="aaa-search-dot">.</span>
                    <span className="aaa-search-dot">.</span>
                    <span className="aaa-search-dot">.</span>
                  </span>
                )}
              </div>
              <div className="text-xs font-bold tabular-nums text-slate-300">
                {elapsed}s / {maxSec}s
              </div>
            </div>
          </motion.div>
        </div>

        {/* Countdown progress & metrics */}
        <div className="relative space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-300">
              {t.lobby.radarElapsed}:{' '}
              <span className="font-mono font-bold tabular-nums text-white">{elapsed}s</span>
            </span>
            <span className="text-slate-300">
              {t.lobby.radarMaxLimit}:{' '}
              <span className="font-mono font-bold tabular-nums text-amber-300">{maxSec}s</span>
            </span>
          </div>

          <div
            className="aaa-xpbar h-3"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={maxSec}
            aria-valuenow={elapsed}
            aria-label={t.lobby.searchingOpponent}
          >
            <span style={{ width: `${progressPct}%` }} />
          </div>

          <div className="aaa-frame-soft flex items-center justify-between gap-3 rounded-2xl p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {queueStatus.autoBotFill ? (
                <Bot className="h-5 w-5 shrink-0 text-sky-300" />
              ) : (
                <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-300" />
              )}
              <span className="text-sm leading-relaxed text-slate-100">
                {queueStatus.autoBotFill ? (
                  botCountdown > 0 ? (
                    <>
                      {t.lobby.botBackfillIn}:{' '}
                      <span className="font-mono font-bold tabular-nums text-sky-200">{botCountdown}s</span>
                    </>
                  ) : (
                    <span className="font-bold text-amber-200">
                      {isMy ? 'ပြိုင်ပွဲစတင်နေပါသည်...' : 'Deploying AI rival & starting match...'}
                    </span>
                  )
                ) : (
                  t.lobby.realPlayersOnly
                )}
              </span>
            </div>

            {queueStatus.gameType === 'sakar_htar' && (
              <span className="aaa-chip shrink-0 tabular-nums">
                <Users className="h-4 w-4" />
                {liveSakarCount}/6
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="relative space-y-2.5 pt-1">
          {queueStatus.gameType === 'sakar_htar' && liveSakarCount >= 1 && (
            <button
              type="button"
              onClick={() => {
                pressFeedback();
                onStartSakarNow();
              }}
              className="aaa-btn-gold flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
            >
              <Sparkles className="h-5 w-5" />
              <span>
                {t.sakar.startNowBtn} ({liveSakarCount}/6)
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCancel}
            className="aaa-btn-danger flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold"
          >
            <Swords className="h-5 w-5 opacity-80" />
            <span>{t.lobby.cancelSearch}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
