import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import LanternLaunchGame from './components/games/LanternLaunchGame.tsx';
import './index.css';
import { initPwa } from './lib/pwa.ts';
import { soundEngine } from './utils/sound.ts';

/* AAA press feedback: a short haptic tick on every enabled button press. */
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest?.('button:not(:disabled), [role="button"]');
    if (btn) soundEngine.vibrate(8); // respects the haptics setting
  }, { passive: true });
}

initPwa();

const launchPreview = new URLSearchParams(location.search).get('launch');
createRoot(document.getElementById('root')!).render(
  launchPreview ? <LanternLaunchGame /> : <App />);
