/* Stage 3 — weekly tournament bracket against honestly-labelled bots.
   One run per ISO week (Asia/Yangon): QF → SF → Final, points feed the
   weekly leaderboard. Progress is local-first, published to Firestore
   weeklyScores when signed in. */
import React from 'react';
import { motion } from 'motion/react';
import { Bot, Trophy } from 'lucide-react';
import type { Connect4State, Language, RPSState, TTTState, UserProfile } from '../types.ts';
import {
  applyConnect4Move, applyRPSMove, applyTTTMove, createConnect4State, createRPSState,
  createTTTState, getConnect4BotMove, getRPSBotMove, getTTTBotMove,
} from '../games/engine.ts';
import {
  WEEKLY_BOTS, WEEKLY_ROUND_POINTS, freshWeekly, recordWeeklyResult, weeklyOpponent,
  yangonWeekId, type RoomGame, type WeeklyProgress,
} from '../games/roomLogic.ts';
import { publishWeeklyScore } from '../lib/onlineRoom.ts';
import { recordMission } from '../utils/daily.ts';
import { recordResult } from '../utils/playerProgress.ts';
import { soundEngine } from '../utils/sound.ts';
import { C4BoardMini, RPSPickerMini, TTTBoardMini } from './MiniBoards.tsx';

const KEY = 'myanrena_weekly_v1';
const ROUND_NAMES = [
  { my: 'ကွာတားဖိုင်နယ်', en: 'Quarter-final' },
  { my: 'ဆီမီးဖိုင်နယ်', en: 'Semi-final' },
  { my: 'ဖိုင်နယ်', en: 'Final' },
];

export function loadWeekly(): WeeklyProgress | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeeklyProgress;
    if (!parsed || typeof parsed !== 'object' || parsed.weekId !== yangonWeekId()) return null;
    const nn = (v: unknown, max: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0; };
    parsed.roundsWon = nn(parsed.roundsWon, 3);
    parsed.points = nn((parsed as any).points, 1e7);
    if (!Array.isArray((parsed as any).simWinners)) (parsed as any).simWinners = [];
    return parsed;
  } catch {
    return null;
  }
}

function saveWeekly(p: WeeklyProgress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
  try { window.dispatchEvent(new CustomEvent('myanrena-weekly', { detail: p })); } catch { /* ignore */ }
}

export const WeeklyTournament: React.FC<{
  lang: Language;
  currentUser: UserProfile;
  onAwardXp?: (xp: number, won: boolean) => void;
  onNotify: (level: string, message: string) => void;
}> = ({ lang, currentUser, onAwardXp, onNotify }) => {
  const isMy = lang === 'my';
  const [progress, setProgress] = React.useState<WeeklyProgress | null>(() => loadWeekly());
  const [game, setGame] = React.useState<RoomGame>('tictactoe');
  const [playing, setPlaying] = React.useState(false);
  const [ttt, setTtt] = React.useState<TTTState>(() => createTTTState());
  const [c4, setC4] = React.useState<Connect4State>(() => createConnect4State());
  const [rps, setRps] = React.useState<RPSState>(() => createRPSState(3));
  const botTimer = React.useRef<number | null>(null);

  const round = progress ? progress.roundsWon : 0;
  const opponent = progress ? weeklyOpponent(progress, Math.min(round, 2)) : WEEKLY_BOTS[0];

  React.useEffect(() => () => {
    if (botTimer.current) window.clearTimeout(botTimer.current);
  }, []);

  const publish = (p: WeeklyProgress) => {
    void publishWeeklyScore(p.weekId, {
      profileId: currentUser.id,
      name: currentUser.displayName || 'Player',
      avatarUrl: currentUser.avatarUrl,
      gameId: currentUser.gameId,
    }, p.points);
  };

  const finishRound = (won: boolean) => {
    if (!progress) return;
    const next = recordWeeklyResult(progress, won);
    saveWeekly(next);
    setProgress(next);
    setPlaying(false);
    recordMission('play');
    recordResult(game, won ? 'win' : 'loss');
    if (won) {
      recordMission('win');
      soundEngine.playWin();
      onAwardXp?.(40 + round * 30, true);
      onNotify('success', isMy
        ? `${ROUND_NAMES[round].my} နိုင်ပါပြီ! +${WEEKLY_ROUND_POINTS[round]} မှတ်`
        : `${ROUND_NAMES[round].en} won! +${WEEKLY_ROUND_POINTS[round]} points`);
    } else {
      onAwardXp?.(10, false);
      onNotify('info', isMy
        ? 'ဤအပတ် ပြိုင်ပွဲ ပြီးဆုံးပါပြီ။ နောက်အပတ် ပြန်ကြိုးစားပါ။'
        : 'Your run ends this week. Try again next week.');
    }
    publish(next);
  };

  const startRun = () => {
    const p = freshWeekly(yangonWeekId(), game);
    saveWeekly(p);
    setProgress(p);
    publish(p);
  };

  const finishOrReplayDraw = (winner: 0 | 1 | 2 | 'draw') => {
    if (winner === 'draw') {
      onNotify('info', isMy ? 'သရေ ကျပါသည် — ဤအကျော့ ပြန်ကစားပါ။' : 'Draw — replay this round.');
      window.setTimeout(() => {
        setTtt(createTTTState());
        setC4(createConnect4State());
        setRps(createRPSState(3));
      }, 900);
      return;
    }
    finishRound(winner === 1);
  };

  const startRound = () => {
    setTtt(createTTTState());
    setC4(createConnect4State());
    setRps(createRPSState(3));
    setPlaying(true);
    soundEngine.playClick?.();
  };

  const activeGame = progress?.game || game;

  const onTttCell = (index: number) => {
    if (ttt.winner !== 0 || ttt.turn !== 1) return;
    const res = applyTTTMove(ttt, 1, index);
    if (!res.ok) return;
    setTtt(res.next);
    if (res.next.winner !== 0) {
      window.setTimeout(() => finishOrReplayDraw(res.next.winner), 700);
      return;
    }
    botTimer.current = window.setTimeout(() => {
      const botRes = applyTTTMove(res.next, 2, getTTTBotMove(res.next, opponent.difficulty, 2));
      if (botRes.ok) {
        setTtt(botRes.next);
        if (botRes.next.winner !== 0) {
          window.setTimeout(() => finishOrReplayDraw(botRes.next.winner), 700);
        }
      }
    }, 550);
  };

  const onC4Column = (col: number) => {
    if (c4.winner !== 0 || c4.turn !== 1) return;
    const res = applyConnect4Move(c4, 1, col);
    if (!res.ok) return;
    setC4(res.next);
    if (res.next.winner !== 0) {
      window.setTimeout(() => finishOrReplayDraw(res.next.winner), 700);
      return;
    }
    botTimer.current = window.setTimeout(() => {
      const botRes = applyConnect4Move(res.next, 2, getConnect4BotMove(res.next, opponent.difficulty, 2));
      if (botRes.ok) {
        setC4(botRes.next);
        if (botRes.next.winner !== 0) {
          window.setTimeout(() => finishOrReplayDraw(botRes.next.winner), 700);
        }
      }
    }, 600);
  };

  const onRpsChoice = (choice: 'rock' | 'paper' | 'scissors') => {
    if (rps.winner !== 0 || rps.p1Submitted) return;
    const mine = applyRPSMove(rps, 1, choice);
    if (!mine.ok) return;
    setRps(mine.next);
    botTimer.current = window.setTimeout(() => {
      const botRes = applyRPSMove(mine.next, 2, getRPSBotMove(mine.next, opponent.difficulty));
      if (botRes.ok) {
        setRps(botRes.next);
        if (botRes.next.winner !== 0) {
          window.setTimeout(() => finishRound(botRes.next.winner === 1), 900);
        }
      }
    }, 650);
  };

  const botName = (id: string) => {
    const b = WEEKLY_BOTS.find((x) => x.id === id);
    return b ? (isMy ? b.nameMy : b.nameEn) : id;
  };

  return (
    <section className="s3-weekly aaa-frame" aria-label={isMy ? 'အပတ်စဉ် ပြိုင်ပွဲ' : 'Weekly tournament'}>
      <header className="s3-weekly-head">
        <span className="s3-weekly-icon" aria-hidden="true"><Trophy className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="aaa-gold-text s3-weekly-title">
            {isMy ? 'အပတ်စဉ် ပြိုင်ပွဲ' : 'Weekly Tournament'}
          </h2>
          <p className="s3-sub">
            {isMy
              ? 'Bot ပြိုင်ဘက်များနှင့် ရှုံးထွက်ပြိုင်ပွဲ — လူအစစ်များ မဟုတ်ပါ။ အပတ်တိုင်း တစ်ကြိမ် ကစားနိုင်ပြီး မှတ်များ အပတ်စဉ်ဇယားတွင် ဝင်ပါမည်။'
              : 'Knockout bracket against bot opponents — not real players. One run per week; points feed the weekly leaderboard.'}
          </p>
        </div>
        <span className="aaa-chip">{yangonWeekId()}</span>
      </header>

      {/* Bracket */}
      <div className="s3-bracket" role="list" aria-label={isMy ? 'ပြိုင်ပွဲ ဇယား' : 'Bracket'}>
        {ROUND_NAMES.map((r, i) => {
          const state = !progress
            ? 'todo'
            : progress.roundsWon > i
              ? 'won'
              : progress.finished && progress.roundsWon === i
                ? 'lost'
                : progress.roundsWon === i
                  ? 'next'
                  : 'todo';
          const opp = progress ? weeklyOpponent(progress, i) : null;
          return (
            <div key={r.en} role="listitem" className={`s3-bracket-round is-${state}`}>
              <span className="s3-bracket-name">{isMy ? r.my : r.en}</span>
              <span className="s3-bracket-vs">
                {isMy ? 'သင်' : 'You'} vs{' '}
                {opp ? (
                  <><Bot className="inline h-4 w-4" /> {isMy ? opp.nameMy : opp.nameEn}</>
                ) : 'Bot'}
              </span>
              <span className="s3-bracket-pts">+{WEEKLY_ROUND_POINTS[i]} {isMy ? 'မှတ်' : 'pts'}</span>
              <span className="s3-bracket-state">
                {state === 'won' ? (isMy ? 'နိုင်ပြီး' : 'Won')
                  : state === 'lost' ? (isMy ? 'ရှုံးပြီး' : 'Lost')
                    : state === 'next' ? (isMy ? 'နောက်ပွဲ' : 'Up next')
                      : ''}
              </span>
            </div>
          );
        })}
      </div>
      {progress && progress.simWinners.length > 0 && (
        <p className="s3-sim-note">
          {isMy ? 'အခြား Bot ပွဲများ အနိုင်ရသူများ: ' : 'Other bot matches won by: '}
          {progress.simWinners.map(botName).join(' · ')}
        </p>
      )}
      {progress && (
        <p className="s3-weekly-points" aria-live="polite">
          {isMy ? 'ဤအပတ် ရမှတ်' : 'Points this week'}: <b>{progress.points}</b>
          {progress.finished && progress.roundsWon >= 3
            ? isMy ? ' — ချန်ပီယံ ဖြစ်ပါပြီ!' : ' — Champion!'
            : ''}
        </p>
      )}

      {!progress ? (
        <div className="s3-weekly-start">
          <div className="s3-game-row" role="radiogroup" aria-label={isMy ? 'ဂိမ်းရွေးပါ' : 'Choose game'}>
            {([
              { id: 'tictactoe' as RoomGame, my: 'X/O', en: 'Tic-Tac-Toe' },
              { id: 'connect4' as RoomGame, my: '၄ လုံးတန်း', en: '4 in a Row' },
              { id: 'rps' as RoomGame, my: 'ကျောက် စက္ကူ ကတ်ကြေး', en: 'RPS' },
            ]).map((g) => (
              <button key={g.id} type="button" role="radio" aria-checked={game === g.id}
                onClick={() => setGame(g.id)}
                className={`s3-game-btn ${game === g.id ? 'is-active' : ''}`}>
                <span>{isMy ? g.my : g.en}</span>
              </button>
            ))}
          </div>
          <button type="button" className="aaa-btn-gold s3-big-btn" onClick={startRun}>
            {isMy ? 'ဤအပတ် ပြိုင်ပွဲ စတင်မည်' : "Start this week's run"}
          </button>
        </div>
      ) : playing ? (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="s3-weekly-play">
          <p className="s3-status">
            {isMy ? ROUND_NAMES[round].my : ROUND_NAMES[round].en} —{' '}
            <Bot className="inline h-4 w-4" /> {isMy ? opponent.nameMy : opponent.nameEn}
          </p>
          {activeGame === 'tictactoe' && (
            <TTTBoardMini lang={lang} state={ttt} myNum={1}
              interactive={ttt.winner === 0 && ttt.turn === 1} onCell={onTttCell} />
          )}
          {activeGame === 'connect4' && (
            <C4BoardMini lang={lang} state={c4} myNum={1}
              interactive={c4.winner === 0 && c4.turn === 1} onColumn={onC4Column} />
          )}
          {activeGame === 'rps' && (
            <RPSPickerMini lang={lang} state={rps} myNum={1}
              interactive={rps.winner === 0} onChoice={onRpsChoice} />
          )}
        </motion.div>
      ) : !progress.finished ? (
        <button type="button" className="aaa-btn-gold s3-big-btn" onClick={startRound}>
          {isMy
            ? `${ROUND_NAMES[round].my} ကစားမည် — ${opponent.nameMy} နှင့်`
            : `Play ${ROUND_NAMES[round].en} vs ${opponent.nameEn}`}
        </button>
      ) : (
        <p className="s3-sub">
          {isMy
            ? 'နောက်အပတ် တနင်္လာနေ့တွင် ပြိုင်ပွဲအသစ် စတင်ပါမည်။'
            : 'A new tournament starts next Monday.'}
        </p>
      )}
    </section>
  );
};
