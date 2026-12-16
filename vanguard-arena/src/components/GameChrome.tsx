/* Shared AAA game chrome: how-to-play overlay, pause menu, confirm dialog,
   achievement unlock toasts. All fit one screen (no page scroll). */
import React from 'react';
import { motion } from 'motion/react';
import {
  CircleHelp, Flag, Home, Play, RotateCcw, Volume2, VolumeX, X,
} from 'lucide-react';
import type { Language } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import {
  ACHIEVEMENTS, ACHIEVEMENT_EVENT, hasSeenHowTo, markHowToSeen,
  type ProgressGameId,
} from '../utils/playerProgress.ts';
import { MotionCharacter, type CharacterId, type MotionState } from './CharacterSprites.tsx';

export type HowToGameId = ProgressGameId;

const HOW_TO: Record<HowToGameId, {
  titleMy: string; titleEn: string; character: CharacterId; motion: MotionState;
  stepsMy: string[]; stepsEn: string[]; tipMy: string; tipEn: string;
}> = {
  connect4: {
    titleMy: '၄ လုံးတန်း', titleEn: '4 in a Row', character: 'phothar', motion: 'c4-idle',
    stepsMy: ['ကော်လံတစ်ခုကို နှိပ်၍ အပြားချပါ', 'အလျား၊ ဒေါင် သို့မဟုတ် ထောင့်ဖြတ် ၄ လုံးတန်းအောင် လုပ်ပါ', 'ပြိုင်ဘက် ၄ လုံးမတန်းမီ ပိတ်ဆို့ပါ', 'အချိန်မကုန်မီ အလှည့်ချပါ'],
    stepsEn: ['Tap a column to drop your disc', 'Line up 4 discs across, down or diagonally', 'Block your rival before they connect 4', 'Move before the turn timer runs out'],
    tipMy: 'အလယ်ကော်လံကို အရင်ယူထားရင် နိုင်ခြေများပါတယ်။',
    tipEn: 'Taking the centre column first opens the most lines.',
  },
  tictactoe: {
    titleMy: 'X / O အကွက်ချ', titleEn: 'Tic-Tac-Toe', character: 'maputu', motion: 'ttt-idle',
    stepsMy: ['အကွက်လွတ်တစ်ခုကို နှိပ်၍ သင်္ကေတချပါ', '၃ လုံးတန်းအောင် အရင်လုပ်ပါ', 'ပြိုင်ဘက် ၂ လုံးတန်းနေရင် ပိတ်ပါ', 'အကျော့အများစု နိုင်သူက ပွဲနိုင်ပါတယ်'],
    stepsEn: ['Tap an empty square to place your mark', 'Be first to line up 3 marks', 'Block your rival when they have 2 in a row', 'Win the most rounds to take the match'],
    tipMy: 'အလယ်ကွက်က အကောင်းဆုံး စတင်ကွက်ပါ။',
    tipEn: 'The centre square is the strongest opening.',
  },
  rps: {
    titleMy: 'ကျောက် စက္ကူ ကတ်ကြေး', titleEn: 'Rock Paper Scissors', character: 'rps-kids', motion: 'hall-idle-duel',
    stepsMy: ['ကျောက်၊ စက္ကူ၊ ကတ်ကြေး တစ်ခုရွေးပါ', 'ကျောက်က ကတ်ကြေးကို နိုင်၊ ကတ်ကြေးက စက္ကူကို နိုင်၊ စက္ကူက ကျောက်ကို နိုင်ပါတယ်', 'တူညီရင် သရေဖြစ်ပြီး ထပ်ကစားရပါတယ်', 'အကျော့အများစု နိုင်သူက ပွဲနိုင်ပါတယ်'],
    stepsEn: ['Pick rock, paper or scissors', 'Rock beats scissors, scissors beats paper, paper beats rock', 'Same pick is a draw — play the round again', 'Win the most rounds to take the match'],
    tipMy: 'ပြိုင်ဘက်ရဲ့ အကျင့်ကို သတိထားကြည့်ပါ။',
    tipEn: 'Watch for patterns in your rival’s picks.',
  },
  sakarhtar: {
    titleMy: 'ဇီးကွက် ဉာဏ်စမ်း', titleEn: 'Wise Owl Quiz', character: 'owl', motion: 'owl-idle',
    stepsMy: ['မေးခွန်းကို သေချာဖတ်ပါ', 'အဖြေ ၄ ခုထဲမှ အမှန်ကို ရွေးပါ', 'မြန်မြန်မှန်လေ အမှတ်များလေပါ', 'မေးခွန်း ၁၀ ခုအပြီး အမှတ်အများဆုံး နိုင်ပါတယ်'],
    stepsEn: ['Read the question carefully', 'Choose the correct answer from 4 options', 'Faster correct answers score more', 'Highest score after 10 questions wins'],
    tipMy: 'အဖြေပြီးတိုင်း ရှင်းလင်းချက်ကို ဖတ်ပါ — နောက်တစ်ခါ မမှားတော့ပါဘူး။',
    tipEn: 'Read each explanation — you will not miss it twice.',
  },
  memory: {
    titleMy: 'မှတ်ဉာဏ် ကတ်တွဲ', titleEn: 'Memory Match', character: 'memory-girl', motion: 'memory-peek',
    stepsMy: ['ကတ် ၂ ခုကို လှန်ပါ', 'ပုံတူရင် အတွဲရပြီး ထပ်လှန်ခွင့်ရပါတယ်', 'မတူရင် ကတ်တွေ ပြန်မှောက်သွားပါတယ်', 'အတွဲအားလုံး ရှာတွေ့အောင် လုပ်ပါ'],
    stepsEn: ['Flip any two cards', 'A matching pair stays open and earns another turn', 'Mismatched cards flip back — remember them', 'Find every pair to finish'],
    tipMy: 'ကတ်နေရာတွေကို ပုံစံတစ်ခုခုနဲ့ တွဲမှတ်ထားပါ။',
    tipEn: 'Link each card’s place to a little story to remember it.',
  },
};

export const HowToPlayOverlay: React.FC<{
  lang: Language; game: HowToGameId; open: boolean; onClose: () => void;
}> = ({ lang, game, open, onClose }) => {
  const isMy = lang === 'my';
  if (!open) return null;
  const info = HOW_TO[game];
  const steps = isMy ? info.stepsMy : info.stepsEn;
  return (
    <div className="mr-overlay" role="dialog" aria-modal="true"
      aria-label={isMy ? `ကစားနည်း — ${info.titleMy}` : `How to play — ${info.titleEn}`}>
      <motion.div className="mr-sheet aaa-frame" initial={{ scale: 0.92, y: 18 }} animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
        <div className="mr-sheet-head">
          <MotionCharacter character={info.character} motion={info.motion} className="mr-sheet-char" />
          <div className="min-w-0">
            <p className="mr-sheet-kicker">{isMy ? 'ကစားနည်း' : 'HOW TO PLAY'}</p>
            <h2 className="aaa-gold-text mr-sheet-title">{isMy ? info.titleMy : info.titleEn}</h2>
          </div>
          <button type="button" className="aaa-icon-btn shrink-0" onClick={onClose}
            aria-label={isMy ? 'ပိတ်မည်' : 'Close'}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <ol className="mr-steps">
          {steps.map((s, i) => (
            <li key={i}><span className="mr-step-num">{i + 1}</span><span>{s}</span></li>
          ))}
        </ol>
        <p className="mr-sheet-tip">💡 {isMy ? info.tipMy : info.tipEn}</p>
        <button type="button" className="aaa-btn-gold mr-sheet-cta" onClick={onClose}>
          <Play className="h-5 w-5 fill-current" /> {isMy ? 'နားလည်ပါပြီ' : 'Got it'}
        </button>
      </motion.div>
    </div>
  );
};

/** First-time auto-show + manual open state for one game. */
export function useHowTo(game: HowToGameId, autoShow = true) {
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    if (autoShow && !hasSeenHowTo(game)) {
      const t = window.setTimeout(() => setOpen(true), 350);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [game, autoShow]);
  const close = React.useCallback(() => {
    markHowToSeen(game);
    setOpen(false);
  }, [game]);
  return { howToOpen: open, openHowTo: () => setOpen(true), closeHowTo: close };
}

export const HelpButton: React.FC<{ lang: Language; onClick: () => void; className?: string }> = ({ lang, onClick, className = '' }) => (
  <button type="button" className={`aaa-icon-btn ${className}`} onClick={() => { soundEngine.playClick?.(); onClick(); }}
    aria-label={lang === 'my' ? 'ကစားနည်း ကြည့်မည်' : 'How to play'}>
    <CircleHelp className="h-5 w-5" />
  </button>
);

export const PauseMenu: React.FC<{
  lang: Language; open: boolean;
  onResume: () => void;
  onRestart?: () => void;
  onQuit: () => void;
  onHowTo?: () => void;
  noteMy?: string; noteEn?: string;
}> = ({ lang, open, onResume, onRestart, onQuit, onHowTo, noteMy, noteEn }) => {
  const isMy = lang === 'my';
  const [muted, setMuted] = React.useState(() => soundEngine.isMuted());
  React.useEffect(() => { if (open) setMuted(soundEngine.isMuted()); }, [open ]);
  if (!open) return null;
  return (
    <div className="mr-overlay" role="dialog" aria-modal="true" aria-label={isMy ? 'ခဏရပ်ထားသည်' : 'Paused'}>
      <motion.div className="mr-sheet aaa-frame mr-pause" initial={{ scale: 0.92, y: 18 }} animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
        <h2 className="aaa-gold-text mr-sheet-title text-center">{isMy ? '⏸ ခဏရပ်ထားသည်' : '⏸ Paused'}</h2>
        {(noteMy || noteEn) && <p className="mr-sheet-tip">{isMy ? noteMy : noteEn}</p>}
        <button type="button" className="aaa-btn-gold mr-sheet-cta" onClick={onResume}>
          <Play className="h-5 w-5 fill-current" /> {isMy ? 'ဆက်ကစားမည်' : 'Resume'}
        </button>
        {onRestart && (
          <button type="button" className="aaa-btn-navy mr-sheet-cta" onClick={onRestart}>
            <RotateCcw className="h-5 w-5" /> {isMy ? 'အစက ပြန်ကစားမည်' : 'Restart'}
          </button>
        )}
        {onHowTo && (
          <button type="button" className="aaa-btn-navy mr-sheet-cta" onClick={onHowTo}>
            <CircleHelp className="h-5 w-5" /> {isMy ? 'ကစားနည်း' : 'How to play'}
          </button>
        )}
        <button type="button" className="aaa-btn-navy mr-sheet-cta"
          onClick={() => { const next = !muted; soundEngine.setMuted(next); if (!next) soundEngine.unlockAudio(); setMuted(next); }}>
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          {muted ? (isMy ? 'အသံဖွင့်မည်' : 'Sound: Off') : (isMy ? 'အသံပိတ်မည်' : 'Sound: On')}
        </button>
        <button type="button" className="aaa-btn-danger mr-sheet-cta" onClick={onQuit}>
          <Home className="h-5 w-5" /> {isMy ? 'ဂိမ်းခန်းမသို့ ထွက်မည်' : 'Quit to Game Hall'}
        </button>
      </motion.div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  lang: Language; open: boolean;
  titleMy: string; titleEn: string; bodyMy: string; bodyEn: string;
  confirmMy: string; confirmEn: string;
  onConfirm: () => void; onCancel: () => void;
}> = ({ lang, open, titleMy, titleEn, bodyMy, bodyEn, confirmMy, confirmEn, onConfirm, onCancel }) => {
  const isMy = lang === 'my';
  if (!open) return null;
  return (
    <div className="mr-overlay" role="alertdialog" aria-modal="true" aria-label={isMy ? titleMy : titleEn}>
      <motion.div className="mr-sheet aaa-frame mr-pause" initial={{ scale: 0.92, y: 18 }} animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}>
        <h2 className="mr-sheet-title text-center text-rose-200">
          <Flag className="inline h-6 w-6 -mt-1" /> {isMy ? titleMy : titleEn}
        </h2>
        <p className="mr-sheet-tip">{isMy ? bodyMy : bodyEn}</p>
        <button type="button" className="aaa-btn-danger mr-sheet-cta" onClick={onConfirm}>
          {isMy ? confirmMy : confirmEn}
        </button>
        <button type="button" className="aaa-btn-gold mr-sheet-cta" onClick={onCancel}>
          {isMy ? 'ဆက်ကစားမည်' : 'Keep playing'}
        </button>
      </motion.div>
    </div>
  );
};

/** Listens for achievement unlocks anywhere and shows a celebratory toast. */
export const AchievementToasts: React.FC<{ lang: Language }> = ({ lang }) => {
  const isMy = lang === 'my';
  const [queue, setQueue] = React.useState<string[]>([]);
  React.useEffect(() => {
    const onUnlock = (e: Event) => {
      const ids = (e as CustomEvent<string[]>).detail || [];
      if (ids.length) {
        soundEngine.playCoin?.();
        setQueue((q) => [...q, ...ids]);
      }
    };
    window.addEventListener(ACHIEVEMENT_EVENT, onUnlock);
    return () => window.removeEventListener(ACHIEVEMENT_EVENT, onUnlock);
  }, []);
  React.useEffect(() => {
    if (queue.length === 0) return undefined;
    const t = window.setTimeout(() => setQueue((q) => q.slice(1)), 4200);
    return () => window.clearTimeout(t);
  }, [queue]);
  const current = queue[0] ? ACHIEVEMENTS.find((a) => a.id === queue[0]) : null;
  if (!current) return null;
  return (
    <motion.div className="mr-achievement-toast" role="status" aria-live="polite"
      initial={{ y: -70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} key={current.id}>
      <span className="mr-achievement-icon" aria-hidden="true">{current.icon}</span>
      <span className="min-w-0">
        <strong>{isMy ? 'ဆုတံဆိပ် အသစ်ရပါပြီ!' : 'Achievement unlocked!'}</strong>
        <span>{isMy ? current.titleMy : current.titleEn}</span>
      </span>
      <button type="button" aria-label={isMy ? 'ပိတ်မည်' : 'Dismiss'}
        onClick={() => setQueue((q) => q.slice(1))}>
        <X className="h-4 w-4" />
      </button>
    </motion.div>
  );
};
