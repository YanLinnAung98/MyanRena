export type MediaKind = 'video' | 'image' | 'none';
export type KidMood = 'idle' | 'thinking' | 'dropping' | 'happy' | 'crying';

export interface ResolvedAsset {
  kind: MediaKind;
  url: string | null;
}

// Backward-compatible name used by the current Connect 4 media presentation.
export type ResolvedMediaAsset = ResolvedAsset;

export const CONNECT4_ASSET_CONFIG = {
  background: { crossfadeSec: 0.85 },
} as const;

/**
 * Deterministic asset paths — no HEAD probing, no raw-GitHub fallback.
 *
 * Where the files live:
 * - Character/room media: repo-root `public/assets/` (c4-*, ttt-*).
 * - Boot/quiz art: `vanguard-arena/public/assets/` (boot-*.svg, wise-owl-*).
 * The deploy workflow copies BOTH into `dist/assets/`, and Vite copies
 * `vanguard-arena/public` into `dist/` on every build, so a single
 * `${BASE_URL}assets/<file>` URL is correct in production. BASE_URL is
 * './' (vite.config), which keeps the GitHub Pages subpath (/MyanRena/)
 * working without hard-coding it.
 *
 * Note for local dev: the root `public/assets` files are only merged at
 * deploy time, so c4/ttt media 404s on the plain Vite dev server until
 * they are also present under `vanguard-arena/public/assets/`.
 */
export function getPrimaryAssetBase(): string {
  const viteBase = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
  return `${viteBase}assets/`;
}

export const assetUrl = (fileName: string): string =>
  `${getPrimaryAssetBase()}${fileName.replace(/^\/+/, '')}`;

/**
 * Exact files that exist in the merged `assets/` folder. A slot name maps
 * to one known file; unknown names resolve to `none` immediately instead
 * of probing dozens of guessed URLs.
 */
const KNOWN_MEDIA: Record<string, ResolvedAsset> = {
  'c4-loading': { kind: 'video', url: assetUrl('c4-loading.mp4') },
  'c4-room-bg': { kind: 'video', url: assetUrl('c4-room-bg.mp4') },
  'c4-kid-idle': { kind: 'video', url: assetUrl('c4-kid-idle.webm') },
  'c4-kid-thinking': { kind: 'video', url: assetUrl('c4-kid-thinking.webm') },
  'c4-kid-dropping': { kind: 'video', url: assetUrl('c4-kid-dropping.webm') },
  // No c4-kid-happy file exists; the idle loop is the honest stand-in
  // (previously this probed 404s and silently fell back anyway).
  'c4-kid-happy': { kind: 'video', url: assetUrl('c4-kid-idle.webm') },
  'c4-kid-cry': { kind: 'video', url: assetUrl('c4-kid-cry.webm') },
  'c4-kid-crying': { kind: 'video', url: assetUrl('c4-kid-cry.webm') },
  'c4-kid-avatar': { kind: 'image', url: assetUrl('c4-kid-avatar.jpg') },
  'c4-board-frame': { kind: 'image', url: assetUrl('c4-board-frame.png') },
  'ttt-village-bg': { kind: 'image', url: assetUrl('ttt-village-bg.jpg') },
  'ttt-girl-idle': { kind: 'image', url: assetUrl('ttt-girl-idle.png') },
  'ttt-girl-dance': { kind: 'image', url: assetUrl('ttt-girl-dance.jpg') },
  'ttt-girl-cry': { kind: 'image', url: assetUrl('ttt-girl-cry.jpg') },
};

/**
 * Resolve a media slot by name. Kept async + same signature for existing
 * callers (Connect4Board), but it is now a pure lookup: zero network
 * requests, zero 404 noise, instant first paint.
 */
export async function resolveMediaSlot(
  baseNames: string[],
  _prefer: 'video' | 'image' = 'video'
): Promise<ResolvedAsset> {
  for (const name of baseNames) {
    const hit = KNOWN_MEDIA[name];
    if (hit) return hit;
  }
  return { kind: 'none', url: null };
}

export const CONNECT4_SLOT_NAMES = {
  loading: ['c4-loading'],
  roomBg: ['c4-room-bg'],
  kid: {
    idle: ['c4-kid-idle'],
    thinking: ['c4-kid-thinking'],
    dropping: ['c4-kid-dropping'],
    happy: ['c4-kid-happy'],
    crying: ['c4-kid-cry'],
  },
};

export const CONNECT4_LOADING_TIMING = {
  minDisplayMs: 1400,
  maxWaitMs: 14000,
};

/** Maung Pho Thar profile avatar (repo-root public/assets, merged at deploy). */
export const KID_BOT_AVATAR_DATA_URI =
  'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">' +
    '<defs><radialGradient id="g" cx="38%" cy="30%" r="80%">' +
    '<stop offset="0%" stop-color="#f6d98a"/><stop offset="55%" stop-color="#c9973f"/>' +
    '<stop offset="100%" stop-color="#7c4a16"/></radialGradient></defs>' +
    '<circle cx="48" cy="48" r="46" fill="url(#g)"/>' +
    '<circle cx="48" cy="48" r="38" fill="#0f2e2e"/>' +
    '<text x="48" y="60" font-size="30" font-weight="900" fill="#f3cf7d" text-anchor="middle">✦</text></svg>');

export function getConnect4BotName(lang: string, difficulty?: string): string {
  const base = lang === 'my' ? 'မောင်ဖိုးသား' : 'Maung Pho Thar';
  return difficulty ? `${base} (${difficulty.toUpperCase()})` : base;
}
