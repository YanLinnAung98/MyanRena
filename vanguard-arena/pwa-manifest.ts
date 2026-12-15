/* Stage 4 PWA manifest — shared by vite.config.ts (emits manifest.json at
   build time) and the stage4 regression tests. Relative start_url/scope keep
   the app correct under the GitHub Pages project path (/MyanRena/) and when
   bundled offline inside the Capacitor Android wrapper. */
export const PWA_MANIFEST = {
  name: 'MyanRena — မြန်မာ့ ဂိမ်းကွင်း',
  short_name: 'MyanRena',
  description:
    'Myanmar mini-game arena: 4 in a Row, Tic-Tac-Toe, Rock Paper Scissors, Wise Owl Quiz, Memory Match and Myanmar Proverbs. မြန်မာ့ရိုးရာ ဂိမ်း ၆ မျိုး အခမဲ့ ကစားပါ။',
  id: './',
  start_url: './',
  scope: './',
  display: 'standalone',
  orientation: 'portrait',
  lang: 'my',
  dir: 'ltr',
  categories: ['games', 'entertainment'],
  background_color: '#070b14',
  theme_color: '#0a0e17',
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
  ],
  screenshots: [
    {
      src: 'screenshots/hall-wide.jpg',
      sizes: '1024x576',
      type: 'image/jpeg',
      form_factor: 'wide',
      label: 'MyanRena game hall',
    },
    {
      src: 'screenshots/hall-narrow.jpg',
      sizes: '390x844',
      type: 'image/jpeg',
      form_factor: 'narrow',
      label: 'ဂိမ်းခန်းမ',
    },
  ],
} as const;

export const SITE_URL = 'https://yanlinnaung98.github.io/MyanRena/';
export const OG_IMAGE_URL = `${SITE_URL}og-image.jpg`;
