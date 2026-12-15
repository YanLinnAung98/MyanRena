/* Lazy boundary: Three.js chunk loads only when a match screen mounts. */
import React from 'react';
import type {
  KidMood3D, PhoTharMood3D, OwlMood3D, RpsChoice3D,
} from './Real3DStage.tsx';

const MaPuTuLazy = React.lazy(() =>
  import('./Real3DStage.tsx').then((m) => ({ default: m.MaPuTu3D })));
const PhoTharLazy = React.lazy(() =>
  import('./Real3DStage.tsx').then((m) => ({ default: m.PhoThar3D })));
const RpsKidsLazy = React.lazy(() =>
  import('./Real3DStage.tsx').then((m) => ({ default: m.RpsKids3D })));
const OwlSceneLazy = React.lazy(() =>
  import('./Real3DStage.tsx').then((m) => ({ default: m.OwlScene3D })));
const HallLazy = React.lazy(() =>
  import('./Real3DStage.tsx').then((m) => ({ default: m.Hall3D })));

const LoadingMedallion: React.FC<{ className?: string; label: string }> = ({ className, label }) => (
  <div className={className} role="img" aria-label={label}
    style={{ display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
    <div style={{
      width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center',
      background: 'radial-gradient(circle at 36% 30%, #f6d98a, #c9973f 55%, #7c4a16)',
      border: '3px solid rgba(255,233,168,.85)',
      boxShadow: '0 14px 30px rgba(0,0,0,.6), inset 0 -8px 16px rgba(90,55,10,.55)',
      color: '#3a2408', fontWeight: 900, fontSize: 13,
      animation: 'mr3dPulse 1.1s ease-in-out infinite',
    }}>3D</div>
    <style>{'@keyframes mr3dPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.09)}}'}</style>
  </div>
);

export const MaPuTu3D: React.FC<{ mood: KidMood3D; className?: string; label?: string }> = (props) => (
  <React.Suspense fallback={<LoadingMedallion className={props.className} label={props.label || 'Ma Pu Tu 3D'} />}>
    <MaPuTuLazy {...props} />
  </React.Suspense>
);

export const PhoThar3D: React.FC<{ mood: PhoTharMood3D; className?: string; label?: string }> = (props) => (
  <React.Suspense fallback={<LoadingMedallion className={props.className} label={props.label || 'Maung Pho Thar 3D'} />}>
    <PhoTharLazy {...props} />
  </React.Suspense>
);

export const RpsKids3D: React.FC<{
  phase: 'idle' | 'pumping' | 'reveal';
  p1Choice?: RpsChoice3D | null;
  p2Choice?: RpsChoice3D | null;
  winner?: 'p1' | 'p2' | 'draw' | null;
  className?: string;
  label?: string;
}> = (props) => (
  <React.Suspense fallback={<LoadingMedallion className={props.className} label={props.label || '3D kids'} />}>
    <RpsKidsLazy {...props} />
  </React.Suspense>
);

export const OwlScene3D: React.FC<{ mood: OwlMood3D; className?: string; label?: string }> = (props) => (
  <React.Suspense fallback={<LoadingMedallion className={props.className} label={props.label || 'Wise Owl 3D'} />}>
    <OwlSceneLazy {...props} />
  </React.Suspense>
);

export const Hall3D: React.FC<{ className?: string; label?: string }> = (props) => (
  <React.Suspense fallback={<LoadingMedallion className={props.className} label={props.label || '3D game hall'} />}>
    <HallLazy {...props} />
  </React.Suspense>
);
