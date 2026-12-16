import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, BellRing, Check, Copy, Facebook, Gamepad2, Gift, Lock, Play, Share2, ShoppingBag, Swords, Target, Users, Volume2, VolumeX } from 'lucide-react';
import type { GameType, LandingContent, Language, UserProfile } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import { GameBadgeIcon } from './PremiumIcons.tsx';
import { GameArenaSetupView } from './GameArenaSetupView.tsx';
import { Hall3D, MotionCharacter, PlayerCharacter, type CharacterId, type MotionState } from './CharacterSprites.tsx';
import { ShopView } from './ShopView.tsx';
import { DailyPanel } from './DailyPanel.tsx';
import { Stage2GameView, type Stage2GameId } from './games/Stage2Games.tsx';
import { VillageDefense } from './games/VillageDefense.tsx';
import { IslandSurvival } from './games/IslandSurvival.tsx';
import { claimableCount, loadDaily, yangonDate, type DailyState } from '../utils/daily.ts';
import { copyShareLink, facebookShareUrl, nativeShare } from '../lib/share.ts';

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
  onStartSakarSolo: (category?: string) => void | Promise<void>;
  onJoinSakarQuick?: () => void;
  onStartSakarQuickNow?: () => void;
  onCreateSakarRoom: (title: string, maxPlayers: number, gameType: GameType) => void | Promise<void>;
  onJoinSakarRoom: (roomIdOrCode: string) => void | Promise<void>;
  onSendChallenge?: (userId: string, gameType: GameType) => void;
  onInspectPlayer: (userId: string) => void;
  onAwardXp?: (xp: number, won: boolean) => void;
  onAddFriend?: (userId: string) => void;
  onOpenOnlineRoom?: (game?: 'tictactoe' | 'connect4' | 'rps') => void;
  onWallet?: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
  /** Village Defense full-screen: App hides hub HUD + bottom nav. */
  onDefenseFullChange?: (full: boolean) => void;
}

const FULL_GAME_CARDS = [
  { id: 'connect4', titleMy: '၄ လုံးတန်း', titleEn: '4 in a Row', taglineMy: 'ဗျူဟာကျကျ အကွက်ချပြီး အနိုင်ယူပါ', taglineEn: 'Own the board. Connect four to win.', badgeMy: 'ဗျူဟာပွဲ', badgeEn: 'TACTICAL DUEL', accent: 'from-blue-500/25 via-blue-500/5', glow: 'rgba(59, 130, 246, 0.28)', playersMy: '၁ နှင့် ၁', playersEn: '1 VS 1', paceMy: 'ဗျူဟာ', paceEn: 'STRATEGY' },
  { id: 'tictactoe', titleMy: 'X / O အကွက်ချ', titleEn: 'Tic-Tac-Toe', taglineMy: 'အချိန်တိုအတွင်း ဉာဏ်စမ်းယှဉ်ပြိုင်ပါ', taglineEn: 'A quick 3×3 battle of sharp decisions.', badgeMy: 'မြန်ဆန်ပွဲ', badgeEn: 'QUICK MATCH', accent: 'from-cyan-500/25 via-cyan-500/5', glow: 'rgba(56, 189, 248, 0.28)', playersMy: '၁ နှင့် ၁', playersEn: '1 VS 1', paceMy: 'မြန်ဆန်', paceEn: 'QUICK PLAY' },
  { id: 'rps', titleMy: 'ကျောက်တုံး စက္ကူ ကတ်ကြေး', titleEn: 'Rock Paper Scissors', taglineMy: 'ပြိုင်ဘက်ရဲ့ စိတ်ကို ဖတ်ပြီး အနိုင်ယူပါ', taglineEn: 'Read the rival. Predict the next move.', badgeMy: 'စိတ်ဖတ်ပွဲ', badgeEn: 'MIND GAME', accent: 'from-fuchsia-500/25 via-fuchsia-500/5', glow: 'rgba(244, 114, 182, 0.28)', playersMy: '၁ နှင့် ၁', playersEn: '1 VS 1', paceMy: 'တုံ့ပြန်မြန်', paceEn: 'REFLEX' },
  { id: 'sakarhtar', titleMy: 'ပညာရှိ ဇီးကွက် ဉာဏ်စမ်း', titleEn: 'Wise Owl Quiz', taglineMy: 'မြန်မာ့စကားထာနှင့် ဗဟုသုတကို စမ်းသပ်ပါ', taglineEn: 'Myanmar riddles and trivia for up to 8.', badgeMy: 'မြန်မာဉာဏ်စမ်း', badgeEn: 'MYANMAR QUIZ', accent: 'from-amber-500/25 via-amber-500/5', glow: 'rgba(251, 191, 36, 0.3)', playersMy: '၁–၈ ဦး', playersEn: '1–8 PLAYERS', paceMy: 'ဗဟုသုတ', paceEn: 'KNOWLEDGE' },
  { id: 'memory', titleMy: 'မှတ်ဉာဏ် ကတ်တွဲ', titleEn: 'Memory Match', taglineMy: 'မြန်မာ့ပုံရိပ်ကတ်တွဲများ ရှာပါ', taglineEn: 'Find the matching Myanmar picture pairs.', badgeMy: 'မှတ်ဉာဏ်', badgeEn: 'MEMORY', accent: 'from-emerald-500/25 via-emerald-500/5', glow: 'rgba(52, 211, 153, 0.3)', playersMy: '၁–၂ ဦး', playersEn: '1–2 PLAYERS', paceMy: 'မှတ်ဉာဏ်', paceEn: 'MEMORY' },
] as const;

function pressFeedback() {
  soundEngine.playClick?.();
  soundEngine.vibrate(12);
}

const HALL_TITLES: Record<string, { my: string; en: string }> = {
  connect4: { my: '၄ လုံးတန်း', en: '4 in a Row' },
  tictactoe: { my: 'X/O အကွက်ချ', en: 'Tic-Tac-Toe' },
  rps: { my: 'ကျောက် စက္ကူ ကတ်ကြေး', en: 'Rock Paper Scissors' },
  sakarhtar: { my: 'ဇီးကွက် ဉာဏ်စမ်း', en: 'Wise Owl Quiz' },
  memory: { my: 'မှတ်ဉာဏ် ကတ်တွဲ', en: 'Memory Match' },
};

const CHAR_NAMES: Record<string, { my: string; en: string }> = {
  connect4: { my: 'မောင်ဖိုးသားနှင့်', en: 'vs Maung Pho Thar' },
  tictactoe: { my: 'မပုတုနှင့်', en: 'vs Ma Pu Tu' },
  rps: { my: 'ကလေးနှစ်ယောက်', en: 'Two kids duel' },
  sakarhtar: { my: 'ပညာရှိ ဇီးကွက်', en: 'The Wise Owl' },
  memory: { my: 'မီးမီးနှင့်', en: 'with Mee Mee' },
};

/* Each hall character idles in its own way; tapping the character (not the
   nameplate/PLAY) triggers a happy reaction + sound without navigating. */
const HALL_CHARACTERS: Record<string, { character: CharacterId; idle: MotionState }> = {
  connect4: { character: 'phothar', idle: 'hall-idle-sway' },
  tictactoe: { character: 'maputu', idle: 'hall-idle-bounce' },
  rps: { character: 'rps-kids', idle: 'hall-idle-duel' },
  sakarhtar: { character: 'owl', idle: 'hall-idle-flap' },
  memory: { character: 'memory-girl', idle: 'hall-idle-peek' },
};

export const LobbyView: React.FC<LobbyViewProps> = ({
  lang, currentUser, onlinePlayers = [], featureLocks, queuedGame, openRooms,
  onStartBot, onJoinQueue, onLeaveQueue, onStartSakarSolo, onCreateSakarRoom, onJoinSakarRoom, onAwardXp, onOpenOnlineRoom, onWallet, onNotify, onDefenseFullChange,
}) => {
  const [selectedGame, setSelectedGame] = React.useState<GameType | null>(() => {
    try {
      const preset = sessionStorage.getItem('myanrena_open_setup');
      if (preset) {
        sessionStorage.removeItem('myanrena_open_setup');
        if (['connect4', 'tictactoe', 'rps', 'sakarhtar'].includes(preset)) return preset as GameType;
      }
    } catch { /* ignore */ }
    return null;
  });
  const [selectedStage2, setSelectedStage2] = React.useState<Stage2GameId | null>(null);
  const [defenseOpen, setDefenseOpen] = React.useState(false);
  const [islandOpen, setIslandOpen] = React.useState(false);
  React.useEffect(() => {
    onDefenseFullChange?.(defenseOpen || islandOpen);
    return () => onDefenseFullChange?.(false);
  }, [defenseOpen, islandOpen, onDefenseFullChange]);
  const [folder, setFolder] = React.useState<'arcade' | 'survival' | null>(
    () => (selectedGame ? 'arcade' : null),
  );
  const [survivalInterest, setSurvivalInterest] = React.useState<boolean>(() => {
    try { return localStorage.getItem('myanrena_survival_interest') === '1'; } catch { return false; }
  });
  const [dailyOpen, setDailyOpen] = React.useState(false);
  const [shopOpen, setShopOpen] = React.useState(false);
  const [playerHappy, setPlayerHappy] = React.useState(false);
  const playerHappyTimer = React.useRef<number | null>(null);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [linkCopied, setLinkCopied] = React.useState(false);
  const [daily, setDaily] = React.useState<DailyState>(() => loadDaily());
  const [muted, setMuted] = React.useState(() => soundEngine.isMuted());
  const [happyGame, setHappyGame] = React.useState<string | null>(null);
  const happyTimer = React.useRef<number | null>(null);
  const greetCharacter = (gameId: string) => {
    if (gameId === 'sakarhtar') soundEngine.playNotify(); else soundEngine.playKidHappy();
    soundEngine.vibrate(14);
    setHappyGame(gameId);
    if (happyTimer.current) window.clearTimeout(happyTimer.current);
    happyTimer.current = window.setTimeout(() => setHappyGame(null), 960);
  };
  React.useEffect(() => () => { if (happyTimer.current) window.clearTimeout(happyTimer.current); }, []);
  React.useEffect(() => {
    const onDaily = (e: Event) => setDaily((e as CustomEvent<DailyState>).detail);
    window.addEventListener('myanrena-daily', onDaily);
    const s = loadDaily();
    setDaily(s);
    if (s.seenModalDate !== yangonDate()) {
      const t = window.setTimeout(() => setDailyOpen(true), 650);
      return () => { window.removeEventListener('myanrena-daily', onDaily); window.clearTimeout(t); };
    }
    return () => window.removeEventListener('myanrena-daily', onDaily);
  }, []);
  const dailyBadge = claimableCount(daily);
  const isMy = lang === 'my';
  const onlineCount = onlinePlayers.filter((player) => player?.online).length;
  const totalRooms = Array.isArray(openRooms) ? openRooms.length : 0;

  if (islandOpen) return (
    <IslandSurvival lang={lang} onBack={() => setIslandOpen(false)}
      onWallet={onWallet} onNotify={onNotify} />
  );

  if (defenseOpen) return (
    <VillageDefense lang={lang} onBack={() => setDefenseOpen(false)}
      onWallet={onWallet} onNotify={onNotify} />
  );

  if (selectedStage2) return (
    <Stage2GameView lang={lang} game={selectedStage2}
      playerName={currentUser?.displayName || (lang === 'my' ? 'သင်' : 'You')}
      onBack={() => setSelectedStage2(null)}
      onAwardXp={(xp, won) => onAwardXp?.(xp, won)} />
  );

  if (selectedGame) return (
    <GameArenaSetupView lang={lang} gameType={selectedGame} featureLocks={featureLocks}
      openRooms={Array.isArray(openRooms) ? openRooms : []} queuedGame={queuedGame}
      onBack={() => setSelectedGame(null)} onJoinQueue={onJoinQueue} onLeaveQueue={onLeaveQueue}
      onStartBot={onStartBot} onStartSakarSolo={onStartSakarSolo}
      onCreateRoom={onCreateSakarRoom} onJoinRoom={onJoinSakarRoom}
      onOpenOnlineRoom={onOpenOnlineRoom} />
  );

  return (
    <section className="hall-scene" aria-label={isMy ? 'ဂိမ်းခန်းမ' : 'Game Hall'}>
      <Hall3D className="hall-3d-canvas" label={isMy ? '၃D ဂိမ်းခန်းမ' : '3D game hall'} />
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
            <span className="hall-daily-row">
              <button type="button" className="hall-daily-btn" aria-label={lang === 'my' ? 'နေ့စဉ်ဆု' : 'Daily reward'}
                onClick={() => { pressFeedback(); setDailyOpen(true); }}>
                <Gift className="h-5 w-5" />
                {dailyBadge > 0 && <span className="hall-daily-badge">{dailyBadge}</span>}
              </button>
              <button type="button" className="hall-daily-btn" aria-label={lang === 'my' ? 'နေ့စဉ် မစ်ရှင်များ' : 'Daily missions'}
                onClick={() => { pressFeedback(); setDailyOpen(true); }}>
                <Target className="h-5 w-5" />
              </button>
              <button type="button" className="hall-daily-btn" aria-label={muted ? (lang === 'my' ? 'အသံဖွင့်မည်' : 'Unmute') : (lang === 'my' ? 'အသံပိတ်မည်' : 'Mute')}
                onClick={() => { const next = !muted; soundEngine.setMuted(next); if (!next) soundEngine.unlockAudio(); setMuted(next); }}>
                {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
              <span className="hall-share-wrap">
                <button type="button" className="hall-daily-btn" aria-label={isMy ? 'မျှဝေမည်' : 'Share MyanRena'}
                  aria-expanded={shareOpen}
                  onClick={() => { pressFeedback(); setShareOpen((v) => !v); }}>
                  <Share2 className="h-5 w-5" />
                </button>
                {shareOpen && (
                  <span className="hall-share-pop" role="menu">
                    <button type="button" role="menuitem" className="hall-share-item"
                      onClick={async () => {
                        pressFeedback();
                        const r = await nativeShare(lang);
                        if (r === 'unavailable') await copyShareLink();
                        setShareOpen(false);
                      }}>
                      <Share2 className="h-4 w-4" /> {isMy ? 'မျှဝေမည်' : 'Share'}
                    </button>
                    <a role="menuitem" className="hall-share-item" href={facebookShareUrl()}
                      target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
                      <Facebook className="h-4 w-4" /> Facebook
                    </a>
                    <button type="button" role="menuitem" className="hall-share-item"
                      onClick={async () => {
                        pressFeedback();
                        if (await copyShareLink()) {
                          setLinkCopied(true);
                          setTimeout(() => { setLinkCopied(false); setShareOpen(false); }, 1200);
                        }
                      }}>
                      {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {linkCopied ? (isMy ? 'ကူးပြီးပါပြီ' : 'Copied') : (isMy ? 'လင့်ခ်ကူးမည်' : 'Copy Link')}
                    </button>
                  </span>
                )}
              </span>
            </span>
            <span className="aaa-chip hall-chip">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.9)]" />
              {onlineCount} {isMy ? 'အွန်လိုင်း' : 'online'}
            </span>
            <span className="aaa-chip hall-chip">
              <Users className="h-4 w-4 text-amber-300" />
              {totalRooms} {isMy ? 'အခန်း' : 'rooms'}
            </span>
            <button type="button" className="aaa-chip hall-chip hall-online-btn"
              aria-label={isMy ? 'အွန်လိုင်းအခန်း — ကုဒ်ဖြင့် မိတ်ဆွေနှင့် ကစားမည်' : 'Online room — play a friend with a code'}
              onClick={() => { pressFeedback(); onOpenOnlineRoom?.(); }}>
              <Users className="h-4 w-4 text-emerald-300" />
              {isMy ? 'အွန်လိုင်းအခန်း' : 'Online Room'}
            </button>
            <button type="button" className="aaa-chip hall-chip hall-shop-btn" data-open-shop
              aria-label={isMy ? 'ဆိုင် — ဇာတ်ကောင်နှင့် ပစ္စည်းများ ဝယ်မည်' : 'Shop — buy characters and items'}
              onClick={() => { pressFeedback(); setShopOpen(true); }}>
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              {isMy ? 'ဆိုင်' : 'Shop'}
            </button>
          </div>
        </header>

        {folder === null && (
          <button type="button" className="hall-player-char" data-hall-player
            aria-label={isMy ? 'သင့်ဇာတ်ကောင်ကို နှုတ်ဆက်မည်' : 'Say hello to your character'}
            onClick={() => {
              soundEngine.playKidHappy(); soundEngine.vibrate(14);
              setPlayerHappy(true);
              if (playerHappyTimer.current) window.clearTimeout(playerHappyTimer.current);
              playerHappyTimer.current = window.setTimeout(() => setPlayerHappy(false), 1400);
            }}>
            <span className="hall-podium" aria-hidden="true" />
            <PlayerCharacter reaction={playerHappy ? 'win' : 'idle'} className="hall-player-pose"
              label={isMy ? 'သင့်ဇာတ်ကောင်' : 'Your character'} />
            <span className="hall-player-tag">{isMy ? 'သင်' : 'YOU'}</span>
          </button>
        )}

        {folder === null && (
          <div className="hall-folders">
            <motion.button type="button" className="hall-folder hall-folder-arcade"
              data-hall-folder="arcade"
              initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              aria-label={isMy ? 'Arcade folder ဖွင့်မည် — ဂိမ်း ၅ ခု' : 'Open Arcade folder — 5 games'}
              onClick={() => { pressFeedback(); setFolder('arcade'); }}>
              <span className="hall-folder-tab" aria-hidden="true" />
              <span className="hall-folder-chars" aria-hidden="true">
                <MotionCharacter character="maputu" motion="hall-idle-bounce" className="hall-folder-char is-side" />
                <MotionCharacter character="phothar" motion="hall-idle-sway" className="hall-folder-char is-main" />
                <MotionCharacter character="owl" motion="hall-idle-flap" className="hall-folder-char is-side" />
              </span>
              <span className="hall-folder-plate">
                <span className="hall-folder-name"><Gamepad2 className="h-6 w-6" /> Arcade</span>
                <span className="hall-folder-sub">
                  {isMy ? '၄ လုံးတန်း · X/O · ကျောက်-ကတ်-ကြေး · ဉာဏ်စမ်း · မှတ်ဉာဏ်' : '4 in a Row · X/O · RPS · Quiz · Memory'}
                </span>
                <span className="aaa-btn-gold hall-folder-open">
                  <Play className="h-4 w-4 fill-current" />
                  {isMy ? 'ဂိမ်း ၅ ခု ဖွင့်မည်' : 'Open 5 Games'}
                </span>
              </span>
            </motion.button>

            <motion.button type="button" className="hall-folder hall-folder-survival"
              data-hall-folder="survival"
              initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
              aria-label={isMy ? 'Survival folder ဖွင့်မည် — ရွာကာကွယ်ရေး' : 'Open Survival folder — Village Defense'}
              onClick={() => { pressFeedback(); setFolder('survival'); }}>
              <span className="hall-folder-tab" aria-hidden="true" />
              <span className="hall-folder-chars is-silhouette" aria-hidden="true">
                <MotionCharacter character="rps-boy" motion="hall-idle-sway" className="hall-folder-char is-side" />
                <MotionCharacter character="owl" motion="hall-idle-flap" className="hall-folder-char is-main" />
                <MotionCharacter character="rps-girl" motion="hall-idle-bounce" className="hall-folder-char is-side" />
              </span>
              <span className="hall-folder-plate">
                <span className="hall-folder-name"><Swords className="h-6 w-6" /> Survival</span>
                <span className="hall-folder-sub">
                  {isMy ? 'ရွာည အသက်ရှင်ရေး စွန့်စားခန်းများ' : 'Village-night survival adventures'}
                </span>
                <span className="aaa-btn-gold hall-folder-open">
                  <Play className="h-4 w-4 fill-current" />
                  {isMy ? 'ရွာကာကွယ်ရေး ဖွင့်မည်' : 'Open Village Defense'}
                </span>
              </span>
            </motion.button>
          </div>
        )}

        {folder === 'survival' && (
          <div className="hall-survival" data-survival-layer>
            <div className="hall-folder-bar">
              <button type="button" className="s2-back" onClick={() => { pressFeedback(); setFolder(null); }}
                aria-label={isMy ? 'ဂိမ်းခန်းမသို့ ပြန်မည်' : 'Back to Game Hall'}>
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h2 className="aaa-gold-text hall-folder-title"><Swords className="h-5 w-5" /> Survival</h2>
              <span className="aaa-chip hall-chip">{isMy ? 'ဂိမ်း ၂ ခု' : '2 games'}</span>
            </div>
            <div className="hall-survival-stage" aria-hidden="true">
              <span className="hall-survival-moon" />
              <span className="hall-survival-chars">
                <MotionCharacter character="phothar" motion="hall-idle-sway" className="hall-survival-char is-silhouette" />
                <MotionCharacter character="owl" motion="hall-idle-flap" className="hall-survival-char is-hero" />
                <MotionCharacter character="maputu" motion="hall-idle-bounce" className="hall-survival-char is-silhouette" />
              </span>
            </div>
            <p className="hall-survival-copy">
              {isMy
                ? 'လမိုက်ညတိုင်း တောဝက်၊ မျောက်၊ သူခိုးနှင့် ကျားများ ရွာသို့ ချဉ်းကပ်လာမည်။ မီးပုံးတိုင်၊ ခြံစည်းရိုး၊ ကင်းတဲများ တည်ဆောက်ပြီး ရွာကို ကာကွယ်ပါ။'
                : 'Every night boars, monkeys, thieves and tigers approach the village. Build lantern posts, fences and guard huts to defend it.'}
            </p>
            <div className="hall-survival-games">
              <button type="button" className="hall-survival-card" data-survival-game="village-defense"
                aria-label={isMy ? 'ရွာကာကွယ်ရေး ကစားမည်' : 'Play Village Defense'}
                onClick={() => { pressFeedback(); setDefenseOpen(true); }}>
                <span className="is-emoji" aria-hidden="true">🏮</span>
                {isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'}
                <small>{isMy ? 'ညတိုင်း ရွာကို ကာကွယ်ပါ' : 'Defend the village each night'}</small>
                <span className="aaa-btn-gold hall-folder-open"><Play className="h-4 w-4 fill-current" />{isMy ? 'ကစားမည်' : 'Play'}</span>
              </button>
              <button type="button" className="hall-survival-card" data-survival-game="island-survival"
                aria-label={isMy ? 'ကျွန်းပေါ် ရှင်သန်ရေး ကစားမည်' : 'Play Island Survival'}
                onClick={() => { pressFeedback(); setIslandOpen(true); }}>
                <span className="is-emoji" aria-hidden="true">🏝️</span>
                {isMy ? 'ကျွန်းပေါ် ရှင်သန်ရေး' : 'Island Survival'}
                <small>{isMy ? 'စုဆောင်း၊ စား၊ သောက်၊ ရှင်သန်ပါ' : 'Gather, eat, drink, survive'}</small>
                <span className="aaa-btn-gold hall-folder-open"><Play className="h-4 w-4 fill-current" />{isMy ? 'ကစားမည်' : 'Play'}</span>
              </button>
            </div>
            <div className="hall-survival-teasers" aria-hidden="true">
              {[0].map((i) => (
                <span key={i} className="hall-survival-teaser">
                  <Lock className="h-5 w-5" />
                  <span>???</span>
                </span>
              ))}
            </div>
            <button type="button"
              className={`hall-survival-notify ${survivalInterest ? 'is-on' : ''}`}
              aria-pressed={survivalInterest}
              onClick={() => {
                pressFeedback();
                const next = !survivalInterest;
                setSurvivalInterest(next);
                try { localStorage.setItem('myanrena_survival_interest', next ? '1' : '0'); } catch { /* ignore */ }
                if (next) soundEngine.playNotify();
              }}>
              {survivalInterest
                ? <><Check className="h-5 w-5" /> {isMy ? 'စာရင်းသွင်းပြီး — ထွက်လျှင် အသိပေးမည်' : 'You’re on the list — we’ll let you know'}</>
                : <><BellRing className="h-5 w-5" /> {isMy ? 'ထွက်လျှင် အသိပေးပါ' : 'Notify Me'}</>}
            </button>
          </div>
        )}

        {folder === 'arcade' && (
          <>
            <div className="hall-folder-bar">
              <button type="button" className="s2-back" onClick={() => { pressFeedback(); setFolder(null); }}
                aria-label={isMy ? 'ဂိမ်းခန်းမသို့ ပြန်မည်' : 'Back to Game Hall'}>
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h2 className="aaa-gold-text hall-folder-title"><Gamepad2 className="h-5 w-5" /> Arcade</h2>
              <span className="aaa-chip hall-chip">{isMy ? 'ဂိမ်း ၅ ခု' : '5 games'}</span>
            </div>
        <div className="hall-zones">
          {FULL_GAME_CARDS.map((game, index) => {
            const locked = Boolean(featureLocks?.[game.id]);
            const title = isMy ? game.titleMy : game.titleEn;
            const hallTitle = isMy ? HALL_TITLES[game.id].my : HALL_TITLES[game.id].en;
            const charName = isMy ? CHAR_NAMES[game.id].my : CHAR_NAMES[game.id].en;
            return (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.06 + index * 0.09, ease: 'easeOut' }}
                className="hall-zone"
                data-hall-game={game.id}
              >
                <button
                  type="button"
                  className="hall-char-btn"
                  aria-label={isMy ? `${charName.replace(/နှင့်$/, '')}ကို နှုတ်ဆက်မည်` : `Say hello to the ${title} character`}
                  onClick={() => greetCharacter(game.id)}
                >
                  <span className="hall-zone-char" aria-hidden="true">
                    <span className="hall-podium" />
                    <MotionCharacter
                      character={HALL_CHARACTERS[game.id].character}
                      motion={happyGame === game.id ? 'hall-happy' : HALL_CHARACTERS[game.id].idle}
                      delay={happyGame === game.id ? 0 : -index * 0.55}
                      className="hall-motion-wrap"
                    />
                  </span>
                </button>
                <button
                  type="button"
                  disabled={locked}
                  aria-label={locked ? `${title} — ${isMy ? 'ပိတ်ထားသည်' : 'locked'}` : `${isMy ? 'ကစားမည်' : 'Play'} ${title}`}
                  onClick={() => { if (locked) return; pressFeedback(); if (game.id === 'memory') setSelectedStage2(game.id); else setSelectedGame(game.id as GameType); }}
                  className="hall-nameplate"
                >
                  <GameBadgeIcon gameType={game.id} className="hall-nameplate-icon" />
                  <span className="hall-plate-text">
                    <span className="hall-game-title">{hallTitle}</span>
                    <span className="hall-char-name">{charName}</span>
                  </span>
                  <span aria-hidden="true" className={`aaa-btn-gold hall-play ${locked ? 'opacity-50 saturate-50' : ''}`}>
                    {locked ? <Lock className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                    {locked ? (isMy ? 'ပိတ်ထားသည်' : 'Locked') : isMy ? 'ကစားမည်' : 'PLAY'}
                  </span>
                </button>
              </motion.div>
            );
          })}
        </div>
          </>
        )}
      </div>
      <DailyPanel lang={lang} open={dailyOpen} onClose={() => setDailyOpen(false)} />
      {shopOpen && (
        <ShopView lang={lang} coins={currentUser?.coins || 0}
          onWallet={(dc, dx) => onWallet?.(dc, dx)}
          onClose={() => setShopOpen(false)} onNotify={onNotify} />
      )}
    </section>
  );
};
