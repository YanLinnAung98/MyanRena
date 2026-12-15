/* Stage 3 — compact presentational boards shared by online rooms and the
   weekly bot tournament. Pure rendering + tap callbacks; rules stay in
   the engine / roomLogic. */
import React from 'react';
import { Hand, Scissors, Square } from 'lucide-react';
import type { Connect4State, Language, RPSChoice, RPSState, TTTState } from '../types.ts';

export const TTTBoardMini: React.FC<{
  lang: Language;
  state: TTTState;
  myNum: 1 | 2;
  interactive: boolean;
  onCell: (index: number) => void;
}> = ({ lang, state, myNum, interactive, onCell }) => (
  <div className="s3-ttt" role="grid" aria-label={lang === 'my' ? 'X/O အကွက်ချ ဘုတ်' : 'Tic-Tac-Toe board'}>
    {state.board.map((cell, i) => {
      const win = state.winLine?.includes(i);
      return (
        <button
          key={i}
          type="button"
          disabled={!interactive || cell !== 0}
          onClick={() => onCell(i)}
          aria-label={`${lang === 'my' ? 'အကွက်' : 'Cell'} ${i + 1}${cell ? ` — ${cell === 1 ? 'X' : 'O'}` : ''}`}
          className={`s3-ttt-cell ${cell === myNum ? 'is-mine' : cell ? 'is-opp' : ''} ${win ? 'is-win' : ''} ${state.lastMove === i ? 'is-last' : ''}`}
        >
          {cell === 1 ? '✕' : cell === 2 ? '○' : ''}
        </button>
      );
    })}
  </div>
);

export const C4BoardMini: React.FC<{
  lang: Language;
  state: Connect4State;
  myNum: 1 | 2;
  interactive: boolean;
  onColumn: (col: number) => void;
}> = ({ lang, state, myNum, interactive, onColumn }) => {
  const winSet = new Set((state.winLine || []).map(([r, c]) => `${r}-${c}`));
  return (
    <div className="s3-c4" role="grid" aria-label={lang === 'my' ? '၄ လုံးတန်း ဘုတ်' : '4 in a Row board'}>
      {state.board.map((row, r) =>
        row.map((cell, c) => (
          <button
            key={`${r}-${c}`}
            type="button"
            disabled={!interactive}
            onClick={() => onColumn(c)}
            aria-label={`${lang === 'my' ? 'ကော်လံ' : 'Column'} ${c + 1}`}
            className="s3-c4-cell"
          >
            <span
              className={`s3-c4-disc ${cell === myNum ? 'is-mine' : cell ? 'is-opp' : ''} ${
                winSet.has(`${r}-${c}`) ? 'is-win' : ''
              } ${state.lastMove?.row === r && state.lastMove?.col === c ? 'is-last' : ''}`}
            />
          </button>
        ))
      )}
    </div>
  );
};

const RPS_OPTIONS: { id: RPSChoice; my: string; en: string; icon: React.ReactNode }[] = [
  { id: 'rock', my: 'ကျောက်တုံး', en: 'Rock', icon: <Square className="h-7 w-7" /> },
  { id: 'paper', my: 'စက္ကူ', en: 'Paper', icon: <Hand className="h-7 w-7" /> },
  { id: 'scissors', my: 'ကတ်ကြေး', en: 'Scissors', icon: <Scissors className="h-7 w-7" /> },
];

export function rpsLabel(choice: RPSChoice | null | undefined, lang: Language): string {
  const o = RPS_OPTIONS.find((x) => x.id === choice);
  return o ? (lang === 'my' ? o.my : o.en) : '—';
}

export const RPSPickerMini: React.FC<{
  lang: Language;
  state: RPSState;
  myNum: 1 | 2;
  interactive: boolean;
  onChoice: (choice: RPSChoice) => void;
}> = ({ lang, state, myNum, interactive, onChoice }) => {
  const mine = myNum === 1 ? state.p1Choice : state.p2Choice;
  const submitted = myNum === 1 ? state.p1Submitted : state.p2Submitted;
  const oppSubmitted = myNum === 1 ? state.p2Submitted : state.p1Submitted;
  const myScore = myNum === 1 ? state.p1Score : state.p2Score;
  const oppScore = myNum === 1 ? state.p2Score : state.p1Score;
  return (
    <div className="s3-rps">
      <div className="s3-rps-score" aria-live="polite">
        <span>{lang === 'my' ? 'သင်' : 'You'} <b>{myScore}</b></span>
        <span className="s3-rps-round">
          {lang === 'my' ? `အကျော့ ${state.currentRound}` : `Round ${state.currentRound}`} ·{' '}
          {lang === 'my' ? '၃ ပွဲတွင် ၂ ပွဲနိုင်' : 'Best of 3'}
        </span>
        <span><b>{oppScore}</b> {lang === 'my' ? 'ပြိုင်ဘက်' : 'Rival'}</span>
      </div>
      {state.lastReveal && (
        <p className="s3-rps-reveal">
          {lang === 'my' ? 'ပြီးခဲ့သောအကျော့' : 'Last round'}:{' '}
          {rpsLabel(myNum === 1 ? state.lastReveal.p1Choice : state.lastReveal.p2Choice, lang)}
          {' vs '}
          {rpsLabel(myNum === 1 ? state.lastReveal.p2Choice : state.lastReveal.p1Choice, lang)}
          {' — '}
          {state.lastReveal.winner === 'draw'
            ? lang === 'my' ? 'သရေ' : 'Draw'
            : state.lastReveal.winner === myNum
              ? lang === 'my' ? 'သင် နိုင်သည်' : 'You won'
              : lang === 'my' ? 'ပြိုင်ဘက် နိုင်သည်' : 'Rival won'}
        </p>
      )}
      <div className="s3-rps-options">
        {RPS_OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            disabled={!interactive || submitted}
            onClick={() => onChoice(o.id)}
            aria-pressed={mine === o.id}
            className={`s3-rps-btn ${mine === o.id ? 'is-picked' : ''}`}
          >
            {o.icon}
            <span>{lang === 'my' ? o.my : o.en}</span>
          </button>
        ))}
      </div>
      <p className="s3-rps-status" aria-live="polite">
        {submitted && !oppSubmitted
          ? lang === 'my' ? 'ရွေးချယ်ပြီးပါပြီ — ပြိုင်ဘက်ကို စောင့်နေသည်…' : 'Chosen — waiting for your rival…'
          : oppSubmitted && !submitted
            ? lang === 'my' ? 'ပြိုင်ဘက် ရွေးချယ်ပြီးပါပြီ — သင် ရွေးပါ' : 'Rival has chosen — your pick'
            : lang === 'my' ? 'တစ်ပြိုင်နက် ရွေးချယ်ပါ' : 'Pick at the same time'}
      </p>
    </div>
  );
};
