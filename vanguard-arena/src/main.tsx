import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwa } from './lib/pwa.ts';

/* AAA press feedback: a short haptic tick on every enabled button press. */
if (typeof window !== 'undefined' && 'vibrate' in navigator) {
  window.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest?.('button:not(:disabled), [role="button"]');
    if (btn) {
      try { navigator.vibrate(8); } catch { /* unsupported */ }
    }
  }, { passive: true });
}

initPwa();

createRoot(document.getElementById('root')!).render(<App />);
