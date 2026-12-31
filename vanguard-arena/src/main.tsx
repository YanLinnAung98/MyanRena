import { Component, Suspense, lazy, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPwa } from './lib/pwa.ts';
import { soundEngine } from './utils/sound.ts';

/* 3D previews are lazy chunks: the hub no longer downloads Three.js +
   both preview games (and the cancelled lantern-launch game, whose
   ?launch route Yan retired 2026-12-20, is no longer shipped). */
const Cart3DTest = lazy(() => import('./components/games/Cart3DTest.tsx'));
const Plane3DGame = lazy(() => import('./components/games/Plane3DGame.tsx'));

/* AAA press feedback: a short haptic tick on every enabled button press. */
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest?.('button:not(:disabled), [role="button"]');
    if (btn) soundEngine.vibrate(8); // respects the haptics setting
  }, { passive: true });
  window.addEventListener('unhandledrejection', (e) => {
    console.warn('[MyanRena] unhandled promise rejection:', e.reason);
  });
  window.addEventListener('error', (e) => {
    console.warn('[MyanRena] window error:', e.message);
  });
}

class PreviewErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('[MyanRena preview]', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#070b14', color: '#f6d98a', padding: 24, textAlign: 'center', fontFamily: "'Noto Sans Myanmar', system-ui, sans-serif" }}>
        <div>
          <div style={{ fontSize: 44 }}>✈️</div>
          <p style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.7 }}>ဂိမ်းဖွင့်ရာတွင် အမှားဖြစ်သွားပါသည်။</p>
          <p style={{ color: '#cbd5e1', fontSize: 14, lineHeight: 1.7 }}>Something went wrong loading this preview.</p>
          <button onClick={() => location.reload()} style={{ marginTop: 16, padding: '12px 28px', borderRadius: 999, border: '1px solid #f2c878', background: 'linear-gradient(180deg,#8a5a13,#5c3a0a)', color: '#fff7e0', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>ပြန်စမ်းမည် / Retry</button>
          <div><button onClick={() => { location.search = ''; }} style={{ marginTop: 12, background: 'none', border: 'none', color: '#f6d98a', fontSize: 15, cursor: 'pointer', textDecoration: 'underline' }}>ဂိမ်းခန်းမသို့ ပြန်သွားမည်</button></div>
        </div>
      </div>
    );
  }
}

const PreviewLoading = () => (
  <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#070b14', color: '#f6d98a', fontFamily: "'Noto Sans Myanmar', system-ui, sans-serif", fontSize: 17, fontWeight: 800 }}>
    🎮 ဂိမ်း ဖွင့်နေပါသည်…
  </div>
);

initPwa();

const params = new URLSearchParams(location.search);
const preview = params.get('plane3d') ? <Plane3DGame /> : params.get('cart3d') ? <Cart3DTest /> : null;
createRoot(document.getElementById('root')!).render(
  preview
    ? <PreviewErrorBoundary><Suspense fallback={<PreviewLoading />}>{preview}</Suspense></PreviewErrorBoundary>
    : <App />);
