import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  reload,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

import { GAME_LIST } from '../games/registry.ts';
import { TRANSLATIONS } from '../i18n/translations.ts';
import { auth, db, isFirebaseConfigured, stripUndefined } from '../lib/firebase.ts';
import {
  getOrCreateGuestUser,
  markGuestClaimed,
  normalizeGameId,
  peekGuestProgress,
  readGuestUser,
  saveActiveSessionUser,
} from '../lib/serverlessApi.ts';
import hallBgArt from '../assets/images/hall-village-night.svg';
import type { LandingContent, Language, UserProfile } from '../types.ts';
import { detectClientDevice } from '../utils/deviceDetector.ts';
import { createAvatarSvg, GAME_ARTWORKS } from '../utils/gameArtworks.ts';
import { soundEngine } from '../utils/sound.ts';
import { MyanRenaCrestIcon } from './PremiumIcons.tsx';

interface LandingViewProps {
  lang: Language;
  onlineCount: number;
  landingContent: LandingContent;
  onAuthenticated: (token: string, user: UserProfile, rememberMe: boolean) => void;
  /** App owns the language state; when wired, the landing MY/EN toggle
   *  switches the whole app instantly. Without it the toggle still works
   *  on the landing and persists `vanguard_lang` for the next app load. */
  onChangeLang?: (lang: Language) => void;
}

const USE_SERVER_API = import.meta.env.VITE_USE_SERVER_API === 'true';
const LOCAL_HASH_ITERATIONS = 310_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function hashLocalSecret(secret: string): Promise<{ algorithm: string; salt: string; hash: string }> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure password storage requires a modern HTTPS browser.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations: LOCAL_HASH_ITERATIONS, hash: 'SHA-256' },
    key,
    256
  );
  return { algorithm: 'pbkdf2-sha256', salt: bytesToBase64(salt), hash: bytesToBase64(new Uint8Array(bits)) };
}

async function verifyLocalSecret(secret: string, stored: any): Promise<boolean> {
  if (!stored || stored.algorithm !== 'pbkdf2-sha256' || !stored.salt || !stored.hash) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: base64ToBytes(String(stored.salt)) as unknown as BufferSource, iterations: LOCAL_HASH_ITERATIONS, hash: 'SHA-256' },
    key,
    256
  );
  const actual = new Uint8Array(bits);
  const expected = base64ToBytes(String(stored.hash));
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
}

function makeSafePlayerId(rawUsername: string): string {
  const trimmed = rawUsername.trim().toLowerCase();
  const ascii = trimmed.replace(/[^a-z0-9_-]/g, '');
  if (ascii.length >= 2) return `player_${ascii}`;
  const bytes = Array.from(new TextEncoder().encode(trimmed));
  const hex = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  return `player_u_${hex.slice(0, 48)}`;
}


/** Myanmar village-at-night backdrop: pagoda silhouette, lantern strings,
 *  moon, lit houses and a river sheen — pure inline SVG, navy/antique-gold. */
const VillageNightScene: React.FC = () => {
  const stars = [
    [4, 6], [11, 14], [18, 4], [26, 10], [34, 5], [43, 13], [52, 6], [61, 11],
    [69, 4], [77, 9], [85, 5], [92, 13], [97, 7], [15, 22], [47, 20], [73, 19], [88, 24],
  ] as const;
  const lanternRows = [
    { y: 58, sag: 26, count: 9, r: 7, delay: '0s' },
    { y: 118, sag: 34, count: 7, r: 9, delay: '-2.4s' },
  ];
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mr-night-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1428" />
          <stop offset=".55" stopColor="#071020" />
          <stop offset="1" stopColor="#04080f" />
        </linearGradient>
        <radialGradient id="mr-moon-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffeec2" stopOpacity=".9" />
          <stop offset=".35" stopColor="#f5d78a" stopOpacity=".35" />
          <stop offset="1" stopColor="#f5d78a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="mr-lantern-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffd98a" stopOpacity=".95" />
          <stop offset=".55" stopColor="#e9a84c" stopOpacity=".45" />
          <stop offset="1" stopColor="#e9a84c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mr-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#12263f" />
          <stop offset="1" stopColor="#050b16" />
        </linearGradient>
      </defs>

      <rect width="1440" height="900" fill="url(#mr-night-sky)" />
      {stars.map(([x, y], i) => (
        <circle
          key={i}
          cx={x * 14.4}
          cy={y * 6}
          r={i % 3 === 0 ? 2 : 1.3}
          fill="#ffeec2"
          className="mr-star"
          style={{ animationDelay: `${(i % 7) * 0.55}s` }}
        />
      ))}

      <circle cx="1215" cy="128" r="150" fill="url(#mr-moon-glow)" />
      <circle cx="1215" cy="128" r="46" fill="#f7e3ae" />
      <circle cx="1198" cy="114" r="9" fill="#ecd29a" opacity=".7" />
      <circle cx="1232" cy="142" r="6" fill="#ecd29a" opacity=".6" />

      {/* distant hills */}
      <path d="M0 560 Q 240 470 480 540 T 980 520 T 1440 555 V900 H0 Z" fill="#0a1830" opacity=".85" />

      {/* pagoda silhouette on the hill (right) */}
      <g fill="#050d1c">
        <path d="M1085 560 L1112 430 L1122 372 L1132 430 L1159 560 Z" />
        <path d="M1062 560 h120 l-10 -26 h-100 Z" />
        <path d="M1076 534 h92 l-8 -22 h-76 Z" />
        <rect x="1119" y="318" width="6" height="58" />
        <path d="M1106 330 q16 -22 32 0 q-16 8 -32 0Z" />
        <circle cx="1122" cy="310" r="5" />
        {/* small stupas */}
        <path d="M1008 560 l14 -64 6 -26 6 26 14 64 Z" />
        <path d="M1196 560 l12 -54 5 -22 5 22 12 54 Z" />
      </g>
      <g fill="#f5c96b">
        <circle cx="1122" cy="310" r="3" />
        <circle cx="1028" cy="466" r="2.4" />
        <circle cx="1218" cy="480" r="2.4" />
      </g>

      {/* village houses with lit windows (left + centre) */}
      <g>
        {[
          { x: 60, y: 618, w: 150, h: 86 },
          { x: 250, y: 646, w: 118, h: 70 },
          { x: 420, y: 612, w: 168, h: 96 },
          { x: 640, y: 650, w: 124, h: 68 },
          { x: 820, y: 624, w: 146, h: 82 },
        ].map((house, i) => (
          <g key={i}>
            <rect x={house.x} y={house.y} width={house.w} height={house.h} fill="#081426" />
            <path
              d={`M${house.x - 14} ${house.y + 4} L${house.x + house.w / 2} ${house.y - 44} L${house.x + house.w + 14} ${house.y + 4} L${house.x + house.w - 8} ${house.y + 4} L${house.x + house.w / 2} ${house.y - 30} L${house.x + 8} ${house.y + 4} Z`}
              fill="#0d1f3a"
            />
            {[0.22, 0.5, 0.78].map((fx, j) => (
              <rect
                key={j}
                x={house.x + house.w * fx - 9}
                y={house.y + house.h * 0.34}
                width="18"
                height="24"
                rx="3"
                fill="#f5c96b"
                opacity={j === 1 ? 0.95 : 0.65}
              />
            ))}
          </g>
        ))}
      </g>

      {/* ground + river sheen */}
      <path d="M0 706 Q 360 678 720 700 T 1440 694 V900 H0 Z" fill="#060f1f" />
      <path d="M0 792 Q 480 764 960 788 T 1440 784 V900 H0 Z" fill="url(#mr-river)" opacity=".9" />
      {[180, 420, 690, 950, 1215].map((x, i) => (
        <ellipse key={i} cx={x} cy={828 + (i % 3) * 16} rx={70 - i * 6} ry="4" fill="#e9bd68" opacity=".14" />
      ))}

      {/* lantern strings */}
      {lanternRows.map((row, rowIndex) => (
        <g key={rowIndex} className="mr-lantern-string" style={{ animationDelay: row.delay }}>
          <path
            d={`M-20 ${row.y} Q 720 ${row.y + row.sag * 2} 1460 ${row.y - 8}`}
            fill="none"
            stroke="#3d2c14"
            strokeWidth="2.5"
          />
          {Array.from({ length: row.count }).map((_, i) => {
            const tPos = (i + 0.5) / row.count;
            const x = -20 + tPos * 1480;
            const y = row.y + Math.sin(tPos * Math.PI) * row.sag - tPos * 8;
            const warm = i % 3 !== 1;
            return (
              <g key={i}>
                <line x1={x} y1={y} x2={x} y2={y + 12} stroke="#3d2c14" strokeWidth="2" />
                <circle cx={x} cy={y + 12 + row.r} r={row.r * 2.6} fill="url(#mr-lantern-glow)" />
                <ellipse
                  cx={x}
                  cy={y + 12 + row.r}
                  rx={row.r}
                  ry={row.r * 1.25}
                  fill={warm ? '#f7b955' : '#e2724f'}
                  stroke="#8a5a1d"
                  strokeWidth="1.4"
                />
                <path
                  d={`M${x - row.r} ${y + 12 + row.r} q${row.r} ${row.r * 0.7} ${row.r * 2} 0`}
                  fill="none"
                  stroke="#8a5a1d"
                  strokeWidth="1.2"
                  opacity=".7"
                />
              </g>
            );
          })}
        </g>
      ))}

      {/* vignette */}
      <rect width="1440" height="900" fill="none" stroke="#02050b" strokeWidth="120" opacity=".35" />
    </svg>
  );
};

export const LandingView: React.FC<LandingViewProps> = ({
  lang: propLang,
  onlineCount,
  landingContent,
  onAuthenticated,
  onChangeLang,
}) => {
  const [langOverride, setLangOverride] = React.useState<Language | null>(null);
  const lang = langOverride ?? propLang;
  const t = TRANSLATIONS[lang];
  const [authMode, setAuthMode] = React.useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPass, setShowPass] = React.useState(false);
  const [displayName, setDisplayName] = React.useState('');
  const [rememberMe, setRememberMe] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [verificationPending, setVerificationPending] = React.useState(false);
  const [verificationMessage, setVerificationMessage] = React.useState('');
  const [verificationLoading, setVerificationLoading] = React.useState(false);
  const [muted, setMuted] = React.useState(soundEngine.isMuted());

  const [signupPinModal, setSignupPinModal] = React.useState<{
    token: string;
    user: UserProfile;
    pin: string;
    rememberMe: boolean;
  } | null>(null);
  const [pinCopied, setPinCopied] = React.useState(false);

  const [recoveryOpen, setRecoveryOpen] = React.useState(false);
  const [recUsername, setRecUsername] = React.useState('');
  const [recPin, setRecPin] = React.useState('');
  const [recNewPassword, setRecNewPassword] = React.useState('');
  const [recLoading, setRecLoading] = React.useState(false);
  const [recError, setRecError] = React.useState('');
  const [recSuccess, setRecSuccess] = React.useState('');

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const buzz = () => {
    soundEngine.vibrate(10);
  };

  const handleChangeLang = (next: Language) => {
    buzz();
    setLangOverride(next);
    try { localStorage.setItem('vanguard_lang', next); } catch {}
    onChangeLang?.(next);
  };

  const [returningGuest] = React.useState<any | null>(() => readGuestUser());

  /** Guest play: reuse the persisted local guest identity (progress kept in
   *  localStorage, see serverlessApi guest helpers) or create one, then enter
   *  through the same onAuthenticated path as a real sign-in. */
  const handleGuestPlay = () => {
    buzz();
    const guest = getOrCreateGuestUser();
    const profile = buildPlayerProfile({ ...guest, id: guest.id, username: guest.username });
    saveActiveSessionUser(profile);
    soundEngine.playNotify();
    onAuthenticated(`token_${guest.id}`, profile, true);
  };

  const scrollToAuth = () => {
    buzz();
    document.getElementById('auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => document.getElementById('mr-auth-username')?.focus({ preventScroll: true }), 450);
  };

  const buildPlayerProfile = (base: Partial<UserProfile> & { id: string; username: string }): UserProfile => {
    const name = base.displayName || base.username;
    const dev = detectClientDevice();
    return stripUndefined({
      ...base,
      ...dev,
      online: true,
      lastSeenMs: Date.now(),
      id: base.id,
      username: base.username,
      displayName: name,
      gameId: base.gameId || `MR-${Math.floor(100000 + Math.random() * 900000)}`,
      avatarUrl: base.avatarUrl || createAvatarSvg(name),
      frameId: base.frameId || 'bronze',
      xp: typeof base.xp === 'number' ? base.xp : 1000,
      rank: base.rank || 'Silver',
      wins: base.wins || 0,
      losses: base.losses || 0,
      draws: base.draws || 0,
      role: 'player',
      isAdmin: false,
      status: 'active',
      friends: base.friends || [],
      blocked: base.blocked || [],
    }) as UserProfile;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVerificationMessage('');
    setVerificationPending(false);
    setLoading(true);

    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();
    try {
      if (cleanUser.length < 2) {
        throw new Error(
          lang === 'my'
            ? 'အကောင့်အမည် အနည်းဆုံး စာလုံး ၂ လုံး ရိုက်ထည့်ပါ။'
            : 'Username must be at least 2 characters.'
        );
      }
      if (cleanPass.length < 8) {
        throw new Error(
          lang === 'my'
            ? 'စကားဝှက် အနည်းဆုံး ၈ လုံး ရိုက်ထည့်ပါ။'
            : 'Password must be at least 8 characters.'
        );
      }

      if (!USE_SERVER_API && isFirebaseConfigured && (!auth || !db)) {
        throw new Error(lang === 'my'
          ? 'Firebase ချိတ်ဆက်မှု မအောင်မြင်ပါ။ Config ကို စစ်ဆေးပါ။'
          : 'Firebase could not initialize. Please check the project configuration.');
      }
      if (USE_SERVER_API && authMode === 'signup') {
        if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
          throw new Error(
            lang === 'my'
              ? 'အကောင့်အမည်ကို အင်္ဂလိပ်စာလုံးအသေး၊ ဂဏန်း၊ underscore ဖြင့် ၃ မှ ၂၄ လုံးအထိ ထည့်ပါ။'
              : 'Use 3-24 lowercase letters, numbers, or underscores for your username.'
          );
        }
        if (cleanPass.length < 8) {
          throw new Error(
            lang === 'my'
              ? 'စကားဝှက် အနည်းဆုံး ၈ လုံးထားပါ။'
              : 'Password must be at least 8 characters.'
          );
        }
      }

      if (!USE_SERVER_API && isFirebaseConfigured && auth && db && authMode === 'signup') {
        const cleanEmail = email.trim().toLowerCase();
        const cleanDisplayName = displayName.trim() || username.trim();
        if (cleanDisplayName.length < 2 || cleanDisplayName.length > 32) {
          throw new Error(lang === 'my'
            ? 'Display Name ကို စာလုံး ၂ လုံးမှ ၃၂ လုံးအတွင်း ထည့်ပါ။'
            : 'Display name must be between 2 and 32 characters.');
        }
        if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
          throw new Error(
            lang === 'my'
              ? 'Username ကို အင်္ဂလိပ်စာလုံးအသေး၊ ဂဏန်း၊ underscore ဖြင့် ၃ မှ ၂၄ လုံးအထိ ထည့်ပါ။'
              : 'Use 3-24 lowercase letters, numbers, or underscores for your username.'
          );
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          throw new Error(lang === 'my' ? 'မှန်ကန်သော Email လိပ်စာ ထည့်ပါ။' : 'Enter a valid email address.');
        }

        const credential = await createUserWithEmailAndPassword(auth, cleanEmail, cleanPass);
        try {
          const uid = credential.user.uid;
          const guestProgress = peekGuestProgress();
          const newUser = buildPlayerProfile({
            id: uid,
            username: cleanUser,
            displayName: cleanDisplayName,
            gameId: `MR-${Math.floor(100000 + Math.random() * 900000)}`,
            xp: guestProgress ? Math.max(1000, guestProgress.xp) : 1000,
            wins: guestProgress?.wins || 0,
            losses: guestProgress?.losses || 0,
            draws: guestProgress?.draws || 0,
            rank: 'Silver',
          });
          const usernameRef = doc(db, 'usernames', cleanUser);
          const userRef = doc(db, 'users', uid);
          await runTransaction(db, async (transaction) => {
            const usernameSnap = await transaction.get(usernameRef);
            if (usernameSnap.exists()) {
              throw new Error(lang === 'my' ? 'ဒီ Username ကို အသုံးပြုပြီးသားပါ။' : 'That username is already taken.');
            }
            transaction.set(usernameRef, {
              uid,
              username: cleanUser,
              createdAt: serverTimestamp(),
            });
            transaction.set(userRef, {
              uid,
              username: cleanUser,
              gameId: newUser.gameId,
              displayName: newUser.displayName,
              avatarUrl: newUser.avatarUrl,
              frameId: newUser.frameId,
              xp: newUser.xp,
              wins: newUser.wins || 0,
              losses: newUser.losses || 0,
              draws: newUser.draws || 0,
              updatedAt: serverTimestamp(),
            });
          });
          if (guestProgress) markGuestClaimed(uid);
          await updateProfile(credential.user, { displayName: newUser.displayName }).catch((profileError) => {
            console.warn('Firebase Auth display name could not be updated:', profileError);
          });
          try {
            await sendEmailVerification(credential.user);
          } catch (verificationError: any) {
            console.warn('Firebase verification email could not be sent:', verificationError);
            setVerificationPending(true);
            setVerificationMessage(lang === 'my'
              ? 'အကောင့်ဖွင့်ပြီးပါပြီ၊ သို့သော် အတည်ပြု Email မပို့နိုင်ခဲ့ပါ။ အောက်ပါခလုတ်ဖြင့် ပြန်ပို့ပါ။'
              : 'Your account was created, but the verification email could not be sent. Use the button below to retry.');
            return;
          }
          saveActiveSessionUser(newUser);
          soundEngine.playNotify();
          onAuthenticated(`token_${uid}`, newUser, rememberMe);
        } catch (registrationError) {
          await deleteUser(credential.user).catch(() => {});
          throw registrationError;
        }
        return;
      }

      if (!USE_SERVER_API && isFirebaseConfigured && auth && db && authMode === 'signin' && cleanUser.includes('@')) {
        await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
        const credential = await signInWithEmailAndPassword(auth, cleanUser, cleanPass);
        await reload(credential.user);
        if (!credential.user.emailVerified) {
          setVerificationPending(true);
          setVerificationMessage(lang === 'my'
            ? 'Email အတည်မပြုရသေးပါ။ အတည်ပြု Link ပြန်ပို့ပြီး Email ထဲမှ အတည်ပြုပါ။'
            : 'Your email is not verified yet. Resend the verification link and verify your email before signing in.');
          return;
        }
        const uid = credential.user.uid;
        const profileSnap = await getDoc(doc(db, 'users', uid));
        if (!profileSnap.exists()) {
          throw new Error(lang === 'my' ? 'အွန်လိုင်း ပရိုဖိုင် မတွေ့ပါ။ အကူအညီအဖွဲ့ကို ဆက်သွယ်ပါ။' : 'Cloud profile not found. Please contact support.');
        }
        const profileData = profileSnap.data();
        const playerProfile = buildPlayerProfile({
          ...profileData,
          id: uid,
          username: String(profileData.username || cleanUser.split('@')[0]),
        });
        saveActiveSessionUser(playerProfile);
        soundEngine.playNotify();
        onAuthenticated(`token_${uid}`, playerProfile, rememberMe);
        return;
      }

      if (USE_SERVER_API) {
        const endpoint = authMode === 'signin' ? '/api/auth/login' : '/api/auth/register';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleanUser,
            password: cleanPass,
            ...(authMode === 'signup' ? { displayName: displayName.trim() || username.trim() } : {}),
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Authentication failed.');
        soundEngine.playNotify();
        if (authMode === 'signin') {
          onAuthenticated(payload.token, payload.user, rememberMe);
        } else {
          setPinCopied(false);
          setSignupPinModal({
            token: payload.token,
            user: payload.user,
            pin: payload.recoveryPin,
            rememberMe,
          });
        }
        return;
      }

      if (authMode === 'signin') {
        if (cleanUser === 'yanlinnaung' || cleanUser === 'admin') {
          throw new Error(
            lang === 'my'
              ? 'Admin အကောင့်ဝင်ရန် လုံခြုံသော Backend Server လိုအပ်ပါသည်။'
              : 'Administrator sign-in requires the secure backend server.'
          );
        }

        const playerId = makeSafePlayerId(cleanUser);
        const localById = localStorage.getItem(`myanrena_acc_${playerId}`);
        const localLegacy = localStorage.getItem(`myanrena_acc_${cleanUser}`);
        const foundRecord: any = localById
          ? JSON.parse(localById)
          : localLegacy
          ? JSON.parse(localLegacy)
          : null;

        if (!foundRecord) {
          throw new Error(
            lang === 'my'
              ? 'ဤအကောင့် မရှိသေးပါ။ အပေါ်ရှိ Sign Up ကို နှိပ်ပြီး အကောင့်သစ်ဖွင့်ပါ။'
              : 'Account not found. Please switch to Sign Up first.'
          );
        }

        let passwordOk = false;
        if (foundRecord.passwordHash?.algorithm === 'pbkdf2-sha256') {
          passwordOk = await verifyLocalSecret(cleanPass, foundRecord.passwordHash);
        } else if (typeof foundRecord.password === 'string') {
          passwordOk = foundRecord.password === cleanPass;
          if (passwordOk) {
            foundRecord.passwordHash = await hashLocalSecret(cleanPass);
            if (typeof foundRecord.recoveryPin === 'string' && !foundRecord.recoveryPinHash) {
              foundRecord.recoveryPinHash = await hashLocalSecret(foundRecord.recoveryPin);
            }
            delete foundRecord.password;
            delete foundRecord.recoveryPin;
            localStorage.setItem(`myanrena_acc_${playerId}`, JSON.stringify(foundRecord));
          }
        }
        if (!passwordOk) {
          throw new Error(lang === 'my' ? 'စကားဝှက် မှားယွင်းနေပါသည်။' : 'Incorrect password.');
        }

        if (foundRecord.status === 'banned' || foundRecord.status === 'suspended') {
          throw new Error(
            lang === 'my' ? 'သင့်အကောင့်ကို Admin မှ ပိတ်သိမ်းထားပါသည်။' : 'Your account is suspended or banned.'
          );
        }

        const playerProfile = buildPlayerProfile({ ...foundRecord, id: playerId, username: cleanUser });
        saveActiveSessionUser(playerProfile);
        localStorage.setItem(
          `myanrena_acc_${playerId}`,
          JSON.stringify(stripUndefined({ ...foundRecord, ...playerProfile }))
        );

        soundEngine.playNotify();
        onAuthenticated(`token_${playerId}`, playerProfile, rememberMe);
      } else {
        // 3. Player Sign Up (Never crashes or hangs even if Firestore is slow)
        if (cleanUser === 'yanlinnaung' || cleanUser === 'admin') {
          throw new Error(
            lang === 'my' ? 'ဤအကောင့်အမည်ကို အသုံးပြုခွင့် မရှိပါ။' : 'This username is reserved.'
          );
        }

        const playerId = makeSafePlayerId(cleanUser);

        if (localStorage.getItem(`myanrena_acc_${playerId}`)) {
          throw new Error(
            lang === 'my'
              ? 'ဤအကောင့်အမည် ရှိပြီးသားဖြစ်ပါသည်။ Sign In မှတစ်ဆင့် ဝင်ပါ။'
              : 'Username already exists. Please sign in.'
          );
        }

        const recoveryPin = String(Math.floor(100000 + Math.random() * 900000));
        const guestProgress = peekGuestProgress();
        const newUser = buildPlayerProfile({
          id: playerId,
          username: cleanUser,
          displayName: displayName.trim() || username.trim(),
          gameId: `MR-${Math.floor(100000 + Math.random() * 900000)}`,
          xp: guestProgress ? Math.max(1000, guestProgress.xp) : 1000,
          wins: guestProgress?.wins || 0,
          losses: guestProgress?.losses || 0,
          draws: guestProgress?.draws || 0,
          rank: 'Silver',
        });

        const recordToSave = stripUndefined({
          ...newUser,
          passwordHash: await hashLocalSecret(cleanPass),
          recoveryPinHash: await hashLocalSecret(recoveryPin),
          status: 'active',
          createdAt: Date.now(),
        });

        // Offline/demo accounts remain on this browser; production accounts use the authenticated backend.
        localStorage.setItem(`myanrena_acc_${playerId}`, JSON.stringify(recordToSave));
        if (guestProgress) markGuestClaimed(playerId);
        saveActiveSessionUser(newUser);

        soundEngine.playNotify();
        setPinCopied(false);
        setSignupPinModal({
          token: `token_${playerId}`,
          user: newUser,
          pin: recoveryPin,
          rememberMe,
        });
      }
    } catch (err: any) {
      setError(err?.message || (lang === 'my' ? 'အကောင့်ဝင်ရောက်မှု မအောင်မြင်ပါ။' : 'Authentication failed.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setVerificationLoading(true);
    setVerificationMessage('');
    try {
      const currentUser = auth?.currentUser;
      if (!currentUser) throw new Error(lang === 'my' ? 'အကောင့် Session မတွေ့ပါ။ Email နှင့် Password ဖြင့် ပြန်ဝင်ပါ။' : 'No active account session. Sign in again with your email and password.');
      await sendEmailVerification(currentUser);
      setVerificationMessage(lang === 'my'
        ? 'အတည်ပြု Email ပြန်ပို့ပြီးပါပြီ။ Inbox/Spam ကိုစစ်ပြီး အတည်ပြုပြီးမှ ပြန်ဝင်ပါ။'
        : 'Verification email sent. Check your inbox/spam, verify, then sign in again.');
    } catch (err: any) {
      setVerificationMessage(err?.message || (lang === 'my' ? 'အတည်ပြု Email ပို့မရပါ။ ခဏနေ ပြန်ကြိုးစားပါ။' : 'Could not send the verification email. Please try again later.'));
    } finally {
      setVerificationLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecError('');
    setRecSuccess('');
    setRecLoading(true);
    try {
      const cleanUser = recUsername.trim().toLowerCase();
      if (!USE_SERVER_API && isFirebaseConfigured && auth && cleanUser.includes('@')) {
        await sendPasswordResetEmail(auth, cleanUser);
        setRecSuccess(lang === 'my'
          ? 'Password Reset Link ကို Email သို့ ပို့ပြီးပါပြီ။ Inbox/Spam ကို စစ်ဆေးပါ။'
          : 'Password reset link sent. Check your inbox and spam folder.');
        return;
      }
      if (recNewPassword.trim().length < 8) {
        throw new Error(lang === 'my' ? 'စကားဝှက်အသစ် အနည်းဆုံး ၈ လုံးထားပါ။' : 'New password must be at least 8 characters.');
      }
      if (!/^\d{6}$/.test(recPin.trim())) {
        throw new Error(lang === 'my' ? 'Recovery PIN ၆ လုံးကို မှန်ကန်စွာ ရိုက်ထည့်ပါ။' : 'Enter your 6-digit Recovery PIN.');
      }
      if (USE_SERVER_API) {
        const response = await fetch('/api/auth/recover-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleanUser,
            pin: recPin.trim(),
            newPassword: recNewPassword.trim(),
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Password recovery failed.');
      } else {
        const playerId = makeSafePlayerId(cleanUser);
        const raw = localStorage.getItem(`myanrena_acc_${playerId}`) || localStorage.getItem(`myanrena_acc_${cleanUser}`);
        if (!raw) throw new Error(lang === 'my' ? 'ဤ Browser ထဲတွင် အကောင့်မတွေ့ပါ။' : 'Account not found in this browser.');
        const parsed = JSON.parse(raw);
        let pinOk = false;
        if (parsed.recoveryPinHash?.algorithm === 'pbkdf2-sha256') {
          pinOk = await verifyLocalSecret(recPin.trim(), parsed.recoveryPinHash);
        } else if (typeof parsed.recoveryPin === 'string') {
          pinOk = parsed.recoveryPin === recPin.trim();
        }
        if (!pinOk) throw new Error(lang === 'my' ? 'Recovery PIN မှားယွင်းနေပါသည်။' : 'Invalid Recovery PIN.');
        parsed.passwordHash = await hashLocalSecret(recNewPassword.trim());
        parsed.recoveryPinHash = parsed.recoveryPinHash || await hashLocalSecret(recPin.trim());
        delete parsed.password;
        delete parsed.recoveryPin;
        localStorage.setItem(`myanrena_acc_${playerId}`, JSON.stringify(parsed));
      }

      setRecSuccess(
        lang === 'my' ? 'စကားဝှက် အသစ်ပြောင်းလဲပြီးပါပြီ! ပြန်လည်ဝင်ရောက်နိုင်ပါပြီ။' : 'Password updated successfully!'
      );
    } catch (err: any) {
      setRecError(err?.message || 'Recovery failed.');
    } finally {
      setRecLoading(false);
    }
  };

  const heroTitle = lang === 'my' ? landingContent.heroTitleMy : landingContent.heroTitleEn;
  const heroSubtitle = lang === 'my' ? landingContent.heroSubtitleMy : landingContent.heroSubtitleEn;
  const playLabel = returningGuest
    ? (lang === 'my' ? 'ဆက်ကစားမည်' : 'CONTINUE PLAYING')
    : (lang === 'my' ? 'ကစားမည်' : 'PLAY NOW');
  const playSubLabel = returningGuest
    ? `${returningGuest.displayName} · ${Number(returningGuest.xp || 1000).toLocaleString()} XP`
    : (lang === 'my' ? 'အကောင့်ဖွင့်စရာမလိုဘဲ ချက်ချင်းဝင်ကစားပါ' : 'Jump in instantly — no account needed');

  return (
    <div className="mr-landing relative overflow-hidden bg-[#060b16] text-slate-100 flex flex-col">
      <VillageNightScene />

      <header
        className="relative z-20 shrink-0 border-b border-amber-200/10 bg-[#060b16]/70 backdrop-blur-md"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-amber-300/25 bg-[#0a1322]/80 text-sm sm:text-base font-display font-extrabold text-amber-100 tracking-wide">
              <MyanRenaCrestIcon className="w-7 h-7 shrink-0" />
              <span className="whitespace-nowrap text-[13px] sm:text-base">MYANRENA</span>
            </span>
            <span className="text-xs px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold shrink-0">
              ● {onlineCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              className="flex items-center gap-0.5 p-1 rounded-xl bg-[#070b14]/90 border border-white/10"
              role="group"
              aria-label={lang === 'my' ? 'ဘာသာစကား ရွေးချယ်ရန်' : 'Choose language'}
            >
              {(['my', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleChangeLang(code)}
                  aria-pressed={lang === code}
                  className={`min-w-11 h-9 px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition active:scale-95 ${
                    lang === code ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  {code === 'my' ? 'မြန်မာ' : 'EN'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="w-11 h-11 flex items-center justify-center rounded-xl border border-white/10 bg-[#070b14]/80 text-slate-300 cursor-pointer transition active:scale-95"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="mr-landing-main relative z-10 w-full">
        <div
          className="mr-landing-grid max-w-7xl mx-auto w-full px-3 sm:px-6 grid lg:grid-cols-12 lg:gap-10 items-stretch lg:items-center"
          style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {/* ── Cinematic hero ─────────────────────────────────────────── */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="aaa-landing-hero mr-landing-hero relative lg:col-span-7 overflow-hidden rounded-[1.75rem] border border-amber-200/20 shadow-[0_30px_80px_rgba(0,0,0,.5)]"
          >
            <img
              src={hallBgArt}
              alt={lang === 'my' ? 'ရွှေစေတီနှင့် မြန်မာရွာည' : 'Golden pagoda over a Myanmar village at night'}
              className="absolute inset-0 h-full w-full object-cover object-[50%_38%] opacity-60"
            />
            <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(5,10,20,.88)_30%,rgba(5,10,20,.58)_58%,rgba(5,10,20,.15)_100%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(232,185,92,.22),transparent_45%)]" />

            <div className="aaa-rise relative z-[2] p-5 sm:p-8 xl:p-10 space-y-4 sm:space-y-5">
              <div className="flex items-center gap-3">
                <MyanRenaCrestIcon className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 drop-shadow-[0_6px_18px_rgba(232,185,92,.45)]" />
                <div className="min-w-0">
                  <div className="aaa-gold-text aaa-landing-title font-display text-3xl sm:text-5xl font-black tracking-wide leading-none">
                    MYANRENA
                  </div>
                  <div className="mt-1.5 text-xs sm:text-sm font-bold tracking-[.18em] text-amber-200/90 uppercase">
                    {lang === 'my' ? 'မြန်မာ့ရိုးရာ ဂိမ်းကွင်း' : 'Myanmar Village Arena'}
                  </div>
                </div>
              </div>

              <h1 className="fluid-hero font-display font-bold tracking-tight text-white max-w-xl">{heroTitle}</h1>
              <p className="mr-landing-subtitle text-sm sm:text-base text-slate-200/90 max-w-xl leading-relaxed">{heroSubtitle}</p>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleGuestPlay}
                  className="mr-play-shine aaa-landing-play mr-landing-play relative overflow-hidden min-h-16 sm:min-w-72 px-8 py-3 rounded-2xl bg-[linear-gradient(180deg,#ffe9ae,#e9bd68_45%,#c98f3d)] border border-amber-100/70 shadow-[0_14px_36px_rgba(201,143,61,.45),inset_0_1px_0_rgba(255,255,255,.8),inset_0_-3px_0_rgba(120,72,20,.55)] text-slate-950 cursor-pointer transition active:scale-[.97]"
                >
                  <span className="flex items-center justify-center gap-2.5 font-display text-2xl font-black tracking-wide leading-none">
                    <Play className="w-7 h-7 fill-slate-950" />
                    {playLabel}
                  </span>
                  <span className="mt-1 block text-xs font-bold text-slate-900/75">{playSubLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={scrollToAuth}
                  className="aaa-landing-secondary mr-landing-secondary min-h-12 px-6 py-2.5 rounded-2xl border border-amber-200/35 bg-[#0a1322]/75 backdrop-blur text-amber-100 text-sm font-bold cursor-pointer transition active:scale-95"
                >
                  {lang === 'my' ? 'အကောင့်ဖြင့် ဝင်မည်' : 'Sign in with account'}
                </button>
              </div>

              <div className="mr-landing-tiles grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                {GAME_LIST.map((g, index) => {
                  const nid = (g.id as string) === 'memory' ? 'memory' : normalizeGameId(g.id);
                  const title = nid === 'sakarhtar'
                    ? (lang === 'my' ? 'ဉာဏ်စမ်းပဟေဠိ' : 'Wise Owl Quiz')
                    : lang === 'my' ? g.nameMy : g.name;
                  return (
                    <motion.div
                      key={g.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.12 + index * 0.07 }}
                      className="aaa-landing-tile rounded-2xl border border-white/12 bg-[#070d1a]/72 backdrop-blur p-2 text-center"
                    >
                      <img src={GAME_ARTWORKS[nid]} alt={title} className="w-full h-16 sm:h-20 object-cover rounded-xl mb-1.5" />
                      <div className="text-xs font-bold text-white leading-snug min-h-8 flex items-center justify-center">{title}</div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.section>

          {/* ── Auth sheet (secondary) ─────────────────────────────────── */}
          <section id="auth-card" className="lg:col-span-5 w-full max-w-md mx-auto scroll-mt-20">
            <div className="aaa-auth-card mr-auth-card p-5 sm:p-7 rounded-[1.5rem] border border-amber-200/25 bg-[linear-gradient(165deg,rgba(16,27,45,.94),rgba(7,12,22,.96))] shadow-[0_24px_65px_rgba(0,0,0,.45)] space-y-5">
              <div className="space-y-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-white leading-snug">
                    {authMode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
                  </h2>
                  <p className="mr-auth-desc mt-1 text-xs sm:text-sm text-amber-200/85 leading-relaxed">
                    {lang === 'my'
                      ? '၄ လုံးတန်း · X/O · ကျောက်တုံး စက္ကူ ကတ်ကြေး · ဉာဏ်စမ်းပဟေဠိ · မှတ်ဉာဏ် ကတ်တွဲ'
                      : '4 in a Row · Tic-Tac-Toe · Rock Paper Scissors · Wise Owl Quiz'}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#070b14] border border-white/10">
                  <button
                    type="button"
                    onClick={() => { buzz(); setAuthMode('signin'); setError(''); }}
                    aria-pressed={authMode === 'signin'}
                    className={`min-h-11 px-3 py-2 text-sm font-bold rounded-lg cursor-pointer transition active:scale-95 ${
                      authMode === 'signin' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {t.auth.signIn}
                  </button>
                  <button
                    type="button"
                    onClick={() => { buzz(); setAuthMode('signup'); setError(''); }}
                    aria-pressed={authMode === 'signup'}
                    className={`min-h-11 px-3 py-2 text-sm font-bold rounded-lg cursor-pointer transition active:scale-95 ${
                      authMode === 'signup' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    {t.auth.signUp}
                  </button>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="mr-auth-username" className="block text-xs font-semibold text-slate-200 mb-1.5">
                    {authMode === 'signin' && !USE_SERVER_API && isFirebaseConfigured
                      ? (lang === 'my' ? 'Email (သို့) Browser Username' : 'Email or local username')
                      : t.auth.username}
                  </label>
                  <input
                    id="mr-auth-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.auth.usernamePlaceholder}
                    className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                {authMode === 'signup' && (
                  <div>
                    <label htmlFor="mr-auth-display-name" className="block text-xs font-semibold text-slate-200 mb-1.5">{t.auth.displayName}</label>
                    <input
                      id="mr-auth-display-name"
                      type="text"
                      value={displayName}
                      maxLength={32}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t.auth.displayNamePlaceholder}
                      className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                )}

                {authMode === 'signup' && !USE_SERVER_API && isFirebaseConfigured && (
                  <div>
                    <label htmlFor="mr-auth-email" className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {lang === 'my' ? 'Email လိပ်စာ' : 'Email address'}
                    </label>
                    <input
                      id="mr-auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                      {lang === 'my' ? 'အခြားဖုန်း/ကွန်ပျူတာမှလည်း ဝင်နိုင်ရန် Email အမှန်ကို အသုံးပြုပါ။' : 'Use a real email so you can sign in on other devices and reset your password.'}
                    </p>
                  </div>
                )}

                <div>
                  <label htmlFor="mr-auth-password" className="block text-xs font-semibold text-slate-200 mb-1.5">{t.auth.password}</label>
                  <div className="relative">
                    <input
                      id="mr-auth-password"
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="w-full h-12 pl-3.5 pr-12 rounded-xl bg-[#070b14] border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 cursor-pointer transition active:scale-95"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authMode === 'signin' && (
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer min-h-10">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 accent-amber-500"
                      />
                      <span>{t.auth.rememberMe}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setRecoveryOpen(true)}
                      className="text-amber-300 font-semibold cursor-pointer min-h-10 px-1 transition active:scale-95"
                    >
                      {t.auth.forgotPassword}
                    </button>
                  </div>
                )}

                {verificationMessage && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-100 leading-relaxed">
                    {verificationMessage}
                  </div>
                )}
                {verificationPending && (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={verificationLoading}
                    className="w-full min-h-11 rounded-xl border border-amber-400/40 bg-amber-400/10 text-amber-200 text-xs font-bold disabled:opacity-60 cursor-pointer transition active:scale-95"
                  >
                    {verificationLoading
                      ? (lang === 'my' ? 'ပို့နေသည်…' : 'Sending…')
                      : (lang === 'my' ? 'အတည်ပြု Email ပြန်ပို့ရန်' : 'Resend verification email')}
                  </button>
                )}
                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 leading-relaxed">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  onClick={buzz}
                  className="w-full min-h-13 h-13 rounded-xl bg-[linear-gradient(180deg,#ffe9ae,#e9bd68_50%,#c98f3d)] border border-amber-100/60 shadow-[inset_0_1px_0_rgba(255,255,255,.8),inset_0_-3px_0_rgba(120,72,20,.5)] disabled:opacity-60 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition active:scale-[.98]"
                >
                  <span>
                    {loading
                      ? t.auth.authenticating
                      : authMode === 'signin'
                      ? t.auth.signIn
                      : t.auth.createAccount}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mr-auth-note flex items-start justify-center gap-1.5 text-xs text-slate-400 leading-relaxed text-center">
                <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-400" />
                <span>{USE_SERVER_API
                  ? (lang === 'my' ? 'လုံခြုံသော Hosted Backend ဖြင့် ချိတ်ဆက်ထားပါသည်' : 'Connected to secured hosted backend')
                  : isFirebaseConfigured
                    ? (lang === 'my' ? 'အသစ်ဖွင့်သော Firebase အကောင့်များ Cloud မှ အသုံးပြုနိုင်သည်' : 'New Firebase accounts sync through the cloud')
                    : (lang === 'my' ? 'အကောင့်ကို ဒီ Browser ထဲတွင်သာ သိမ်းဆည်းထားသည်' : 'Account is stored in this browser only')}</span>
              </div>
            </div>
          </section>
        </div>
      </main>

      <AnimatePresence>
        {signupPinModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[linear-gradient(165deg,#101b2d,#070c16)] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center gap-3">
                <KeyRound className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-white">{t.auth.pinModalTitle}</h3>
                  <p className="text-xs font-mono text-amber-300">{signupPinModal.user.gameId}</p>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{t.auth.pinModalDesc}</p>
              {!USE_SERVER_API && (
                <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
                  {lang === 'my'
                    ? 'သတိပြုရန် — ဤအကောင့်သည် ဒီ Browser ထဲတွင်သာ သိမ်းဆည်းထားပါသည်။ အခြား Device တွင် ဝင်ရောက်၍မရသေးသလို Browser Data ဖျက်မိပါက အကောင့်နှင့် Recovery PIN ကို ပြန်လည်ရယူမရနိုင်ပါ။'
                    : 'This account is stored only in this browser. It cannot be used on another device, and clearing browser data will permanently remove the account and its Recovery PIN.'}
                </p>
              )}
              <div className="p-3.5 rounded-xl bg-[#070b14] border border-white/10 flex items-center justify-between gap-3">
                <span className="text-2xl font-mono font-bold tracking-[0.25em] text-amber-400">
                  {signupPinModal.pin}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(signupPinModal.pin);
                    setPinCopied(true);
                    setTimeout(() => setPinCopied(false), 2000);
                  }}
                  className="min-h-11 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                >
                  {pinCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{pinCopied ? t.auth.copied : t.auth.copyPin}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  buzz();
                  const payload = signupPinModal;
                  setSignupPinModal(null);
                  onAuthenticated(payload.token, payload.user, payload.rememberMe);
                }}
                className="w-full min-h-12 rounded-xl bg-[linear-gradient(180deg,#ffe9ae,#e9bd68_50%,#c98f3d)] text-slate-950 font-bold text-sm cursor-pointer transition active:scale-[.98]"
              >
                {t.auth.pinSavedBtn}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {recoveryOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[linear-gradient(165deg,#101b2d,#070c16)] p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-white">{t.auth.recoveryTitle}</h3>
                <button
                  type="button"
                  onClick={() => setRecoveryOpen(false)}
                  aria-label="Close"
                  className="w-10 h-10 flex items-center justify-center text-slate-300 cursor-pointer transition active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleRecoverySubmit} className="space-y-3">
                <input
                  type="text"
                  required
                  value={recUsername}
                  onChange={(e) => setRecUsername(e.target.value)}
                  placeholder={!USE_SERVER_API && isFirebaseConfigured
                    ? (lang === 'my' ? 'Firebase Email (သို့) Local Username' : 'Firebase email or local username')
                    : t.auth.usernamePlaceholder}
                  className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/10 text-base sm:text-sm text-white"
                />
                {!( !USE_SERVER_API && isFirebaseConfigured && recUsername.includes('@')) && (<React.Fragment>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={recPin}
                  onChange={(e) => setRecPin(e.target.value.replace(/\D/g, ''))}
                  placeholder={t.auth.recoveryPinPlaceholder}
                  className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/10 text-base sm:text-sm font-mono text-white"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={recNewPassword}
                  onChange={(e) => setRecNewPassword(e.target.value)}
                  placeholder={t.auth.newPasswordLabel}
                  className="w-full h-12 px-3.5 rounded-xl bg-[#070b14] border border-white/10 text-base sm:text-sm text-white"
                />
                </React.Fragment>)}
                {recError && <div className="text-xs text-rose-300 leading-relaxed">{recError}</div>}
                {recSuccess && <div className="text-xs text-emerald-300 leading-relaxed">{recSuccess}</div>}
                <button
                  type="submit"
                  disabled={recLoading}
                  onClick={buzz}
                  className="w-full min-h-12 rounded-xl bg-[linear-gradient(180deg,#ffe9ae,#e9bd68_50%,#c98f3d)] text-slate-950 font-bold text-sm cursor-pointer transition active:scale-[.98]"
                >
                  {t.auth.resetPasswordBtn}
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
