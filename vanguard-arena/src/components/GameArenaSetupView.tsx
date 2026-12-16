import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bot,
  Check,
  Clock,
  Crown,
  DoorOpen,
  Flame,
  Info,
  Lock,
  Play,
  Plus,
  Shield,
  Sliders,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { normalizeGameId } from '../lib/serverlessApi.ts';
import type { GameType, Language } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { GameBadgeIcon } from './PremiumIcons.tsx';
import { CharacterPresence, VillageNightBackdrop } from './Game3DVisuals.tsx';
import { PlayerCharacter } from './CharacterSprites.tsx';
import { QUIZ_CATEGORIES, type QuizCategory } from '../data/quizBank100.ts';
import { HelpButton, HowToPlayOverlay, useHowTo } from './GameChrome.tsx';

type Difficulty = 'easy' | 'medium' | 'hard';
type TurnTimeLimit = 15 | 20 | 30;
type SelectedMode = 'solo' | 'multiplayer' | 'room';

interface GameArenaSetupViewProps {
  lang: Language;
  gameType: GameType;
  featureLocks: Record<string, boolean>;
  openRooms: any[];
  queuedGame: GameType | null;
  onBack: () => void;
  onJoinQueue: (gameType: GameType, bestOf: 3 | 5, turnTimeLimit: TurnTimeLimit) => void;
  onLeaveQueue: () => void;
  onStartBot: (
    gameType: GameType,
    difficulty: Difficulty,
    bestOf: 3 | 5,
    turnTimeLimit: TurnTimeLimit
  ) => void;
  onStartSakarSolo: (category?: QuizCategory | 'all') => void;
  onCreateRoom: (title: string, maxPlayers: number, gameType: GameType) => void;
  onJoinRoom: (roomIdOrCode: string) => void;
  onOpenOnlineRoom?: (game?: 'tictactoe' | 'connect4' | 'rps') => void;
}

const GAME_META_BASE: Record<
  'connect4' | 'tictactoe' | 'rps' | 'sakarhtar',
  {
    titleMy: string;
    titleEn: string;
    rulesMy: string[];
    rulesEn: string[];
    tipMy: string;
    tipEn: string;
    supportsBestOf: boolean;
    maxRoomPlayers: number;
    winXp: number;
    drawXp: number;
  }
> = {
  connect4: {
    titleMy: '၄ လုံးတန်း (Connect 4)',
    titleEn: '4 in a Row',
    rulesMy: [
      'ကစားသမား ၂ ဦး တစ်လှည့်စီ အပြားချ၍ ယှဉ်ပြိုင်ရမည်။',
      'အလျားလိုက်၊ ဒေါင်လိုက် (သို့) ထောင့်ဖြတ် ၄ လုံးတန်းအောင် ဦးစွာချနိုင်သူ နိုင်မည်။',
      'သတ်မှတ်ထားသော တစ်လှည့်အချိန် မကုန်မီ အကွက်ရွေးချယ်ရမည်။',
      'အကွက်အားလုံးပြည့်ပြီး ၄ လုံးမတန်းပါက သရေ ဖြစ်မည်။',
    ],
    rulesEn: [
      'Players take turns dropping discs from the top into the 7×6 grid.',
      'Connect 4 discs horizontally, vertically, or diagonally to win.',
      'Complete your move before the turn timer runs out.',
      'Full board with no 4-in-a-row ends in a draw.',
    ],
    tipMy: 'အလယ်တိုင်ကို ဦးစွာယူထားပါက နိုင်ခြေအမြင့်ဆုံးဖြစ်သည်။',
    tipEn: 'Control the center column early to open winning diagonals.',
    supportsBestOf: true,
    maxRoomPlayers: 2,
    winXp: 75,
    drawXp: 25,
  },
  tictactoe: {
    titleMy: 'X / O အကွက်ချ',
    titleEn: 'Tic-Tac-Toe',
    rulesMy: [
      'X နှင့် O သင်္ကေတကိုယ်စီဖြင့် ၃×၃ ဇယားတွင် တစ်လှည့်စီ ချရမည်။',
      'အလျားလိုက်၊ ဒေါင်လိုက် (သို့) ထောင့်ဖြတ် ၃ လုံးတန်းအောင် ဦးစွာချနိုင်သူ နိုင်မည်။',
      '၃ ကျော့ပွဲ သို့မဟုတ် ၅ ကျော့ပွဲ စိတ်ကြိုက်ရွေးဆော့နိုင်သည်။',
      '၉ ကွက်လုံးပြည့်ပြီး အနိုင်မပေါ်ပါက သရေ သတ်မှတ်မည်။',
    ],
    rulesEn: [
      'Alternate placing X and O marks on a 3×3 grid.',
      'First player to align 3 marks in any line wins the round.',
      'Choose Best of 3 or Best of 5 format in settings.',
      'All 9 squares filled with no line results in a draw.',
    ],
    tipMy: 'အလယ်ကွက်နှင့် ထောင့်ကွက်များကို တွဲဖက်ယူ၍ နှစ်ဖက်ချိန်ကွက် ဖန်တီးပါ။',
    tipEn: 'Pair the center and corner cells to build an unblockable fork.',
    supportsBestOf: true,
    maxRoomPlayers: 2,
    winXp: 75,
    drawXp: 25,
  },
  rps: {
    titleMy: 'ကျောက်တုံး စက္ကူ ကတ်ကြေး',
    titleEn: 'Rock Paper Scissors',
    rulesMy: [
      'ကျောက်တုံးက ကတ်ကြေးကို နိုင်သည်။',
      'ကတ်ကြေးက စက္ကူကို နိုင်သည်။',
      'စက္ကူက ကျောက်တုံးကို နိုင်သည်။',
      'ပုံတူကျပါက သရေဖြစ်ပြီး နောက်တစ်ကျော့ ဆက်ယှဉ်ပြိုင်ရမည်။',
    ],
    rulesEn: [
      'Rock crushes Scissors.',
      'Scissors cuts Paper.',
      'Paper covers Rock.',
      'Matching choices tie and move to the next round.',
    ],
    tipMy: 'ပြိုင်ဘက်၏ ယခင်အကျော့ ရွေးချယ်မှုပုံစံကို စောင့်ကြည့်၍ တန်ပြန်ရွေးပါ။',
    tipEn: 'Read your opponent’s previous picks to counter their pattern.',
    supportsBestOf: true,
    maxRoomPlayers: 2,
    winXp: 75,
    drawXp: 25,
  },
  sakarhtar: {
    titleMy: 'ပညာရှိ ဇီးကွက် ဉာဏ်စမ်း',
    titleEn: 'Wise Owl Quiz',
    rulesMy: [
      'ပေးထားသော အဖြေ ၄ ခုထဲမှ အမှန်ကန်ဆုံးကို အချိန်မီရွေးချယ်ရမည်။',
      'မှန်ကန်စွာဖြေနိုင်တိုင်း +100 မှတ် ရရှိပြီး အမှတ်အများဆုံးသူ နိုင်မည်။',
      'တစ်ဦးတည်း လေ့ကျင့်နိုင်သလို အွန်လိုင်းနှင့် ၈ ဦးအခန်းတွင်လည်း အတူပြိုင်နိုင်သည်။',
      'ပွဲစဉ်အနိုင်ရ ချန်ပီယံအား +75 XP ချီးမြှင့်မည်။',
    ],
    rulesEn: [
      'Pick the right answer from 4 choices before time expires.',
      'Each correct answer grants +100 points; highest score wins.',
      'Play Solo, Online Multiplayer, or up to 8-player Rooms.',
      'Match winners earn +75 XP toward global rankings.',
    ],
    tipMy: 'စကားထာဥပမာများကို သေချာဖတ်၍ မြန်မြန်ဆုံးဖြတ်ဖြေဆိုပါ။',
    tipEn: 'Focus on keyword clues and lock in your answer quickly.',
    supportsBestOf: false,
    maxRoomPlayers: 8,
    winXp: 75,
    drawXp: 25,
  },
};

const GAME_META: Record<GameType, (typeof GAME_META_BASE)['connect4']> = {
  ...GAME_META_BASE,
  ttt: GAME_META_BASE.tictactoe,
  sakar_htar: GAME_META_BASE.sakarhtar,
};

export const GameArenaSetupView: React.FC<GameArenaSetupViewProps> = ({
  lang,
  gameType,
  featureLocks,
  openRooms,
  queuedGame,
  onBack,
  onJoinQueue,
  onLeaveQueue,
  onStartBot,
  onStartSakarSolo,
  onCreateRoom,
  onJoinRoom,
  onOpenOnlineRoom,
}) => {
  const normGame = normalizeGameId(gameType);
  const { howToOpen, openHowTo, closeHowTo } = useHowTo(normGame);
  const meta = GAME_META[normGame] || GAME_META.connect4;

  // Step 1: null -> Show Solo / Multiplayer / Room + Rules (Zero scroll on mobile)
  // Step 2: mode -> Show Mode-specific Settings + Pinned Play CTA (Zero scroll on mobile)
  const [selectedMode, setSelectedMode] = React.useState<SelectedMode | null>(null);

  const [difficulty, setDifficulty] = React.useState<Difficulty>('medium');
  const [bestOf, setBestOf] = React.useState<3 | 5>(3);
  const [turnTimeLimit, setTurnTimeLimit] = React.useState<TurnTimeLimit>(20);
  const [quizCategory, setQuizCategory] = React.useState<QuizCategory | 'all'>('all');

  const [roomAction, setRoomAction] = React.useState<'create' | 'join'>('create');
  const [roomTitle, setRoomTitle] = React.useState(
    lang === 'my' ? `${meta.titleMy} အခန်း` : `${meta.titleEn} Room`
  );
  const [maxPlayers, setMaxPlayers] = React.useState<number>(meta.maxRoomPlayers);
  const [joinCode, setJoinCode] = React.useState('');

  React.useEffect(() => {
    setRoomTitle(lang === 'my' ? `${meta.titleMy} အခန်း` : `${meta.titleEn} Room`);
    setMaxPlayers(meta.maxRoomPlayers);
  }, [normGame, lang, meta.titleMy, meta.titleEn, meta.maxRoomPlayers]);

  const gameRooms = React.useMemo(
    () =>
      (Array.isArray(openRooms) ? openRooms : []).filter(
        (r) => normalizeGameId(r.gameType) === normGame && r.status === 'waiting' && !r.isMatchmaking
      ),
    [openRooms, normGame]
  );

  const isGameLocked = Boolean(featureLocks?.[gameType] || featureLocks?.[normGame]);
  const isMatchmakingLocked = Boolean(featureLocks?.matchmaking);
  const isRoomLocked = Boolean(featureLocks?.customRooms);
  const isQueuingThis = queuedGame === gameType || queuedGame === normGame;

  const handleSelectMode = (mode: SelectedMode) => {
    if (isGameLocked) return;
    if (mode === 'multiplayer' && isMatchmakingLocked) return;
    if (mode === 'room' && isRoomLocked) return;
    soundEngine.playClick?.();
    soundEngine.vibrate(12);
    setSelectedMode(mode);
  };

  const handleLaunchGame = () => {
    if (isGameLocked || !selectedMode) return;
    soundEngine.playClick?.();
    soundEngine.vibrate(20);

    if (selectedMode === 'solo') {
      if (normGame === 'sakarhtar') onStartSakarSolo(quizCategory);
      else onStartBot(gameType, difficulty, bestOf, turnTimeLimit);
      return;
    }

    if (selectedMode === 'multiplayer') {
      if (isMatchmakingLocked) return;
      onJoinQueue(gameType, bestOf, turnTimeLimit);
      return;
    }

    if (selectedMode === 'room') {
      if (isRoomLocked) return;
      if (roomAction === 'join') {
        if (!joinCode.trim()) return;
        onJoinRoom(joinCode.trim());
      } else {
        onCreateRoom(roomTitle.trim() || meta.titleEn, maxPlayers, gameType);
      }
    }
  };

  const modeOptions: Array<{
    id: SelectedMode;
    label: string;
    tagMy: string;
    tagEn: string;
    descMy: string;
    descEn: string;
    icon: React.ReactNode;
    accent: string;
    ring: string;
    locked: boolean;
  }> = [
    {
      id: 'solo',
      label: lang === 'my' ? 'တစ်ဦးတည်း' : 'Solo',
      tagMy: normGame === 'sakarhtar' ? 'လေ့ကျင့်ခန်း' : 'AI ပြိုင်ဘက်',
      tagEn: normGame === 'sakarhtar' ? 'Practice' : 'VS AI Bot',
      descMy: 'AI ပြိုင်ဘက်နှင့် လေ့ကျင့်ကစားမည်',
      descEn: 'Play against AI Bot',
      icon: <Bot className="w-8 h-8 text-emerald-300" />,
      accent: 'from-emerald-500/20 via-emerald-500/5 to-transparent',
      ring: 'hover:border-emerald-400/70',
      locked: isGameLocked,
    },
    {
      id: 'multiplayer',
      label: lang === 'my' ? 'အွန်လိုင်း' : 'Multiplayer',
      tagMy: 'အွန်လိုင်း PvP',
      tagEn: 'Live Ranked',
      descMy: 'ပြိုင်ဘက်ရှာ ယှဉ်ပြိုင်မည်',
      descEn: 'Match live online rivals',
      icon: <Swords className="w-8 h-8 text-sky-300" />,
      accent: 'from-sky-500/20 via-sky-500/5 to-transparent',
      ring: 'hover:border-sky-400/70',
      locked: isGameLocked || isMatchmakingLocked,
    },
    {
      id: 'room',
      label: lang === 'my' ? 'အခန်း' : 'Room',
      tagMy: gameRooms.length > 0 ? `${gameRooms.length} ခန်းဖွင့်` : `${meta.maxRoomPlayers} ဦးအထိ`,
      tagEn: gameRooms.length > 0 ? `${gameRooms.length} Open` : `Up to ${meta.maxRoomPlayers}P`,
      descMy: 'မိတ်ဆွေ အခန်းဖွင့်/ဝင်မည်',
      descEn: 'Host or join friend room',
      icon: <Users className="w-8 h-8 text-amber-300" />,
      accent: 'from-amber-500/20 via-amber-500/5 to-transparent',
      ring: 'hover:border-amber-400/75',
      locked: isGameLocked || isRoomLocked,
    },
  ];

  return (
    <div className="aaa-screen mr-setup max-w-5xl mx-auto px-3 sm:px-6 w-full">
      {/* COMPACT GAME TITLE HEADER (No giant image banner) */}
      <div className="aaa-frame aaa-night mr-setup-head relative overflow-hidden flex items-center justify-between gap-3 shrink-0">
        <VillageNightBackdrop className="opacity-50" />
        <div className="relative flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick?.();
              if (selectedMode) setSelectedMode(null);
              else onBack();
            }}
            aria-label={lang === 'my' ? 'နောက်သို့' : 'Back'}
            className="aaa-icon-btn shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="aaa-medallion w-12 h-12 flex items-center justify-center shrink-0">
            <GameBadgeIcon gameType={normGame} className="w-8 h-8" />
          </div>

          <div className="min-w-0">
            <h1 className="aaa-gold-text text-lg sm:text-2xl font-display font-black truncate leading-tight drop-shadow">
              {lang === 'my' ? meta.titleMy : meta.titleEn}
            </h1>
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300/90 mt-1">
              <span className="text-emerald-300">{lang === 'my' ? 'နိုင်' : 'WIN'} +{meta.winXp} XP</span>
              <span className="text-slate-500">•</span>
              <span className="text-sky-300">{lang === 'my' ? 'သရေ' : 'DRAW'} +{meta.drawXp} XP</span>
            </div>
          </div>
        </div>

        <span className="relative flex items-center gap-2 shrink-0">
          <HelpButton lang={lang} onClick={openHowTo} />
          <span className="aaa-chip tabular-nums">{selectedMode ? '2 / 2' : '1 / 2'}</span>
        </span>
      </div>

      {/* BODY: ZERO-SCROLL MOBILE LAYOUT */}
      <AnimatePresence mode="wait">
        {!selectedMode ? (
          /* ==============================================================
             STEP 1: 3 MODE BUTTONS (SOLO / MULTIPLAYER / ROOM) + RULES
          =============================================================== */
          <motion.div
            key="step-1"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            className="flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-4"
          >
            {/* 3 Side-by-Side Mode Cards (All 3 visible immediately without scrolling) */}
            <div className="shrink-0 space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-sm sm:text-base font-extrabold text-white">
                  {lang === 'my' ? 'ကစားမည့်ပုံစံ ရွေးချယ်ပါ' : 'Select Game Mode'}
                </span>
                <span className="text-xs font-semibold text-amber-300/90 flex items-center gap-1">
                  <Sparkles className="w-4 h-4" />
                  <span>{lang === 'my' ? 'နှိပ်၍ ပြင်ဆင်ပါ' : 'Tap to configure'}</span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {modeOptions.map((m) => (
                  <motion.button
                    key={m.id}
                    type="button"
                    disabled={m.locked}
                    whileHover={m.locked ? undefined : { y: -2 }}
                    whileTap={m.locked ? undefined : { scale: 0.96 }}
                    onClick={() => handleSelectMode(m.id)}
                    className={`mr-interactive-card aaa-mode-card mr-mode-card aaa-frame-soft relative ${m.ring} bg-gradient-to-b ${m.accent} p-3 sm:p-5 flex flex-col items-center justify-center text-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {m.locked && (
                      <span className="absolute top-1.5 right-1.5 text-rose-400">
                        <Lock className="w-4 h-4" />
                      </span>
                    )}

                    <div className="aaa-medallion w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
                      {m.icon}
                    </div>

                    <div className="font-display font-black text-base sm:text-xl text-white leading-tight">
                      {m.label}
                    </div>

                    <span className="aaa-chip max-w-full truncate !py-1">
                      {lang === 'my' ? m.tagMy : m.tagEn}
                    </span>

                    <p className="text-xs sm:text-sm text-slate-300 leading-snug">
                      {lang === 'my' ? m.descMy : m.descEn}
                    </p>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Game Rules Panel Directly Below the 3 Options */}
            <div className="aaa-frame-soft mr-rules flex-1 min-h-0 flex flex-col justify-between">
              <div className="flex items-center justify-between border-b border-white/10 pb-2 shrink-0">
                <h2 className="text-base sm:text-lg font-display font-extrabold text-white flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-amber-400" />
                  <span>{lang === 'my' ? 'ကစားနည်း စည်းမျဉ်းများ' : 'How to Play'}</span>
                </h2>
                <span className="aaa-chip !py-1">
                  <Trophy className="w-4 h-4" />
                  <span>{lang === 'my' ? 'စည်းကမ်းချက်' : 'Rules'}</span>
                </span>
              </div>

              <div className="mr-rules-list flex-1 min-h-0 space-y-1.5">
                {(lang === 'my' ? meta.rulesMy : meta.rulesEn).map((rule, i) => (
                  <div
                    key={i}
                    className="px-3 py-2.5 rounded-xl bg-[#070b14]/85 border border-white/10 flex items-start gap-2.5 text-sm text-slate-100 leading-relaxed"
                  >
                    <span className="w-6 h-6 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{rule}</span>
                  </div>
                ))}
              </div>

              {/* Compact Strategy Tip */}
              <div className="mr-tip-row px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-start gap-2 text-sm shrink-0">
                <Flame className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <span className="text-slate-200 leading-snug">
                  <strong className="text-amber-300">{lang === 'my' ? 'အကြံပြုချက်: ' : 'Tip: '}</strong>
                  {lang === 'my' ? meta.tipMy : meta.tipEn}
                </span>
              </div>
            </div>
          </motion.div>
        ) : (
          /* ==============================================================
             STEP 2: MODE-SPECIFIC GAME SETTINGS + FIXED BOTTOM PLAY DOCK
          =============================================================== */
          <motion.div
            key={`step-2-${selectedMode}`}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.16 }}
            className="flex-1 min-h-0 flex flex-col gap-2.5 sm:gap-3.5"
          >
            {/* Compact Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#080d18] border border-white/10 shrink-0">
              {(
                [
                  { id: 'solo', label: lang === 'my' ? 'တစ်ဦးတည်း' : 'Solo', icon: Bot, locked: isGameLocked },
                  {
                    id: 'multiplayer',
                    label: lang === 'my' ? 'အွန်လိုင်း' : 'Multiplayer',
                    icon: Swords,
                    locked: isGameLocked || isMatchmakingLocked,
                  },
                  { id: 'room', label: lang === 'my' ? 'အခန်း' : 'Room', icon: Users, locked: isGameLocked || isRoomLocked },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = selectedMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={tab.locked}
                    onClick={() => handleSelectMode(tab.id)}
                    className={`aaa-press h-11 rounded-lg text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                      active
                        ? 'cyber-gold-active text-amber-200'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Settings Panel (Compact, fits cleanly on mobile without scrolling) */}
            <div className="aaa-frame-soft mr-settings-panel flex-1 min-h-0">
              {/* Opponent preview */}
              <div className="aaa-night mr-hero-strip relative flex items-center gap-3 overflow-hidden rounded-2xl border border-amber-200/25">
                <VillageNightBackdrop className="opacity-45" />
                <div className="vs-duo relative shrink-0" data-vs-duo>
                  <span className="vs-medallion" aria-hidden="true">
                    <PlayerCharacter reaction="idle" className="vs-player-pose"
                      label={lang === 'my' ? 'သင့်ဇာတ်ကောင်' : 'Your character'} />
                  </span>
                  <span className="vs-badge" aria-hidden="true">VS</span>
                  <span className="aaa-floaty">
                    <CharacterPresence gameType={normGame} className="h-[4.5rem] w-[4.5rem] sm:h-20 sm:w-20" />
                  </span>
                </div>
                <div className="relative min-w-0">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    {selectedMode === 'solo'
                      ? lang === 'my' ? 'သင့်ပြိုင်ဘက်' : 'Your opponent'
                      : selectedMode === 'multiplayer'
                      ? lang === 'my' ? 'အွန်လိုင်းပြိုင်ဘက်' : 'Online rival'
                      : lang === 'my' ? 'မိတ်ဆွေများနှင့်' : 'With friends'}
                  </div>
                  <div className="truncate text-lg font-black text-white sm:text-xl">
                    {selectedMode === 'solo'
                      ? normGame === 'connect4'
                        ? lang === 'my' ? 'မောင်ဖိုးသား' : 'Maung Pho Thar'
                        : normGame === 'tictactoe'
                        ? lang === 'my' ? 'မပုတု' : 'Ma Pu Tu'
                        : normGame === 'rps'
                        ? lang === 'my' ? 'ရွာပြိုင်ဘက်' : 'Village Rival'
                        : lang === 'my' ? 'ပညာရှိ ဇီးကွက်' : 'Wise Owl'
                      : selectedMode === 'multiplayer'
                      ? lang === 'my' ? 'အဆင့်တူ ကစားသမား' : 'A rival near your rank'
                      : lang === 'my' ? 'အခန်းထဲက ကစားသမားများ' : 'Players in your room'}
                  </div>
                  <div className="text-sm text-slate-300">
                    {selectedMode === 'solo' && normGame !== 'sakarhtar'
                      ? lang === 'my'
                        ? `အခက်အခဲ — ${difficulty === 'easy' ? 'လွယ်ကူ' : difficulty === 'medium' ? 'အလယ်' : 'ခက်ခဲ'}`
                        : `Difficulty — ${difficulty}`
                      : lang === 'my'
                      ? 'နိုင်လျှင် +75 XP ရမည်'
                      : 'Win to earn +75 XP'}
                  </div>
                </div>
              </div>

              <div className="mr-settings-title flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="text-base sm:text-lg font-display font-extrabold text-amber-200 flex items-center gap-1.5">
                  <Sliders className="w-5 h-5" />
                  <span>
                    {selectedMode === 'solo'
                      ? lang === 'my' ? 'တစ်ဦးတည်း ကစားမည်' : 'Solo Settings'
                      : selectedMode === 'multiplayer'
                      ? lang === 'my' ? 'အွန်လိုင်း ယှဉ်ပြိုင်မည်' : 'Multiplayer Settings'
                      : lang === 'my' ? 'အခန်း ပြင်ဆင်မည်' : 'Room Settings'}
                  </span>
                </h3>
                <span className="aaa-chip !py-1 !text-emerald-200">
                  <Check className="w-4 h-4" /> {lang === 'my' ? 'အသင့်ဖြစ်ပြီ' : 'Ready'}
                </span>
              </div>

              {/* --- SOLO SETTINGS --- */}
              {selectedMode === 'solo' && (
                <div className="space-y-3.5">
                  {normGame !== 'sakarhtar' ? (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                          <Bot className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{lang === 'my' ? 'AI ပြိုင်ဘက် အခက်အခဲ အဆင့်' : 'AI Difficulty'}</span>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'easy', my: 'လွယ်ကူ', en: 'Easy', stars: 1 },
                              { id: 'medium', my: 'အလယ်', en: 'Medium', stars: 2 },
                              { id: 'hard', my: 'ခက်ခဲ', en: 'Hard', stars: 3 },
                            ] as const
                          ).map((lvl) => {
                            const active = difficulty === lvl.id;
                            return (
                              <button
                                key={lvl.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick?.();
                                  setDifficulty(lvl.id);
                                }}
                                className={`aaa-press py-3 px-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer ${
                                  active
                                    ? 'cyber-violet-active text-white'
                                    : 'bg-[#070b14] border-white/10 text-slate-300 hover:border-white/25'
                                }`}
                              >
                                <div className="flex items-center gap-0.5 text-amber-400">
                                  {Array.from({ length: lvl.stars }).map((_, idx) => (
                                    <Star key={idx} className="w-4 h-4 fill-current" />
                                  ))}
                                </div>
                                <span className="text-sm font-extrabold">{lang === 'my' ? lvl.my : lvl.en}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {meta.supportsBestOf && (
                        <div className="space-y-1.5">
                          <label className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                            <Crown className="w-3.5 h-3.5 text-amber-400" />
                            <span>{lang === 'my' ? 'အကျော့အရေအတွက်' : 'Match Length'}</span>
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            {([3, 5] as const).map((bo) => (
                              <button
                                key={bo}
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick?.();
                                  setBestOf(bo);
                                }}
                                className={`aaa-press h-12 rounded-xl border text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                                  bestOf === bo
                                    ? 'cyber-gold-active text-amber-200'
                                    : 'bg-[#070b14] border-white/10 text-slate-300'
                                }`}
                              >
                                <span>{lang === 'my' ? `${bo} ကျော့ပွဲ` : `Best of ${bo}`}</span>
                                <span className="text-xs font-mono text-slate-400">({lang === 'my' ? `${Math.ceil(bo / 2)} နိုင်` : `${Math.ceil(bo / 2)}W`})</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>{lang === 'my' ? 'မေးခွန်းအမျိုးအစား ရွေးပါ' : 'Choose a question category'}</span>
                      </label>
                      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={lang === 'my' ? 'မေးခွန်းအမျိုးအစား' : 'Question category'}>
                        {QUIZ_CATEGORIES.map((cat) => {
                          const active = quizCategory === cat.id;
                          return (
                            <button key={cat.id} type="button" aria-pressed={active}
                              onClick={() => { soundEngine.playClick?.(); setQuizCategory(cat.id); }}
                              className={`aaa-press min-h-11 px-1 py-1.5 rounded-xl border text-[12px] leading-tight font-extrabold cursor-pointer ${active ? 'cyber-gold-active text-amber-200' : 'bg-[#070b14] border-white/10 text-slate-300 hover:border-white/25'}`}>
                              {lang === 'my' ? cat.my : cat.en}
                            </button>
                          );
                        })}
                      </div>
                      <p className="hidden sm:block text-xs text-slate-400 leading-relaxed">
                        {lang === 'my'
                          ? 'မေးခွန်း ၁၄၀ ကျော်ထဲမှ ၁၀ ခု — ထပ်မနေအောင် လှည့်ဖြေရမည်။ အဖြေပြီးတိုင်း ရှင်းလင်းချက် ပါမည်။'
                          : '10 questions from a 140+ bank, no repeats until the pool cycles. Every answer shows an explanation.'}
                      </p>
                    </div>
                  )}

                  {normGame !== 'sakarhtar' && (
                  <div className="space-y-1.5">
                    <label className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      <span>{lang === 'my' ? 'တစ်လှည့် အချိန်ကန့်သတ်ချက်' : 'Turn Timer'}</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([15, 20, 30] as TurnTimeLimit[]).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick?.();
                            setTurnTimeLimit(sec);
                          }}
                          className={`aaa-press h-12 rounded-xl border text-sm font-mono font-extrabold cursor-pointer ${
                            turnTimeLimit === sec
                              ? 'cyber-gold-active text-amber-200'
                              : 'bg-[#070b14] border-white/10 text-slate-300'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                  )}
                </div>
              )}

              {/* --- MULTIPLAYER SETTINGS --- */}
              {selectedMode === 'multiplayer' && (
                <div className="space-y-3.5">
                  {normGame !== 'sakarhtar' && onOpenOnlineRoom && (
                    <button type="button"
                      onClick={() => { soundEngine.playClick?.(); onOpenOnlineRoom(normGame as 'tictactoe' | 'connect4' | 'rps'); }}
                      className="aaa-btn-gold w-full min-h-[52px] rounded-xl text-sm font-black flex items-center justify-center gap-2 cursor-pointer">
                      <Users className="w-5 h-5" />
                      {lang === 'my'
                        ? 'ကုဒ် ၆ လုံးဖြင့် မိတ်ဆွေနှင့် တိုက်ရိုက်ကစားမည်'
                        : 'Play a friend live with a 6-character room code'}
                    </button>
                  )}
                  <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-400/35 flex items-center gap-2.5 text-sm text-slate-100 leading-relaxed">
                    <Shield className="w-5 h-5 text-sky-400 shrink-0" />
                    <span className="leading-snug">
                      {lang === 'my'
                        ? 'အဆင့်တူ အွန်လိုင်းပြိုင်ဘက်ကို အလိုအလျောက် ရှာဖွေချိတ်ဆက်ပေးမည်။ နိုင်လျှင် +75 XP ရမည်။'
                        : 'Auto-matches you with a live online rival near your XP (+75 XP).'}
                    </span>
                  </div>

                  {meta.supportsBestOf && (
                    <div className="space-y-1.5">
                      <label className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                        <span>{lang === 'my' ? 'အကျော့အရေအတွက်' : 'Match Format'}</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {([3, 5] as const).map((bo) => (
                          <button
                            key={bo}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick?.();
                              setBestOf(bo);
                            }}
                            className={`aaa-press h-12 rounded-xl border text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                              bestOf === bo
                                ? 'cyber-gold-active text-amber-200'
                                : 'bg-[#070b14] border-white/10 text-slate-300'
                            }`}
                          >
                            <span>{lang === 'my' ? `${bo} ကျော့ပွဲ` : `Best of ${bo}`}</span>
                            <span className="text-xs font-mono text-slate-400">({lang === 'my' ? `${Math.ceil(bo / 2)} နိုင်` : `${Math.ceil(bo / 2)}W`})</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-sm font-extrabold text-slate-100 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      <span>{lang === 'my' ? 'တစ်လှည့် အချိန်ကန့်သတ်ချက်' : 'Turn Timer'}</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {([15, 20, 30] as TurnTimeLimit[]).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick?.();
                            setTurnTimeLimit(sec);
                          }}
                          className={`aaa-press h-12 rounded-xl border text-sm font-mono font-extrabold cursor-pointer ${
                            turnTimeLimit === sec
                              ? 'cyber-gold-active text-amber-200'
                              : 'bg-[#070b14] border-white/10 text-slate-300'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* --- ROOM SETTINGS --- */}
              {selectedMode === 'room' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#070b14] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setRoomAction('create')}
                      className={`aaa-press h-11 rounded-lg text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                        roomAction === 'create'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'my' ? 'အခန်းဖွင့်မည်' : 'Create Room'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomAction('join')}
                      className={`aaa-press h-11 rounded-lg text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                        roomAction === 'join'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <DoorOpen className="w-3.5 h-3.5" />
                      <span>{lang === 'my' ? 'ကုဒ်ဖြင့်ဝင်မည်' : 'Join Code'}</span>
                    </button>
                  </div>

                  {roomAction === 'create' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-bold text-slate-300 mb-1">
                          {lang === 'my' ? 'အခန်းအမည်' : 'Room Name'}
                        </label>
                        <input
                          type="text"
                          value={roomTitle}
                          onChange={(e) => setRoomTitle(e.target.value)}
                          className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-slate-300 mb-1">
                          {lang === 'my' ? 'ကစားသမား ဦးရေ' : 'Max Players'}
                        </label>
                        {meta.maxRoomPlayers > 2 ? (
                          <div className="grid grid-cols-4 gap-2">
                            {[2, 4, 6, 8].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setMaxPlayers(n)}
                                className={`aaa-press h-11 rounded-xl border text-sm font-mono font-extrabold cursor-pointer ${
                                  maxPlayers === n
                                    ? 'cyber-gold-active text-amber-200'
                                    : 'bg-[#070b14] border-white/10 text-slate-300'
                                }`}
                              >
                                {n}P
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="px-3.5 py-3 rounded-xl bg-[#070b14] border border-white/10 text-sm text-amber-200 font-bold">
                            {lang === 'my' ? '၁ နှင့် ၁ သီးသန့်အခန်း (၂ ဦး)' : '1 vs 1 Private Duel Room (2 Players)'}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder={lang === 'my' ? 'အခန်းကုဒ် ထည့်ပါ (ဥပမာ MR-1234)' : 'Enter Code (e.g. MR-1234)'}
                        className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-amber-400/40 text-sm font-mono font-bold text-amber-200 tracking-wider focus:outline-none focus:border-amber-400"
                      />

                      <div className="space-y-1.5">
                        <div className="text-sm font-extrabold text-sky-200">
                          {lang === 'my'
                            ? `ဖွင့်ထားသော အခန်းများ (${gameRooms.length})`
                            : `Open Rooms (${gameRooms.length})`}
                        </div>
                        {gameRooms.length === 0 ? (
                          <div className="text-sm text-slate-400 py-3.5 text-center rounded-xl bg-[#070b14] border border-white/5">
                            {lang === 'my' ? 'လက်ရှိ ဖွင့်ထားသော အခန်းမရှိသေးပါ။' : 'No open rooms yet.'}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {gameRooms.slice(0, 2).map((rm) => (
                              <div
                                key={rm.id}
                                className="px-3 py-2.5 rounded-xl bg-[#070b14] border border-white/10 flex items-center justify-between gap-2 text-sm"
                              >
                                <div className="min-w-0 truncate">
                                  <span className="font-mono font-bold text-amber-300">{rm.code}</span>
                                  <span className="text-slate-400 text-xs ml-1.5">
                                    {(rm.players || []).length}/{rm.maxPlayers || 2}P
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onJoinRoom(rm.id)}
                                  className="aaa-btn-gold px-4 h-10 rounded-xl font-black text-sm cursor-pointer shrink-0"
                                >
                                  {lang === 'my' ? 'ဝင်မည်' : 'Join'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* PINNED BOTTOM LAUNCH DOCK (Always visible on mobile — zero scrolling!) */}
            <div className="aaa-frame mr-start-dock shrink-0 space-y-3">
              {/* Inline Setting Summary Chips */}
              <div className="mr-summary-chips flex flex-wrap items-center justify-center gap-1.5">
                <span className="aaa-chip !py-1">
                  {selectedMode === 'solo'
                    ? lang === 'my' ? 'တစ်ဦးတည်း' : 'Solo'
                    : selectedMode === 'multiplayer'
                    ? lang === 'my' ? 'အွန်လိုင်း' : 'Multiplayer'
                    : lang === 'my' ? 'အခန်း' : 'Room'}
                </span>
                {selectedMode === 'solo' && normGame !== 'sakarhtar' && (
                  <span className="aaa-chip !py-1 !text-emerald-200">
                    AI: {lang === 'my' ? (difficulty === 'easy' ? 'လွယ်ကူ' : difficulty === 'medium' ? 'အလယ်' : 'ခက်ခဲ') : difficulty}
                  </span>
                )}
                {selectedMode !== 'room' && meta.supportsBestOf && (
                  <span className="aaa-chip !py-1">
                    {lang === 'my' ? `${bestOf} ကျော့ပွဲ` : `Best of ${bestOf}`}
                  </span>
                )}
                {selectedMode !== 'room' && (
                  <span className="aaa-chip !py-1 !text-sky-200">
                    {turnTimeLimit}s
                  </span>
                )}
                {selectedMode === 'room' && (
                  <span className="aaa-chip !py-1 !text-sky-200">
                    {roomAction === 'create'
                      ? lang === 'my' ? `${maxPlayers} ဦးအခန်း` : `${maxPlayers}P Room`
                      : joinCode.trim() || (lang === 'my' ? 'ကုဒ်ဖြင့်ဝင်' : 'Code Join')}
                  </span>
                )}
              </div>

              {isQueuingThis ? (
                <button
                  type="button"
                  onClick={onLeaveQueue}
                  className="aaa-btn-danger mr-start-btn w-full rounded-2xl font-black text-base sm:text-lg flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Zap className="w-6 h-6 animate-pulse" />
                  <span>{lang === 'my' ? 'ပြိုင်ဘက်ရှာနေသည်... (ပယ်ဖျက်မည်)' : 'Searching... (Cancel)'}</span>
                </button>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={
                    isGameLocked ||
                    (selectedMode === 'room' && roomAction === 'join' && !joinCode.trim())
                  }
                  onClick={handleLaunchGame}
                  className="aaa-btn-gold mr-start-btn w-full rounded-2xl disabled:opacity-45 font-black text-lg sm:text-xl tracking-wide flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Play className="w-6 h-6 fill-current" />
                  <span>
                    {selectedMode === 'room' && roomAction === 'join'
                      ? lang === 'my'
                        ? 'အခန်းထဲ ဝင်ကစားမည်'
                        : 'Join & Play'
                      : lang === 'my'
                      ? 'စတင်ကစားမည်'
                      : 'START'}
                  </span>
                </motion.button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <HowToPlayOverlay lang={lang} game={normGame} open={howToOpen} onClose={closeHowTo} />
    </div>
  );
};
