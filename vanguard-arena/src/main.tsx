import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import LanternLaunchGame from './components/games/LanternLaunchGame.tsx';
import BoatRaceGame from './components/games/BoatRaceGame.tsx';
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

const params = new URLSearchParams(location.search);
createRoot(document.getElementById('root')!).render(
  params.get('boat') ? <BoatRaceGame /> : params.get('launch') ? <LanternLaunchGame /> : <App />);
