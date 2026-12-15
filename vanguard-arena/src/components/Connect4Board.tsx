import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  CONNECT4_LOADING_TIMING,
  CONNECT4_SLOT_NAMES,
  getConnect4BotName,
  KID_BOT_AVATAR_DATA_URI,
  resolveMediaSlot,
  type KidMood,
  type ResolvedAsset,
} from '../config/connect4Assets.ts';

export { getConnect4BotName, KID_BOT_AVATAR_DATA_URI };
export type { KidMood };

export interface Connect4BoardProps {
  lang?: 'my' | 'en' | string;
  match: any;
  currentUserId: string;
  onDropColumn?: (col: number) => void;
  onMove?: (move: { col: number }) => void;
  onLeaveFinished?: () => void;
}

const processedKidImageCache = new Map<string, string>();

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/**
 * Removes solid white exterior background via corner flood-fill + 1px anti-alias feathering.
 */
function keyOutWhiteBuffer(
  data: Uint8ClampedArray,
  w: number,
  h: number
): void {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number) => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    if (a < 20) return true;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return min >= 216 && max - min <= 36;
  };

  const enqueue = (x: number, y: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    if (!isNearWhite(p * 4)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const x = p % w;
    const y = (p - x) / w;
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  // Smooth 1px edge feathering to prevent white halo against dark bedroom background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (visited[p]) continue;
      if (
        visited[p - 1] ||
        visited[p + 1] ||
        visited[p - w] ||
        visited[p + w]
      ) {
        const idx = p * 4;
        const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        if (lum > 185) {
          data[idx + 3] = Math.round(((255 - lum) / 70) * 255);
        }
      }
    }
  }
}

function removeExteriorWhiteBgIfNeeded(img: HTMLImageElement): string {
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  if (!nw || !nh) return img.src;

  // Center-square crop if source image is widescreen (e.g. 16:9)
  const isWide = nw > nh * 1.12;
  const sx = isWide ? Math.floor((nw - nh) / 2) : 0;
  const sw = isWide ? nh : nw;
  const sh = nh;

  const maxDim = 560;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const cw = Math.max(1, Math.round(sw * scale));
  const ch = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return img.src;

  ctx.drawImage(img, sx, 0, sw, sh, 0, 0, cw, ch);
  const imgData = ctx.getImageData(0, 0, cw, ch);
  const data = imgData.data;

  // Already transparent PNG/WebP
  if (data[3] < 20) {
    return isWide ? canvas.toDataURL('image/png') : img.src;
  }

  const topRight = (cw - 1) * 4;
  const cornerIsWhite = (i: number) =>
    Math.min(data[i], data[i + 1], data[i + 2]) >= 216 &&
    Math.max(data[i], data[i + 1], data[i + 2]) -
      Math.min(data[i], data[i + 1], data[i + 2]) <=
      36;

  if (!cornerIsWhite(0) && !cornerIsWhite(topRight)) {
    return isWide ? canvas.toDataURL('image/png') : img.src;
  }

  keyOutWhiteBuffer(data, cw, ch);
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

function prepareKidImage(url: string): Promise<string> {
  const cached = processedKidImageCache.get(url);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    if (isExternalUrl(url)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const processed = removeExteriorWhiteBgIfNeeded(img);
        processedKidImageCache.set(url, processed);
        resolve(processed);
      } catch {
        processedKidImageCache.set(url, url);
        resolve(url);
      }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

function preloadVideoElement(url: string, timeoutMs = 5500): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    const v = document.createElement('video');
    v.preload = 'auto';
    v.muted = true;
    v.playsInline = true;
    v.onloadeddata = finish;
    v.oncanplay = finish;
    v.onerror = finish;
    v.src = url;
    v.load();
  });
}

/**
 * Renders 3D Maung Pho Thar video (.mp4 / .webm).
 * Automatically center-crops 16:9 widescreen Flow AI videos into a clean 1:1 character frame
 * and keys out solid white backgrounds cleanly so the character sits naturally behind the board.
 */
const KidVideoRenderer: React.FC<{ src: string; loop: boolean }> = ({
  src,
  loop,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [useCanvasKey, setUseCanvasKey] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = true;
    video.play().catch(() => {});

    let rafId = 0;
    let active = true;
    let decided = false;
    let needsKey = false;

    const renderFrame = () => {
      if (!active || !videoRef.current || !canvasRef.current) return;
      const v = videoRef.current;
      const c = canvasRef.current;

      if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
        // Center-square crop for 16:9 widescreen videos so Maung Pho Thar is full-size, never shrunk
        const isWide = v.videoWidth > v.videoHeight * 1.12;
        const srcW = isWide ? v.videoHeight : v.videoWidth;
        const srcH = v.videoHeight;
        const sx = isWide ? Math.floor((v.videoWidth - srcW) / 2) : 0;

        const targetSize = 384;
        const targetW = targetSize;
        const targetH = Math.round((srcH / srcW) * targetSize);

        if (c.width !== targetW || c.height !== targetH) {
          c.width = targetW;
          c.height = targetH;
        }

        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(v, sx, 0, srcW, srcH, 0, 0, targetW, targetH);
          try {
            const frame = ctx.getImageData(0, 0, targetW, targetH);
            const d = frame.data;
            if (!decided) {
              decided = true;
              const r = d[0],
                g = d[1],
                b = d[2],
                a = d[3];
              needsKey =
                a > 200 &&
                Math.min(r, g, b) >= 216 &&
                Math.max(r, g, b) - Math.min(r, g, b) <= 36;
              setUseCanvasKey(needsKey);
            }
            if (needsKey) {
              keyOutWhiteBuffer(d, targetW, targetH);
              ctx.putImageData(frame, 0, 0);
            } else {
              return;
            }
          } catch {
            setUseCanvasKey(false);
            return;
          }
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
    };
  }, [src]);

  return (
    <div className="relative w-full h-full flex items-end justify-center overflow-hidden">
      <video
        ref={videoRef}
        src={src}
        crossOrigin={isExternalUrl(src) ? 'anonymous' : undefined}
        autoPlay
        loop={loop}
        muted
        playsInline
        className={`w-full h-full object-cover object-top brightness-[0.96] contrast-[1.03] drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)] ${
          useCanvasKey ? 'opacity-0 absolute pointer-events-none' : 'opacity-100'
        }`}
      />
      <canvas
        ref={canvasRef}
        className={`w-full h-full object-contain object-bottom brightness-[0.96] contrast-[1.03] drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)] ${
          useCanvasKey ? 'block' : 'hidden'
        }`}
      />
    </div>
  );
};

const Connect4LoadingOverlay: React.FC<{
  lang: string;
  progress: number;
  media: ResolvedAsset;
  stageLabel: string;
  onSkip: () => void;
}> = ({ lang, progress, media, stageLabel, onSkip }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || media.kind !== 'video') return;
    v.muted = true;
    v.play().catch(() => {});
  }, [media.kind, media.url]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="absolute inset-0 z-50 flex flex-col items-center justify-end overflow-hidden bg-gradient-to-b from-[#0b1530] via-[#080f22] to-[#050811]"
    >
      {media.kind === 'video' && media.url && (
        <video
          key={media.url}
          ref={videoRef}
          src={media.url}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onLoadedData={(e) => e.currentTarget.play().catch(() => {})}
          onCanPlay={(e) => e.currentTarget.play().catch(() => {})}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {media.kind === 'image' && media.url && (
        <img
          src={media.url}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-[#050811]/30 to-transparent pointer-events-none" />

      <div className="relative z-10 w-full max-w-md px-6 pb-8 sm:pb-10 flex flex-col items-center gap-3">
        <div className={`flex items-center justify-between w-full text-xs sm:text-sm font-semibold text-amber-200/95 ${lang === 'my' ? '' : 'tracking-wide'}`}>
          <span>{stageLabel}</span>
          <span>{progress}%</span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-900/80 border border-amber-400/40 overflow-hidden shadow-[0_0_20px_rgba(251,191,36,0.2)]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400"
            animate={{ width: `${progress}%` }}
            transition={{ ease: 'easeOut', duration: 0.2 }}
          />
        </div>

        {progress >= 90 && (
          <button
            type="button"
            onClick={onSkip}
            className="mt-1 px-4 py-1.5 rounded-full text-xs font-medium text-amber-100/80 hover:text-white bg-slate-900/60 hover:bg-slate-800/80 border border-amber-400/30 transition cursor-pointer"
          >
            {lang === 'my' ? 'ကျော်မည်' : 'Skip'}
          </button>
        )}
      </div>
    </motion.div>
  );
};

interface LoadedKidBundle {
  idle: ResolvedAsset;
  thinking: ResolvedAsset;
  dropping: ResolvedAsset;
  happy: ResolvedAsset;
  crying: ResolvedAsset;
}

const EMPTY_ASSET: ResolvedAsset = { kind: 'none', url: null };
const EMPTY_KID_BUNDLE: LoadedKidBundle = {
  idle: EMPTY_ASSET,
  thinking: EMPTY_ASSET,
  dropping: EMPTY_ASSET,
  happy: EMPTY_ASSET,
  crying: EMPTY_ASSET,
};


const C4_STARS = [
  [5,7],[13,18],[21,5],[30,13],[41,6],[53,10],[62,4],[70,15],[79,6],[87,17],
  [94,8],[9,30],[91,28],[35,21],[66,24],[47,16],[25,26],[75,32],
] as const;
const C4_SPARKS = [
  { x: -30, y: -36, d: 0 }, { x: 27, y: -42, d: 0.12 }, { x: 38, y: -12, d: 0.24 },
  { x: -40, y: -6, d: 0.36 }, { x: 10, y: -50, d: 0.48 }, { x: -14, y: -47, d: 0.6 },
] as const;

/** Village-night backdrop layers: moon, pagoda silhouette, swaying lanterns. */
const VillageBackdrop: React.FC<{ reduced: boolean; driftX: any; driftY: any }> = ({ reduced, driftX, driftY }) => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
    {C4_STARS.map(([x, y], i) => (
      <span key={i} className="absolute rounded-full bg-amber-100" style={{ left: `${x}%`, top: `${y}%`, width: i % 3 === 0 ? 3 : 2, height: i % 3 === 0 ? 3 : 2, opacity: 0.32 + (i % 4) * 0.14 }} />
    ))}
    <motion.div style={{ x: driftX, y: driftY }} className="absolute left-[7%] top-[4%] w-12 h-12 sm:w-16 sm:h-16">
      <div className="absolute -inset-7 rounded-full bg-[radial-gradient(circle,rgba(253,230,180,0.32)_0%,rgba(253,230,180,0.10)_45%,transparent_70%)]" />
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_36%_32%,#fffbe8_0%,#fde9b8_55%,#e8c987_100%)] shadow-[0_0_32px_rgba(253,230,180,0.5)]" />
      <div className="absolute left-[20%] top-[32%] w-[15%] h-[15%] rounded-full bg-[#e3c184]/50" />
      <div className="absolute left-[54%] top-[60%] w-[11%] h-[11%] rounded-full bg-[#e3c184]/45" />
    </motion.div>
    <svg className="absolute bottom-0 left-0 w-full h-[42%] min-h-[160px]" viewBox="0 0 1000 320" preserveAspectRatio="xMidYMax slice">
      <path fill="#0d1734" opacity="0.9" d="M0 320 L0 266 L66 266 L90 240 L148 240 L166 266 L238 266 L238 320 Z M716 320 L716 256 L778 228 L846 256 L846 320 Z M872 320 L872 272 L938 248 L1000 272 L1000 320 Z" />
      <path fill="#0a1229" d="M128 320 L128 252 L112 252 L142 222 L142 206 L120 206 L150 172 L150 150 L132 150 L156 110 L156 86 L150 86 L156 54 L162 86 L156 86 L156 110 L180 150 L162 150 L162 172 L192 206 L170 206 L170 222 L200 252 L184 252 L184 320 Z" />
      <path fill="#081020" d="M0 320 L0 294 Q200 270 400 290 T800 288 T1000 294 L1000 320 Z" />
      {[[104,278],[196,286],[752,276],[806,286],[916,284],[148,264],[164,264]].map(([x,y],i) => (
        <rect key={i} x={x} y={y} width="7" height="9" rx="1.5" fill="#fbbf24" opacity="0.72" />
      ))}
    </svg>
    {[
      { side: 'left-[3%]', top: 'top-[9%]', size: 'w-8 h-10 sm:w-11 sm:h-14', delay: 0 },
      { side: 'right-[3%]', top: 'top-[7%]', size: 'w-8 h-10 sm:w-11 sm:h-14', delay: 0.4 },
      { side: 'right-[12%]', top: 'top-[16%]', size: 'w-6 h-8 sm:w-8 sm:h-10', delay: 0.9 },
    ].map((l, i) => (
      <motion.div
        key={i}
        className={`absolute ${l.side} ${l.top} flex flex-col items-center origin-top`}
        animate={reduced ? undefined : { rotate: [2.2, -2.2, 2.2] }}
        transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut', delay: l.delay }}
      >
        <div className="w-px h-8 sm:h-12 bg-gradient-to-b from-transparent to-amber-200/50" />
        <div className={`relative ${l.size}`}>
          <div className="absolute -inset-5 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.42)_0%,rgba(251,146,60,0.16)_48%,transparent_72%)]" />
          <div className="absolute inset-0 rounded-[46%] bg-[radial-gradient(ellipse_at_50%_34%,#fff3c4_0%,#fcd34d_38%,#f59e0b_72%,#b45309_100%)] shadow-[0_0_22px_rgba(251,191,36,0.75),inset_0_-6px_10px_rgba(146,64,14,0.55)]" />
          <div className="absolute inset-x-[22%] top-0 h-full border-x border-amber-800/35 rounded-[46%]" />
          <div className="absolute left-1/2 -translate-x-1/2 -top-1 w-[42%] h-1.5 rounded bg-[#7c4a16]" />
          <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-[42%] h-1.5 rounded bg-[#7c4a16]" />
        </div>
      </motion.div>
    ))}
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_36%,transparent_44%,rgba(3,6,16,0.52)_100%)]" />
  </div>
);

/** Glossy 3D disc: radial body, rim, inner ring, top highlight, contact shade. */
const DiscFace: React.FC<{ cell: string; winning?: boolean; ghost?: boolean }> = ({ cell, winning, ghost }) => (
  <span
    className="relative block w-full h-full rounded-full"
    style={{
      opacity: ghost ? 0.55 : 1,
      background: cell === 'P1'
        ? 'radial-gradient(circle at 34% 28%, #fff7cc 0%, #fde047 34%, #f5b921 62%, #c07f08 86%, #8a5a05 100%)'
        : 'radial-gradient(circle at 34% 28%, #ffe4e6 0%, #fb7185 32%, #e11d48 62%, #9f1239 86%, #6d0a26 100%)',
      boxShadow: winning
        ? '0 0 20px rgba(255,240,190,0.95), 0 6px 12px rgba(0,0,0,0.55), inset 0 -5px 9px rgba(0,0,0,0.38), inset 0 3px 5px rgba(255,255,255,0.55)'
        : '0 5px 10px rgba(0,0,0,0.55), inset 0 -5px 9px rgba(0,0,0,0.38), inset 0 3px 5px rgba(255,255,255,0.5)',
      border: cell === 'P1' ? '1px solid rgba(255,244,190,0.85)' : '1px solid rgba(255,220,228,0.8)',
    }}
  >
    <span className="absolute inset-[13%] rounded-full border-2 pointer-events-none" style={{ borderColor: cell === 'P1' ? 'rgba(146,96,8,0.5)' : 'rgba(120,10,40,0.5)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.28), 0 1px 2px rgba(255,255,255,0.4)' }} />
    <span className="absolute left-[16%] top-[9%] w-[42%] h-[26%] rounded-[50%] bg-white/75 blur-[3px] -rotate-[24deg] pointer-events-none" />
    <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[0.62em] leading-none pointer-events-none" style={{ color: cell === 'P1' ? 'rgba(146,96,8,0.65)' : 'rgba(255,228,233,0.75)' }}>✦</span>
  </span>
);

export const Connect4Board: React.FC<Connect4BoardProps> = ({
  lang = 'my',
  match,
  currentUserId,
  onDropColumn,
  onMove,
  onLeaveFinished,
}) => {
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [loadingMedia, setLoadingMedia] = useState<ResolvedAsset>(EMPTY_ASSET);
  const [roomBg, setRoomBg] = useState<ResolvedAsset>(EMPTY_ASSET);
  const [kidAssets, setKidAssets] = useState<LoadedKidBundle>(EMPTY_KID_BUNDLE);
  const [isLoadingScene, setIsLoadingScene] = useState(true);
  const [loadProgress, setLoadProgress] = useState(10);
  const [stageLabel, setStageLabel] = useState(
    lang === 'my'
      ? '၄ လုံးတန်း 3D အခန်း ပြင်ဆင်နေပါသည်...'
      : 'Preparing Connect 4 3D Arena...'
  );

  useEffect(() => {
    let mounted = true;
    let closed = false;
    const startedAt = Date.now();
    setIsLoadingScene(true);
    setLoadProgress(12);

    const finishLoading = () => {
      if (!mounted || closed) return;
      closed = true;
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(
        0,
        CONNECT4_LOADING_TIMING.minDisplayMs - elapsed
      );
      setLoadProgress(100);
      window.setTimeout(() => {
        if (mounted) setIsLoadingScene(false);
      }, remaining);
    };

    const safetyTimer = window.setTimeout(
      finishLoading,
      CONNECT4_LOADING_TIMING.maxWaitMs
    );

    const runPreload = async () => {
      const loadingSlot = await resolveMediaSlot(
        CONNECT4_SLOT_NAMES.loading,
        'video'
      );
      if (!mounted) return;
      setLoadingMedia(loadingSlot);
      setLoadProgress(28);

      setStageLabel(
        lang === 'my'
          ? 'မောင်ဖိုးသား 3D ဇာတ်ကောင် ဖွင့်နေပါသည်...'
          : 'Loading Maung Pho Thar 3D...'
      );
      const [bgSlot, kidIdleRaw] = await Promise.all([
        resolveMediaSlot(CONNECT4_SLOT_NAMES.roomBg, 'video'),
        resolveMediaSlot(CONNECT4_SLOT_NAMES.kid.idle, 'video'),
      ]);
      if (!mounted) return;
      setRoomBg(bgSlot);
      setLoadProgress(55);

      const prepareSingleKid = async (
        slot: ResolvedAsset
      ): Promise<ResolvedAsset> => {
        if (slot.kind === 'image' && slot.url) {
          const processedUrl = await prepareKidImage(slot.url);
          return { kind: 'image', url: processedUrl };
        }
        if (slot.kind === 'video' && slot.url) {
          await preloadVideoElement(slot.url, 6000);
          return slot;
        }
        return EMPTY_ASSET;
      };

      const preloadBgPromise =
        bgSlot.kind === 'video' && bgSlot.url
          ? preloadVideoElement(bgSlot.url, 4000)
          : bgSlot.kind === 'image' && bgSlot.url
          ? new Promise<void>((res) => {
              const img = new Image();
              img.onload = () => res();
              img.onerror = () => res();
              img.src = bgSlot.url!;
            })
          : Promise.resolve();

      const [kidIdleReady] = await Promise.all([
        prepareSingleKid(kidIdleRaw),
        preloadBgPromise,
      ]);
      if (!mounted) return;

      setKidAssets((prev) => ({ ...prev, idle: kidIdleReady }));
      setLoadProgress(92);
      setStageLabel(lang === 'my' ? 'အဆင်သင့်ဖြစ်ပါပြီ!' : 'Ready to Play!');

      finishLoading();

      // Background preload for remaining moods
      const [thinkingRaw, droppingRaw, happyRaw, cryingRaw] = await Promise.all(
        [
          resolveMediaSlot(CONNECT4_SLOT_NAMES.kid.thinking, 'video'),
          resolveMediaSlot(CONNECT4_SLOT_NAMES.kid.dropping, 'video'),
          resolveMediaSlot(CONNECT4_SLOT_NAMES.kid.happy, 'video'),
          resolveMediaSlot(CONNECT4_SLOT_NAMES.kid.crying, 'video'),
        ]
      );
      const [thinking, dropping, happy, crying] = await Promise.all([
        prepareSingleKid(thinkingRaw),
        prepareSingleKid(droppingRaw),
        prepareSingleKid(happyRaw),
        prepareSingleKid(cryingRaw),
      ]);
      if (!mounted) return;
      setKidAssets((prev) => ({
        ...prev,
        thinking,
        dropping,
        happy,
        crying,
      }));
    };

    runPreload();

    return () => {
      mounted = false;
      window.clearTimeout(safetyTimer);
    };
  }, [match?.id, lang]);

  const grid: Array<Array<string | null>> = useMemo(() => {
    if (Array.isArray(match?.c4Board) && match.c4Board.length === 6) {
      return match.c4Board;
    }
    return Array.from({ length: 6 }, () => Array(7).fill(null));
  }, [match?.c4Board]);

  const players = match?.players || [];
  const p1 = players[0];
  const isFinished = match?.status === 'finished';
  const isPvp = Boolean(match?.isRealtimePvp && players.length >= 2);
  const isMyTurn =
    !isLoadingScene &&
    !isFinished &&
    (isPvp
      ? match?.turnUserId === currentUserId
      : match?.botPhase !== 'thinking' && match?.botPhase !== 'dropping');

  const myDisc: 'P1' | 'P2' =
    isPvp && p1?.id && p1.id !== currentUserId ? 'P2' : 'P1';

  const kidMood: KidMood = useMemo(() => {
    if (isFinished) {
      if (match?.isDraw) return 'idle';
      return match?.winnerId === currentUserId ? 'crying' : 'happy';
    }
    const phase = match?.botPhase;
    if (
      phase === 'thinking' ||
      phase === 'dropping' ||
      phase === 'happy' ||
      phase === 'crying'
    ) {
      return phase;
    }
    return 'idle';
  }, [
    isFinished,
    match?.isDraw,
    match?.winnerId,
    match?.botPhase,
    currentUserId,
  ]);

  const activeKidAsset: ResolvedAsset = useMemo(() => {
    const moodAsset = kidAssets[kidMood];
    if (moodAsset.kind !== 'none' && moodAsset.url) return moodAsset;
    return kidAssets.idle;
  }, [kidAssets, kidMood]);

  const winningSet = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(match?.winningCells)) {
      match.winningCells.forEach(([r, c]: [number, number]) =>
        set.add(`${r}-${c}`)
      );
    }
    return set;
  }, [match?.winningCells]);

  const statusText = useMemo(() => {
    if (isFinished) {
      if (match?.isDraw) {
        return lang === 'my' ? 'သရေကျသွားပါပြီ!' : "It's a Draw!";
      }
      if (match?.winnerId === currentUserId) {
        return lang === 'my' ? 'သင် အနိုင်ရရှိပါပြီ!' : 'You Won!';
      }
      return lang === 'my'
        ? 'မောင်ဖိုးသား အနိုင်ရသွားပါပြီ!'
        : 'Maung Pho Thar Won!';
    }
    if (!isMyTurn) {
      if (kidMood === 'dropping') {
        return lang === 'my'
          ? 'မောင်ဖိုးသား အကွက်ချနေသည်...'
          : 'Dropping disc...';
      }
      return lang === 'my' ? 'မောင်ဖိုးသား စဥ်းစားနေသည်...' : 'Thinking...';
    }
    return lang === 'my'
      ? 'သင့်အလှည့် — ကော်လံတစ်ခု နှိပ်ပါ'
      : 'Your Turn — Tap a column';
  }, [
    isFinished,
    match?.isDraw,
    match?.winnerId,
    currentUserId,
    isMyTurn,
    kidMood,
    lang,
  ]);

  const handleColClick = (col: number) => {
    if (!isMyTurn || grid[0]?.[col] !== null) return;
    if (onDropColumn) onDropColumn(col);
    else if (onMove) onMove({ col });
  };

  const botTargetCol =
    typeof match?.botTargetCol === 'number' ? match.botTargetCol : null;
  const kidShiftX =
    kidMood === 'dropping' && botTargetCol !== null
      ? (botTargetCol - 3) * 18
      : 0;


  const reduced = useReducedMotion() ?? false;

  // Pointer parallax tilt (subtle; off for reduced motion / touch).
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 90, damping: 18, mass: 0.6 });
  const sy = useSpring(py, { stiffness: 90, damping: 18, mass: 0.6 });
  const tiltY = useTransform(sx, [-1, 1], [-4.5, 4.5]);
  const tiltX = useTransform(sy, [-1, 1], [3, -3]);
  const driftX = useTransform(sx, [-1, 1], [7, -7]);
  const driftY = useTransform(sy, [-1, 1], [4, -4]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const onPointerMove = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse' || !stageRef.current) return;
    const r = stageRef.current.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const onPointerLeave = () => { px.set(0); py.set(0); };

  // Only the most recently placed disc plays the drop animation.
  const prevGridRef = useRef<Array<Array<string | null>> | null>(null);
  const [lastCell, setLastCell] = useState<string | null>(null);
  useEffect(() => {
    const prev = prevGridRef.current;
    if (prev) {
      let changed: string | null = null;
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 7; c++) {
          if (!prev[r]?.[c] && grid[r]?.[c]) changed = `${r}-${c}`;
        }
      }
      if (changed) setLastCell(changed);
    }
    prevGridRef.current = grid.map((row) => [...row]);
  }, [grid]);

  const winBeam = useMemo(() => {
    const cells = [...winningSet]
      .map((k) => k.split('-').map(Number) as [number, number])
      .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    if (cells.length < 2) return null;
    const pt = ([r, c]: [number, number]) => ({ x: (c + 0.5) * (700 / 7), y: (r + 0.5) * (600 / 6) });
    const a = pt(cells[0]);
    const b = pt(cells[cells.length - 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return {
      x1: a.x - (dx / len) * 30, y1: a.y - (dy / len) * 30,
      x2: b.x + (dx / len) * 30, y2: b.y + (dy / len) * 30,
    };
  }, [winningSet]);

  const turnDisc = isFinished ? null : isMyTurn ? myDisc : myDisc === 'P1' ? 'P2' : 'P1';
  const my = lang === 'my';

  return (
    <div
      ref={stageRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden select-none bg-[radial-gradient(ellipse_at_50%_-10%,#2a3f74_0%,#16244a_44%,#0a1128_74%,#050914_100%)]"
    >
      {/* 1. 3D ROOM BACKGROUND */}
      {roomBg.kind === 'video' && roomBg.url && (
        <video
          key={roomBg.url}
          src={roomBg.url}
          autoPlay
          loop
          muted
          playsInline
          onCanPlay={(e) => e.currentTarget.play().catch(() => {})}
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-80"
        />
      )}
      {roomBg.kind === 'image' && roomBg.url && (
        <img
          src={roomBg.url}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-80"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[#060913]/42 via-transparent to-[#060913]/55 pointer-events-none" />
      {/* Village-night depth layers over the room */}
      <VillageBackdrop reduced={reduced} driftX={driftX} driftY={driftY} />

      {/* 2. LOADING VIDEO OVERLAY */}
      <AnimatePresence>
        {isLoadingScene && (
          <Connect4LoadingOverlay
            lang={lang}
            progress={loadProgress}
            media={loadingMedia}
            stageLabel={stageLabel}
            onSkip={() => setIsLoadingScene(false)}
          />
        )}
      </AnimatePresence>

      {/* 3. RESPONSIVE PLAY STAGE */}
      <div
        className="relative z-10 px-2 sm:px-4 py-2 flex flex-col items-center justify-center"
        style={{ width: 'min(96vw, 472px, 62dvh)', perspective: 1200 }}
      >
        {/* Speech bubble + turn indicator */}
        <motion.div
          key={statusText}
          initial={{ opacity: 0, y: -5, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="relative z-30 mb-1 flex items-center gap-2.5 px-4 py-1.5 rounded-2xl bg-[#10182b]/88 backdrop-blur-md border border-amber-300/60 shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
        >
          {turnDisc && (
            <span className="relative w-5 h-5 shrink-0 text-[10px]">
              <DiscFace cell={turnDisc} />
              {!reduced && (
                <motion.span
                  className="absolute -inset-1 rounded-full border border-amber-200/80 pointer-events-none"
                  animate={{ scale: [1, 1.35], opacity: [0.9, 0] }}
                  transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
                />
              )}
            </span>
          )}
          <span className={`text-xs sm:text-sm font-semibold text-amber-100 whitespace-nowrap ${my ? '' : 'tracking-wide'}`}>
            {statusText}
          </span>
          <div className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 rotate-45 bg-[#10182b]/90 border-r border-b border-amber-300/60" />
        </motion.div>

        {/* BOT KID LAYER (z-10): head/shoulders above board, torso hidden behind board */}
        <motion.div
          animate={{
            x: kidShiftX,
            y: reduced
              ? 0
              : kidMood === 'happy'
                ? [0, -7, 0]
                : kidMood === 'crying'
                  ? [0, 2, 0]
                  : [0, -2, 0],
          }}
          transition={{
            x: { type: 'spring', stiffness: 180, damping: 22 },
            y: {
              repeat: Infinity,
              duration: kidMood === 'happy' ? 0.65 : 2.8,
              ease: 'easeInOut',
            },
          }}
          className="relative z-10 w-[66%] sm:w-[63%] aspect-square -mb-[26%] sm:-mb-[25%] pointer-events-none flex items-end justify-center"
        >
          {activeKidAsset.kind === 'video' && activeKidAsset.url ? (
            <KidVideoRenderer
              key={activeKidAsset.url}
              src={activeKidAsset.url}
              loop={kidMood !== 'dropping'}
            />
          ) : activeKidAsset.kind === 'image' && activeKidAsset.url ? (
            <img
              src={activeKidAsset.url}
              alt="Maung Pho Thar"
              className="w-full h-full object-contain object-bottom brightness-[0.96] contrast-[1.03] drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)]"
            />
          ) : null}
        </motion.div>

        {/* 3D LACQUERED-WOOD BOARD standing in perspective (z-20, in front of kid) */}
        <motion.div
          className="relative z-20 w-full"
          style={{
            rotateY: reduced ? 0 : tiltY,
            rotateX: reduced ? 0 : tiltX,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Floating ghost / drop preview discs above the columns */}
          <div className="absolute -top-8 sm:-top-9 inset-x-0 z-30 flex justify-center pointer-events-none" style={{ transform: 'translateZ(46px)' }}>
            <div className="w-[90%] h-7 sm:h-8 grid grid-cols-7 gap-1.5 px-2">
              {[0, 1, 2, 3, 4, 5, 6].map((col) => {
                const showUserPreview =
                  isMyTurn && hoverCol === col && grid[0]?.[col] === null;
                const showBotPreview =
                  kidMood === 'dropping' && botTargetCol === col;
                return (
                  <div key={col} className="flex items-center justify-center">
                    {showUserPreview && (
                      <motion.div
                        initial={{ y: reduced ? 0 : -8, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { y: [0, -4, 0], opacity: 1 }}
                        transition={reduced ? { duration: 0.15 } : { y: { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }, opacity: { duration: 0.15 } }}
                        className="w-6 h-6 sm:w-7 sm:h-7 text-[11px] drop-shadow-[0_0_14px_rgba(251,191,36,0.8)]"
                      >
                        <DiscFace cell={myDisc} ghost />
                      </motion.div>
                    )}
                    {showBotPreview && (
                      <motion.div
                        initial={{ y: reduced ? 0 : -12, scale: 0.85, opacity: 0 }}
                        animate={{ y: 3, scale: 1, opacity: 1 }}
                        className="w-6 h-6 sm:w-7 sm:h-7 text-[11px] drop-shadow-[0_0_16px_rgba(244,63,94,0.9)]"
                      >
                        <DiscFace cell={myDisc === 'P1' ? 'P2' : 'P1'} />
                      </motion.div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative flex items-stretch justify-center" style={{ transform: 'rotateX(5deg)', transformStyle: 'preserve-3d' }}>
            {/* Left wooden leg + gold inlay */}
            <div className="relative w-3.5 sm:w-4 -mr-1.5 z-20 rounded-t-lg bg-gradient-to-b from-[#6b4a24] via-[#4e3418] to-[#2b1b0c] border border-amber-200/25 shadow-[-6px_14px_24px_rgba(0,0,0,0.7),inset_1px_0_2px_rgba(255,226,170,0.35)] flex justify-center">
              <div className="w-[2.5px] h-[86%] mt-2.5 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-[0_0_9px_rgba(251,191,36,0.8)]" />
            </div>

            {/* Frame with extruded thickness */}
            <div className="relative z-10 flex-1" style={{ transformStyle: 'preserve-3d' }}>
              <div className="absolute inset-0 translate-x-[9px] translate-y-[11px] rounded-2xl bg-gradient-to-b from-[#3d2a16] to-[#1a1007] shadow-[0_28px_46px_rgba(0,0,0,0.8)]" aria-hidden="true" />
              <div className="absolute -right-[9px] inset-y-2 w-[11px] bg-gradient-to-r from-[#4a3319] to-[#201306] [clip-path:polygon(0_1.5%,100%_0,100%_100%,0_98.5%)]" aria-hidden="true" />
              <div className="absolute inset-x-2 -bottom-[11px] h-[13px] bg-gradient-to-b from-[#5b3f1e] to-[#261708] [clip-path:polygon(1.5%_0,98.5%_0,100%_100%,0_100%)]" aria-hidden="true" />

              <div
                className="relative rounded-2xl p-[5px] sm:p-[6px] bg-gradient-to-b from-[#f3d48c] via-[#c79d4b] to-[#8c6827] shadow-[0_-10px_28px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,248,212,0.85)]"
                style={{ transform: 'translateZ(16px)', transformStyle: 'preserve-3d' }}
              >
                <div className="relative rounded-[12px] bg-[linear-gradient(165deg,#5d401e_0%,#422c13_40%,#31200e_74%,#241608_100%)] p-1.5 sm:p-2.5 shadow-[inset_0_5px_16px_rgba(0,0,0,0.75),inset_0_-2px_6px_rgba(255,214,140,0.16)]">
                  <div className="absolute inset-0 rounded-[12px] pointer-events-none bg-[repeating-linear-gradient(94deg,transparent_0_30px,rgba(0,0,0,0.14)_30px_31px,transparent_31px_62px,rgba(255,220,160,0.05)_62px_63px)]" />
                  <div className="absolute inset-0 rounded-[12px] pointer-events-none bg-[radial-gradient(ellipse_at_50%_-14%,rgba(255,224,160,0.30)_0%,transparent_54%)]" />

                  <div className="relative grid grid-cols-7 gap-1 sm:gap-1.5" style={{ transformStyle: 'preserve-3d' }}>
                    {[0, 1, 2, 3, 4, 5, 6].map((col) => {
                      const colFull = grid[0]?.[col] !== null;
                      const isHovered = isMyTurn && hoverCol === col && !colFull;
                      const isBotTarget = kidMood === 'dropping' && botTargetCol === col;
                      return (
                        <button
                          key={col}
                          type="button"
                          disabled={!isMyTurn || colFull}
                          onMouseEnter={() => setHoverCol(col)}
                          onMouseLeave={() => setHoverCol(null)}
                          onFocus={() => setHoverCol(col)}
                          onBlur={() => setHoverCol(null)}
                          onClick={() => handleColClick(col)}
                          aria-label={my ? `ကော်လံ ${col + 1}` : `Column ${col + 1}`}
                          className={`group relative flex flex-col gap-1 sm:gap-1.5 rounded-xl py-0.5 outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-amber-200 ${
                            isMyTurn && !colFull ? 'cursor-pointer' : 'cursor-default'
                          }`}
                          style={{
                            transformStyle: 'preserve-3d',
                            background: isHovered
                              ? 'linear-gradient(180deg, rgba(252,211,77,0.30) 0%, rgba(252,211,77,0.10) 55%, rgba(252,211,77,0.03) 100%)'
                              : isBotTarget
                                ? 'linear-gradient(180deg, rgba(244,63,94,0.28) 0%, rgba(244,63,94,0.08) 60%, transparent 100%)'
                                : undefined,
                            boxShadow: isHovered
                              ? 'inset 0 0 0 1.5px rgba(252,211,77,0.65), 0 0 20px rgba(251,191,36,0.35)'
                              : undefined,
                          }}
                        >
                          {[0, 1, 2, 3, 4, 5].map((row) => {
                            const cell = grid[row]?.[col];
                            const isWinning = winningSet.has(`${row}-${col}`);
                            const isLast = lastCell === `${row}-${col}`;
                            return (
                              <div
                                key={row}
                                className="relative aspect-square w-full rounded-full p-[2px]"
                                style={{
                                  background: 'linear-gradient(180deg,#e5c06e 0%,#9e7830 52%,#f1d388 100%)',
                                  boxShadow: isWinning
                                    ? '0 0 18px rgba(255,240,190,0.95), inset 0 3px 8px rgba(0,0,0,0.8)'
                                    : 'inset 0 3px 8px rgba(0,0,0,0.8), 0 1px 2px rgba(255,226,170,0.25)',
                                }}
                              >
                                <div className="relative w-full h-full rounded-full bg-[radial-gradient(circle_at_50%_38%,#1a2438_0%,#0a1020_62%,#05080f_100%)] shadow-[inset_0_6px_12px_rgba(0,0,0,0.92),inset_0_-2px_4px_rgba(140,170,255,0.14)]">
                                  {cell && (
                                    <motion.div
                                      key={`${row}-${col}-${cell}`}
                                      className="absolute inset-[3%] text-[clamp(10px,2.6vw,15px)]"
                                      style={{ transform: 'translateZ(10px)' }}
                                      initial={
                                        reduced
                                          ? { opacity: 0 }
                                          : isLast
                                            ? { y: `-${(row + 1) * 118}%`, opacity: 0.95 }
                                            : { opacity: 0, scale: 0.85 }
                                      }
                                      animate={
                                        reduced
                                          ? { opacity: 1 }
                                          : isLast
                                            ? {
                                                y: [`-${(row + 1) * 118}%`, '0%', '-16%', '0%', '-6%', '0%'],
                                                scaleY: [1, 0.9, 1.04, 0.97, 1, 1],
                                                opacity: 1,
                                              }
                                            : isWinning
                                              ? { opacity: 1, scale: [1, 1.09, 1] }
                                              : { opacity: 1, scale: 1 }
                                      }
                                      transition={
                                        reduced
                                          ? { duration: 0.18 }
                                          : isLast
                                            ? {
                                                duration: 0.52 + row * 0.07,
                                                times: [0, 0.52, 0.72, 0.86, 0.94, 1],
                                                ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeInOut'],
                                              }
                                            : isWinning
                                              ? { duration: 1.15, repeat: Infinity, ease: 'easeInOut' }
                                              : { duration: 0.25 }
                                      }
                                    >
                                      <DiscFace cell={cell} winning={isWinning} />
                                      {isWinning && !reduced && C4_SPARKS.map((s, si) => (
                                        <motion.span
                                          key={si}
                                          className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_#fcd34d] pointer-events-none z-10"
                                          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                                          animate={{ x: s.x, y: s.y, opacity: [0, 1, 0], scale: [0.4, 1.15, 0.3] }}
                                          transition={{ duration: 1.15, delay: s.d, repeat: Infinity, repeatDelay: 0.9, ease: 'easeOut' }}
                                        />
                                      ))}
                                    </motion.div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </button>
                      );
                    })}

                    {/* Glowing beam connecting the winning discs */}
                    {winBeam && (
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none z-20"
                        viewBox="0 0 700 600"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        style={{ transform: 'translateZ(30px)' }}
                      >
                        <motion.line
                          x1={winBeam.x1} y1={winBeam.y1} x2={winBeam.x2} y2={winBeam.y2}
                          stroke="rgba(251,191,36,0.34)" strokeWidth="26" strokeLinecap="round"
                          initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }}
                          transition={{ duration: reduced ? 0 : 0.6, ease: 'easeOut' }}
                        />
                        <motion.line
                          x1={winBeam.x1} y1={winBeam.y1} x2={winBeam.x2} y2={winBeam.y2}
                          stroke="#fff3c4" strokeWidth="6" strokeLinecap="round"
                          style={{ filter: 'drop-shadow(0 0 8px rgba(252,211,77,0.95))' }}
                          initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }}
                          transition={{ duration: reduced ? 0 : 0.6, ease: 'easeOut' }}
                        />
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right wooden leg + gold inlay */}
            <div className="relative w-3.5 sm:w-4 -ml-1.5 z-20 rounded-t-lg bg-gradient-to-b from-[#6b4a24] via-[#4e3418] to-[#2b1b0c] border border-amber-200/25 shadow-[6px_14px_24px_rgba(0,0,0,0.7),inset_-1px_0_2px_rgba(255,226,170,0.35)] flex justify-center">
              <div className="w-[2.5px] h-[86%] mt-2.5 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 shadow-[0_0_9px_rgba(251,191,36,0.8)]" />
            </div>
          </div>

          {/* Base platform plank the legs stand on */}
          <div className="relative mx-auto mt-3.5 w-[94%]" aria-hidden="true">
            <div className="absolute left-1/2 -translate-x-1/2 -bottom-4 w-[112%] h-10 rounded-[50%] bg-[radial-gradient(ellipse,rgba(251,191,36,0.26)_0%,rgba(251,146,60,0.09)_50%,transparent_72%)] blur-md" />
            <div className="absolute left-1/2 -translate-x-1/2 -bottom-3 w-[102%] h-7 rounded-[50%] bg-black/70 blur-lg" />
            <div className="relative h-4 rounded-md bg-gradient-to-b from-[#7d5a30] via-[#4e3418] to-[#2b1b0c] border-t-2 border-amber-300/60 shadow-[0_14px_28px_rgba(0,0,0,0.75),inset_0_1px_3px_rgba(255,240,200,0.4)] [clip-path:polygon(1.5%_0,98.5%_0,100%_100%,0_100%)]" />
            <div className="mx-auto w-[88%] h-2 rounded-b-md bg-gradient-to-b from-[#33220f] to-[#170d04] shadow-[0_8px_16px_rgba(0,0,0,0.7)]" />
          </div>
        </motion.div>

        {/* Match Finished Action */}
        {isFinished && onLeaveFinished && (
          <motion.button
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            type="button"
            onClick={onLeaveFinished}
            className="relative z-30 mt-4 px-6 py-2.5 min-h-11 rounded-full font-bold text-[13px] sm:text-sm text-slate-950 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:brightness-110 shadow-[0_8px_24px_rgba(251,191,36,0.45)] transition cursor-pointer"
          >
            {lang === 'my' ? 'Lobby သို့ ပြန်သွားမည်' : 'Back to Lobby'}
          </motion.button>
        )}
      </div>
    </div>
  );

};

export default Connect4Board;
