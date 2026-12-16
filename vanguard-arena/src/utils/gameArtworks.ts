import type { PlayerGift } from '../types.ts';
// Only the on-identity Wise Owl art is shipped as a photo; the other legacy
// JPGs contained third-party IP / off-identity scenes and are not referenced.
import wiseOwlArtUrl from '../assets/characters/wise-owl.svg';

const toSvgDataUri = (svg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const SVG_FRAME_TEMPLATES: Array<{
  id: string;
  name: string;
  nameMy: string;
  minXp: number;
  ringGradient: [string, string, string];
  glowColor: string;
  badgeIcon: string;
}> = [
  {
    id: 'bronze',
    name: 'Bronze Vanguard',
    nameMy: 'ကြေးနီ အဆင့်ဘောင်',
    minXp: 0,
    ringGradient: ['#fdba74', '#b45309', '#78350f'],
    glowColor: 'rgba(180, 83, 9, 0.55)',
    badgeIcon: 'BRZ',
  },
  {
    id: 'silver',
    name: 'Silver Striker',
    nameMy: 'ငွေရောင် အဆင့်ဘောင်',
    minXp: 1000,
    ringGradient: ['#f8fafc', '#94a3b8', '#475569'],
    glowColor: 'rgba(148, 163, 184, 0.6)',
    badgeIcon: 'SLV',
  },
  {
    id: 'gold',
    name: 'Gold Champion',
    nameMy: 'ရွှေရောင် ချန်ပီယံဘောင်',
    minXp: 1300,
    ringGradient: ['#fef08a', '#f59e0b', '#92400e'],
    glowColor: 'rgba(245, 158, 11, 0.75)',
    badgeIcon: 'GLD',
  },
  {
    id: 'platinum',
    name: 'Emerald Jade',
    nameMy: 'မြစိမ်းရောင် အဆင့်ဘောင်',
    minXp: 1600,
    ringGradient: ['#a7f3d0', '#10b981', '#065f46'],
    glowColor: 'rgba(16, 185, 129, 0.7)',
    badgeIcon: 'EMR',
  },
  {
    id: 'diamond',
    name: 'Diamond Sovereign',
    nameMy: 'စိန်ရောင် အဆင့်ဘောင်',
    minXp: 1900,
    ringGradient: ['#bae6fd', '#38bdf8', '#1d4ed8'],
    glowColor: 'rgba(56, 189, 248, 0.85)',
    badgeIcon: 'DMD',
  },
  {
    id: 'master',
    name: 'Amethyst Master',
    nameMy: 'ခရမ်းရောင် မာစတာဘောင်',
    minXp: 2200,
    ringGradient: ['#f5d0fe', '#c026d3', '#581c87'],
    glowColor: 'rgba(192, 38, 211, 0.8)',
    badgeIcon: 'MST',
  },
  {
    id: 'legend',
    name: 'Legend Mythic Crown',
    nameMy: 'ဒဏ္ဍာရီ ရွှေသရဖူဘောင်',
    minXp: 2500,
    ringGradient: ['#fef08a', '#f43f5e', '#f59e0b'],
    glowColor: 'rgba(251, 191, 36, 0.95)',
    badgeIcon: 'LGD',
  },
];

export interface ProfileBannerTemplate {
  id: string;
  name: string;
  nameMy: string;
  minXp: number;
  imageUrl: string;
  accent: string;
}

export const PREMIUM_BANNER_TEMPLATES: ProfileBannerTemplate[] = [
  {
    id: 'cyber_gold',
    name: 'Golden Vanguard',
    nameMy: 'ရွှေရောင် ဆိုက်ဘာတံခွန်',
    minXp: 0,
    accent: '#f59e0b',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 280">
        <defs>
          <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#070b14"/>
            <stop offset="50%" stop-color="#1e1b2e"/>
            <stop offset="100%" stop-color="#451a03"/>
          </linearGradient>
          <linearGradient id="ln1" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0"/>
            <stop offset="50%" stop-color="#fef08a" stop-opacity="0.9"/>
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="900" height="280" fill="url(#bg1)"/>
        <polygon points="560,0 900,0 900,280 420,280" fill="#f59e0b" fill-opacity="0.09"/>
        <polygon points="680,0 900,0 900,280 590,280" fill="#fbbf24" fill-opacity="0.12"/>
        <path d="M0 220 H900" stroke="url(#ln1)" stroke-width="2"/>
        <circle cx="760" cy="120" r="88" fill="none" stroke="#fbbf24" stroke-opacity="0.22" stroke-width="2"/>
        <circle cx="760" cy="120" r="56" fill="none" stroke="#fef08a" stroke-opacity="0.3" stroke-width="1.5"/>
      </svg>
    `),
  },
  {
    id: 'neon_sapphire',
    name: 'Sapphire Matrix',
    nameMy: 'နီလာ အလင်းတန်း',
    minXp: 0,
    accent: '#38bdf8',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 280">
        <defs>
          <linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#040814"/>
            <stop offset="55%" stop-color="#0c2444"/>
            <stop offset="100%" stop-color="#082f49"/>
          </linearGradient>
        </defs>
        <rect width="900" height="280" fill="url(#bg2)"/>
        <g stroke="#38bdf8" stroke-opacity="0.16" stroke-width="1.2">
          <path d="M0 70 H900 M0 140 H900 M0 210 H900"/>
          <path d="M150 0 V280 M300 0 V280 M450 0 V280 M600 0 V280 M750 0 V280"/>
        </g>
        <polygon points="620,30 820,30 760,250 560,250" fill="#38bdf8" fill-opacity="0.14"/>
      </svg>
    `),
  },
  {
    id: 'emerald_dragon',
    name: 'Emerald Jade Arena',
    nameMy: 'မြစိမ်းရောင် နဂါးကွင်း',
    minXp: 1200,
    accent: '#10b981',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 280">
        <defs>
          <linearGradient id="bg3" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#04120e"/>
            <stop offset="60%" stop-color="#064e3b"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <rect width="900" height="280" fill="url(#bg3)"/>
        <path d="M-20 260 Q250 110 520 190 T920 60" fill="none" stroke="#34d399" stroke-width="3" stroke-opacity="0.45"/>
        <path d="M-20 220 Q280 80 560 160 T920 30" fill="none" stroke="#a7f3d0" stroke-width="1.5" stroke-opacity="0.35"/>
      </svg>
    `),
  },
  {
    id: 'crimson_esports',
    name: 'Crimson Champion',
    nameMy: 'ကြက်သွေးရောင် ချန်ပီယံ',
    minXp: 1500,
    accent: '#f43f5e',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 280">
        <defs>
          <linearGradient id="bg4" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#14060d"/>
            <stop offset="55%" stop-color="#4c0519"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
        </defs>
        <rect width="900" height="280" fill="url(#bg4)"/>
        <polygon points="0,280 280,0 360,0 80,280" fill="#fb7185" fill-opacity="0.14"/>
        <polygon points="620,0 900,0 640,280 540,280" fill="#f43f5e" fill-opacity="0.18"/>
      </svg>
    `),
  },
  {
    id: 'amethyst_royal',
    name: 'Amethyst Sovereign',
    nameMy: 'ခရမ်းရောင် ဧကရာဇ်',
    minXp: 1900,
    accent: '#c026d3',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 280">
        <defs>
          <linearGradient id="bg5" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0d0618"/>
            <stop offset="55%" stop-color="#3b0764"/>
            <stop offset="100%" stop-color="#1e1b4b"/>
          </linearGradient>
        </defs>
        <rect width="900" height="280" fill="url(#bg5)"/>
        <circle cx="720" cy="140" r="140" fill="#d946ef" fill-opacity="0.15"/>
        <polygon points="720,45 810,140 720,235 630,140" fill="none" stroke="#f5d0fe" stroke-opacity="0.4" stroke-width="2"/>
      </svg>
    `),
  },
  {
    id: 'mythic_throne',
    name: 'Mythic Hall of Fame',
    nameMy: 'ဒဏ္ဍာရီ ရွှေနန်းတော်',
    minXp: 2400,
    accent: '#fbbf24',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 280">
        <defs>
          <linearGradient id="bg6" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1a0b04"/>
            <stop offset="45%" stop-color="#78350f"/>
            <stop offset="100%" stop-color="#31102f"/>
          </linearGradient>
        </defs>
        <rect width="900" height="280" fill="url(#bg6)"/>
        <polygon points="450,18 475,86 548,86 488,128 510,198 450,156 390,198 412,128 352,86 425,86" fill="#fef08a" fill-opacity="0.18"/>
        <path d="M0 245 H900" stroke="#fef08a" stroke-opacity="0.55" stroke-width="2"/>
      </svg>
    `),
  },
];

export const GIFT_CATALOG: Array<{
  giftId: string;
  name: string;
  nameMy: string;
  iconId: PlayerGift['iconId'];
  rarity: PlayerGift['rarity'];
  defaultXp: number;
  unlockFrameId?: string;
  unlockBannerId?: string;
}> = [
  {
    giftId: 'gift_dragon_cup',
    name: 'Golden Vanguard Champion Cup',
    nameMy: 'ရွှေရောင် ချန်ပီယံ ဖလားကြီး',
    iconId: 'dragon_cup',
    rarity: 'mythic',
    defaultXp: 500,
    unlockFrameId: 'legend',
    unlockBannerId: 'mythic_throne',
  },
  {
    giftId: 'gift_mythic_crown',
    name: 'Sovereign Mythic Crown',
    nameMy: 'ဒဏ္ဍာရီ ရွှေသရဖူ လက်ဆောင်',
    iconId: 'mythic_crown',
    rarity: 'legendary',
    defaultXp: 350,
    unlockFrameId: 'gold',
    unlockBannerId: 'crimson_esports',
  },
  {
    giftId: 'gift_diamond_relic',
    name: 'Diamond Sovereign Relic',
    nameMy: 'စိန်ရောင် ဂုဏ်ထူးဆောင်ဆု',
    iconId: 'diamond_relic',
    rarity: 'epic',
    defaultXp: 250,
    unlockFrameId: 'diamond',
    unlockBannerId: 'amethyst_royal',
  },
  {
    giftId: 'gift_cyber_medal',
    name: 'Emerald Honor Medal',
    nameMy: 'မြစိမ်းရောင် ထူးချွန်တံဆိပ်',
    iconId: 'cyber_medal',
    rarity: 'rare',
    defaultXp: 150,
    unlockFrameId: 'platinum',
    unlockBannerId: 'emerald_dragon',
  },
  {
    giftId: 'gift_vip_voucher',
    name: 'VIP Tournament Grand Reward',
    nameMy: 'VIP အထူးဆုလက်ဆောင် Voucher',
    iconId: 'vip_voucher',
    rarity: 'mythic',
    defaultXp: 400,
    unlockBannerId: 'mythic_throne',
  },
];

export function resolveBannerImage(bannerUrl?: string, bannerId?: string): string {
  if (bannerUrl && bannerUrl.trim()) return bannerUrl;
  const tpl = PREMIUM_BANNER_TEMPLATES.find((b) => b.id === bannerId) || PREMIUM_BANNER_TEMPLATES[0];
  return tpl.imageUrl;
}

/* Myanmar village-night key art (navy + antique gold, lanterns, pagoda).
   One shared backdrop keeps every game tile / hero in the same world instead
   of flat diagrams or off-identity stock scenes. */
function villageNight(id: string, w: number, h: number, foreground: string): string {
  const lanterns = [0.08, 0.24, 0.4, 0.56, 0.72, 0.88]
    .map((fx, i) => {
      const x = Math.round(w * fx);
      const y = Math.round(h * (0.13 + (i % 2) * 0.05));
      return `<line x1="${x}" y1="0" x2="${x}" y2="${y}" stroke="#8a6a35" stroke-width="1.6"/>
        <ellipse cx="${x}" cy="${y + 13}" rx="10" ry="13" fill="#f6b73c"/>
        <ellipse cx="${x}" cy="${y + 13}" rx="5" ry="13" fill="#ffd97a"/>
        <circle cx="${x}" cy="${y + 13}" r="24" fill="#f6b73c" opacity="0.14"/>`;
    })
    .join('');
  const stars = [[0.06,0.1],[0.18,0.2],[0.33,0.08],[0.52,0.16],[0.66,0.07],[0.8,0.2],[0.93,0.1],[0.44,0.26],[0.74,0.3]]
    .map(([fx,fy]) => `<circle cx="${Math.round(w*fx)}" cy="${Math.round(h*fy)}" r="1.8" fill="#ffe9b0" opacity="0.85"/>`).join('');
  return toSvgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#081226"/><stop offset="55%" stop-color="#12264a"/><stop offset="100%" stop-color="#2a1c33"/>
      </linearGradient>
      <radialGradient id="glow-${id}" cx="50%" cy="62%" r="55%">
        <stop offset="0%" stop-color="#f6b73c" stop-opacity="0.34"/><stop offset="100%" stop-color="#f6b73c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="gold-${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffe9a8"/><stop offset="55%" stop-color="#e8b95c"/><stop offset="100%" stop-color="#9a6a1f"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#sky-${id})"/>
    ${stars}
    <circle cx="${Math.round(w*0.86)}" cy="${Math.round(h*0.16)}" r="${Math.round(h*0.07)}" fill="#f7ead0"/>
    <circle cx="${Math.round(w*0.86)}" cy="${Math.round(h*0.16)}" r="${Math.round(h*0.11)}" fill="#f7ead0" opacity="0.14"/>
    <rect width="${w}" height="${h}" fill="url(#glow-${id})"/>
    <!-- pagoda silhouette -->
    <g fill="#0a1428">
      <path d="M${w*0.5} ${h*0.14} l7 ${h*0.1} h-14 Z"/>
      <path d="M${w*0.5-16} ${h*0.34} q16 ${-h*0.12} 32 0 l6 ${h*0.05} h-44 Z"/>
      <path d="M${w*0.5-30} ${h*0.52} q30 ${-h*0.16} 60 0 l8 ${h*0.06} h-76 Z"/>
      <rect x="${w*0.5-44}" y="${h*0.58}" width="88" height="${h*0.2}"/>
    </g>
    <path d="M${w*0.5} ${h*0.14} l7 ${h*0.1} h-14 Z" fill="url(#gold-${id})" opacity="0.85"/>
    <!-- village huts -->
    <g>
      <path d="M${w*0.03} ${h*0.66} L${w*0.13} ${h*0.54} L${w*0.23} ${h*0.66} Z" fill="#3a2413"/>
      <rect x="${w*0.06}" y="${h*0.66}" width="${w*0.14}" height="${h*0.16}" fill="#241608"/>
      <rect x="${w*0.105}" y="${h*0.7}" width="${w*0.03}" height="${h*0.06}" fill="#ffcf6e"/>
      <path d="M${w*0.77} ${h*0.66} L${w*0.87} ${h*0.54} L${w*0.97} ${h*0.66} Z" fill="#3a2413"/>
      <rect x="${w*0.8}" y="${h*0.66}" width="${w*0.14}" height="${h*0.16}" fill="#241608"/>
      <rect x="${w*0.855}" y="${h*0.7}" width="${w*0.03}" height="${h*0.06}" fill="#ffcf6e"/>
    </g>
    <path d="M0 ${h*0.82} Q ${w*0.5} ${h*0.74} ${w} ${h*0.82} L${w} ${h} L0 ${h} Z" fill="#0c1a12"/>
    <path d="M0 ${h*0.82} Q ${w*0.5} ${h*0.74} ${w} ${h*0.82}" fill="none" stroke="#e8b95c" stroke-opacity="0.35" stroke-width="2"/>
    ${lanterns}
    ${foreground}
    <rect x="3" y="3" width="${w-6}" height="${h-6}" fill="none" stroke="url(#gold-${id})" stroke-width="3" opacity="0.75"/>
  </svg>`);
}

const disc = (cx: number, cy: number, fill: string) =>
  `<circle cx="${cx}" cy="${cy}" r="17" fill="${fill}" stroke="#0a1428" stroke-width="2.5"/><circle cx="${cx-5}" cy="${cy-6}" r="5" fill="#ffffff" opacity="0.35"/>`;

export const GAME_ARTWORKS: Record<string, string> = {
  connect4: villageNight('c4', 400, 320, `
    <g>
      <rect x="112" y="86" width="176" height="168" rx="14" fill="#5c3a21" stroke="url(#gold-c4)" stroke-width="4"/>
      <rect x="124" y="98" width="152" height="144" rx="9" fill="#10264a"/>
      ${disc(146,122,'#0a1428')}${disc(186,122,'#f6b73c')}${disc(226,122,'#0a1428')}${disc(262,122,'#e5484d')}
      ${disc(146,162,'#e5484d')}${disc(186,162,'#f6b73c')}${disc(226,162,'#e5484d')}${disc(262,162,'#0a1428')}
      ${disc(146,202,'#f6b73c')}${disc(186,202,'#e5484d')}${disc(226,202,'#f6b73c')}${disc(262,202,'#f6b73c')}
      <path d="M146 202 L262 122" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11"/>
      <rect x="96" y="252" width="208" height="12" rx="6" fill="#3a2413" stroke="url(#gold-c4)" stroke-width="2"/>
      ${disc(200,64,'#f6b73c')}
    </g>`),
  tictactoe: villageNight('ttt', 400, 320, `
    <g>
      <rect x="118" y="82" width="164" height="164" rx="16" fill="#5c3a21" stroke="url(#gold-ttt)" stroke-width="4"/>
      <rect x="130" y="94" width="140" height="140" rx="10" fill="#2c1a0e"/>
      <path d="M177 100 V228 M223 100 V228 M136 141 H264 M136 187 H264" stroke="#e8b95c" stroke-width="4" stroke-linecap="round"/>
      <path d="M143 107 L164 128 M164 107 L143 128" stroke="#ffe9a8" stroke-width="7" stroke-linecap="round"/>
      <path d="M190 154 L211 175 M211 154 L190 175" stroke="#ffe9a8" stroke-width="7" stroke-linecap="round"/>
      <path d="M237 201 L258 222 M258 201 L237 222" stroke="#ffe9a8" stroke-width="7" stroke-linecap="round"/>
      <circle cx="247" cy="117" r="13" fill="none" stroke="#7dd3fc" stroke-width="7"/>
      <circle cx="153" cy="211" r="13" fill="none" stroke="#7dd3fc" stroke-width="7"/>
      <path d="M140 114 L260 214" stroke="#f6b73c" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 12"/>
    </g>`),
  rps: villageNight('rps', 400, 320, `
    <g font-family="sans-serif">
      <circle cx="200" cy="118" r="46" fill="#10264a" stroke="url(#gold-rps)" stroke-width="4"/>
      <path d="M176 138 v-34 a8 8 0 0 1 16 0 v-8 a8 8 0 0 1 16 0 v8 a8 8 0 0 1 16 0 v30 a24 24 0 0 1 -24 24 h-2 a22 22 0 0 1 -22 -20 Z" fill="#f5cba7" stroke="#8a5a2b" stroke-width="2.5"/>
      <circle cx="118" cy="218" r="42" fill="#10264a" stroke="url(#gold-rps)" stroke-width="4"/>
      <path d="M92 232 a26 22 0 0 1 8-42 a30 24 0 0 1 36 6 a24 20 0 0 1 -6 36 Z" fill="#9aa7b8" stroke="#e8eef7" stroke-width="2.5"/>
      <path d="M104 204 l14 10 M126 198 l-4 16" stroke="#5b6b80" stroke-width="3" stroke-linecap="round"/>
      <circle cx="282" cy="218" r="42" fill="#10264a" stroke="url(#gold-rps)" stroke-width="4"/>
      <path d="M268 238 L292 196 M296 238 L272 196" stroke="#e8eef7" stroke-width="7" stroke-linecap="round"/>
      <circle cx="264" cy="244" r="8" fill="none" stroke="#f6b73c" stroke-width="5"/>
      <circle cx="300" cy="244" r="8" fill="none" stroke="#f6b73c" stroke-width="5"/>
    </g>`),
  // On-identity owl key art, bundled by Vite (hashed URL, Pages-safe).
  sakarhtar: wiseOwlArtUrl,
  memory: villageNight('memory', 400, 320, `
    <g>
      <rect x="96" y="96" width="88" height="124" rx="12" fill="#0d2b26" stroke="#6ee7b7" stroke-width="3.5" transform="rotate(-7 140 158)"/>
      <rect x="216" y="96" width="88" height="124" rx="12" fill="#123528" stroke="url(#gold-memory)" stroke-width="3.5" transform="rotate(7 260 158)"/>
      <path d="M140 118l7 16 17 2-12 12 3 17-15-8-15 8 3-17-12-12 17-2Z" fill="#f6b73c" transform="rotate(-7 140 142)"/>
      <path d="M260 118l7 16 17 2-12 12 3 17-15-8-15 8 3-17-12-12 17-2Z" fill="#6ee7b7" transform="rotate(7 260 142)"/>
      <circle cx="140" cy="196" r="7" fill="#ffe9a8"/><circle cx="260" cy="196" r="7" fill="#ffe9a8"/>
    </g>`),
  heroBanner: villageNight('hero', 1200, 500, `
    <g>
      <circle cx="600" cy="330" r="86" fill="#10264a" stroke="url(#gold-hero)" stroke-width="5"/>
      <path d="M552 300 l18 22 l30-34 l30 34 l18-22 l-10 62 h-76 Z" fill="url(#gold-hero)"/>
      <circle cx="600" cy="392" r="10" fill="#7dd3fc"/>
      <path d="M420 360 h110 M670 360 h110" stroke="url(#gold-hero)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="405" cy="360" r="7" fill="#f6b73c"/><circle cx="795" cy="360" r="7" fill="#f6b73c"/>
    </g>`),
};

export function createAvatarSvg(name: string, bg = '#1e293b', fg = '#fbbf24'): string {
  const initials = (name || 'YL').trim().slice(0, 2).toUpperCase();
  return toSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="48" fill="${bg}"/>
      <text x="50" y="63" font-family="sans-serif" font-size="38" font-weight="bold" fill="${fg}" text-anchor="middle">${initials}</text>
    </svg>
  `);
}
