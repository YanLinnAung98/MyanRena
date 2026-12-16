import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Bot, Clock, MousePointerClick, Play, RotateCcw, Trophy, Users, User } from 'lucide-react';
import type { Language } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';
import { recordMission } from '../../utils/daily.ts';
import { MatchPaintingBg, MotionCharacter, type CharacterId, type MotionState } from '../CharacterSprites.tsx';
import {
  MEMORY_FACES, MEMORY_LEVELS, PROVERB_QUESTION_SECONDS,
  BOT_PROVERB_SKILL, botMemoryPick, buildMemoryDeck, buildProverbSet,
  isMemoryComplete, memoryXp, proverbPoints, proverbXp,
  type MemoryCard, type ProverbQuestion, type Stage2Difficulty, type Stage2Mode,
} from '../../games/stage2Logic.ts';

export type Stage2GameId = 'memory' | 'proverb';

interface Stage2Props {
  lang: Language;
  game: Stage2GameId;
  playerName: string;
  onBack: () => void;
  onAwardXp: (xp: number, won: boolean) => void;
}

const DIFFS: Array<{ id: Stage2Difficulty; my: string; en: string }> = [
  { id: 'easy', my: 'လွယ်', en: 'Easy' },
  { id: 'medium', my: 'အလယ်', en: 'Medium' },
  { id: 'hard', my: 'ခက်', en: 'Hard' },
];

function press() {
  soundEngine.playClick?.();
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12);
}

const FaceIcon: React.FC<{ faceId: string }> = ({ faceId }) => {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const paths: Record<string, React.ReactNode> = {
    pagoda: <><path d="M50 8 L56 26 L64 44 L70 62 L76 84 L24 84 L30 62 L36 44 L44 26 Z" fill="currentColor" stroke="none" opacity=".9" /><circle cx="50" cy="6" r="4" fill="currentColor" stroke="none" /></>,
    lantern: <><path d="M50 6 V18" {...common} /><ellipse cx="50" cy="52" rx="26" ry="34" fill="currentColor" opacity=".85" stroke="none" /><path d="M34 30 Q50 40 66 30 M32 52 H68 M34 74 Q50 64 66 74" {...common} stroke="#3a2408" strokeWidth={3.5} /><path d="M50 86 V96" {...common} /></>,
    owl: <><ellipse cx="50" cy="56" rx="30" ry="36" fill="currentColor" opacity=".9" stroke="none" /><circle cx="38" cy="46" r="10" fill="#fff7e0" stroke="none" /><circle cx="62" cy="46" r="10" fill="#fff7e0" stroke="none" /><circle cx="38" cy="46" r="4.5" fill="#241503" stroke="none" /><circle cx="62" cy="46" r="4.5" fill="#241503" stroke="none" /><path d="M44 60 L56 60 L50 70 Z" fill="#f59e0b" stroke="none" /></>,
    longyi: <><path d="M32 14 H68 L74 88 H26 Z" fill="currentColor" opacity=".88" stroke="none" /><path d="M30 34 H70 M28 54 H72 M27 74 H73" {...common} stroke="#fff7e0" strokeWidth={4} /></>,
    thanaka: <><circle cx="50" cy="50" r="34" fill="currentColor" opacity=".9" stroke="none" /><circle cx="38" cy="44" r="9" fill="#fff7e0" opacity=".85" stroke="none" /><circle cx="62" cy="44" r="9" fill="#fff7e0" opacity=".85" stroke="none" /><path d="M38 68 Q50 76 62 68" {...common} stroke="#7c4a16" /></>,
    boat: <><path d="M14 66 H86 L74 86 H28 Z" fill="currentColor" opacity=".9" stroke="none" /><path d="M50 66 V22 M50 24 L72 58 H50" {...common} /><path d="M50 30 L32 58 H50" {...common} /></>,
    harp: <><path d="M30 90 Q22 40 58 14 Q84 30 70 58 Q60 78 84 84" {...common} strokeWidth={7} /><path d="M38 82 L64 30 M46 84 L70 40 M56 86 L74 52" {...common} strokeWidth={3} /></>,
    umbrella: <><path d="M12 52 Q50 8 88 52 Q74 42 62 52 Q50 42 38 52 Q26 42 12 52 Z" fill="currentColor" opacity=".9" stroke="none" /><path d="M50 34 V82 Q50 92 40 90" {...common} /></>,
    tea: <><path d="M24 42 H72 L66 82 H30 Z" fill="currentColor" opacity=".88" stroke="none" /><path d="M72 50 Q88 52 84 64 Q80 74 68 72" {...common} /><path d="M38 30 Q34 22 38 14 M54 30 Q50 22 54 14" {...common} /></>,
    ruby: <><path d="M28 24 H72 L86 44 L50 88 L14 44 Z" fill="currentColor" opacity=".9" stroke="none" /><path d="M14 44 H86 M28 24 L38 44 L50 88 L62 44 L72 24" {...common} stroke="#fff7e0" strokeWidth={3} /></>,
    elephant: <><ellipse cx="48" cy="56" rx="32" ry="26" fill="currentColor" opacity=".9" stroke="none" /><circle cx="76" cy="44" r="16" fill="currentColor" stroke="none" /><path d="M88 52 Q94 72 84 84" {...common} strokeWidth={8} /><circle cx="78" cy="42" r="3" fill="#241503" stroke="none" /><path d="M32 78 V90 M62 78 V90" {...common} strokeWidth={8} /></>,
    lotus: <><path d="M50 22 Q64 44 50 66 Q36 44 50 22 Z" fill="currentColor" opacity=".95" stroke="none" /><path d="M20 44 Q42 48 48 70 Q26 70 20 44 Z M80 44 Q58 48 52 70 Q74 70 80 44 Z" fill="currentColor" opacity=".7" stroke="none" /><path d="M16 78 Q50 92 84 78" {...common} /></>,
  };
  return (
    <svg viewBox="0 0 100 100" className="s2-face-icon" aria-hidden="true">
      {paths[faceId] || paths.pagoda}
    </svg>
  );
};

const SetupShell: React.FC<{
  lang: Language; titleMy: string; titleEn: string; descMy: string; descEn: string;
  character: CharacterId; charMotion: MotionState; mode: Stage2Mode; setMode: (m: Stage2Mode) => void;
  difficulty: Stage2Difficulty; setDifficulty: (d: Stage2Difficulty) => void;
  onBack: () => void; onStart: () => void;
}> = ({ lang, titleMy, titleEn, descMy, descEn, character, charMotion, mode, setMode, difficulty, setDifficulty, onBack, onStart }) => {
  const isMy = lang === 'my';
  const modes: Array<{ id: Stage2Mode; my: string; en: string; icon: React.ReactNode }> = [
    { id: 'solo', my: 'တစ်ဦးတည်း', en: 'Solo', icon: <User className="h-5 w-5" /> },
    { id: 'bot', my: 'Bot နှင့်', en: 'Vs Bot', icon: <Bot className="h-5 w-5" /> },
    { id: '2p', my: '၂ ဦး (ဖုန်းတစ်လုံး)', en: '2 Players', icon: <Users className="h-5 w-5" /> },
  ];
  return (
    <section className="s2-screen">
      <MatchPaintingBg variant="square" />
      <div className="s2-inner">
        <header className="s2-head">
          <button type="button" className="s2-back" onClick={() => { press(); onBack(); }}
            aria-label={isMy ? 'နောက်သို့' : 'Back'}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="aaa-gold-text s2-title">{isMy ? titleMy : titleEn}</h1>
          <span className="s2-head-spacer" />
        </header>
        <div className="s2-setup">
          <MotionCharacter character={character} motion={charMotion} className="s2-setup-char" />
          <p className="s2-desc">{isMy ? descMy : descEn}</p>
          <div className="s2-choice-row" role="group" aria-label={isMy ? 'ကစားပုံ' : 'Mode'}>
            {modes.map((m) => (
              <button key={m.id} type="button" onClick={() => { press(); setMode(m.id); }}
                className={`s2-choice ${mode === m.id ? 'is-active' : ''}`} aria-pressed={mode === m.id}>
                {m.icon}<span>{isMy ? m.my : m.en}</span>
              </button>
            ))}
          </div>
          <div className="s2-choice-row" role="group" aria-label={isMy ? 'အခက်အခဲ' : 'Difficulty'}>
            {DIFFS.map((d) => (
              <button key={d.id} type="button" onClick={() => { press(); setDifficulty(d.id); }}
                className={`s2-choice ${difficulty === d.id ? 'is-active' : ''}`} aria-pressed={difficulty === d.id}>
                <span>{isMy ? d.my : d.en}</span>
              </button>
            ))}
          </div>
          <button type="button" className="aaa-btn-gold s2-start" onClick={() => { press(); onStart(); }}>
            <Play className="h-6 w-6 fill-current" /> {isMy ? 'စတင်ကစားမည်' : 'START GAME'}
          </button>
        </div>
      </div>
    </section>
  );
};

const Ceremony: React.FC<{
  lang: Language; headlineMy: string; headlineEn: string; detail: string; xp: number;
  character: CharacterId; charMotion: MotionState;
  onAgain: () => void; onBack: () => void;
}> = ({ lang, headlineMy, headlineEn, detail, xp, character, charMotion, onAgain, onBack }) => {
  const isMy = lang === 'my';
  return (
    <motion.div className="s2-ceremony" role="dialog" aria-modal="true"
      aria-label={isMy ? headlineMy : headlineEn}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div className="s2-ceremony-card aaa-frame"
        initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 20 }}>
        <div className="s2-sparkles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</div>
        <MotionCharacter character={character} motion={charMotion} className="s2-ceremony-char" />
        <Trophy className="s2-trophy" aria-hidden="true" />
        <h2 className="aaa-gold-text s2-ceremony-title">{isMy ? headlineMy : headlineEn}</h2>
        <p className="s2-ceremony-detail">{detail}</p>
        {xp > 0 && <p className="s2-ceremony-xp">+{xp} XP</p>}
        <div className="s2-ceremony-btns">
          <button type="button" className="aaa-btn-gold s2-btn" onClick={() => { press(); onAgain(); }}>
            <RotateCcw className="h-5 w-5" /> {isMy ? 'ထပ်ကစားမည်' : 'Play Again'}
          </button>
          <button type="button" className="aaa-btn-navy s2-btn" onClick={() => { press(); onBack(); }}>
            {isMy ? 'ဂိမ်းခန်းမ' : 'Game Hall'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* ================= Memory Match ================= */

const MemoryGame: React.FC<Stage2Props> = ({ lang, playerName, onBack, onAwardXp }) => {
  const isMy = lang === 'my';
  const [phase, setPhase] = React.useState<'setup' | 'playing' | 'done'>('setup');
  const [mode, setMode] = React.useState<Stage2Mode>('solo');
  const [difficulty, setDifficulty] = React.useState<Stage2Difficulty>('easy');
  const [cards, setCards] = React.useState<MemoryCard[]>([]);
  const [flipped, setFlipped] = React.useState<number[]>([]);
  const [turn, setTurn] = React.useState<1 | 2>(1);
  const [scores, setScores] = React.useState<[number, number]>([0, 0]);
  const [moves, setMoves] = React.useState(0);
  const [seconds, setSeconds] = React.useState(0);
  const [xpEarned, setXpEarned] = React.useState(0);
  const [charMotion, setCharMotion] = React.useState<'idle' | 'celebrate' | 'encourage'>('idle');
  const seenRef = React.useRef<Map<number, string>>(new Map());
  const lockRef = React.useRef(false);
  const awardedRef = React.useRef(false);
  const timersRef = React.useRef<number[]>([]);

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };
  React.useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);

  React.useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const start = () => {
    setCards(buildMemoryDeck(difficulty));
    setFlipped([]); setTurn(1); setScores([0, 0]); setMoves(0); setSeconds(0);
    setXpEarned(0); setCharMotion('idle');
    seenRef.current = new Map();
    lockRef.current = false;
    awardedRef.current = false;
    recordMission('play');
    recordMission('newgame');
    setPhase('playing');
  };

  const finish = React.useCallback((finalScores: [number, number], finalMoves: number, finalSeconds: number) => {
    if (awardedRef.current) return;
    awardedRef.current = true;
    const xp = memoryXp({
      mode, difficulty, moves: finalMoves, pairs: MEMORY_LEVELS[difficulty].pairs,
      seconds: finalSeconds, playerPairs: finalScores[0], rivalPairs: finalScores[1],
    });
    setXpEarned(xp);
    const won = mode === 'solo' || finalScores[0] > finalScores[1];
    if (won && mode !== '2p') recordMission('win');
    soundEngine.playWin();
    if (xp > 0) onAwardXp(xp, won);
    setPhase('done');
  }, [mode, difficulty, onAwardXp]);

  const flipCard = React.useCallback((idx: number, currentCards: MemoryCard[], currentFlipped: number[], currentTurn: 1 | 2, currentScores: [number, number], currentMoves: number) => {
    const card = currentCards[idx];
    if (!card || card.matched || currentFlipped.includes(idx)) return;
    seenRef.current.set(idx, card.faceId);
    soundEngine.playClick?.();
    const nextFlipped = [...currentFlipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length < 2) return;
    lockRef.current = true;
    const [a, b] = nextFlipped;
    const isMatch = currentCards[a].faceId === currentCards[b].faceId;
    const nextMoves = currentTurn === 1 ? currentMoves + 1 : currentMoves;
    if (currentTurn === 1) setMoves(nextMoves);
    later(() => {
      lockRef.current = false;
      setFlipped([]);
      if (isMatch) {
        soundEngine.playQuizCorrect();
        setCharMotion('celebrate');
        later(() => setCharMotion('idle'), 1400);
        const nextCards = currentCards.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        const nextScores: [number, number] = currentTurn === 1
          ? [currentScores[0] + 1, currentScores[1]]
          : [currentScores[0], currentScores[1] + 1];
        setCards(nextCards);
        setScores(nextScores);
        if (isMemoryComplete(nextCards)) {
          finish(nextScores, nextMoves, seconds);
          return;
        }
        // Match = same player goes again.
        if (mode === 'bot' && currentTurn === 2) {
          later(() => botTurn(nextCards, nextScores, nextMoves), 650);
        }
      } else {
        soundEngine.playQuizWrong();
        setCharMotion('encourage');
        later(() => setCharMotion('idle'), 1700);
        if (mode === 'solo') return;
        const nextTurn: 1 | 2 = currentTurn === 1 ? 2 : 1;
        setTurn(nextTurn);
        if (mode === 'bot' && nextTurn === 2) {
          later(() => botTurn(currentCards, currentScores, nextMoves), 650);
        }
      }
    }, isMatch ? 520 : 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, finish, seconds]);

  const botTurn = (currentCards: MemoryCard[], currentScores: [number, number], currentMoves: number) => {
    const first = botMemoryPick(currentCards, seenRef.current, null, difficulty);
    if (first < 0) return;
    seenRef.current.set(first, currentCards[first].faceId);
    setFlipped([first]);
    soundEngine.playClick?.();
    later(() => {
      const second = botMemoryPick(currentCards, seenRef.current, first, difficulty);
      if (second < 0) { setFlipped([]); setTurn(1); return; }
      flipCard(second, currentCards, [first], 2, currentScores, currentMoves);
    }, 750);
  };

  const onCardTap = (idx: number) => {
    if (phase !== 'playing' || lockRef.current) return;
    if (mode === 'bot' && turn === 2) return;
    if (flipped.length >= 2) return;
    flipCard(idx, cards, flipped, turn, scores, moves);
  };

  if (phase === 'setup') {
    return (
      <SetupShell lang={lang} character="memory-girl" charMotion="memory-peek"
        titleMy="မှတ်ဉာဏ် ကတ်တွဲ" titleEn="Memory Match"
        descMy="မြန်မာ့ပုံရိပ်ကတ်များကို လှန်၍ အတွဲတူအောင် ရှာပါ။ အတွဲရလျှင် ထပ်လှန်ခွင့်ရသည်။"
        descEn="Flip the Myanmar picture cards and find every matching pair. A match earns another turn."
        mode={mode} setMode={setMode} difficulty={difficulty} setDifficulty={setDifficulty}
        onBack={onBack} onStart={start} />
    );
  }

  const cols = MEMORY_LEVELS[difficulty].cols;
  const p2Name = mode === 'bot' ? (isMy ? 'Bot' : 'Bot') : (isMy ? 'ကစားသမား ၂' : 'Player 2');
  const winnerText = mode === 'solo'
    ? { my: 'အောင်မြင်ပါပြီ!', en: 'You did it!' }
    : scores[0] === scores[1]
      ? { my: 'သရေကျပါပြီ!', en: 'It’s a draw!' }
      : scores[0] > scores[1]
        ? { my: mode === '2p' ? 'ကစားသမား ၁ အနိုင်ရ!' : 'အနိုင်ရပါပြီ!', en: mode === '2p' ? 'Player 1 wins!' : 'Victory!' }
        : { my: mode === '2p' ? 'ကစားသမား ၂ အနိုင်ရ!' : 'Bot အနိုင်ရသွားသည်', en: mode === '2p' ? 'Player 2 wins!' : 'Bot wins this time' };

  return (
    <section className="s2-screen">
      <MatchPaintingBg variant="hut" />
      <div className="s2-inner">
        <header className="s2-head">
          <button type="button" className="s2-back" onClick={() => { press(); onBack(); }}
            aria-label={isMy ? 'နောက်သို့' : 'Back'}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="aaa-gold-text s2-title">{isMy ? 'မှတ်ဉာဏ် ကတ်တွဲ' : 'Memory Match'}</h1>
          <span className="s2-head-spacer" />
        </header>

        <div className="s2-scorebar">
          {mode === 'solo' ? (
            <>
              <span className="s2-score-chip"><MousePointerClick className="h-4 w-4" /> {moves} {isMy ? 'ကြိမ်' : 'moves'}</span>
              <span className="s2-score-chip"><Clock className="h-4 w-4" /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
              <span className="s2-score-chip">{scores[0]}/{MEMORY_LEVELS[difficulty].pairs} {isMy ? 'တွဲ' : 'pairs'}</span>
            </>
          ) : (
            <>
              <span className={`s2-score-chip ${turn === 1 ? 'is-turn' : ''}`}>{playerName}: {scores[0]}</span>
              <span className="s2-vs">VS</span>
              <span className={`s2-score-chip ${turn === 2 ? 'is-turn' : ''}`}>{p2Name}: {scores[1]}</span>
              <span className="s2-score-chip"><Clock className="h-4 w-4" /> {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
            </>
          )}
        </div>
        {mode !== 'solo' && phase === 'playing' && (
          <p className="s2-turn-note" role="status">
            {mode === 'bot' && turn === 2
              ? (isMy ? 'Bot လှန်နေသည်…' : 'Bot is flipping…')
              : turn === 1
                ? (isMy ? 'သင့်အလှည့် — ကတ် ၂ ခု လှန်ပါ' : 'Your turn — flip two cards')
                : (isMy ? 'ကစားသမား ၂ အလှည့်' : 'Player 2’s turn')}
          </p>
        )}

        <div className="s2-presence" aria-live="polite">
          <MotionCharacter character="memory-girl"
            motion={phase === 'done' || charMotion === 'celebrate' ? 'memory-celebrate'
              : charMotion === 'encourage' ? 'memory-encourage'
              : flipped.length === 1 ? 'memory-peek' : 'memory-idle'}
            label={isMy ? 'မီးမီး' : 'Mee Mee'} className="s2-presence-char" />
          <p className="s2-presence-bubble">
            {charMotion === 'celebrate' ? (isMy ? 'အတွဲတွေ့ပြီ! တော်လိုက်တာ!' : 'Pair found! Well done!')
              : charMotion === 'encourage' ? (isMy ? 'မတူဘူး… ဆက်ကြိုးစားပါ!' : 'Not a pair… keep going!')
              : flipped.length === 1 ? (isMy ? 'တူတာကို ရှာကြည့်ပါ…' : 'Now find its match…')
              : (isMy ? 'ကတ်တစ်ခု လှန်ကြည့်ပါ!' : 'Flip a card to start!')}
          </p>
        </div>

        <div className="s2-memory-grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, '--rows': Math.ceil(cards.length / cols) } as React.CSSProperties}>
          {cards.map((card, idx) => {
            const face = MEMORY_FACES.find((f) => f.id === card.faceId);
            const faceUp = card.matched || flipped.includes(idx);
            return (
              <button key={card.key} type="button"
                className={`s2-card ${faceUp ? 'is-up' : ''} ${card.matched ? 'is-matched' : ''}`}
                onClick={() => onCardTap(idx)}
                disabled={card.matched || faceUp}
                aria-label={faceUp
                  ? (isMy ? face?.nameMy : face?.nameEn)
                  : (isMy ? `ကတ် ${idx + 1}` : `Card ${idx + 1}`)}
                data-face={card.faceId}>
                <span className="s2-card-inner">
                  <span className="s2-card-back" aria-hidden="true">
                    <span className="s2-card-back-mark">✦</span>
                  </span>
                  <span className="s2-card-front" style={{ color: `hsl(${face?.hue ?? 42} 85% 68%)` }} aria-hidden="true">
                    <FaceIcon faceId={card.faceId} />
                    <span className="s2-card-name">{isMy ? face?.nameMy : face?.nameEn}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {phase === 'done' && (
        <Ceremony lang={lang} character="memory-girl" charMotion="memory-celebrate" headlineMy={winnerText.my} headlineEn={winnerText.en}
          detail={mode === 'solo'
            ? (isMy ? `${moves} ကြိမ် · ${seconds} စက္ကန့်ဖြင့် အတွဲအားလုံး ရှာတွေ့ပါပြီ` : `All pairs found in ${moves} moves · ${seconds}s`)
            : `${playerName} ${scores[0]} — ${scores[1]} ${p2Name}`}
          xp={xpEarned} onAgain={start} onBack={onBack} />
      )}
    </section>
  );
};

/* ================= Proverb Quiz ================= */

const ProverbGame: React.FC<Stage2Props> = ({ lang, playerName, onBack, onAwardXp }) => {
  const isMy = lang === 'my';
  const [phase, setPhase] = React.useState<'setup' | 'playing' | 'done'>('setup');
  const [mode, setMode] = React.useState<Stage2Mode>('solo');
  const [difficulty, setDifficulty] = React.useState<Stage2Difficulty>('medium');
  const [questions, setQuestions] = React.useState<ProverbQuestion[]>([]);
  const [qIdx, setQIdx] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = React.useState(PROVERB_QUESTION_SECONDS);
  const [scores, setScores] = React.useState<[number, number]>([0, 0]);
  const [correctCount, setCorrectCount] = React.useState<[number, number]>([0, 0]);
  const [streak, setStreak] = React.useState(0);
  const [xpEarned, setXpEarned] = React.useState(0);
  const [botNote, setBotNote] = React.useState<string | null>(null);
  const awardedRef = React.useRef(false);
  const timersRef = React.useRef<number[]>([]);
  const stateRef = React.useRef({ picked: null as number | null, qIdx: 0 });
  stateRef.current = { picked, qIdx };

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };
  React.useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);

  const start = () => {
    setQuestions(buildProverbSet(10));
    setQIdx(0); setPicked(null); setSecondsLeft(PROVERB_QUESTION_SECONDS);
    setScores([0, 0]); setCorrectCount([0, 0]); setStreak(0); setXpEarned(0);
    setBotNote(null);
    awardedRef.current = false;
    recordMission('play');
    recordMission('newgame');
    setPhase('playing');
  };

  const current = questions[qIdx];
  const activePlayer: 1 | 2 = mode === '2p' ? (qIdx % 2 === 0 ? 1 : 2) : 1;

  const finish = React.useCallback((finalScores: [number, number], finalCorrect: [number, number], total: number) => {
    if (awardedRef.current) return;
    awardedRef.current = true;
    const xp = proverbXp({
      mode, correct: finalCorrect[0], total,
      playerScore: finalScores[0], rivalScore: finalScores[1],
    });
    setXpEarned(xp);
    const won = mode === 'solo'
      ? finalCorrect[0] >= Math.ceil(total * 0.6)
      : finalScores[0] > finalScores[1];
    if (won && mode !== '2p') recordMission('win');
    if (won) soundEngine.playWin(); else soundEngine.playLose();
    if (xp > 0) onAwardXp(xp, won);
    setPhase('done');
  }, [mode, onAwardXp]);

  const answer = React.useCallback((choice: number) => {
    if (stateRef.current.picked !== null || !current) return;
    const correct = choice === current.answerIndex;
    setPicked(choice);
    if (correct) { soundEngine.playQuizCorrect(); recordMission('quiz'); }
    else soundEngine.playQuizWrong();

    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    const pts = proverbPoints(correct, secondsLeft, streak);
    const nextScores: [number, number] = [...scores] as [number, number];
    const nextCorrect: [number, number] = [...correctCount] as [number, number];
    nextScores[activePlayer - 1] += pts;
    if (correct) nextCorrect[activePlayer - 1] += 1;

    if (mode === 'bot') {
      const botCorrect = Math.random() < BOT_PROVERB_SKILL[difficulty];
      const botPts = proverbPoints(botCorrect, 6 + Math.random() * 12, 0);
      nextScores[1] += botPts;
      if (botCorrect) nextCorrect[1] += 1;
      setBotNote(botCorrect
        ? (isMy ? `Bot မှန်သည် +${botPts}` : `Bot correct +${botPts}`)
        : (isMy ? 'Bot မှားသည်' : 'Bot missed it'));
    }
    setScores(nextScores);
    setCorrectCount(nextCorrect);

    later(() => {
      setBotNote(null);
      if (qIdx + 1 >= questions.length) {
        finish(nextScores, nextCorrect, questions.length);
      } else {
        setQIdx(qIdx + 1);
        setPicked(null);
        setSecondsLeft(PROVERB_QUESTION_SECONDS);
      }
    }, 2600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, streak, secondsLeft, scores, correctCount, activePlayer, mode, difficulty, qIdx, questions.length, finish, isMy]);

  React.useEffect(() => {
    if (phase !== 'playing' || picked !== null) return;
    if (secondsLeft <= 0) { answer(-1); return; }
    const id = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, picked, secondsLeft, answer]);

  if (phase === 'setup') {
    return (
      <SetupShell lang={lang} character="owl" charMotion="owl-idle"
        titleMy="မြန်မာ့ စကားပုံ" titleEn="Myanmar Proverbs"
        descMy="ပညာရှိ ဇီးကွက်က စကားပုံ ၁၀ ခု မေးမည်။ အဓိပ္ပာယ်မှန်ကို ရွေးပြီး ရှင်းလင်းချက်ကို ဖတ်ပါ။"
        descEn="The Wise Owl asks 10 proverbs. Choose the true meaning and read the explanation."
        mode={mode} setMode={setMode} difficulty={difficulty} setDifficulty={setDifficulty}
        onBack={onBack} onStart={start} />
    );
  }

  if (!current) return null;
  const p2Name = mode === 'bot' ? 'Bot' : (isMy ? 'ကစားသမား ၂' : 'Player 2');
  const winnerText = mode === 'solo'
    ? (correctCount[0] >= 6 ? { my: 'ပညာရှိ ဖြစ်ပါပြီ!', en: 'True proverb master!' } : { my: 'ကောင်းမွန်တဲ့ ကြိုးစားမှုပါ!', en: 'Well played!' })
    : scores[0] === scores[1]
      ? { my: 'သရေကျပါပြီ!', en: 'It’s a draw!' }
      : scores[0] > scores[1]
        ? { my: mode === '2p' ? 'ကစားသမား ၁ အနိုင်ရ!' : 'အနိုင်ရပါပြီ!', en: mode === '2p' ? 'Player 1 wins!' : 'Victory!' }
        : { my: mode === '2p' ? 'ကစားသမား ၂ အနိုင်ရ!' : 'Bot အနိုင်ရသွားသည်', en: mode === '2p' ? 'Player 2 wins!' : 'Bot wins this time' };

  return (
    <section className="s2-screen">
      <MatchPaintingBg variant="square" />
      <div className="s2-inner">
        <header className="s2-head">
          <button type="button" className="s2-back" onClick={() => { press(); onBack(); }}
            aria-label={isMy ? 'နောက်သို့' : 'Back'}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="aaa-gold-text s2-title">{isMy ? 'မြန်မာ့ စကားပုံ' : 'Myanmar Proverbs'}</h1>
          <span className="s2-head-spacer" />
        </header>

        <div className="s2-scorebar">
          <span className={`s2-score-chip ${activePlayer === 1 ? 'is-turn' : ''}`}>{playerName}: {scores[0]}</span>
          <span className="s2-score-chip">{qIdx + 1}/{questions.length}</span>
          <span className={`s2-timer ${secondsLeft <= 5 && picked === null ? 'is-urgent' : ''}`}
            role="timer" aria-label={isMy ? `ကျန်ချိန် ${secondsLeft} စက္ကန့်` : `${secondsLeft} seconds left`}>
            <Clock className="h-4 w-4" /> {picked === null ? secondsLeft : '—'}
          </span>
          {mode !== 'solo' && (
            <span className={`s2-score-chip ${activePlayer === 2 ? 'is-turn' : ''}`}>{p2Name}: {scores[1]}</span>
          )}
        </div>
        {mode === '2p' && phase === 'playing' && (
          <p className="s2-turn-note" role="status">
            {activePlayer === 1
              ? (isMy ? 'ကစားသမား ၁ အလှည့်' : 'Player 1’s turn')
              : (isMy ? 'ကစားသမား ၂ အလှည့်' : 'Player 2’s turn')}
          </p>
        )}

        <div className="s2-proverb-stage">
          <MotionCharacter character="owl"
            motion={picked !== null ? (picked === current.answerIndex ? 'owl-correct' : 'owl-wrong')
              : secondsLeft <= 5 ? 'owl-thinking' : 'owl-idle'}
            label={isMy ? 'ပညာရှိ ဇီးကွက်' : 'Wise Owl'} className="s2-owl-wrap" />
          <div className="s2-proverb-card aaa-frame">
            <p className="s2-proverb-label">{isMy ? 'စကားပုံ၏ အဓိပ္ပာယ်မှန်မှာ…' : 'This proverb means…'}</p>
            <p className="s2-proverb-text">“{isMy ? current.item.proverbMy : current.item.proverbEn}”</p>
            {isMy && <p className="s2-proverb-sub">{current.item.proverbEn}</p>}
          </div>
        </div>

        <div className="s2-options">
          {(isMy ? current.optionsMy : current.optionsEn).map((opt, i) => {
            const isAnswer = i === current.answerIndex;
            const isPicked = picked === i;
            const cls = picked === null ? '' : isAnswer ? 'is-correct' : isPicked ? 'is-wrong' : 'is-dim';
            return (
              <button key={i} type="button" className={`s2-option ${cls}`}
                disabled={picked !== null} onClick={() => answer(i)}>
                <span className="s2-option-letter">{'ABCD'[i]}</span>
                <span className="s2-option-text">{opt}</span>
              </button>
            );
          })}
        </div>

        {picked !== null && (
          <motion.div className="s2-explain" role="status"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <strong>
              {picked === current.answerIndex
                ? (isMy ? 'မှန်ပါပြီ!' : 'Correct!')
                : picked === -1
                  ? (isMy ? 'အချိန်ကုန်သွားပါပြီ' : 'Time’s up')
                  : (isMy ? 'မမှန်ပါ' : 'Not quite')}
              {botNote ? ` · ${botNote}` : ''}
            </strong>
            <span>{isMy ? current.item.explanationMy : current.item.explanationEn}</span>
          </motion.div>
        )}
      </div>

      {phase === 'done' && (
        <Ceremony lang={lang} character="owl" charMotion={correctCount[0] >= Math.ceil(questions.length / 2) ? 'owl-correct' : 'owl-idle'} headlineMy={winnerText.my} headlineEn={winnerText.en}
          detail={mode === 'solo'
            ? (isMy ? `${questions.length} ခုတွင် ${correctCount[0]} ခု မှန် · ${scores[0]} မှတ်` : `${correctCount[0]}/${questions.length} correct · ${scores[0]} pts`)
            : `${playerName} ${scores[0]} — ${scores[1]} ${p2Name}`}
          xp={xpEarned} onAgain={start} onBack={onBack} />
      )}
    </section>
  );
};

export const Stage2GameView: React.FC<Stage2Props> = (props) =>
  props.game === 'memory' ? <MemoryGame {...props} /> : <ProverbGame {...props} />;
