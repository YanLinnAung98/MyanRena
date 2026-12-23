import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import LanternLaunchGame from './components/games/LanternLaunchGame.tsx';
import Cart3DTest from './components/games/Cart3DTest.tsx';
import Plane3DGame from './components/games/Plane3DGame.tsx';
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
  params.get('plane3d') ? <Plane3DGame /> : params.get('cart3d') ? <Cart3DTest /> : params.get('launch') ? <LanternLaunchGame /> : <App />);
