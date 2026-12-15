/* Stage 4 sharing: Web Share API with Facebook + copy-link fallbacks.
   The shared URL is always the public GitHub Pages address so links work
   even when shared from the installed PWA or the Android wrapper. */

export const SHARE_URL = 'https://yanlinnaung98.github.io/MyanRena/';

export function shareText(lang: 'my' | 'en'): string {
  return lang === 'my'
    ? 'MyanRena — မြန်မာ့ ဂိမ်းကွင်း။ ၄ လုံးတန်း၊ X/O၊ ကျောက် စက္ကူ ကတ်ကြေး၊ ဇီးကွက် ဉာဏ်စမ်း အခမဲ့ ကစားပါ။'
    : 'MyanRena — Myanmar mini-game arena. Play 4 in a Row, Tic-Tac-Toe, Rock Paper Scissors and the Wise Owl Quiz for free.';
}

export function facebookShareUrl(url: string = SHARE_URL): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

export function canNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function nativeShare(lang: 'my' | 'en'): Promise<'shared' | 'cancelled' | 'unavailable'> {
  if (!canNativeShare()) return 'unavailable';
  try {
    await navigator.share({ title: 'MyanRena', text: shareText(lang), url: SHARE_URL });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    return 'unavailable';
  }
}

export async function copyShareLink(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(SHARE_URL);
    return true;
  } catch {
    return false;
  }
}
