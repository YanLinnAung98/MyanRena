import React from 'react';
import { Check, Copy, Download, Facebook, RefreshCw, Share2, Smartphone } from 'lucide-react';
import type { Language } from '../types.ts';
import { applySwUpdate, canInstall, hasSwUpdate, isStandalone, promptInstall, subscribePwa } from '../lib/pwa.ts';
import { copyShareLink, facebookShareUrl, nativeShare } from '../lib/share.ts';
import { soundEngine } from '../utils/sound.ts';

function usePwaState() {
  const [, setTick] = React.useState(0);
  React.useEffect(() => subscribePwa(() => setTick((t) => t + 1)), []);
  return { installable: canInstall(), updateReady: hasSwUpdate(), standalone: isStandalone() };
}

/** Settings section: install the PWA + share MyanRena (Stage 4). */
export const ShareInstallPanel: React.FC<{
  lang: Language;
  onNotify: (level: string, message: string) => void;
}> = ({ lang, onNotify }) => {
  const { installable, standalone } = usePwaState();
  const [copied, setCopied] = React.useState(false);
  const isMy = lang === 'my';

  const btn =
    'flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer';

  return (
    <div className="p-3.5 rounded-xl bg-[#070b14] border border-amber-300/25 space-y-2.5">
      <div className="text-xs font-bold text-white flex items-center gap-2">
        <Smartphone className="w-4 h-4 text-amber-300" />
        {isMy ? 'အက်ပ်ထည့်သွင်းရန်နှင့် မျှဝေရန်' : 'Install & Share'}
      </div>
      <p className="text-[11px] leading-relaxed text-slate-400">
        {standalone
          ? isMy
            ? 'အက်ပ်အဖြစ် ထည့်သွင်းထားပြီးပါပြီ။ အင်တာနက်မရှိလည်း တစ်ယောက်တည်း ကစားနိုင်ပါသည်။'
            : 'Installed as an app. Solo games also work offline.'
          : installable
            ? isMy
              ? 'ဖုန်း Home Screen တွင် အက်ပ်အဖြစ် ထည့်သွင်းပြီး အင်တာနက်မရှိလည်း ကစားနိုင်ပါသည်။'
              : 'Install MyanRena on your home screen and play solo games offline.'
            : isMy
              ? 'Browser menu မှ “Add to Home Screen / Install app” ကို ရွေးပြီး အက်ပ်အဖြစ် ထည့်သွင်းနိုင်ပါသည်။'
              : 'Use your browser menu (“Add to Home Screen / Install app”) to install MyanRena.'}
      </p>
      {installable && !standalone && (
        <button
          type="button"
          className={`${btn} w-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-amber-200`}
          onClick={async () => {
            soundEngine.playClick();
            const outcome = await promptInstall();
            if (outcome === 'accepted') {
              onNotify('success', isMy ? 'MyanRena အက်ပ် ထည့်သွင်းနေပါပြီ။' : 'Installing MyanRena…');
            }
          }}
        >
          <Download className="w-4 h-4" />
          {isMy ? 'အက်ပ် ထည့်သွင်းမည်' : 'Install App'}
        </button>
      )}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          className={`${btn} bg-[#0e1526] border-white/10 text-amber-200 hover:border-amber-300/50`}
          onClick={async () => {
            soundEngine.playClick();
            const result = await nativeShare(lang);
            if (result === 'unavailable') {
              const ok = await copyShareLink();
              onNotify(ok ? 'success' : 'error',
                ok
                  ? isMy ? 'လင့်ခ် ကူးယူပြီးပါပြီ။' : 'Link copied.'
                  : isMy ? 'လင့်ခ် ကူး၍မရပါ။' : 'Could not copy the link.');
            }
          }}
        >
          <Share2 className="w-4 h-4" />
          {isMy ? 'မျှဝေမည်' : 'Share'}
        </button>
        <a
          href={facebookShareUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className={`${btn} bg-[#0e1526] border-white/10 text-sky-300 hover:border-sky-300/50 no-underline`}
          onClick={() => soundEngine.playClick()}
        >
          <Facebook className="w-4 h-4" />
          Facebook
        </a>
        <button
          type="button"
          className={`${btn} bg-[#0e1526] border-white/10 text-slate-200 hover:border-white/40`}
          onClick={async () => {
            soundEngine.playClick();
            const ok = await copyShareLink();
            if (ok) {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
              onNotify('success', isMy ? 'လင့်ခ် ကူးယူပြီးပါပြီ။' : 'Link copied.');
            }
          }}
        >
          {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
          {isMy ? 'လင့်ခ်ကူးမည်' : 'Copy Link'}
        </button>
      </div>
    </div>
  );
};

/** Bottom banner shown when a new service worker is waiting (Stage 4). */
export const SwUpdateBanner: React.FC<{ lang: Language }> = ({ lang }) => {
  const { updateReady } = usePwaState();
  const [dismissed, setDismissed] = React.useState(false);
  if (!updateReady || dismissed) return null;
  const isMy = lang === 'my';
  return (
    <div
      role="alert"
      className="fixed left-1/2 bottom-20 sm:bottom-6 z-[90] -translate-x-1/2 w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-amber-300/50 bg-[#0a0e17]/95 px-4 py-3 shadow-[0_16px_40px_rgba(0,0,0,.6)] backdrop-blur"
    >
      <div className="flex items-center gap-3">
        <RefreshCw className="w-5 h-5 shrink-0 text-amber-300" />
        <p className="flex-1 text-xs font-semibold text-slate-100">
          {isMy ? 'MyanRena အသစ်ဗားရှင်း ရရှိပါပြီ။' : 'A new version of MyanRena is ready.'}
        </p>
        <button
          type="button"
          className="px-3 py-1.5 rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer"
          onClick={() => applySwUpdate()}
        >
          {isMy ? 'အသစ်တင်မည်' : 'Update'}
        </button>
        <button
          type="button"
          className="px-2 py-1.5 rounded-lg bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
          onClick={() => setDismissed(true)}
        >
          {isMy ? 'နောက်မှ' : 'Later'}
        </button>
      </div>
    </div>
  );
};
