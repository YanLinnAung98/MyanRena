import './styles/cyberArena.css';
import './lib/serverlessApi.ts';
import React, { Suspense } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Backpack,
  Bell,
  CheckCheck,
  ChevronRight,
  Clock,
  Gamepad2,
  Megaphone,
  RotateCcw,
  Settings,
  ShieldAlert,
  Swords,
  Trophy,
  Users,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { arrayRemove, arrayUnion, collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useArenaSocket } from './hooks/useArenaSocket.ts';
import { DEFAULT_LANDING_CONTENT } from './i18n/landingDefaults.ts';
import { TRANSLATIONS } from './i18n/translations.ts';
import { auth, db, isFirebaseConfigured, stripUndefined } from './lib/firebase.ts';
import {
  ACTIVE_USER_KEY,
  getPatchedLandingContent,
  normalizeGameId,
  readActiveSessionUser,
  saveActiveSessionUser,
} from './lib/serverlessApi.ts';
import type { Difficulty, GameType, LandingContent, Language, TurnTimeLimit, UserProfile } from './types.ts';
import { soundEngine } from './utils/sound.ts';
import { loadDaily, recordMission, type DailyState } from './utils/daily.ts';
import { dailyMergeDelta, type RoomGame } from './games/roomLogic.ts';
import { mergeDailyIntoCloudProfile } from './lib/onlineRoom.ts';
import { OnlineRoomView } from './components/OnlineRoomView.tsx';
import { Coins } from 'lucide-react';
import { MyanRenaCrestIcon, RankTierIcon } from './components/PremiumIcons.tsx';
import { getRankInfo } from './utils/rank.ts';
import { levelForXp, newlyUnlocked } from './games/stage2Logic.ts';
import { PREMIUM_BANNER_TEMPLATES, SVG_FRAME_TEMPLATES } from './utils/gameArtworks.ts';
import { AvatarWithFrame } from './components/AvatarWithFrame.tsx';
import { GameBootSequence } from './components/GameBootSequence.tsx';
import { LandingView } from './components/LandingView.tsx';
import { LobbyView } from './components/LobbyView.tsx';
import { MatchArena } from './components/MatchArena.tsx';
import { MatchmakingOverlay } from './components/MatchmakingOverlay.tsx';
import { SakarRoomLobby } from './components/SakarRoomLobby.tsx';
import { TournamentView } from './components/TournamentView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { SocialHub } from './components/SocialHub.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { PlayerProfileModal } from './components/PlayerProfileModal.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { SwUpdateBanner } from './components/ShareInstallPanel.tsx';
import { AchievementToasts } from './components/GameChrome.tsx';
import { BagToasts, BagView } from './components/BagView.tsx';
import { recordPlayed, recordResult } from './utils/playerProgress.ts';
import {
  BAG_EVENT, bagBadgeCount, equippedSkinVars, grantItem, loadBag, type BagState,
} from './utils/bag.ts';

const AdminPanel = React.lazy(() =>
  import('./components/AdminPanel.tsx').then((m) => ({ default: m.AdminPanel }))
);

class GlobalErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected application error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh-safe cyber-bg text-white flex items-center justify-center p-4">
          <div className="max-w-sm w-full cyber-panel rounded-2xl border border-amber-500/40 p-6 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
            <h2 className="text-base font-bold">MyanRena Recovery</h2>
            <p className="text-sm font-mono text-rose-300 break-words bg-[#070b13] p-3 rounded-xl">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem('vanguard_token');
                sessionStorage.removeItem('vanguard_token');
                localStorage.removeItem(ACTIVE_USER_KEY);
                window.location.reload();
              }}
              className="aaa-btn-gold w-full h-12 rounded-xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ပြန်လည်စတင်မည် (Reset Session)</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type LobbyTab = 'lobby' | 'tournaments' | 'leaderboard' | 'social' | 'bag' | 'profile';
const USE_SERVER_API = import.meta.env.VITE_USE_SERVER_API === 'true';

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('vanguard_token') || sessionStorage.getItem('vanguard_token');
}

function clearStoredToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('vanguard_token');
  sessionStorage.removeItem('vanguard_token');
  localStorage.removeItem(ACTIVE_USER_KEY);
}

function safeChallengeGameName(rawType: string | undefined, lang: Language): string {
  const norm = normalizeGameId(rawType);
  if (norm === 'connect4') return lang === 'my' ? '၄ လုံးတန်း' : '4 in a Row';
  if (norm === 'tictactoe') return 'Tic-Tac-Toe';
  if (norm === 'rps') return lang === 'my' ? 'ကျောက်တုံး စက္ကူ ကတ်ကြေး' : 'Rock Paper Scissors';
  return lang === 'my' ? 'ဉာဏ်စမ်းပဟေဠိ' : 'Wise Owl Quiz';
}

function hudPress() {
  soundEngine.playClick?.();
  soundEngine.vibrate(12);
}

function VanguardAppCore() {
  const [lang, setLang] = React.useState<Language>(() => {
    if (typeof window === 'undefined') return 'my';
    return localStorage.getItem('vanguard_lang') === 'en' ? 'en' : 'my';
  });
  const [bootFinished, setBootFinished] = React.useState(false);
  const [token, setToken] = React.useState<string | null>(readStoredToken);
  const [user, setUser] = React.useState<UserProfile | null>(null);
  const [bootstrapping, setBootstrapping] = React.useState(true);
  const [publicOnlineCount, setPublicOnlineCount] = React.useState(1);
  const [publicLandingContent, setPublicLandingContent] = React.useState<LandingContent>(() =>
    getPatchedLandingContent(DEFAULT_LANDING_CONTENT)
  );
  const [activeTab, setActiveTab] = React.useState<LobbyTab>('lobby');
  /* Village Defense runs full-screen: hub HUD + bottom nav hidden. */
  const [defenseFull, setDefenseFull] = React.useState(false);
  const [adminViewMode, setAdminViewMode] = React.useState<'admin' | 'lobby'>('admin');
  const [inspectUserId, setInspectUserId] = React.useState<string | null>(null);
  const [initialChatUserId, setInitialChatUserId] = React.useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [kickBanner, setKickBanner] = React.useState<string | null>(null);
  const [notiDrawerOpen, setNotiDrawerOpen] = React.useState(false);
  const [pendingFriendReqCount, setPendingFriendReqCount] = React.useState(0);
  const [nowTs, setNowTs] = React.useState(() => Date.now());
  const [acknowledgingWarning, setAcknowledgingWarning] = React.useState(false);
  const [onlineRoom, setOnlineRoom] = React.useState<{
    game?: RoomGame; autoCreate?: boolean; challengeName?: string;
  } | null>(null);
  const [dailyTotals, setDailyTotals] = React.useState<{ coins: number; xpBonus: number }>(() => {
    const d = loadDaily();
    return { coins: d.coins, xpBonus: d.xpBonus };
  });
  const [bagBadge, setBagBadge] = React.useState(() => bagBadgeCount(loadBag()));
  const userRef = React.useRef<UserProfile | null>(null);
  userRef.current = user;

  // Bag badge + equipped-skin CSS variables follow bag changes.
  React.useEffect(() => {
    const apply = (bag: BagState) => {
      setBagBadge(bagBadgeCount(bag));
      const vars = equippedSkinVars(bag);
      for (const [k, v] of Object.entries(vars)) {
        document.documentElement.style.setProperty(k, v);
      }
    };
    apply(loadBag());
    const onBag = (e: Event) => apply((e as CustomEvent<BagState>).detail);
    window.addEventListener(BAG_EVENT, onBag);
    return () => window.removeEventListener(BAG_EVENT, onBag);
  }, []);

  const t = TRANSLATIONS[lang];

  const handleChangeLang = React.useCallback((next: Language) => {
    setLang(next);
    if (typeof window !== 'undefined') localStorage.setItem('vanguard_lang', next);
  }, []);

  const handleLogout = React.useCallback(async () => {
    soundEngine.stopAmbientMusic();
    if (isFirebaseConfigured && auth) await signOut(auth).catch(() => {});
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearStoredToken();
    setToken(null);
    setUser(null);
    setAdminViewMode('admin');
  }, [token]);

  const handleKicked = React.useCallback((reason: string) => {
    soundEngine.stopAmbientMusic();
    if (isFirebaseConfigured && auth) void signOut(auth).catch(() => {});
    clearStoredToken();
    setToken(null);
    setUser(null);
    setAdminViewMode('admin');
    setKickBanner(reason);
  }, []);

  React.useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        if (!USE_SERVER_API && isFirebaseConfigured && auth) {
          await new Promise<void>((resolve) => {
            let unsubscribe = () => {};
            unsubscribe = onAuthStateChanged(auth, () => {
              unsubscribe();
              resolve();
            });
          });
        }
        const bootRes = await fetch('/api/bootstrap').catch(() => null);
        if (bootRes?.ok && active) {
          const boot = await bootRes.json();
          setPublicOnlineCount(Number(boot.onlineCount || 1));
          if (boot.landingContent) {
            setPublicLandingContent(getPatchedLandingContent(boot.landingContent as LandingContent));
          }
        }
        const initialToken = readStoredToken();
        if (initialToken && active) {
          if (USE_SERVER_API) {
            // Always validate stored sessions with the backend; never trust a cached admin role.
            const meRes = await fetch('/api/auth/me', {
              headers: { Authorization: `Bearer ${initialToken}` },
            }).catch(() => null);
            if (meRes?.ok && active) {
              const me = await meRes.json();
              if (me.user) setUser(me.user as UserProfile);
              else {
                clearStoredToken();
                setToken(null);
              }
            } else if (active) {
              clearStoredToken();
              setToken(null);
            }
          } else {
            const saved = readActiveSessionUser();
            if (saved) {
              setUser({ ...saved, role: 'player', isAdmin: false } as UserProfile);
            } else {
              const meRes = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${initialToken}` },
              }).catch(() => null);
              if (meRes?.ok && active) {
                const me = await meRes.json();
                if (me.user) setUser({ ...me.user, role: 'player', isAdmin: false } as UserProfile);
              } else if (active) {
                clearStoredToken();
                setToken(null);
              }
            }
          }
        }
      } finally {
        if (active) setBootstrapping(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  // Live Incoming Friend Request Counter for Social Tab Badge
  React.useEffect(() => {
    if (!user?.id) {
      setPendingFriendReqCount(0);
      return;
    }

    if (USE_SERVER_API && token) {
      let active = true;
      const refreshCount = async () => {
        try {
          const response = await fetch('/api/social', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!response.ok) return;
          const social = await response.json();
          if (active) {
            setPendingFriendReqCount(Array.isArray(social.incomingRequests) ? social.incomingRequests.length : 0);
          }
        } catch (error) {
          console.warn('Friend request count refresh failed:', error);
        }
      };
      void refreshCount();
      const timer = window.setInterval(() => void refreshCount(), 7000);
      return () => {
        active = false;
        window.clearInterval(timer);
      };
    }

    if (!isFirebaseConfigured || !db) {
      setPendingFriendReqCount(0);
      return;
    }
    const incomingRequestsQuery = query(
      collection(db, 'friendRequests'),
      where('toUserId', '==', user.id)
    );
    const unsub = onSnapshot(incomingRequestsQuery, (snap) => {
      let count = 0;
      snap.forEach((d) => {
        const request = d.data();
        if (request.toUserId === user.id && request.status === 'pending') count += 1;
      });
      setPendingFriendReqCount(count);
    });
    return () => unsub();
  }, [user?.id, token]);

  const socket = useArenaSocket({
    token: user ? token : null,
    lang,
    onUserUpdate: React.useCallback(
      (nextUser: UserProfile) => {
        const enforced = USE_SERVER_API
          ? nextUser
          : ({ ...nextUser, role: 'player', isAdmin: false } as UserProfile);
        // Never let a cloud refresh erase locally merged daily coins.
        const localCoins = userRef.current?.id === enforced.id ? userRef.current.coins || 0 : 0;
        if (localCoins > (enforced.coins || 0)) enforced.coins = localCoins;
        setUser(enforced);
      },
      [token]
    ),
    onKicked: handleKicked,
  });

  const suspendedUntilMs = user?.suspendedUntil ? Date.parse(user.suspendedUntil) : 0;

  // Daily missions: track real matches (play / win) once per match id.
  const dailyTrackedRef = React.useRef<{ played: Set<string>; won: Set<string> }>({ played: new Set(), won: new Set() });
  React.useEffect(() => {
    const m = socket.activeMatch;
    if (!m?.id || !user?.id) return;
    if (!dailyTrackedRef.current.played.has(m.id)) {
      dailyTrackedRef.current.played.add(m.id);
      recordMission('play');
      recordPlayed(normalizeGameId(m.gameType));
    }
    if (m.status === 'finished' && m.winnerId === user.id && !dailyTrackedRef.current.won.has(m.id)) {
      dailyTrackedRef.current.won.add(m.id);
      recordMission('win');
    }
    if (m.status === 'finished') {
      recordResult(normalizeGameId(m.gameType),
        m.isDraw ? 'draw' : m.winnerId === user.id ? 'win' : 'loss',
        { key: `match:${m.id}` });
    }
  }, [socket.activeMatch, user?.id]);

  // Stage 2: XP awards from Memory Match + level-up ceremony.
  const [levelUp, setLevelUp] = React.useState<{
    level: number; tier: string; frames: string[]; banners: string[];
  } | null>(null);
  const seenLevelRef = React.useRef<{ userId: string; xp: number } | null>(null);
  React.useEffect(() => {
    if (!user?.id) return;
    const xp = user.xp || 0;
    const key = `myanrena_seen_level_${user.id}`;
    let seenXp: number | null = null;
    try {
      const raw = localStorage.getItem(key);
      seenXp = raw === null ? null : Number(raw);
    } catch { seenXp = null; }
    if (seenXp === null || !Number.isFinite(seenXp)) {
      try { localStorage.setItem(key, String(xp)); } catch { /* ignore */ }
      seenLevelRef.current = { userId: user.id, xp };
      return;
    }
    if (xp > seenXp && levelForXp(xp) > levelForXp(seenXp)) {
      const frames = newlyUnlocked(SVG_FRAME_TEMPLATES, seenXp, xp)
        .map((f) => (lang === 'my' ? f.nameMy : f.name));
      const banners = newlyUnlocked(PREMIUM_BANNER_TEMPLATES, seenXp, xp)
        .map((b) => (lang === 'my' ? b.nameMy : b.name));
      setLevelUp({ level: levelForXp(xp), tier: getRankInfo(xp).tier, frames, banners });
      soundEngine.playWin();
      // Level-up reward lands in the bag.
      grantItem('coin-pack');
      grantItem('streak-shield');
    }
    if (xp !== seenXp) {
      try { localStorage.setItem(key, String(xp)); } catch { /* ignore */ }
    }
    seenLevelRef.current = { userId: user.id, xp };
  }, [user?.id, user?.xp, lang]);

  const handleAwardXp = React.useCallback((xp: number, won: boolean) => {
    if (!user || xp <= 0) return;
    const next = {
      ...user,
      xp: (user.xp || 0) + xp,
      wins: (user.wins || 0) + (won ? 1 : 0),
      losses: (user.losses || 0) + (won ? 0 : 1),
    } as UserProfile;
    saveActiveSessionUser(next);
    setUser(next);
    if (isFirebaseConfigured && db && !String(user.id).startsWith('guest_')) {
      updateDoc(doc(db, 'users', user.id), {
        xp: next.xp, wins: next.wins, losses: next.losses, updatedAt: serverTimestamp(),
      }).catch(() => { /* local copy already saved */ });
    }
  }, [user]);

  // Stage 3: merge daily coins/XP into the profile exactly once per claim.
  React.useEffect(() => {
    const onDaily = (e: Event) => {
      const d = (e as CustomEvent<DailyState>).detail;
      if (d) setDailyTotals({ coins: d.coins, xpBonus: d.xpBonus });
    };
    window.addEventListener('myanrena-daily', onDaily);
    return () => window.removeEventListener('myanrena-daily', onDaily);
  }, []);

  React.useEffect(() => {
    if (!user?.id) return;
    const markerKey = `myanrena_daily_merged_${user.id}`;
    let marker = { coins: 0, xp: 0 };
    try {
      const raw = localStorage.getItem(markerKey);
      if (raw) marker = { ...marker, ...JSON.parse(raw) };
    } catch { /* fresh marker */ }
    const delta = dailyMergeDelta(dailyTotals, marker);
    if (delta.coins <= 0 && delta.xp <= 0) return;
    try {
      localStorage.setItem(markerKey, JSON.stringify({ coins: dailyTotals.coins, xp: dailyTotals.xpBonus }));
    } catch { /* ignore */ }
    const next = {
      ...user,
      coins: (user.coins || 0) + delta.coins,
      xp: (user.xp || 0) + delta.xp,
    } as UserProfile;
    saveActiveSessionUser(next);
    setUser(next);
    void mergeDailyIntoCloudProfile(user.id, { coins: next.coins || 0, xp: next.xp || 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, dailyTotals]);

  // Background music starts after first interaction (autoplay policy).
  React.useEffect(() => {
    const unlock = () => soundEngine.unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  React.useEffect(() => {
    if (!suspendedUntilMs || suspendedUntilMs <= Date.now()) return;
    setNowTs(Date.now());
    const id = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [suspendedUntilMs]);

  const handleAcknowledgeWarning = React.useCallback(
    async (warningId: string) => {
      setAcknowledgingWarning(true);
      try {
        await socket.dismissWarningLocal(warningId);
      } finally {
        setAcknowledgingWarning(false);
      }
    },
    [socket]
  );

  // All Hooks declared before conditional returns
  const mergedLeaderboard = React.useMemo(() => {
    if (!user) return socket.leaderboard;
    const exists = socket.leaderboard.some((u) => u.id === user.id);
    return exists ? socket.leaderboard : [...socket.leaderboard, user];
  }, [socket.leaderboard, user]);

  const handleAuthenticated = (nextToken: string, nextUser: UserProfile, rememberMe: boolean) => {
    clearStoredToken();
    const isAdminAccount = USE_SERVER_API && nextUser.role === 'admin';
    const cleanProfile = {
      ...nextUser,
      role: isAdminAccount ? 'admin' : 'player',
      isAdmin: isAdminAccount,
      frameId: isAdminAccount ? 'legend' : nextUser.frameId || 'bronze',
    } as UserProfile;

    saveActiveSessionUser(cleanProfile);
    if (rememberMe) localStorage.setItem('vanguard_token', nextToken);
    else sessionStorage.setItem('vanguard_token', nextToken);

    setKickBanner(null);
    setToken(nextToken);
    setUser(cleanProfile);
    setActiveTab('lobby');
    setAdminViewMode(isAdminAccount ? 'admin' : 'lobby');
  };

  const handleStartBot = async (
    gameType: GameType,
    difficulty: Difficulty,
    bestOf: 3 | 5 = 3,
    turnTimeLimit?: TurnTimeLimit
  ) => {
    if (!token) return;
    const res = await fetch('/api/matches/bot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ gameType, difficulty, bestOf, turnTimeLimit }),
    });
    const data = await res.json();
    if (!res.ok) socket.pushToast('error', data.error || 'Unable to start bot match.');
    else if (data.match && !USE_SERVER_API) socket.setActiveMatch(data.match);
  };

  const handleJoinTournament = async (tid: string) => {
    if (!user) return;
    if (USE_SERVER_API) {
      const response = await fetch(`/api/tournaments/${encodeURIComponent(tid)}/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token || ''}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) socket.pushToast('error', data.error || 'Unable to join tournament.');
      else socket.pushToast('success', 'ပြိုင်ပွဲစာရင်း သွင်းပြီးပါပြီ!');
      return;
    }
    if (socket.featureLocks.tournaments) {
      socket.pushToast('error', 'ပြိုင်ပွဲစနစ်ကို Admin မှ ယာယီပိတ်ထားပါသည်။');
      return;
    }
    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, 'tournaments', tid), { participants: arrayUnion(user.id) });
      } catch (error) {
        console.error('Tournament join failed:', error);
        socket.pushToast('error', 'ပြိုင်ပွဲစာရင်းသွင်းမှု မအောင်မြင်ပါ။ Firestore Rules သို့မဟုတ် အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပါ။');
        return;
      }
    } else {
      socket.pushToast('error', 'Firebase ချိတ်ဆက်မှု မရရှိသေးပါ။');
      return;
    }
    socket.pushToast('success', 'ပြိုင်ပွဲစာရင်း သွင်းပြီးပါပြီ!');
  };

  const handleLeaveTournament = async (tid: string) => {
    if (!user) return;
    if (USE_SERVER_API) {
      const response = await fetch(`/api/tournaments/${encodeURIComponent(tid)}/leave`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token || ''}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) socket.pushToast('error', data.error || 'Unable to leave tournament.');
      else socket.pushToast('info', 'ပြိုင်ပွဲစာရင်းမှ ထွက်ခွာပြီးပါပြီ။');
      return;
    }
    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, 'tournaments', tid), { participants: arrayRemove(user.id) });
      } catch (error) {
        console.error('Tournament leave failed:', error);
        socket.pushToast('error', 'ပြိုင်ပွဲမှ ထွက်ခွာမှု မအောင်မြင်ပါ။ Firestore Rules သို့မဟုတ် အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပါ။');
        return;
      }
    } else {
      socket.pushToast('error', 'Firebase ချိတ်ဆက်မှု မရရှိသေးပါ။');
      return;
    }
    socket.pushToast('info', 'ပြိုင်ပွဲစာရင်းမှ ထွက်ခွာပြီးပါပြီ။');
  };

  const handleLaunchBracketMatch = async (tournament: any, matchupId?: string) => {
    if (!user || !tournament) return;
    const matchups = Array.isArray(tournament.matchups) ? tournament.matchups : [];
    const matchup = matchupId
      ? matchups.find((item: any) => item.id === matchupId)
      : matchups.find((item: any) =>
          item.status !== 'finished' &&
          (item.player1Id === user.id || item.player2Id === user.id)
        );
    if (!matchup || matchup.status === 'finished') {
      socket.pushToast('info', 'သင့်အတွက် ကစားရန် ပွဲစဉ် မရှိသေးပါ။');
      return;
    }
    if (matchup.player1Id !== user.id && matchup.player2Id !== user.id) {
      socket.pushToast('error', 'ဤပွဲစဉ်တွင် သင်ပါဝင်ထားခြင်း မရှိပါ။');
      return;
    }
    if (!matchup.matchId || !isFirebaseConfigured || !db) {
      socket.pushToast('error', 'ပွဲစဉ်အချက်အလက်ကို Firebase မှ ရယူ၍ မရပါ။');
      return;
    }
    try {
      const matchSnap = await getDoc(doc(db, 'matches', matchup.matchId));
      if (!matchSnap.exists()) {
        socket.pushToast('error', 'ပွဲစဉ်ကို မတွေ့ပါ။ Admin ထံ အသိပေးပါ။');
        return;
      }
      const match = matchSnap.data() as any;
      const playerIds = Array.isArray(match.players) ? match.players.map((p: any) => p?.id) : [];
      if (!playerIds.includes(user.id) || !playerIds.includes(matchup.player1Id === user.id ? matchup.player2Id : matchup.player1Id)) {
        socket.pushToast('error', 'ပွဲစဉ်ကစားသမား အချက်အလက် မကိုက်ညီပါ။');
        return;
      }
      if (match.status === 'finished') {
        socket.pushToast('info', 'ဤပွဲစဉ် ပြီးဆုံးသွားပါပြီ။');
        return;
      }
      socket.setActiveMatch(match);
      socket.pushToast('success', 'ပြိုင်ပွဲပွဲစဉ်ထဲ ဝင်ရောက်ပြီးပါပြီ။');
    } catch (error) {
      console.error('Tournament match launch failed:', error);
      socket.pushToast('error', 'ပွဲစဉ်ဖွင့်မရပါ။ Firestore Rules နှင့် အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပါ။');
    }
  };

  // Strictly sends a Pending Mutual Friend Request (never auto-adds without recipient acceptance)
  const handleSendFriendRequest = async (targetUserId: string) => {
    if (!user || targetUserId === user.id) return;
    if (USE_SERVER_API) {
      const response = await fetch('/api/social/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token || ''}` },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) socket.pushToast('error', data.error || 'Unable to send friend request.');
      else socket.pushToast('success', 'Friend Request ပေးပို့ပြီးပါပြီ။');
      return;
    }
    const target = mergedLeaderboard.find((u) => u.id === targetUserId);
    const reqId = `${user.id}__${targetUserId}`;
    const payload = stripUndefined({
      id: reqId,
      fromUserId: user.id,
      fromName: user.displayName,
      fromGameId: user.gameId,
      fromAvatarUrl: user.avatarUrl || '',
      fromFrameId: user.frameId || 'bronze',
      toUserId: targetUserId,
      toName: target?.displayName || 'Player',
      toGameId: target?.gameId || '',
      status: 'pending',
      createdAtMs: Date.now(),
    });

    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'friendRequests', reqId), payload).catch(() => {});
    }
    socket.pushToast('success', 'Friend Request ပေးပို့ပြီးပါပြီ (တစ်ဖက်က လက်ခံမှ မိတ်ဆွေဖြစ်ပါမည်)');
  };

  const handleStartSakarSolo = async (category?: string) => {
    if (!token) return;
    const res = await fetch('/api/sakar/solo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ category: category || 'all' }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) socket.pushToast('error', data.error || 'Unable to start Sakar-Htar.');
    else if (data.match && !USE_SERVER_API) socket.setActiveMatch(data.match);
  };

  const handleCreateSakarRoom = async (title: string, maxPlayers: number, gameType: GameType = 'sakarhtar') => {
    if (!token) return;
    if (socket.featureLocks.customRooms) {
      socket.pushToast('error', 'Custom Room ကို Admin မှ ယာယီပိတ်ထားပါသည်။');
      return;
    }
    const res = await fetch('/api/sakar/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title, maxPlayers, gameType }),
    });
    const data = await res.json();
    if (data.room) {
      socket.setRoomChat([]);
      socket.setCurrentRoom(data.room);
    }
  };

  const handleJoinSakarRoom = async (codeOrId: string) => {
    if (!token) return;
    if (socket.featureLocks.customRooms) {
      socket.pushToast('error', 'Custom Room ကို Admin မှ ယာယီပိတ်ထားပါသည်။');
      return;
    }
    const res = await fetch('/api/sakar/rooms/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ roomId: codeOrId }),
    });
    const data = await res.json();
    if (!res.ok) socket.pushToast('error', data.error || 'Unable to join room.');
    else if (data.room) {
      socket.setRoomChat(data.room.chat || []);
      socket.setCurrentRoom(data.room);
    }
  };

  const handleLeaveSakarRoom = async () => {
    if (!token || !socket.currentRoom) return;
    await fetch(`/api/sakar/rooms/${socket.currentRoom.id}/leave`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    socket.setCurrentRoom(null);
    socket.setRoomChat([]);
  };

  const handleKickSakarRoomPlayer = async (targetUserId: string) => {
    if (!token || !socket.currentRoom) return;
    const res = await fetch(`/api/sakar/rooms/${socket.currentRoom.id}/kick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ userId: targetUserId }),
    });
    const data = await res.json();
    if (data.room) socket.setCurrentRoom(data.room);
  };

  const handleStartSakarRoomMatch = async () => {
    if (!token || !socket.currentRoom) return;
    const res = await fetch(`/api/sakar/rooms/${socket.currentRoom.id}/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.match) {
      socket.setCurrentRoom(null);
      if (!USE_SERVER_API) socket.setActiveMatch(data.match);
    }
  };

  const handleRematch = () => {
    const m = socket.activeMatch;
    if (!m) return;
    const g = normalizeGameId(m.gameType);
    hudPress();
    socket.setActiveMatch(null);
    if (g === 'sakarhtar' && !m.isRealtimePvp) void handleStartSakarSolo(m.category);
    else if (m.isRealtimePvp) void socket.joinQueue(g, m.bestOf || 3, m.turnTimeLimit || 20);
    else void handleStartBot(g, m.difficulty || 'medium', m.bestOf || 3, m.turnTimeLimit || 20);
  };
  const handleChangeSettings = () => {
    const m = socket.activeMatch;
    hudPress();
    if (m) {
      try { sessionStorage.setItem('myanrena_open_setup', normalizeGameId(m.gameType)); } catch { /* ignore */ }
    }
    socket.setActiveMatch(null);
    setActiveTab('lobby');
  };

  const rootClass = lang === 'my' ? 'lang-my' : '';

  if (!bootFinished) {
    return <GameBootSequence lang={lang} onComplete={() => setBootFinished(true)} />;
  }

  if (bootstrapping) {
    return (
      <div className={`min-h-dvh-safe cyber-bg flex items-center justify-center text-sm text-amber-300 ${rootClass}`}>
        {t.common.loading}
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className={`${rootClass} h-full flex flex-col`}>
        {kickBanner && (
          <div className="bg-rose-500/15 border-b border-rose-500/40 px-4 py-2.5 text-sm text-rose-200 flex items-center justify-between gap-4">
            <span>{kickBanner}</span>
            <button
              type="button"
              onClick={() => setKickBanner(null)}
              aria-label={lang === 'my' ? 'ပိတ်မည်' : 'Dismiss'}
              className="aaa-press text-rose-200 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}
        <LandingView
          lang={lang}
          onlineCount={publicOnlineCount}
          landingContent={publicLandingContent}
          onAuthenticated={handleAuthenticated}
        />
      </div>
    );
  }

  const isActualAdmin = USE_SERVER_API && user.role === 'admin';

  if (socket.maintenanceMode && !isActualAdmin) {
    return (
      <div className={`min-h-dvh-safe cyber-bg text-slate-100 flex items-center justify-center p-4 ${rootClass}`}>
        <div className="max-w-md w-full cyber-panel rounded-2xl border border-amber-400/50 p-7 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
            <Wrench className="w-7 h-7 text-amber-400 animate-pulse" />
          </div>
          <h2 className="text-xl font-display font-bold text-white">{lang === 'my' ? 'စနစ် ပြုပြင်ထိန်းသိမ်းနေသည်' : 'System Maintenance'}</h2>
          <p className="text-sm text-amber-100/90 leading-relaxed">{socket.maintenanceMessage}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="aaa-btn-navy w-full h-12 rounded-xl text-sm font-extrabold cursor-pointer"
          >
            {lang === 'my' ? 'ထွက်မည်' : 'Sign Out'}
          </button>
        </div>
      </div>
    );
  }

  if (isActualAdmin && adminViewMode === 'admin') {
    return (
      <div className={`${rootClass} h-full overflow-y-auto`}>
        <Suspense
          fallback={
            <div className="min-h-screen cyber-bg flex items-center justify-center text-sm text-amber-300">
              {t.common.loading}
            </div>
          }
        >
          <AdminPanel
            token={token}
            currentUser={user}
            livePingMs={socket.pingMs}
            lang={lang}
            onChangeLang={handleChangeLang}
            onSwitchToLobby={() => setAdminViewMode('lobby')}
            landingContent={socket.landingContent}
            onLandingUpdated={socket.setLandingContent}
            onLogout={handleLogout}
            onNotify={socket.pushToast}
          />
        </Suspense>
        <ToastStack toasts={socket.toasts} />
      </div>
    );
  }

  const navItems: { id: LobbyTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'lobby', label: t.nav.lobby, icon: <span className="nav-icon nav-icon-cyan"><Gamepad2 className="w-6 h-6" /></span> },
    { id: 'tournaments', label: t.nav.tournaments, icon: <span className="nav-icon nav-icon-violet"><Swords className="w-6 h-6" /></span> },
    { id: 'leaderboard', label: t.nav.leaderboard, icon: <span className="nav-icon nav-icon-gold"><Trophy className="w-6 h-6" /></span> },
    { id: 'social', label: t.nav.social, icon: <span className="nav-icon nav-icon-emerald"><Users className="w-6 h-6" /></span>, badge: pendingFriendReqCount },
    { id: 'bag', label: lang === 'my' ? 'အိတ်' : 'Bag', icon: <span className="nav-icon nav-icon-rose"><Backpack className="w-6 h-6" /></span>, badge: bagBadge },
  ];
  // Phone bottom nav: Lobby is the raised center medallion.
  const mobileNavItems = [navItems[1], navItems[3], navItems[0], navItems[2], navItems[4]];
  const rankInfo = getRankInfo(user.xp || 0);
  const goTab = (tab: LobbyTab) => {
    hudPress();
    setActiveTab(tab);
  };

  const handleUserProfileUpdated = (updated: UserProfile) => {
    const enforced = isActualAdmin ? updated : { ...updated, role: 'player' as const, isAdmin: false };
    saveActiveSessionUser(enforced);
    setUser(enforced);
  };

  // Bag wallet: opening packs / buying skins moves coins + XP on the profile.
  const handleBagWallet = (deltaCoins: number, deltaXp: number) => {
    const next = {
      ...user,
      coins: Math.max(0, (user.coins || 0) + deltaCoins),
      xp: Math.max(0, (user.xp || 0) + deltaXp),
    } as UserProfile;
    saveActiveSessionUser(next);
    setUser(next);
  };

  return (



    <div className={`mr-app-shell cyber-bg text-slate-100 ${rootClass}`}>

      {!defenseFull && (
      <header className="mr-app-header aaa-hud sticky top-0 z-30 shrink-0">
        <div className="relative mx-auto flex h-[4.25rem] max-w-[1440px] items-center justify-between gap-2 px-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* Player HUD plate: avatar+frame, name, level/XP bar, rank crest */}
            <button
              type="button"
              onClick={() => goTab('profile')}
              aria-label={lang === 'my' ? `ကိုယ်ရေးအချက်အလက် ဖွင့်မည် — ${user.displayName}` : `Open profile — ${user.displayName}`}
              aria-current={activeTab === 'profile' ? 'page' : undefined}
              className="aaa-player-plate aaa-press flex min-w-0 items-center gap-2.5 rounded-2xl py-1.5 pl-1.5 pr-2 text-left cursor-pointer"
            >
              <span className="relative shrink-0">
                <AvatarWithFrame
                  avatarUrl={user.avatarUrl}
                  frameId={user.frameId}
                  frames={socket.frames}
                  displayName={user.displayName}
                  size="md"
                />
                <span className="aaa-level-badge absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-amber-200/70 bg-[#241503] px-1.5 py-px text-[11px] font-black leading-tight text-amber-200 shadow">
                  Lv.{rankInfo.level}
                </span>
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="max-w-[7.5rem] truncate text-sm font-extrabold leading-tight text-white sm:max-w-[11rem] sm:text-base">
                    {user.displayName}
                  </span>
                  <RankTierIcon tier={rankInfo.tier} className="h-5 w-5 shrink-0" />
                  <span className={`hidden text-xs font-extrabold sm:inline ${rankInfo.colorClass}`}>
                    {rankInfo.tier}
                  </span>
                </span>
                <span
                  className="aaa-xpbar mt-1.5 block h-2.5 w-28 sm:w-40"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={rankInfo.xpForNextLevel}
                  aria-valuenow={rankInfo.xpInLevel}
                  aria-label={lang === 'my' ? 'အဆင့်တိုးတက်မှု' : 'Level progress'}
                >
                  <span style={{ width: `${rankInfo.progressPct}%` }} />
                </span>
                <span className="mt-0.5 block text-[11px] font-bold tabular-nums leading-tight text-amber-200/90">
                  {rankInfo.xpInLevel}/{rankInfo.xpForNextLevel} XP
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-amber-300/90" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => goTab('lobby')}
              aria-label={lang === 'my' ? 'ဂိမ်းခန်းမသို့' : 'Go to Game Hall'}
              className="aaa-press hidden shrink-0 cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 font-display text-base font-extrabold tracking-wide text-amber-100 md:inline-flex"
            >
              <MyanRenaCrestIcon className="h-8 w-8 shrink-0" />
              <span className="hidden xl:inline">MYANRENA</span>
            </button>

            <nav className="mr-desktop-nav hidden lg:flex items-center gap-1.5 text-sm font-bold" aria-label={lang === 'my' ? 'အဓိက မီနူး' : 'Main navigation'}>
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`aaa-press relative flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 ${
                      active
                        ? 'bg-white/[0.07] text-white ring-1 ring-amber-300/40 shadow-[0_6px_20px_rgba(245,158,11,.1)]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span className={active ? 'nav-icon-active' : ''}>{item.icon}</span>
                    <span>{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-extrabold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {isActualAdmin && (
              <button
                type="button"
                onClick={() => { hudPress(); setAdminViewMode('admin'); }}
                className="aaa-btn-gold flex h-11 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-black"
              >
                <ShieldAlert className="h-5 w-5" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}

            <div className="s3-hud-coins" aria-label={lang === 'my' ? `ဒင်္ဂါး ${user.coins || 0}` : `${user.coins || 0} coins`}>
              <Coins className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span className="tabular-nums">{user.coins || 0}</span>
            </div>

            <div className="hidden items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-[#0d1322] px-2.5 py-2 font-mono text-xs font-bold text-emerald-300 md:flex" aria-label={lang === 'my' ? 'ချိတ်ဆက်မှုအမြန်နှုန်း' : 'Connection ping'}>
              <Wifi className="h-4 w-4 text-emerald-400" />
              <span className="tabular-nums">{socket.pingMs}ms</span>
            </div>

            <button
              type="button"
              onClick={() => { hudPress(); setNotiDrawerOpen((v) => !v); }}
              aria-label={lang === 'my' ? 'အသိပေးချက်များ' : 'Notifications'}
              aria-expanded={notiDrawerOpen}
              className="aaa-icon-btn relative cursor-pointer"
            >
              <Bell className="h-5 w-5" />
              {socket.unreadNotiCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-extrabold text-white animate-bounce">
                  {socket.unreadNotiCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => { hudPress(); setSettingsOpen(true); }}
              aria-label={lang === 'my' ? 'ဂိမ်း ဆက်တင်' : 'Game Settings'}
              className="aaa-icon-btn cursor-pointer"
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>
      )}

      <AnimatePresence>
        {socket.announcement && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="bg-amber-500/15 border-b border-amber-400/40 px-4 py-2 shrink-0"
          >
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm min-w-0">
                <Megaphone className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-bold text-amber-300">{socket.announcement.title}:</span>
                <span className="text-slate-100 truncate">{socket.announcement.message}</span>
              </div>
              <button
                type="button"
                onClick={() => socket.setAnnouncement(null)}
                aria-label={lang === 'my' ? 'ပိတ်မည်' : 'Dismiss'}
                className="aaa-press text-slate-300 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {suspendedUntilMs > nowTs && (
        <div className="bg-rose-500/15 border-b border-rose-500/40 px-4 py-1.5 shrink-0">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-sm">
            <span className="font-bold text-rose-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              {t.moderation.suspendedBannerTitle}
            </span>
            <span className="font-mono text-rose-200 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatCountdown(suspendedUntilMs - nowTs)}
            </span>
          </div>
        </div>
      )}

      <main className={`mr-main ${!socket.activeMatch && !onlineRoom && !defenseFull ? 'mr-main--nav' : ''}`}>
        {socket.activeMatch ? (
          <MatchArena
            key={socket.activeMatch.id}
            lang={lang}
            token={token}
            match={socket.activeMatch}
            currentUser={user}
            frames={socket.frames}
            featureLocks={socket.featureLocks}
            chatMessages={socket.matchChat}
            onMove={socket.sendMove}
            onForfeit={socket.forfeitMatch}
            onSendChat={socket.sendMatchChat}
            onLeaveFinished={() => socket.setActiveMatch(null)}
            onRematch={handleRematch}
            onChangeSettings={handleChangeSettings}
            onNotify={socket.pushToast}
          />
        ) : onlineRoom ? (
          <OnlineRoomView
            lang={lang}
            currentUser={user}
            presetGame={onlineRoom.game}
            autoCreate={onlineRoom.autoCreate}
            challengeName={onlineRoom.challengeName}
            onClose={() => setOnlineRoom(null)}
            onAwardXp={handleAwardXp}
          />
        ) : activeTab === 'lobby' && socket.currentRoom ? (
          <SakarRoomLobby
            lang={lang}
            room={socket.currentRoom}
            currentUser={user}
            frames={socket.frames}
            featureLocks={socket.featureLocks}
            chatMessages={socket.roomChat}
            onLeaveRoom={handleLeaveSakarRoom}
            onStartMatch={handleStartSakarRoomMatch}
            onKickPlayer={handleKickSakarRoomPlayer}
            onSendChat={socket.sendRoomChat}
          />
        ) : activeTab === 'lobby' ? (
          <LobbyView
            lang={lang}
            landingContent={socket.landingContent}
            currentUser={user}
            onlinePlayers={socket.onlinePlayers}
            frames={socket.frames}
            featureLocks={socket.featureLocks}
            matchmakingSettings={socket.matchmakingSettings}
            queuedGame={socket.queuedGame}
            sakarQuickCount={socket.sakarQuickCount}
            openRooms={socket.openRooms}
            onStartBot={handleStartBot}
            onJoinQueue={socket.joinQueue}
            onLeaveQueue={socket.leaveQueue}
            onStartSakarSolo={handleStartSakarSolo}
            onJoinSakarQuick={socket.joinSakarQuick}
            onStartSakarQuickNow={socket.startSakarQuickNow}
            onCreateSakarRoom={handleCreateSakarRoom}
            onJoinSakarRoom={handleJoinSakarRoom}
            onSendChallenge={socket.sendChallenge}
            onInspectPlayer={(id) => setInspectUserId(id)}
            onAddFriend={handleSendFriendRequest}
            onAwardXp={handleAwardXp}
            onOpenOnlineRoom={(game) => setOnlineRoom({ game })}
            onWallet={handleBagWallet}
            onNotify={socket.pushToast}
            onDefenseFullChange={setDefenseFull}
          />
        ) : activeTab === 'tournaments' ? (
          <TournamentView
            lang={lang}
            tournaments={socket.tournaments}
            featureLocks={socket.featureLocks}
            currentUser={user}
            frames={socket.frames}
            onJoin={handleJoinTournament}
            onLeave={handleLeaveTournament}
            onLaunchBracketMatch={handleLaunchBracketMatch}
            onAwardXp={handleAwardXp}
            onNotify={socket.pushToast}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView
            lang={lang}
            leaderboard={mergedLeaderboard}
            currentUser={user}
            frames={socket.frames}
            onInspectPlayer={(id) => setInspectUserId(id)}
          />
        ) : activeTab === 'social' ? (
          <SocialHub
            lang={lang}
            token={token}
            currentUser={user}
            allUsers={mergedLeaderboard}
            frames={socket.frames}
            featureLocks={socket.featureLocks}
            socialRefreshTick={socket.socialRefreshTick}
            initialChatUserId={initialChatUserId}
            onClearInitialChat={() => setInitialChatUserId(null)}
            onUserUpdated={handleUserProfileUpdated}
            onInspectPlayer={(id) => setInspectUserId(id)}
            onChallenge={(id, gt) => socket.sendChallenge(id, gt)}
            onNotify={socket.pushToast}
            onChallengeByCode={(friendName, game) => setOnlineRoom({ game, autoCreate: true, challengeName: friendName })}
          />
        ) : activeTab === 'bag' ? (
          <BagView
            lang={lang}
            user={user}
            frames={socket.frames}
            onUserUpdated={handleUserProfileUpdated}
            onWallet={handleBagWallet}
            onNotify={socket.pushToast}
          />
        ) : (
          <div className="mr-profile-layer">
            <div className="mr-profile-bar">
              <button type="button" className="s2-back" onClick={() => goTab('lobby')}
                aria-label={lang === 'my' ? 'ဂိမ်းခန်းမသို့ ပြန်မည်' : 'Back to Game Hall'}>
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h1 className="aaa-gold-text mr-profile-bar-title">
                {lang === 'my' ? 'ကိုယ်ရေးအချက်အလက်' : 'Profile'}
              </h1>
              <button type="button" className="aaa-icon-btn"
                onClick={() => { hudPress(); setSettingsOpen(true); }}
                aria-label={lang === 'my' ? 'ဂိမ်း ဆက်တင်' : 'Game Settings'}>
                <Settings className="h-5 w-5" />
              </button>
            </div>
            <ProfileView
              lang={lang}
              token={token}
              user={user}
              frames={socket.frames}
              onUserUpdated={handleUserProfileUpdated}
              onNotify={socket.pushToast}
            />
          </div>
        )}
      </main>

      {levelUp && (
        <div className="s2-ceremony" role="dialog" aria-modal="true"
          aria-label={lang === 'my' ? 'အဆင့်တက်ပါပြီ' : 'Level up'}>
          <motion.div className="s2-ceremony-card aaa-frame"
            initial={{ scale: 0.85, y: 30 }} animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}>
            <div className="s2-sparkles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</div>
            <Award className="s2-trophy" aria-hidden="true" />
            <h2 className="aaa-gold-text s2-ceremony-title">
              {lang === 'my' ? 'အဆင့်တက်ပါပြီ!' : 'LEVEL UP!'}
            </h2>
            <p className="s2-ceremony-xp">Lv.{levelUp.level} · {levelUp.tier}</p>
            {(levelUp.frames.length > 0 || levelUp.banners.length > 0) && (
              <p className="s2-ceremony-detail">
                {lang === 'my' ? 'အသစ်ပွင့်သော ဆုများ — ' : 'Newly unlocked — '}
                {[...levelUp.frames, ...levelUp.banners].join(' · ')}
                <br />
                {lang === 'my'
                  ? 'အိတ်ထဲမှာ ရွေးချယ်တပ်ဆင်နိုင်ပါပြီ။'
                  : 'Equip them from your Bag.'}
              </p>
            )}
            <div className="s2-ceremony-btns">
              <button type="button" className="aaa-btn-gold s2-btn"
                onClick={() => { hudPress(); setLevelUp(null); setActiveTab('bag'); }}>
                {lang === 'my' ? '🎒 အိတ်တွင် ကြည့်မည်' : '🎒 View in Bag'}
              </button>
              <button type="button" className="aaa-btn-navy s2-btn"
                onClick={() => { hudPress(); setLevelUp(null); }}>
                {lang === 'my' ? 'ဆက်ကစားမည်' : 'Keep Playing'}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <SwUpdateBanner lang={lang} />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        lang={lang}
        onChangeLang={handleChangeLang}
        user={user}
        isAdmin={isActualAdmin}
        onOpenAdmin={() => setAdminViewMode('admin')}
        onLogout={handleLogout}
        onNotify={socket.pushToast}
      />

      <AnimatePresence>
        {notiDrawerOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="aaa-frame fixed top-[4.5rem] right-3 z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-3xl p-4 space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-sm font-extrabold text-amber-200 flex items-center gap-1.5">
                <Bell className="w-5 h-5" /> {lang === 'my' ? 'အသိပေးချက်များ' : 'Notifications'} ({socket.notifications.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { hudPress(); socket.markAllNotificationsRead(); }}
                  className="aaa-press text-xs font-bold text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer min-h-[36px] px-1"
                >
                  <CheckCheck className="w-4 h-4" /> {lang === 'my' ? 'အားလုံး ဖတ်ပြီး' : 'Read All'}
                </button>
                <button
                  type="button"
                  onClick={() => setNotiDrawerOpen(false)}
                  aria-label={lang === 'my' ? 'ပိတ်မည်' : 'Close'}
                  className="aaa-press text-slate-300 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {socket.notifications.length === 0 ? (
                <div className="text-sm text-slate-400 text-center py-6">
                  {lang === 'my' ? 'အသိပေးချက် အသစ် မရှိသေးပါ။' : 'No notifications yet.'}
                </div>
              ) : (
                socket.notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-xl border text-sm space-y-1 ${
                      n.read ? 'bg-[#090d16] border-white/5 opacity-75' : 'bg-amber-500/10 border-amber-400/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-300">{n.title}</span>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {new Date(n.createdAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-200 leading-relaxed">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation with Incoming Friend Request Badge */}
      {!socket.activeMatch && !onlineRoom && !defenseFull && (
        <nav
          className="mr-mobile-nav aaa-bottomnav fixed bottom-0 left-0 right-0 z-40 lg:hidden"
          aria-label={lang === 'my' ? 'အဓိက မီနူး' : 'Main navigation'}
        >
          <div className="mr-mobile-nav-inner grid grid-cols-5 items-end px-1">
            {mobileNavItems.map((item) => {
              const active = activeTab === item.id;
              const isCenter = item.id === 'lobby';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  className={`relative flex cursor-pointer flex-col items-center justify-center gap-1 ${
                    isCenter ? 'aaa-nav-center' : ''
                  } ${active ? 'text-amber-300' : 'text-slate-300'}`}
                >
                  {isCenter ? (
                    <span className="aaa-nav-medallion">
                      <Gamepad2 className="h-7 w-7" />
                    </span>
                  ) : (
                    <span className={active ? 'nav-icon-active' : ''}>{item.icon}</span>
                  )}
                  <span className="aaa-nav-label max-w-full truncate px-0.5">{item.label}</span>
                  {item.badge ? (
                    <span className="absolute right-2.5 top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-extrabold text-white shadow">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <AnimatePresence>
        {socket.queueStatus && !socket.activeMatch && (
          <MatchmakingOverlay
            lang={lang}
            queueStatus={socket.queueStatus}
            sakarCount={socket.sakarQuickCount}
            onCancel={socket.leaveQueue}
            onStartSakarNow={socket.startSakarQuickNow}
            currentUser={user}
            frames={socket.frames}
          />
        )}
      </AnimatePresence>

      {socket.pendingChallenge && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="aaa-frame w-full max-w-sm rounded-3xl p-6 space-y-5">
            <div className="flex items-center gap-3">
              <AvatarWithFrame
                avatarUrl={socket.pendingChallenge.from.avatarUrl}
                frameId={socket.pendingChallenge.from.frameId}
                frames={socket.frames}
                displayName={socket.pendingChallenge.from.displayName}
                size="md"
              />
              <div>
                <div className="text-sm font-bold text-amber-300">{t.common.directChallenge}</div>
                <div className="text-base font-bold text-white">{socket.pendingChallenge.from.displayName}</div>
                <div className="text-sm text-slate-300">
                  {safeChallengeGameName(socket.pendingChallenge.gameType, lang)}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { hudPress(); socket.respondChallenge(socket.pendingChallenge!.id, false); }}
                className="aaa-btn-navy min-h-[52px] rounded-xl text-sm font-extrabold cursor-pointer"
              >
                {t.common.decline}
              </button>
              <button
                type="button"
                onClick={() => { hudPress(); socket.respondChallenge(socket.pendingChallenge!.id, true); }}
                className="aaa-btn-gold min-h-[52px] rounded-xl text-sm font-black cursor-pointer"
              >
                {t.common.acceptMatch}
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectUserId && (
        <PlayerProfileModal
          lang={lang}
          token={token}
          userId={inspectUserId}
          currentUser={user}
          allUsers={mergedLeaderboard}
          frames={socket.frames}
          onClose={() => setInspectUserId(null)}
          onUserUpdated={handleUserProfileUpdated}
          onOpenChatWith={(targetId) => {
            setInitialChatUserId(targetId);
            setActiveTab('social');
          }}
          onChallenge={(id, gt) => socket.sendChallenge(id, gt)}
          onNotify={socket.pushToast}
        />
      )}

      {socket.pendingWarnings.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="aaa-frame w-full max-w-md rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  {socket.pendingWarnings[0].title || 'Admin မှ အသိပေးစာ'}
                </h3>
                <p className="text-sm text-slate-400 mt-0.5">{lang === 'my' ? 'MyanRena မှ အသိပေးချက်' : 'Notification from MyanRena'}</p>
              </div>
            </div>
            <div className="rounded-xl bg-[#070b13] border border-white/10 p-3.5 text-sm text-amber-100 leading-relaxed">
              {socket.pendingWarnings[0].reason}
            </div>
            <button
              type="button"
              disabled={acknowledgingWarning}
              onClick={() => handleAcknowledgeWarning(socket.pendingWarnings[0].id)}
              className="aaa-btn-gold w-full min-h-[52px] rounded-xl font-black text-base cursor-pointer"
            >
              {acknowledgingWarning ? '...' : lang === 'my' ? 'နားလည်ပါပြီ' : 'OK'}
            </button>
          </div>
        </div>
      )}

      <ToastStack toasts={socket.toasts} />
      <AchievementToasts lang={lang} />
      <BagToasts lang={lang} />
    </div>
  );
}

function AppMain() {
  return (
    <GlobalErrorBoundary>
      <VanguardAppCore />
    </GlobalErrorBoundary>
  );
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function ToastStack({ toasts }: { toasts: { id: string; level: string; message: string }[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 space-y-2 max-w-xs w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className={`aaa-toast px-4 py-3 rounded-xl border text-xs font-medium shadow-xl pointer-events-auto flex items-center gap-2 ${
              t.level === 'error'
                ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
                : t.level === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
                : 'bg-[#121a2d]/95 border-amber-400/35 text-slate-100'
            }`}
          >
            <Award className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{t.message}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const BoardJourneyPreview = React.lazy(() =>
  import('./components/games/BoardJourney.tsx').then((m) => ({ default: m.BoardJourney })));

/* Stage 1 board-game design preview: ?board=1 only, no Arcade entry yet. */
export default function App() {
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('board')) {
    return (
      <Suspense fallback={null}>
        <BoardJourneyPreview />
      </Suspense>
    );
  }
  return <AppMain />;
}
