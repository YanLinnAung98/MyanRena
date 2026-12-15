import { doc, getDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase.ts';

export type BootMediaKind = 'video' | 'image' | 'none';

export interface BootMediaAsset {
  kind: BootMediaKind;
  url: string | null;
}

export interface BootUpdateManifest {
  appVersion: string;
  dataVersion: string;
  downloadUrls: string[];
}

const BASE_URL = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const DATA_VERSION_KEY = 'vanguard_cached_data_version_v1';
const CACHE_NAME = 'vanguard-ingame-data-v1';

export const bootAssetPath = (relativePath: string) =>
  `${BASE_URL}${relativePath.replace(/^\/+/, '')}`;

export const BOOT_CONFIG = {
  studioImageDurationMs: 2500,
  studioMaxVideoMs: 8000,
  // Boot hides real work (manifest check); don't add fake waiting on top.
  loadingMinDisplayMs: 1400,
  defaultAppVersion: '1.0.0',
  // Deterministic: these exact SVGs exist in vanguard-arena/public/assets
  // and are copied to dist/assets by Vite + the deploy merge step.
  // No probing of guessed boot video/photo variants (none of those exist).
  studioCandidates: {
    video: [] as string[],
    image: [bootAssetPath('assets/boot-studio-desktop.svg')],
  },
  loadingCandidates: {
    video: [] as string[],
    image: [bootAssetPath('assets/boot-loading-desktop.svg')],
  },
  // Small, existing art worth warming during boot.
  corePreloadUrls: [
    bootAssetPath('assets/boot-loading-mobile.svg'),
    bootAssetPath('assets/wise-owl-forest-arena.svg'),
  ],
};

/**
 * Resolve boot media deterministically — first declared candidate wins,
 * zero HEAD probes / 404 noise. Signature kept for GameBootSequence.
 */
export async function resolveBootMedia(
  candidates: { video: string[]; image: string[] }
): Promise<BootMediaAsset> {
  if (candidates.video.length > 0) return { kind: 'video', url: candidates.video[0] };
  if (candidates.image.length > 0) return { kind: 'image', url: candidates.image[0] };
  return { kind: 'none', url: null };
}

/**
 * Firebase system/config မှ In-Game Data Version နှင့် Download လုပ်ရမည့် ဖိုင်စာရင်းကို စစ်ဆေးမည်
 */
export async function fetchServerDataManifest(): Promise<BootUpdateManifest> {
  const fallback: BootUpdateManifest = {
    appVersion: BOOT_CONFIG.defaultAppVersion,
    dataVersion: '1.0.0',
    downloadUrls: [],
  };

  if (!isFirebaseConfigured || !db) return fallback;

  try {
    const snap = await getDoc(doc(db, 'system', 'config'));
    if (!snap.exists()) return fallback;
    const data = snap.data() as any;
    return {
      appVersion: String(data.appVersion || BOOT_CONFIG.defaultAppVersion),
      dataVersion: String(data.dataVersion || '1.0.0'),
      downloadUrls: Array.isArray(data.resourceUrls) ? data.resourceUrls : [],
    };
  } catch {
    return fallback;
  }
}

export function getCachedDataVersion(): string | null {
  try {
    return localStorage.getItem(DATA_VERSION_KEY);
  } catch {
    return null;
  }
}

export function saveCachedDataVersion(version: string) {
  try {
    localStorage.setItem(DATA_VERSION_KEY, version);
  } catch {}
}

/**
 * လိုအပ်သော In-Game Resource များကို Cache API ထဲသို့ ဒေါင်းလုဒ်ဆွဲသိမ်းဆည်းမည်
 */
export async function downloadInGameResources(
  urls: string[],
  onProgress: (loadedBytes: number, totalFilesDone: number, totalFiles: number) => void
): Promise<void> {
  if (urls.length === 0) return;

  let loadedBytes = 0;
  let doneCount = 0;
  let cache: Cache | null = null;

  try {
    if (typeof caches !== 'undefined') {
      cache = await caches.open(CACHE_NAME);
    }
  } catch {}

  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'reload' });
      if (res.ok) {
        const clone = res.clone();
        const blob = await res.blob();
        loadedBytes += blob.size;
        if (cache) await cache.put(url, clone).catch(() => {});
      }
    } catch {
      // ဖိုင်တစ်ခု ချိတ်ဆက်မရလျှင်လည်း ဂိမ်းဝင်မရဖြစ်မသွားအောင် ကျော်သွားမည်
    } finally {
      doneCount += 1;
      onProgress(loadedBytes, doneCount, urls.length);
    }
  }
}
