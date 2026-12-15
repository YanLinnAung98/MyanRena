/* Reference-matched rendered character sprites (2.5D), replacing procedural
   Three.js characters everywhere. Art direction: Yan's AAA target sheet —
   cute chibi kids + wise owl, Myanmar village-night, navy/antique-gold. */
import React from 'react';
import photharImg from '../assets/characters/phothar.svg';
import maputuImg from '../assets/characters/maputu.svg';
import rpsBoyImg from '../assets/characters/rps-boy.svg';
import rpsGirlImg from '../assets/characters/rps-girl.svg';
import rpsKidsImg from '../assets/characters/rps-kids.svg';
import wiseOwlImg from '../assets/characters/wise-owl.svg';
import hallBgImg from '../assets/images/hall-village-night.svg';
import hutBgImg from '../assets/images/match-bg-hut.svg';
import squareBgImg from '../assets/images/match-bg-square.svg';

export const HALL_BG_IMAGE = hallBgImg;
export const MATCH_BG_IMAGES = { hut: hutBgImg, square: squareBgImg } as const;

/** Painted match backdrop (hut interior / village square) with readability shade. */
export const MatchPaintingBg: React.FC<{ variant: 'hut' | 'square'; className?: string }> =
({ variant, className = '' }) => (
  <div className={`match-painting ${className}`} aria-hidden="true">
    <img src={MATCH_BG_IMAGES[variant]} alt="" draggable={false} className="match-painting-img" />
    <div className="match-painting-shade" />
  </div>
);

export type KidMood3D = 'idle' | 'thinking' | 'placing' | 'win' | 'lose' | 'draw';
export type PhoTharMood3D = 'idle' | 'thinking' | 'dropping' | 'happy' | 'crying';
export type OwlMood3D = 'asking' | 'happy' | 'sad' | 'thinking';
export type RpsChoice3D = 'rock' | 'paper' | 'scissors';

export const CHARACTER_IMAGES = {
  connect4: photharImg,
  tictactoe: maputuImg,
  rps: rpsKidsImg,
  rpsBoy: rpsBoyImg,
  rpsGirl: rpsGirlImg,
  sakarhtar: wiseOwlImg,
  memory: rpsGirlImg,
  proverb: rpsBoyImg,
} as const;

/** Rich village-night scene: golden pagoda, huts, lantern strings, fireflies. */
export const VillageSceneBg: React.FC<{ className?: string; pagoda?: boolean }> = ({ className = '', pagoda = true }) => (
  <svg aria-hidden="true" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"
    className={`char-scene-bg ${className}`}>
    <defs>
      <linearGradient id="csSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0a1c40" /><stop offset="45%" stopColor="#12305e" />
        <stop offset="75%" stopColor="#1d3d5c" /><stop offset="100%" stopColor="#2c3b33" />
      </linearGradient>
      <linearGradient id="csGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f7cf7d" /><stop offset="45%" stopColor="#d99a3d" />
        <stop offset="100%" stopColor="#7c4a16" />
      </linearGradient>
      <radialGradient id="csGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffdf9e" stopOpacity=".95" />
        <stop offset="45%" stopColor="#f2a94b" stopOpacity=".45" />
        <stop offset="100%" stopColor="#f2a94b" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="csPagodaHalo" cx="50%" cy="42%" r="55%">
        <stop offset="0%" stopColor="#ffbe5a" stopOpacity=".5" />
        <stop offset="100%" stopColor="#ffbe5a" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="800" height="600" fill="url(#csSky)" />
    {[[60,50],[150,30],[250,66],[355,34],[470,54],[575,28],[665,60],[745,38],[420,92],[205,100],[700,120],[95,130]].map(([x,y],i)=>(
      <circle key={i} cx={x} cy={y} r={i%3===0?2.4:1.5} fill="#ffe9b8" className="char-star" style={{animationDelay:`${i*0.37}s`}} />
    ))}
    <circle cx="712" cy="72" r="30" fill="#fff3d6" opacity=".92" />
    <circle cx="699" cy="63" r="27" fill="#0e2450" opacity=".5" />
    {pagoda && (
      <g transform="translate(400 478) scale(.8) translate(-400 -478)">
        <ellipse cx="400" cy="270" rx="260" ry="235" fill="url(#csPagodaHalo)" />
        <g fill="url(#csGold)">
          <path d="M400 58 L408 118 L448 210 L478 300 L500 392 L512 470 L288 470 L300 392 L322 300 L352 210 L392 118 Z" />
          <rect x="396" y="34" width="8" height="34" rx="4" />
          <circle cx="400" cy="30" r="8" fill="#fff3d6" />
        </g>
        <g fill="none" stroke="#7c4a16" strokeWidth="5" opacity=".55">
          <path d="M352 210 Q400 228 448 210" /><path d="M322 300 Q400 322 478 300" />
          <path d="M300 392 Q400 416 500 392" />
        </g>
        <path d="M372 470 L378 420 Q400 398 422 420 L428 470 Z" fill="#5c3a10" />
        <path d="M382 470 L386 432 Q400 418 414 432 L418 470 Z" fill="#ffd98a" />
        {[300,352,448,500].map((x,i)=>(
          <g key={i}><circle cx={x} cy={i%2?392:300} r="26" fill="url(#csGlow)" />
          <circle cx={x} cy={i%2?392:300} r="6" fill="#ffe9b8" /></g>
        ))}
      </g>
    )}
    {/* thatch huts */}
    {[{x:-30,s:1},{x:610,s:1}].map(({x},i)=>(
      <g key={i} transform={`translate(${x} 262)`}>
        <path d="M0 190 L14 92 L110 30 L206 92 L220 190 Z" fill="#3a2a18" />
        <path d="M-16 104 L110 22 L236 104 L214 122 L110 52 L6 122 Z" fill="#6b4a24" />
        <path d="M-16 104 L110 22 L236 104" fill="none" stroke="#8a6535" strokeWidth="7" strokeLinecap="round" />
        <rect x="42" y="128" width="52" height="62" rx="6" fill="#2a1c0e" />
        <rect x="50" y="136" width="36" height="40" rx="4" fill="#ffca7a" opacity=".95" />
        <rect x="126" y="128" width="52" height="62" rx="6" fill="#2a1c0e" />
        <rect x="134" y="136" width="36" height="40" rx="4" fill="#ffb85e" opacity=".9" />
        <circle cx="68" cy="156" r="42" fill="url(#csGlow)" />
        <circle cx="152" cy="156" r="42" fill="url(#csGlow)" />
      </g>
    ))}
    {/* trees */}
    {[[120,470,86],[680,470,92],[230,505,60],[575,505,64]].map(([x,y,r],i)=>(
      <g key={i}><rect x={x-7} y={y-30} width="14" height="52" rx="6" fill="#2e2013" />
      <circle cx={x} cy={y-r*0.55} r={r*0.62} fill="#173d2a" />
      <circle cx={x-r*0.45} cy={y-r*0.3} r={r*0.45} fill="#1d4a32" />
      <circle cx={x+r*0.45} cy={y-r*0.3} r={r*0.45} fill="#143626" /></g>
    ))}
    {/* ground + stone path */}
    <rect y="478" width="800" height="122" fill="#22331f" />
    <ellipse cx="400" cy="540" rx="430" ry="72" fill="#2c4226" />
    {[[400,512,64,15],[382,540,80,18],[406,572,98,21]].map(([x,y,rx,ry],i)=>(
      <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="#8a7a5c" opacity=".75" />
    ))}
    {/* lantern strings */}
    {[0,1].map((row)=>(
      <g key={row}>
        <path d={`M-10 ${150+row*86} Q400 ${236+row*86} 810 ${150+row*86}`} fill="none" stroke="#0a1428" strokeWidth="3.5" />
        {Array.from({length:9},(_,i)=>{
          const t=(i+0.5)/9, x=-10+820*t;
          const y=(150+row*86)*(1-t)*(1-t)+2*(236+row*86)*t*(1-t)+(150+row*86)*t*t;
          return (<g key={i} className="char-lantern" style={{animationDelay:`${(i+row*3)*0.28}s`}}>
            <circle cx={x} cy={y+16} r="30" fill="url(#csGlow)" />
            <ellipse cx={x} cy={y+16} rx="10" ry="13" fill="#ffd98a" stroke="#c9973f" strokeWidth="2" />
            <rect x={x-5} y={y} width="10" height="6" rx="2" fill="#7c4a16" />
          </g>);
        })}
      </g>
    ))}
    {[[180,420],[300,455],[520,440],[640,415],[400,400],[250,380],[560,375]].map(([x,y],i)=>(
      <circle key={i} cx={x} cy={y} r="3.2" fill="#ffe9a8" className="char-firefly" style={{animationDelay:`${i*0.53}s`}} />
    ))}
  </svg>
);

type Mood = 'idle'|'thinking'|'win'|'lose'|'draw'|'placing';
const moodClass = (m: Mood) => `char-sprite char-mood-${m}`;

const Sprite: React.FC<{ src: string; mood: Mood; label?: string; className?: string; imgClassName?: string }> =
({ src, mood, label, className = '', imgClassName = '' }) => (
  <div className={`char-sprite-wrap ${className}`} role="img" aria-label={label}>
    <span className="char-sprite-shadow" aria-hidden="true" />
    <img src={src} alt="" draggable={false} className={`${moodClass(mood)} ${imgClassName}`} />
    {(mood === 'win') && <span className="char-sparkles" aria-hidden="true">✦ ✧ ✦</span>}
    {(mood === 'thinking') && <span className="char-think" aria-hidden="true">…</span>}
  </div>
);

export const MaPuTu3D: React.FC<{ mood: KidMood3D; className?: string; label?: string }> = ({ mood, className, label }) => (
  <Sprite src={maputuImg} label={label || 'Ma Pu Tu'} className={className}
    mood={mood === 'win' ? 'win' : mood === 'lose' ? 'lose' : mood === 'draw' ? 'draw' : mood === 'thinking' ? 'thinking' : mood === 'placing' ? 'placing' : 'idle'} />
);

export const PhoThar3D: React.FC<{ mood: PhoTharMood3D; className?: string; label?: string }> = ({ mood, className, label }) => (
  <Sprite src={photharImg} label={label || 'Maung Pho Thar'} className={className}
    mood={mood === 'happy' ? 'win' : mood === 'crying' ? 'lose' : mood === 'thinking' ? 'thinking' : mood === 'dropping' ? 'placing' : 'idle'} />
);

export const OwlScene3D: React.FC<{ mood: OwlMood3D; className?: string; label?: string }> = ({ mood, className, label }) => (
  <div className={`char-stage ${className || ''}`} role="img" aria-label={label || 'Wise Owl'}>
    <MatchPaintingBg variant="square" />
    <Sprite src={wiseOwlImg} label={label || 'Wise Owl'} className="char-stage-owl"
      mood={mood === 'happy' ? 'win' : mood === 'sad' ? 'lose' : mood === 'thinking' ? 'thinking' : 'idle'} />
  </div>
);

const CHOICE_GLYPH: Record<RpsChoice3D, string> = { rock: '✊', paper: '✋', scissors: '✌' };

export const RpsKids3D: React.FC<{
  phase: 'idle' | 'pumping' | 'reveal';
  p1Choice?: RpsChoice3D | null;
  p2Choice?: RpsChoice3D | null;
  winner?: 'p1' | 'p2' | 'draw' | null;
  className?: string;
  label?: string;
}> = ({ phase, p1Choice, p2Choice, winner, className, label }) => {
  const moodFor = (side: 'p1' | 'p2'): Mood =>
    phase === 'pumping' ? 'placing'
    : phase === 'reveal' && winner && winner !== 'draw' ? (winner === side ? 'win' : 'lose')
    : phase === 'reveal' && winner === 'draw' ? 'draw' : 'idle';
  return (
    <div className={`char-stage ${className || ''}`} role="img" aria-label={label || 'Two kids playing rock paper scissors'}>
      <MatchPaintingBg variant="square" />
      <div className="char-rps-row">
        <div className="char-rps-side">
          <Sprite src={rpsBoyImg} mood={moodFor('p1')} className="char-rps-kid" />
          {phase === 'reveal' && p1Choice && <span className="char-rps-badge char-rps-badge-p1" aria-hidden="true">{CHOICE_GLYPH[p1Choice]}</span>}
        </div>
        <div className="char-rps-side">
          <Sprite src={rpsGirlImg} mood={moodFor('p2')} className="char-rps-kid" />
          {phase === 'reveal' && p2Choice && <span className="char-rps-badge char-rps-badge-p2" aria-hidden="true">{CHOICE_GLYPH[p2Choice]}</span>}
        </div>
      </div>
      {phase === 'reveal' && <span className="char-clash" aria-hidden="true">✦</span>}
    </div>
  );
};

/** Hall backdrop: painted village-night (golden pagoda, huts, lantern
    strings, stone path, fireflies). Sprites + plates are DOM in LobbyView. */
const HALL_FIREFLIES = [
  [12, 62], [24, 78], [38, 68], [55, 82], [68, 64], [82, 76],
  [90, 58], [18, 88], [46, 90], [74, 88], [31, 55], [63, 52],
] as const;

export const Hall3D: React.FC<{ className?: string; label?: string }> = ({ className, label }) => (
  <div className={`char-stage hall-painting ${className || ''}`} role="img" aria-label={label || 'Game hall'}>
    <img src={hallBgImg} alt="" draggable={false} className="hall-painting-img" />
    <div className="hall-painting-shade" aria-hidden="true" />
    {HALL_FIREFLIES.map(([x, y], i) => (
      <span key={i} aria-hidden="true" className="hall-firefly"
        style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.55}s` }} />
    ))}
  </div>
);
