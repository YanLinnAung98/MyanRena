import React from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Camera,
  Check,
  FileText,
  Image as ImageIcon,
  Lock,
  Save,
  Share2,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured, stripUndefined } from '../lib/firebase.ts';
import {
  broadcastLocalSync,
  readServerlessStore,
  saveActiveSessionUser,
  writeServerlessStore,
} from '../lib/serverlessApi.ts';
import type { GameType, Language, UserProfile } from '../types.ts';
import {
  PREMIUM_BANNER_TEMPLATES,
  resolveBannerImage,
  SVG_FRAME_TEMPLATES,
} from '../utils/gameArtworks.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { PlayerCharacter } from './CharacterSprites.tsx';
import { playerCharacter } from '../utils/bag.ts';
import { useEquippedCharacter } from './CharacterSprites.tsx';
import { GameBadgeIcon, GiftTrophyIcon, RankTierIcon } from './PremiumIcons.tsx';
import { ShareProfileModal } from './ShareProfileModal.tsx';
import { MyanmarCityPicker } from './MyanmarCityPicker.tsx';
import { formatPlayerCode, playerCodeFor } from '../games/roomLogic.ts';
import { Coins, Copy } from 'lucide-react';
import { isMyanmarTownshipId } from '../data/myanmarTownships.ts';
import { isMyanmarTownId } from '../data/myanmarTowns.ts';
import {
  ACHIEVEMENTS, PROGRESS_EVENT, PROGRESS_GAMES, loadProgress, quizAccuracy, winRate as statWinRate,
  type PlayerProgress, type ProgressGameId,
} from '../utils/playerProgress.ts';
import { soundEngine } from '../utils/sound.ts';

const STAT_GAME_NAMES: Record<ProgressGameId, { my: string; en: string }> = {
  connect4: { my: '၄ လုံးတန်း', en: '4 in a Row' },
  tictactoe: { my: 'X/O အကွက်ချ', en: 'Tic-Tac-Toe' },
  rps: { my: 'ကျောက် စက္ကူ ကတ်ကြေး', en: 'Rock Paper Scissors' },
  sakarhtar: { my: 'ဇီးကွက် ဉာဏ်စမ်း', en: 'Wise Owl Quiz' },
  memory: { my: 'မှတ်ဉာဏ် ကတ်တွဲ', en: 'Memory Match' },
};

const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;
/* Small enough for a Firestore profile field (rules allow 60k chars). */
const MAX_PROFILE_IMAGE_DATA_URL_LENGTH = 45_000;

function isSupportedProfileImage(file: File): boolean {
  return ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type.toLowerCase());
}

interface ProfileViewProps {
  lang: Language;
  token: string;
  user: UserProfile;
  frames: any[];
  onUserUpdated: (user: UserProfile) => void;
  onNotify: (level: string, message: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  lang,
  token,
  user,
  frames,
  onUserUpdated,
  onNotify,
}) => {
  const equippedCharacter = useEquippedCharacter();
  const [displayName, setDisplayName] = React.useState(user.displayName || '');
  const [bio, setBio] = React.useState(user.bio || '');
  const [favoriteGame, setFavoriteGame] = React.useState<GameType>(user.favoriteGame || 'connect4');
  const [gender, setGender] = React.useState<UserProfile['gender']>(user.gender || 'prefer-not-to-say');
  const [ageRange, setAgeRange] = React.useState<UserProfile['ageRange']>(user.ageRange || undefined);
  const [city, setCity] = React.useState(user.city && (isMyanmarTownId(user.city) || isMyanmarTownshipId(user.city)) ? user.city : '');
  const [showGender, setShowGender] = React.useState(user.showGender === true);
  const [showAgeRange, setShowAgeRange] = React.useState(user.showAgeRange === true);
  const [showCity, setShowCity] = React.useState(user.showCity === true || user.showCountry === true);
  const [selectedFrame, setSelectedFrame] = React.useState(user.frameId || 'bronze');
  const [selectedBannerId, setSelectedBannerId] = React.useState(user.bannerId || 'cyber_gold');
  const [customBannerUrl, setCustomBannerUrl] = React.useState<string>(user.bannerUrl || '');
  const [saving, setSaving] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [tab, setTab] = React.useState<'overview' | 'stats' | 'frames' | 'banners' | 'edit'>('overview');
  const [progress, setProgress] = React.useState<PlayerProgress>(() => loadProgress());
  React.useEffect(() => {
    const onProgress = (e: Event) => setProgress((e as CustomEvent<PlayerProgress>).detail || loadProgress());
    window.addEventListener(PROGRESS_EVENT, onProgress);
    setProgress(loadProgress());
    return () => window.removeEventListener(PROGRESS_EVENT, onProgress);
  }, []);

  // Only reset form fields if logged-in user ID changes (prevents typing overwrite)
  const lastUserIdRef = React.useRef(user.id);
  React.useEffect(() => {
    if (lastUserIdRef.current !== user.id) {
      lastUserIdRef.current = user.id;
      setDisplayName(user.displayName || '');
      setBio(user.bio || '');
      setFavoriteGame(user.favoriteGame || 'connect4');
      setGender(user.gender || 'prefer-not-to-say');
      setAgeRange(user.ageRange || undefined);
      setCity(user.city && (isMyanmarTownId(user.city) || isMyanmarTownshipId(user.city)) ? user.city : '');
      setShowGender(user.showGender === true);
      setShowAgeRange(user.showAgeRange === true);
      setShowCity(user.showCity === true || user.showCountry === true);
      setSelectedFrame(user.frameId || 'bronze');
      setSelectedBannerId(user.bannerId || 'cyber_gold');
      setCustomBannerUrl(user.bannerUrl || '');
    }
  }, [user]);

  // Avatar Cropper State
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const bannerInputRef = React.useRef<HTMLInputElement | null>(null);
  const [cropSource, setCropSource] = React.useState<string | null>(null);
  const [zoom, setZoom] = React.useState<number>(1.15);
  const [offset, setOffset] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = React.useState(false);
  const dragStartRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const imgRef = React.useRef<HTMLImageElement | null>(null);

  /**
   * Guaranteed Real-Time Server + Cloud Firestore + Local Session Sync
   */
  const persistProfilePatch = async (patch: Partial<UserProfile>): Promise<boolean> => {
    const now = Date.now();
    const cleanPatch = stripUndefined({
      ...patch,
      updatedAtMs: now,
      lastSeenMs: now,
      online: true,
    });
    const fullUserPayload: UserProfile = stripUndefined({
      ...user,
      ...cleanPatch,
    });

    // 1. Update local session & local store immediately
    saveActiveSessionUser(fullUserPayload);
    const store = readServerlessStore();
    store.users[fullUserPayload.id] = {
      ...(store.users[fullUserPayload.id] || {}),
      ...fullUserPayload,
    };
    writeServerlessStore(store);
    onUserUpdated(fullUserPayload);
    broadcastLocalSync('PROFILE_UPDATED');

    // 2. Write FULL merged user document to Firestore so doc always exists & triggers onSnapshot on every client + Admin
    let cloudOk = true;
    const cloudDb = db;
    if (isFirebaseConfigured && cloudDb && !String(user.id).startsWith('guest_')) {
      try {
        // Read trusted public stats first. Client-side match results must never overwrite them.
        const publicUserRef = doc(cloudDb, 'users', user.id);
        const publicUserSnapshot = await getDoc(publicUserRef);
        const existingPublicUser = publicUserSnapshot.exists() ? publicUserSnapshot.data() : {};
        // Sync only approved profile fields; preserve server/admin-managed stats and strip legacy private fields.
        const cloudSafeUser = stripUndefined({
        uid: user.id,
        username: user.username,
        gameId: user.gameId,
        displayName: String(fullUserPayload.displayName || user.username || 'Player').slice(0, 32),
        avatarUrl: fullUserPayload.avatarUrl,
        frameId: fullUserPayload.frameId,
        bio: fullUserPayload.bio,
        favoriteGame: fullUserPayload.favoriteGame,
        bannerId: fullUserPayload.bannerId,
        bannerUrl: fullUserPayload.bannerUrl,
        city: fullUserPayload.city,
        showCity: fullUserPayload.showCity,
        rank: typeof existingPublicUser.rank === 'string' ? existingPublicUser.rank : undefined,
        gifts: Array.isArray(existingPublicUser.gifts) ? existingPublicUser.gifts : undefined,
        unlockedFrames: Array.isArray(existingPublicUser.unlockedFrames) ? existingPublicUser.unlockedFrames : undefined,
        unlockedBanners: Array.isArray(existingPublicUser.unlockedBanners) ? existingPublicUser.unlockedBanners : undefined,
        coins: Number(existingPublicUser.coins ?? fullUserPayload.coins) || 0,
        playerCode: playerCodeFor(user.id),
        xp: Number(existingPublicUser.xp) || 0,
        wins: Number(existingPublicUser.wins) || 0,
        losses: Number(existingPublicUser.losses) || 0,
        draws: Number(existingPublicUser.draws) || 0,
        updatedAt: serverTimestamp(),
      });
      // Replace the public document so legacy password/private fields cannot linger in it.
      await setDoc(publicUserRef, cloudSafeUser, { merge: true }); // merge: never erase friends/blocked/status fields not in this patch
      } catch (err: any) {
        cloudOk = false;
        onNotify(
          'error',
          lang === 'my'
            ? `Server ချိတ်ဆက်မှု အမှား: ${err?.message || 'Firestore write failed'}`
            : `Cloud sync failed: ${err?.message || 'Firestore write error'}`
        );
      }
    }

    // 3. Keep serverless API cache synchronized
    await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(cleanPatch),
    }).catch(() => {});

    return cloudOk;
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isSupportedProfileImage(file)) {
      onNotify('error', lang === 'my' ? 'JPG, PNG, WEBP သို့မဟုတ် GIF ပုံဖိုင်ကိုသာ အသုံးပြုပါ။' : 'Choose a JPG, PNG, WEBP, or GIF image.');
      return;
    }
    if (file.size > MAX_PROFILE_IMAGE_BYTES) {
      onNotify('error', lang === 'my' ? 'ပုံဖိုင်အရွယ်အစား 5 MB ထက် မကျော်ရပါ။' : 'Image must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropSource(reader.result);
        setZoom(1.15);
        setOffset({ x: 0, y: 0 });
      } else {
        onNotify('error', lang === 'my' ? 'ပုံဖိုင်ကို ဖတ်မရပါ။ နောက်တစ်ကြိမ် စမ်းပါ။' : 'Could not read that image. Please try again.');
      }
    };
    reader.onerror = () => onNotify('error', lang === 'my' ? 'ပုံဖိုင်ဖတ်ရာတွင် အမှားဖြစ်နေပါသည်။' : 'There was a problem reading the image.');
    reader.readAsDataURL(file);
  };

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isSupportedProfileImage(file)) {
      onNotify('error', lang === 'my' ? 'JPG, PNG, WEBP သို့မဟုတ် GIF ပုံဖိုင်ကိုသာ အသုံးပြုပါ။' : 'Choose a JPG, PNG, WEBP, or GIF image.');
      return;
    }
    if (file.size > MAX_PROFILE_IMAGE_BYTES) {
      onNotify('error', lang === 'my' ? 'Banner ပုံဖိုင် 5 MB ထက် မကျော်ရပါ။' : 'Banner image must be 5 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => onNotify('error', lang === 'my' ? 'Banner ပုံကို ဖတ်မရပါ။' : 'Could not read the banner image.');
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        onNotify('error', lang === 'my' ? 'Banner ပုံဖိုင် မမှန်ကန်ပါ။' : 'The selected banner is not a valid image.');
        return;
      }
      const img = new Image();
      img.onerror = () => onNotify('error', lang === 'my' ? 'Banner ပုံကို ဖွင့်မရပါ။ အခြားပုံတစ်ပုံ ရွေးပါ။' : 'Could not decode this image. Choose another file.');
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 800;
          canvas.height = 260;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('IMAGE_CANVAS_UNAVAILABLE');

          const scale = Math.max(800 / img.width, 260 / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, (800 - w) / 2, (260 - h) / 2, w, h);

          let bannerDataUrl = canvas.toDataURL('image/webp', 0.72);
          for (const q of [0.56, 0.42, 0.3]) {
            if (bannerDataUrl.length <= MAX_PROFILE_IMAGE_DATA_URL_LENGTH) break;
            bannerDataUrl = canvas.toDataURL('image/webp', q);
          }
          if (bannerDataUrl.length > MAX_PROFILE_IMAGE_DATA_URL_LENGTH) {
            const small = document.createElement('canvas');
            small.width = 480; small.height = 156;
            small.getContext('2d')?.drawImage(canvas, 0, 0, 480, 156);
            bannerDataUrl = small.toDataURL('image/webp', 0.5);
          }
          if (bannerDataUrl.length > MAX_PROFILE_IMAGE_DATA_URL_LENGTH) {
            onNotify('error', lang === 'my' ? 'ချုံ့ပြီးနောက် ပုံအရွယ်အစား ကြီးနေသေးပါသည်။ အခြားပုံတစ်ပုံ အသုံးပြုပါ။' : 'The optimized banner is still too large. Please choose another image.');
            return;
          }
          const ok = await persistProfilePatch({ bannerUrl: bannerDataUrl, bannerId: 'custom' });
          if (ok) {
            setCustomBannerUrl(bannerDataUrl);
            setSelectedBannerId('custom');
            onNotify('success', lang === 'my' ? 'နောက်ခံပုံကို ပြောင်းလဲပြီးပါပြီ။' : 'Profile banner updated.');
          }
        } catch (error) {
          console.error('Profile banner processing failed:', error);
          onNotify('error', lang === 'my' ? 'Banner ပြင်ဆင်ရာတွင် အမှားဖြစ်နေပါသည်။' : 'Unable to process this banner.');
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    setDragging(true);
    dragStartRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    setOffset({
      x: Math.max(-110, Math.min(110, e.clientX - dragStartRef.current.x)),
      y: Math.max(-110, Math.min(110, e.clientY - dragStartRef.current.y)),
    });
  };

  const handlePointerUp = () => setDragging(false);

  const applyCroppedAvatar = async () => {
    const img = imgRef.current;
    if (!img) return;

    const canvas = document.createElement('canvas');
    const size = 256;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const naturalW = img.naturalWidth || 256;
    const naturalH = img.naturalHeight || 256;
    const baseScale = Math.max(size / naturalW, size / naturalH);
    const drawW = naturalW * baseScale * zoom;
    const drawH = naturalH * baseScale * zoom;
    const ratio = size / 220;
    const drawX = (size - drawW) / 2 + offset.x * ratio;
    const drawY = (size - drawH) / 2 + offset.y * ratio;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    try {
      // Compress small (<=45k chars) so the photo fits the Firestore profile.
      let croppedDataUrl = canvas.toDataURL('image/webp', 0.82);
      for (const [dim, q] of [[192, 0.75], [160, 0.7], [128, 0.65], [96, 0.55]] as const) {
        if (croppedDataUrl.length <= MAX_PROFILE_IMAGE_DATA_URL_LENGTH) break;
        const small = document.createElement('canvas');
        small.width = dim; small.height = dim;
        small.getContext('2d')?.drawImage(canvas, 0, 0, dim, dim);
        croppedDataUrl = small.toDataURL('image/webp', q);
      }
      if (croppedDataUrl.length > MAX_PROFILE_IMAGE_DATA_URL_LENGTH) {
        onNotify('error', lang === 'my' ? 'Avatar ပုံအရွယ်အစား ကြီးနေပါသည်။ အခြားပုံတစ်ပုံ ရွေးပါ။' : 'The cropped avatar is too large. Please choose another image.');
        return;
      }
      const ok = await persistProfilePatch({ avatarUrl: croppedDataUrl });
      if (ok) {
        setCropSource(null);
        onNotify('success', lang === 'my' ? 'ပရိုဖိုင် ဓာတ်ပုံ ပြောင်းလဲပြီးပါပြီ!' : 'Avatar updated!');
      }
    } catch (error) {
      console.error('Avatar processing failed:', error);
      onNotify('error', lang === 'my' ? 'Avatar ပြင်ဆင်ရာတွင် အမှားဖြစ်နေပါသည်။' : 'Unable to process this avatar.');
    }
  };

  const handleEquipFrame = async (frameId: string, unlocked: boolean) => {
    if (!unlocked) {
      onNotify('error', lang === 'my' ? 'ဤ Frame ဖွင့်ရန် XP ပိုမိုစုဆောင်းပါ။' : 'Earn more XP to unlock.');
      return;
    }
    setSelectedFrame(frameId);
    const ok = await persistProfilePatch({ frameId });
    if (ok) onNotify('success', lang === 'my' ? 'ပရိုဖိုင် ဘောင် တပ်ဆင်ပြီးပါပြီ!' : 'Frame equipped!');
  };

  const handleEquipBanner = async (bannerId: string, unlocked: boolean) => {
    if (!unlocked) {
      onNotify('error', lang === 'my' ? 'ဤ Banner ဖွင့်ရန် XP ပိုမိုစုဆောင်းပါ။' : 'Earn more XP to unlock.');
      return;
    }
    setSelectedBannerId(bannerId);
    setCustomBannerUrl('');
    const ok = await persistProfilePatch({ bannerId, bannerUrl: '' });
    if (ok) onNotify('success', lang === 'my' ? 'နောက်ခံပုံ ပြောင်းလဲပြီးပါပြီ!' : 'Banner equipped!');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (cleanName.length < 2 || cleanName.length > 32) {
      onNotify('error', lang === 'my' ? 'အမည်ကို အနည်းဆုံး ၂ လုံး၊ အများဆုံး ၃၂ လုံး ထည့်ပါ။' : 'Display name must be between 2 and 32 characters.');
      return;
    }
    setSaving(true);
    try {
      const ok = await persistProfilePatch({
        displayName: cleanName,
        bio: bio.trim().slice(0, 180),
        favoriteGame,
        gender,
        ageRange: ageRange || '',
        city: city && (isMyanmarTownId(city) || isMyanmarTownshipId(city)) ? city : '',
        showGender,
        showAgeRange,
        showCity,
        frameId: selectedFrame,
      });
      if (ok) {
        onNotify(
          'success',
          lang === 'my'
            ? `အမည် (${cleanName}) ကို Server ပေါ်သို့ Real-Time သိမ်းဆည်းပြီးပါပြီ!`
            : `Display name "${cleanName}" synced to server in real time!`
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const activeBannerSrc = resolveBannerImage(customBannerUrl, selectedBannerId);
  const totalGames = (user.wins || 0) + (user.losses || 0) + (user.draws || 0);
  const winRate = totalGames > 0 ? Math.round(((user.wins || 0) / totalGames) * 100) : 0;
  const gifts = Array.isArray(user.gifts) ? user.gifts : [];
  const unlockedFrames = Array.isArray(user.unlockedFrames) ? user.unlockedFrames : [];
  const unlockedBanners = Array.isArray(user.unlockedBanners) ? user.unlockedBanners : [];
  const profileChecks = [
    Boolean(user.avatarUrl),
    Boolean(user.bio?.trim()),
    Boolean(user.favoriteGame),
    Boolean(user.bannerUrl || user.bannerId),
    Boolean((user.city && (isMyanmarTownId(user.city) || isMyanmarTownshipId(user.city))) || user.country?.trim()),
  ];
  const profileCompletion = Math.round((profileChecks.filter(Boolean).length / profileChecks.length) * 100);

  return (
    <div className="aaa-screen max-w-5xl mx-auto px-3 sm:px-6 w-full gap-2.5">
<div className="mr-profile-head flex items-end justify-between gap-3 shrink-0"><div><div className="text-[11.5px] font-black tracking-[.22em] text-amber-200/80">MYANRENA • PLAYER IDENTITY</div><h1 className="mt-1 text-2xl sm:text-3xl aaa-gold-text font-black tracking-tight">{lang === "my" ? "ကစားသမား ပရိုဖိုင်" : "Player Profile"}</h1><p className="mt-1 text-xs sm:text-sm text-slate-400">{lang === "my" ? "ကိုယ့်ရဲ့အမှတ်အသား၊ အလှဆင်မှုနှင့် ကိုယ်ရေးအချက်အလက်ကို စီမံပါ။" : "Manage your identity, showcase and player details."}</p></div></div>
      <div className="mr-tabbar" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }} role="tablist"
        aria-label={lang === 'my' ? 'ပရိုဖိုင် အမျိုးအစားများ' : 'Profile sections'}>
        {([
          { id: 'overview', my: 'အကျဉ်း', en: 'Overview' },
          { id: 'stats', my: 'စာရင်း', en: 'Stats' },
          { id: 'frames', my: 'ဘောင်', en: 'Frames' },
          { id: 'banners', my: lang === 'my' ? 'နောက်ခံပုံ' : 'Banner', en: 'Banners' },
          { id: 'edit', my: 'ပြင်မည်', en: 'Edit' },
        ] as const).map((tb) => (
          <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
            className={tab === tb.id ? 'is-active' : ''}
            onClick={() => { soundEngine.playClick(); setTab(tb.id); }}>
            {lang === 'my' ? tb.my : tb.en}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
      <div className="mr-tab-panel">
      <div className="s3-profile-strip aaa-frame">
        <span className="s3-coin-pill">
          <Coins className="h-5 w-5 text-amber-300" />
          {lang === 'my' ? 'ဒင်္ဂါး' : 'Coins'}: <b>{user.coins || 0}</b>
        </span>
        <span className="s3-profile-code">
          {lang === 'my' ? 'မိတ်ဆွေကုဒ်' : 'Friend code'}: <b>{formatPlayerCode(playerCodeFor(user.id))}</b>
        </span>
        <button type="button" className="aaa-btn-navy s3-small-btn"
          onClick={() => {
            void navigator.clipboard?.writeText(formatPlayerCode(playerCodeFor(user.id))).catch(() => {});
            onNotify('success', lang === 'my' ? 'မိတ်ဆွေကုဒ် ကူးပြီးပါပြီ။' : 'Friend code copied.');
          }}>
          <Copy className="h-4 w-4" /> {lang === 'my' ? 'ကူးမည်' : 'Copy'}
        </button>
      </div>

      {/* Live Profile Banner + Avatar Header + Share Profile Button */}
      <div className="cyber-panel mr-page-hero rounded-[1.5rem] overflow-hidden border border-amber-300/25 shadow-[0_22px_55px_rgba(0,0,0,.28)]">
        <div className="mr-profile-hero-banner relative w-full bg-[#070b14]">
          <img src={activeBannerSrc} alt="Profile Banner" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b101d] via-[#0b101d]/30 to-transparent" />

          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="px-3 py-1.5 rounded-xl cyber-cta-gold text-slate-950 text-[12px] font-extrabold flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{lang === 'my' ? 'ပရိုဖိုင် မျှဝေမည်' : 'Share Profile'}</span>
            </button>

            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 border border-amber-400/40 text-[12px] font-bold text-amber-200 flex items-center gap-1.5 backdrop-blur-sm cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{lang === 'my' ? 'Banner ပုံတင်မည်' : 'Upload Banner'}</span>
            </button>
          </div>
          <input ref={bannerInputRef} type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
        </div>

        <div className="px-4 sm:px-6 pb-5 -mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4">
            <div className="relative">
              <AvatarWithFrame
                avatarUrl={user.avatarUrl}
                frameId={selectedFrame}
                displayName={displayName || user.displayName}
                size="xl"
                status="online"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 z-30 w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer"
              >
                <Camera className="w-4 h-4" />
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelected} className="hidden" />
            </div>
            <div className="profile-character" data-profile-character={equippedCharacter}>
              <PlayerCharacter reaction="idle" className="profile-character-pose"
                label={lang === 'my' ? 'သင့်ဇာတ်ကောင်' : 'Your character'} />
              <span className="profile-character-name">
                {lang === 'my' ? playerCharacter(equippedCharacter).nameMy : playerCharacter(equippedCharacter).nameEn}
              </span>
            </div>

            <div className="text-center sm:text-left space-y-1 pb-1">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h2 className="text-lg sm:text-xl font-display font-bold text-white">
                  {user.displayName}
                </h2>
                <RankTierIcon tier={user.rank || 'silver'} className="w-5 h-5" />
              </div>
              <div className="text-xs font-mono text-amber-400">
                {user.gameId} • {user.xp || 0} XP ({user.rank || 'Silver'})
              </div>
              {user.bio && <p className="text-xs text-slate-300 max-w-md line-clamp-2 pt-0.5">{user.bio}</p>}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center bg-[#070b14]/90 p-2.5 rounded-xl border border-white/10 text-xs shrink-0">
            <div>
              <div className="text-[11.5px] text-slate-400">{lang === 'my' ? 'နိုင်' : 'Win'}</div>
              <div className="font-bold text-emerald-400">{user.wins || 0}</div>
            </div>
            <div>
              <div className="text-[11.5px] text-slate-400">{lang === 'my' ? 'ရှုံး' : 'Loss'}</div>
              <div className="font-bold text-rose-400">{user.losses || 0}</div>
            </div>
            <div>
              <div className="text-[11.5px] text-slate-400">{lang === 'my' ? 'သရေ' : 'Draw'}</div>
              <div className="font-bold text-sky-400">{user.draws || 0}</div>
            </div>
            <div>
              <div className="text-[11.5px] text-slate-400">{lang === 'my' ? 'နိုင်နှုန်း' : 'WR%'}</div>
              <div className="font-bold text-amber-300">{winRate}%</div>
            </div>
          </div>
        </div>
      </div>

      <section className="mr-completeness cyber-panel rounded-2xl border border-white/10 p-3.5 space-y-2.5" aria-label={lang === 'my' ? 'ပရိုဖိုင် ပြည့်စုံမှု' : 'Profile completeness'}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white">{lang === 'my' ? 'ပရိုဖိုင် ပြည့်စုံမှု' : 'Profile strength'}</div>
            <p className="mt-1 text-[11.5px] text-slate-400">{lang === 'my' ? 'ကိုယ်ပိုင်အမှတ်အသားကို ပိုမိုပြည့်စုံအောင် ဖြည့်ပါ။' : 'Complete your profile so other players can recognize you.'}</p>
          </div>
          <div className="text-xl font-black tabular-nums text-amber-300">{profileCompletion}%</div>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={profileCompletion}>
          <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all" style={{ width: `${profileCompletion}%` }} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            lang === 'my' ? 'ပုံရိပ်' : 'Avatar',
            lang === 'my' ? 'ကိုယ်ရေးအကျဉ်း' : 'Bio',
            lang === 'my' ? 'အကြိုက်ဆုံးဂိမ်း' : 'Favorite game',
            lang === 'my' ? 'နောက်ခံပုံ' : 'Banner',
            lang === 'my' ? 'မြို့' : 'City',
          ].map((label, index) => (
            <div key={label} className="flex items-center gap-1.5 text-[11.5px] text-slate-400">
              <span className={`w-4 h-4 rounded-full flex items-center justify-center ${profileChecks[index] ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/5 text-slate-500'}`}>
                {profileChecks[index] ? <Check className="w-3 h-3" /> : <span>·</span>}
              </span>
              <span className="truncate">{label}</span>
            </div>
          ))}
        </div>
      </section>
      </div>
      )}

      {tab === 'stats' && (
      <div className="mr-tab-panel mr-stats-panel">
        <section className="cyber-panel rounded-2xl border border-white/10 p-3 space-y-1.5 shrink-0" aria-label={lang === 'my' ? 'ကစားသမား စာရင်း' : 'Player statistics'}>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            {lang === 'my' ? 'ဂိမ်းအလိုက် စာရင်း' : 'Per-game record'}
            <span className="ml-auto text-xs font-bold text-sky-300">
              {lang === 'my' ? 'ဉာဏ်စမ်း မှန်နှုန်း' : 'Quiz accuracy'}: {quizAccuracy(progress)}%
              ({progress.quizCorrect}/{progress.quizAnswered})
            </span>
          </h3>
          {PROGRESS_GAMES.map((g) => {
            const st = progress.stats[g];
            return (
              <div key={g} className="mr-stat-row">
                <GameBadgeIcon gameType={g} className="h-6 w-6 shrink-0" />
                <span className="font-bold text-white min-w-0 flex-1 truncate">
                  {lang === 'my' ? STAT_GAME_NAMES[g].my : STAT_GAME_NAMES[g].en}
                </span>
                <span className="tabular-nums text-emerald-300">{st.wins}{lang === 'my' ? ' နိုင်' : 'W'}</span>
                <span className="tabular-nums text-rose-300">{st.losses}{lang === 'my' ? ' ရှုံး' : 'L'}</span>
                <span className="tabular-nums text-sky-300">{st.draws}{lang === 'my' ? ' သရေ' : 'D'}</span>
                <span className="tabular-nums font-black text-amber-300">{statWinRate(st)}%</span>
                <span className="tabular-nums text-slate-300" title={lang === 'my' ? 'အကောင်းဆုံး ဆက်တိုက်အနိုင်ရ' : 'Best win streak'}>
                  🔥{st.bestStreak}
                </span>
              </div>
            );
          })}
        </section>
        <section className="cyber-panel rounded-2xl border border-amber-400/25 p-3 space-y-1.5 shrink-0" aria-label={lang === 'my' ? 'ဆုတံဆိပ်များ' : 'Achievements'}>
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            {lang === 'my' ? 'ဆုတံဆိပ်များ' : 'Achievements'}
            <span className="ml-auto tabular-nums text-slate-300">
              {progress.achievements.length}/{ACHIEVEMENTS.length}
            </span>
          </h3>
          <div className="mr-badge-grid">
            {ACHIEVEMENTS.map((a) => {
              const got = progress.achievements.includes(a.id);
              return (
                <div key={a.id} className={`mr-badge ${got ? '' : 'is-locked'}`}
                  title={lang === 'my' ? a.descMy : a.descEn}>
                  <span className="mr-badge-icon" aria-hidden="true">{got ? a.icon : '🔒'}</span>
                  <span className="mr-badge-name">{lang === 'my' ? a.titleMy : a.titleEn}</span>
                </div>
              );
            })}
          </div>
        </section>

      {/* Received Gifts & Trophies */}
      {gifts.length > 0 && (
        <div className="cyber-panel rounded-2xl p-4 space-y-3 border border-amber-400/25">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <Award className="w-4 h-4" />
            <span>
              {lang === 'my'
                ? `ရရှိထားသော ပြိုင်ပွဲဆုတံဆိပ်နှင့် လက်ဆောင်များ (${gifts.length})`
                : `Tournament Trophies & Gifts (${gifts.length})`}
            </span>
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {gifts.slice(0, 3).map((g) => (
              <div
                key={g.id}
                className="p-3 rounded-xl bg-gradient-to-br from-[#0e1526] to-[#1a1308] border border-amber-400/35 flex items-center gap-3"
              >
                <GiftTrophyIcon iconId={g.iconId} className="w-10 h-10 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {lang === 'my' ? g.nameMy : g.name}
                  </div>
                  <div className="text-[11.5px] text-amber-300 truncate">
                    {g.tournamentTitle || 'Vanguard Official Reward'} {g.placement ? `• ${g.placement.toUpperCase()}` : ''}
                  </div>
                  {g.note && <div className="text-[11.5px] text-slate-400 truncate mt-0.5">{g.note}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      </div>
      )}

      {tab === 'edit' && (
      <div className="mr-tab-panel">
      {/* Display Name, Bio & Favorite Game Editor */}
      <form onSubmit={handleSaveProfile} className="mr-edit-form cyber-panel rounded-2xl p-3.5 space-y-2.5 border border-white/10 flex-1 min-h-0 flex flex-col justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-amber-400" />
          <span>{lang === 'my' ? 'အမည်နှင့် ကိုယ်ရေးအကျဉ်း ပြင်ရန်' : 'Edit Display Name & Bio'}</span>
        </h3>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] text-slate-400 mb-1">{lang === 'my' ? 'ပြသမည့်အမည်' : 'Display Name'}</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={lang === 'my' ? 'ပြသမည့်အမည်' : 'Display Name'}
              className="w-full h-10 px-3.5 rounded-xl bg-[#070b14] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="block text-[12px] text-slate-400 mb-1">
              {lang === 'my' ? 'အကြိုက်ဆုံး ဂိမ်း' : 'Favorite Game'}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {(['connect4', 'tictactoe', 'rps', 'sakarhtar', 'memory'] as unknown as GameType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setFavoriteGame(g)}
                  className={`h-10 rounded-xl flex items-center justify-center border cursor-pointer transition-all ${
                    favoriteGame === g ? 'cyber-gold-active' : 'bg-[#070b14] border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <GameBadgeIcon gameType={g} className="w-6 h-6" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[12px] text-slate-400">
              {lang === 'my' ? 'ကိုယ်ရေးအကျဉ်း' : 'Player Bio'}
            </label>
            <span className="text-[11.5px] font-mono text-slate-500">{bio.length}/180</span>
          </div>
          <textarea
            rows={2}
            maxLength={180}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={lang === 'my' ? 'သင့်ပရိုဖိုင် ဝင်ကြည့်ချိန် မြင်ရမည့် စာသား...' : 'Short bio...'}
            className="w-full p-3 rounded-xl bg-[#070b14] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080d17] p-3 space-y-3">
          <div>
            <h4 className="text-xs font-bold text-white">{lang === "my" ? "ကိုယ်ရေးအချက်အလက် (မဖြည့်လည်းရ)" : "About you (optional)"}</h4>
            <p className="text-[11.5px] text-slate-500 mt-1">{lang === "my" ? "မဖြည့်လည်းရပါတယ်။ အချက်အလက်အားလုံးကို မူလအားဖြင့် ကိုယ်ပိုင်အဖြစ် ထားပါတယ်။" : "All fields are optional and private by default."}</p>
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <label className="text-[11.5px] text-slate-400 space-y-1"><span>{lang === 'my' ? 'ကျား/မ' : 'Gender'}</span><select value={gender || "prefer-not-to-say"} onChange={(e) => setGender(e.target.value as UserProfile["gender"])} className="w-full h-10 rounded-lg bg-[#111827] border border-white/10 px-2 text-xs text-white"><option value="prefer-not-to-say">{lang === "my" ? "မဖော်ပြလိုပါ" : "Prefer not to say"}</option><option value="woman">{lang === "my" ? "အမျိုးသမီး" : "Woman"}</option><option value="man">{lang === "my" ? "အမျိုးသား" : "Man"}</option><option value="non-binary">Non-binary</option><option value="self-describe">{lang === "my" ? "ကိုယ်တိုင်ဖော်ပြမည်" : "Self-describe"}</option></select></label>
            <label className="text-[11.5px] text-slate-400 space-y-1"><span>{lang === "my" ? "အသက်အပိုင်းအခြား" : "Age range"}</span><select value={ageRange || ""} onChange={(e) => { const next = (e.target.value || undefined) as UserProfile["ageRange"]; setAgeRange(next); if (next === "under-16") { setShowAgeRange(false); setShowGender(false); } }} className="w-full h-10 rounded-lg bg-[#111827] border border-white/10 px-2 text-xs text-white"><option value="">{lang === "my" ? "မဖော်ပြပါ" : "Not specified"}</option><option value="under-16">Under 16</option><option value="16-17">16–17</option><option value="18-24">18–24</option><option value="25-34">25–34</option><option value="35-plus">35+</option></select></label>
            <MyanmarCityPicker value={city} lang={lang} onChange={setCity} />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11.5px] text-slate-300">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={showGender} disabled={ageRange === "under-16"} onChange={(e) => setShowGender(e.target.checked)} />{lang === "my" ? "ကျား/မ ကို လူအများမြင်အောင် ပြမည်" : "Show gender publicly"}</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={showAgeRange} disabled={ageRange === "under-16"} onChange={(e) => setShowAgeRange(e.target.checked)} />{lang === "my" ? "အသက်အပိုင်းအခြားကို လူအများမြင်အောင် ပြမည်" : "Show age range publicly"}</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={showCity} onChange={(e) => setShowCity(e.target.checked)} />{lang === "my" ? "မြို့ကို လူအများမြင်အောင် ပြမည်" : "Show city publicly"}</label>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-6 rounded-xl cyber-cta-gold text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? (lang === 'my' ? 'သိမ်းနေသည်…' : 'Saving…') : lang === 'my' ? 'သိမ်းဆည်းမည်' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
      </div>
      )}

      {tab === 'banners' && (
      <div className="mr-tab-panel">
      {/* Banner Selector */}
      <div className="cyber-panel rounded-2xl p-3.5 space-y-2.5 border border-white/10 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-amber-400" />
            <span>{lang === 'my' ? 'နောက်ခံပုံ ရွေးချယ်ရန်' : 'Select Profile Banner'}</span>
          </h3>
          <button
            type="button"
            onClick={() => bannerInputRef.current?.click()}
            className="text-[12px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> {lang === 'my' ? 'ကိုယ်ပိုင်ပုံတင်မည်' : 'Upload Custom'}
          </button>
        </div>

        <div className="mr-banner-grid">
          {PREMIUM_BANNER_TEMPLATES.map((b) => {
            const unlocked = user.role === 'admin' || (user.xp || 0) >= b.minXp || unlockedBanners.includes(b.id);
            const equipped = !customBannerUrl && selectedBannerId === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => handleEquipBanner(b.id, unlocked)}
                className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                  equipped
                    ? 'border-amber-400 ring-2 ring-amber-400/40'
                    : unlocked
                    ? 'border-white/10 hover:border-amber-400/50'
                    : 'border-white/5 opacity-55'
                }`}
              >
                <div className="mr-banner-img w-full relative">
                  <img src={b.imageUrl} alt={b.name} className="w-full h-full object-cover" />
                  {equipped && (
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[11px] font-extrabold">
                      ACTIVE
                    </span>
                  )}
                  {!unlocked && (
                    <span className="absolute inset-0 bg-black/55 flex items-center justify-center text-[11.5px] font-mono text-amber-200 gap-1">
                      <Lock className="w-3 h-3" /> {b.minXp} XP
                    </span>
                  )}
                </div>
                <div className="p-2 bg-[#080d17] text-[12px] font-bold text-white truncate">
                  {lang === 'my' ? b.nameMy : b.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>
      </div>
      )}

      {tab === 'frames' && (
      <div className="mr-tab-panel">
      {/* Frame Selector */}
      <div className="cyber-panel mr-profile-frame-panel rounded-[1.6rem] p-3.5 space-y-2.5 border border-white/10 flex-1 min-h-0 flex flex-col">
        <div className="mr-profile-frame-heading flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>{lang === 'my' ? 'ပရိုဖိုင် ဘောင်များ' : 'Profile Frames'}</span>
          </h3>
          <span className="text-[12px] font-mono text-slate-400">XP: {user.xp || 0}</span>
        </div>

        <div className="mr-frame-grid">
          {SVG_FRAME_TEMPLATES.map((tpl) => {
            const unlocked = user.role === 'admin' || (user.xp || 0) >= tpl.minXp || unlockedFrames.includes(tpl.id);
            const equipped = selectedFrame === tpl.id;
            return (
              <motion.button
                key={tpl.id}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => handleEquipFrame(tpl.id, unlocked)}
                className={`mr-profile-frame-card p-3 sm:p-4 rounded-2xl border flex flex-col items-center gap-2.5 transition-all cursor-pointer relative ${
                  equipped
                    ? 'cyber-gold-active'
                    : unlocked
                    ? 'bg-[#090d16] border-white/10 hover:border-amber-400/40'
                    : 'bg-[#070a12] border-white/5 opacity-55'
                }`}
              >
                <div className="absolute top-2 right-2">
                  <RankTierIcon tier={tpl.id} className="w-4 h-4" />
                </div>
                <AvatarWithFrame avatarUrl={user.avatarUrl} frameId={tpl.id} displayName={user.displayName} size="lg" />
                <div className="text-[12px] font-bold text-white truncate max-w-full">
                  {lang === 'my' ? tpl.nameMy : tpl.name}
                </div>
                <div className="text-[11.5px] font-mono text-amber-300 flex items-center gap-1">
                  {equipped ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" /> Active
                    </>
                  ) : unlocked ? (
                    'Unlocked'
                  ) : (
                    <>
                      <Lock className="w-2.5 h-2.5" /> {tpl.minXp} XP
                    </>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      </div>
      )}

      {/* Share Profile Modal */}
      {shareOpen && (
        <ShareProfileModal
          lang={lang}
          player={user}
          frames={frames}
          onClose={() => setShareOpen(false)}
          onNotify={onNotify}
        />
      )}

      {/* Avatar Crop Modal */}
      {cropSource && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl cyber-panel border border-amber-400/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {lang === 'my' ? 'Frame အတွင်း ပုံနေရာညှိပါ' : 'Fit & Crop Avatar'}
              </h3>
              <button
                type="button"
                onClick={() => setCropSource(null)}
                className="w-8 h-8 rounded-lg bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className="relative w-[220px] h-[220px] rounded-full overflow-hidden bg-[#070b14] border-4 border-amber-400 touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
              >
                <img
                  ref={imgRef}
                  src={cropSource}
                  alt="Crop Preview"
                  draggable={false}
                  style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
                  className="max-w-none w-full h-full object-cover select-none pointer-events-none"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 px-2">
              <ZoomOut className="w-4 h-4 text-slate-400" />
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="flex-1 accent-amber-500 cursor-pointer"
              />
              <ZoomIn className="w-4 h-4 text-amber-400" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCropSource(null)}
                className="h-11 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyCroppedAvatar}
                className="h-11 rounded-xl cyber-cta-gold text-slate-950 font-bold text-xs cursor-pointer"
              >
                Save Avatar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
