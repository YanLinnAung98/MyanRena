/* Pose-state character animation + player characters.
   Bot characters are sliced pose frames from generated pose sheets (arms,
   legs, body and face genuinely change). MotionCharacter keeps its original
   API (character + motion) so every game/hall call site inherits pose
   switching: 12-frame cinematic cycles (idle/signature/win/think-lose),
   periodic wave/teach greet, thinking pose on bot turn, placing pose synced
   to the move, celebrate on win, droop on lose. Frames only, no transform/ghosting,
   ground shadow scales with height, prefers-reduced-motion = static pose.
   Honest limit: pose-frame animation, not rigged 3D. */
import React from 'react';
import hallBgImg from '../assets/images/hall-village-night.svg';
import hutBgImg from '../assets/images/match-bg-hut.svg';
import squareBgImg from '../assets/images/match-bg-square.svg';
import photharIdleImg from '../assets/characters/phothar-idle.svg';
import photharWaveImg from '../assets/characters/phothar-wave.svg';
import photharThinkImg from '../assets/characters/phothar-think.svg';
import photharPlaceImg from '../assets/characters/phothar-place.svg';
import photharCelebrateImg from '../assets/characters/phothar-celebrate.svg';
import photharSadImg from '../assets/characters/phothar-sad.svg';
import maputuIdleImg from '../assets/characters/maputu-idle.svg';
import maputuWaveImg from '../assets/characters/maputu-wave.svg';
import maputuThinkImg from '../assets/characters/maputu-think.svg';
import maputuPlaceImg from '../assets/characters/maputu-place.svg';
import maputuCelebrateImg from '../assets/characters/maputu-celebrate.svg';
import maputuSadImg from '../assets/characters/maputu-sad.svg';
import owlIdleImg from '../assets/characters/owl-idle.svg';
import owlTeachImg from '../assets/characters/owl-teach.svg';
import owlThinkImg from '../assets/characters/owl-think.svg';
import owlCelebrateImg from '../assets/characters/owl-celebrate.svg';
import owlSternImg from '../assets/characters/owl-stern.svg';
import rpsBoyPumpUpImg from '../assets/characters/rps-boy-pump-up.svg';
import rpsBoyPumpDownImg from '../assets/characters/rps-boy-pump-down.svg';
import rpsBoyRockImg from '../assets/characters/rps-boy-rock.svg';
import rpsBoyPaperImg from '../assets/characters/rps-boy-paper.svg';
import rpsBoyCelebrateImg from '../assets/characters/rps-boy-celebrate.svg';
import rpsBoySadImg from '../assets/characters/rps-boy-sad.svg';
import rpsGirlPumpUpImg from '../assets/characters/rps-girl-pump-up.svg';
import rpsGirlPumpDownImg from '../assets/characters/rps-girl-pump-down.svg';
import rpsGirlScissorsImg from '../assets/characters/rps-girl-scissors.svg';
import rpsGirlRockImg from '../assets/characters/rps-girl-rock.svg';
import rpsGirlSadImg from '../assets/characters/rps-girl-sad.svg';
import rpsGirlCelebrateImg from '../assets/characters/rps-girl-celebrate.svg';
import playerTaikponBoyImg from '../assets/characters/player-taikpon-boy.svg';
import playerAcheikGirlImg from '../assets/characters/player-acheik-girl.svg';
import playerShanGirlImg from '../assets/characters/player-shan-girl.svg';
import playerFootballBoyImg from '../assets/characters/player-football-boy.svg';
import playerThingyanGirlImg from '../assets/characters/player-thingyan-girl.svg';
import playerRoyalPrinceImg from '../assets/characters/player-royal-prince.svg';
import {
  idleGreetPose, isIdleMotion, poseForMotion, rpsPose,
  type PlayerReaction, type PoseName,
} from '../utils/poses.ts';
import { BAG_EVENT, DEFAULT_CHARACTER_ID, loadBag, type BagState } from '../utils/bag.ts';
import {
  cycleTicks, frameAt, tickMsForCycle, type PlayerCycle,
} from '../utils/playerMotion.ts';
import {
  cinematicFrame, cycleForMotion, tickMsFor, type CinematicCycle,
} from '../utils/cinematicMotion.ts';
import { subscribeMotionClock } from '../utils/motionClock.ts';

export const HALL_BG_IMAGE = hallBgImg;
export const MATCH_BG_IMAGES = { hut: hutBgImg, square: squareBgImg } as const;

export type KidMood3D = 'idle' | 'thinking' | 'placing' | 'win' | 'lose' | 'draw';
export type PhoTharMood3D = 'idle' | 'thinking' | 'dropping' | 'happy' | 'crying';
export type OwlMood3D = 'asking' | 'happy' | 'sad' | 'thinking';
export type RpsChoice3D = 'rock' | 'paper' | 'scissors';
export type { PlayerReaction };

export type CharacterId =
  | 'phothar' | 'maputu' | 'rps-boy' | 'rps-girl' | 'rps-kids' | 'owl' | 'memory-girl';

export type MotionState =
  | 'c4-idle' | 'c4-thinking' | 'c4-placing' | 'c4-win' | 'c4-lose'
  | 'ttt-idle' | 'ttt-thinking' | 'ttt-placing' | 'ttt-win' | 'ttt-lose' | 'ttt-draw'
  | 'rps-ready' | 'rps-pump' | 'rps-reveal-win' | 'rps-reveal-lose' | 'rps-reveal-draw'
  | 'owl-idle' | 'owl-teach' | 'owl-thinking' | 'owl-correct' | 'owl-wrong'
  | 'memory-idle' | 'memory-peek' | 'memory-celebrate' | 'memory-encourage'
  | 'hall-idle-sway' | 'hall-idle-bounce' | 'hall-idle-duel' | 'hall-idle-flap' | 'hall-idle-peek'
  | 'hall-happy';

const POSE_IMAGES: Record<string, Partial<Record<PoseName, string>>> = {
  phothar: {
  'idle': photharIdleImg,
  'wave': photharWaveImg,
  'think': photharThinkImg,
  'place': photharPlaceImg,
  'celebrate': photharCelebrateImg,
  'sad': photharSadImg,
  },
  maputu: {
  'idle': maputuIdleImg,
  'wave': maputuWaveImg,
  'think': maputuThinkImg,
  'place': maputuPlaceImg,
  'celebrate': maputuCelebrateImg,
  'sad': maputuSadImg,
  },
  owl: {
  'idle': owlIdleImg,
  'teach': owlTeachImg,
  'think': owlThinkImg,
  'celebrate': owlCelebrateImg,
  'stern': owlSternImg,
  },
  'rps-boy': {
  'pump-up': rpsBoyPumpUpImg,
  'pump-down': rpsBoyPumpDownImg,
  'rock': rpsBoyRockImg,
  'paper': rpsBoyPaperImg,
  'celebrate': rpsBoyCelebrateImg,
  'sad': rpsBoySadImg,
  },
  'rps-girl': {
  'pump-up': rpsGirlPumpUpImg,
  'pump-down': rpsGirlPumpDownImg,
  'scissors': rpsGirlScissorsImg,
  'rock': rpsGirlRockImg,
  'sad': rpsGirlSadImg,
  'celebrate': rpsGirlCelebrateImg,
  },
};
POSE_IMAGES['memory-girl'] = POSE_IMAGES['rps-girl'];

export const PLAYER_CHARACTER_IMAGES: Record<string, string> = {
  'taikpon-boy': playerTaikponBoyImg,
  'acheik-girl': playerAcheikGirlImg,
  'shan-girl': playerShanGirlImg,
  'football-boy': playerFootballBoyImg,
  'thingyan-girl': playerThingyanGirlImg,
  'royal-prince': playerRoyalPrinceImg,
};

export function playerCharacterImage(id: string): string {
  return PLAYER_CHARACTER_IMAGES[id] || PLAYER_CHARACTER_IMAGES[DEFAULT_CHARACTER_ID];
}

export const CHARACTER_IMAGES = {
  connect4: POSE_IMAGES.phothar.idle as string,
  tictactoe: POSE_IMAGES.maputu.idle as string,
  rps: POSE_IMAGES['rps-boy']['pump-up'] as string,
  rpsBoy: POSE_IMAGES['rps-boy']['pump-up'] as string,
  rpsGirl: POSE_IMAGES['rps-girl']['pump-up'] as string,
  sakarhtar: POSE_IMAGES.owl.idle as string,
  memory: POSE_IMAGES['rps-girl']['pump-down'] as string,
} as const;

/** Painted match backdrop (hut interior / village square) with readability shade. */
export const MatchPaintingBg: React.FC<{ variant: 'hut' | 'square'; className?: string }> =
({ variant, className = '' }) => (
  <div className={`match-painting ${className}`} aria-hidden="true">
    <img src={MATCH_BG_IMAGES[variant]} alt="" draggable={false} className="match-painting-img" />
    <div className="match-painting-shade" />
  </div>
);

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



export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(
    () => typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/** Equipped player character id, live-updated from the bag. */
export function useEquippedCharacter(): string {
  const [id, setId] = React.useState(() => loadBag().equippedCharacter);
  React.useEffect(() => {
    const onBag = (e: Event) => setId((e as CustomEvent<BagState>).detail.equippedCharacter);
    window.addEventListener(BAG_EVENT, onBag);
    return () => window.removeEventListener(BAG_EVENT, onBag);
  }, []);
  return id;
}

const CONFETTI = [
  [-46, '#f6b73c', 0], [-34, '#f0446a', .18], [-22, '#34d399', .05], [-12, '#38bdf8', .3],
  [-4, '#ffe9a8', .12], [5, '#f472b6', .38], [14, '#f6b73c', .22], [24, '#34d399', .02],
  [34, '#38bdf8', .28], [46, '#f0446a', .1], [-28, '#ffe9a8', .44], [28, '#f472b6', .5],
] as const;

/** Cinematic frame sheets (12 cols x 4 rows) for hall/match/owl/RPS beings.
    Frames only: no PNG transform, no crossfade ghosting. Pose images remain
    as loading fallback and for held RPS hand reveals. */
const CINEMATIC_SHEET_LOADERS: Record<string, () => Promise<{ default: string }>> = {
  phothar: () => import('../assets/characters/phothar-motion24.svg'),
  maputu: () => import('../assets/characters/maputu-motion24.svg'),
  owl: () => import('../assets/characters/owl-motion24.svg'),
  'rps-boy': () => import('../assets/characters/rps-boy-motion24.svg'),
  'rps-girl': () => import('../assets/characters/rps-girl-motion24.svg'),
};
CINEMATIC_SHEET_LOADERS['memory-girl'] = CINEMATIC_SHEET_LOADERS['rps-girl'];
const cinematicCache = new Map<string, string>();


/** GPU-friendly sprite-sheet player (vd18): one shared rAF clock, frame
    index from elapsed time (delta-based, no drift), direct DOM transform
    updates — zero React re-renders per frame, no background-position
    repaint of the huge sheet, sheet decoded before first show. */
const AnimatedSheet: React.FC<{
  sheet: string; cols: number; rows: number; className: string;
  cycleKey: string; tickMs: number; offsetTicks?: number;
  frameAtTick: (tick: number) => { row: number; col: number };
  paused?: boolean; onElapsed?: (elapsedMs: number) => void;
  dataAttrs?: Record<string, string>;
}> = ({ sheet, cols, rows, className, cycleKey, tickMs, offsetTicks = 0, frameAtTick, paused, onElapsed, dataAttrs }) => {
  const wrapRef = React.useRef<HTMLSpanElement>(null);
  const imgRef = React.useRef<HTMLImageElement>(null);
  const stateRef = React.useRef({ start: 0, lastKey: '', lastFrame: '' });
  const cbRef = React.useRef({ frameAtTick, onElapsed, tickMs, offsetTicks });
  cbRef.current = { frameAtTick, onElapsed, tickMs, offsetTicks };
  React.useEffect(() => {
    if (paused) return undefined;
    const apply = (now: number) => {
      const st = stateRef.current;
      if (st.lastKey !== cycleKey) { st.lastKey = cycleKey; st.start = now; st.lastFrame = ''; }
      const elapsed = now - st.start;
      cbRef.current.onElapsed?.(elapsed);
      const tick = Math.floor(elapsed / cbRef.current.tickMs) + Math.floor(cbRef.current.offsetTicks);
      const f = cbRef.current.frameAtTick(tick);
      const key = `${f.row}-${f.col}`;
      if (key === st.lastFrame) return;
      st.lastFrame = key;
      const img = imgRef.current; const wrap = wrapRef.current;
      if (img) img.style.transform = `translate3d(${(-f.col / cols) * 100}%, ${(-f.row / rows) * 100}%, 0)`;
      if (wrap) {
        if (wrap.dataset.cinematicFrame !== undefined) wrap.dataset.cinematicFrame = key;
        if (wrap.dataset.motionFrame !== undefined) wrap.dataset.motionFrame = key;
      }
    };
    apply(performance.now());
    return subscribeMotionClock(apply);
  }, [paused, cycleKey, cols, rows]);
  const f0 = frameAtTick(Math.floor(offsetTicks));
  return (
    <span ref={wrapRef} className={className} aria-hidden="true" data-motion-engine="vd19-cinematic24" {...dataAttrs}
      data-cinematic-frame={dataAttrs?.['data-cinematic-cycle'] ? `${f0.row}-${f0.col}` : undefined}
      data-motion-frame={dataAttrs?.['data-motion-cycle'] ? `${f0.row}-${f0.col}` : undefined}>
      <img ref={imgRef} src={sheet} alt="" draggable={false} decoding="async"
        className="sheet-sprite-img"
        style={{ width: `${cols * 100}%`, height: `${rows * 100}%`,
          transform: `translate3d(${(-f0.col / cols) * 100}%, ${(-f0.row / rows) * 100}%, 0)` }} />
    </span>
  );
};

/** Load + decode a sheet before showing it (no first-frame decode jank). */
function useDecodedSheet(loader: (() => Promise<{ default: string }>) | undefined,
  cache: Map<string, string>, key: string): string | null {
  const [sheet, setSheet] = React.useState<string | null>(() => cache.get(key) || null);
  React.useEffect(() => {
    let alive = true;
    const cached = cache.get(key);
    if (cached) { setSheet(cached); return undefined; }
    setSheet(null);
    loader?.().then(async (m) => {
      const img = new Image(); img.src = m.default;
      try { await img.decode(); } catch { /* show anyway */ }
      cache.set(key, m.default);
      if (alive) setSheet(m.default);
    }).catch(() => { /* pose fallback stays */ });
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return sheet;
}

function useVisible<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => setVisible(entries.some((e) => e.isIntersecting)), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, visible };
}

const PoseStage: React.FC<{
  character: string; pose: PoseName; cycle?: CinematicCycle; tickOffset?: number;
}> = ({ character, pose, cycle = 'idle', tickOffset = 0 }) => {
  const reduced = usePrefersReducedMotion();
  const sheet = useDecodedSheet(CINEMATIC_SHEET_LOADERS[character], cinematicCache, character);
  const { ref, visible } = useVisible<HTMLSpanElement>();
  const src = POSE_IMAGES[character]?.[pose] || POSE_IMAGES[character]?.idle || '';
  if (!sheet) {
    return (
      <span className="pose-stage" aria-hidden="true">
        <img src={src} alt="" draggable={false} className="char-sprite motion-img pose-img pose-img-current" />
      </span>
    );
  }
  return (
    <span ref={ref} className="pose-stage" aria-hidden="true">
      <AnimatedSheet sheet={sheet} cols={24} rows={4} className="cinematic-sheet"
        cycleKey={`${character}-${cycle}`} tickMs={tickMsFor(cycle)} offsetTicks={tickOffset}
        frameAtTick={(t) => cinematicFrame(cycle, t)} paused={reduced || !visible}
        dataAttrs={{ 'data-cinematic-cycle': cycle }} />
    </span>
  );
};

export const MotionCharacter: React.FC<{
  character: CharacterId;
  motion: MotionState;
  label?: string;
  className?: string;
  side?: 1 | -1;
  delay?: number;
  stampSymbol?: string;
  /** Explicit pose frame (RPS hand reveal / pump sequencing). */
  poseOverride?: PoseName;
  /** Periodic idle greet (wave/teach). Default on for idle motions. */
  greet?: boolean;
}> = ({ character, motion, label, className = '', side, delay, stampSymbol, poseOverride, greet = true }) => {
  const reduced = usePrefersReducedMotion();
  const [greeting, setGreeting] = React.useState(false);
  const idle = isIdleMotion(motion) && !poseOverride;

  React.useEffect(() => {
    if (!idle || !greet || reduced || character === 'rps-kids') return undefined;
    let alive = true;
    let t1 = 0; let t2 = 0;
    const offset = Math.abs(delay || 0) * 1400;
    const cycle = (first: boolean) => {
      t1 = window.setTimeout(() => {
        if (!alive) return;
        setGreeting(true);
        t2 = window.setTimeout(() => {
          if (!alive) return;
          setGreeting(false);
          cycle(false);
        }, 1750);
      }, (first ? 3600 + offset : 6400 + offset));
    };
    cycle(true);
    return () => { alive = false; window.clearTimeout(t1); window.clearTimeout(t2); setGreeting(false); };
  }, [idle, greet, reduced, character, delay]);

  if (character === 'rps-kids') {
    const happy = motion === 'hall-happy';
    return (
      <div className={`char-sprite-wrap motion-wrap pose-pair ${className}`}
        data-character={character} data-motion={motion}
        data-pose={happy ? 'celebrate' : 'pump-up'} role="img" aria-label={label}>
        <span className="char-sprite-shadow motion-shadow" aria-hidden="true" />
        <span className="pose-pair-kid">
          <PoseStage character="rps-boy" pose={happy ? 'celebrate' : 'pump-up'} cycle={happy ? 'win' : 'idle'} />
        </span>
        <span className="pose-pair-kid">
          <PoseStage character="rps-girl" pose={happy ? 'celebrate' : 'pump-down'} cycle={happy ? 'win' : 'idle'} tickOffset={7} />
        </span>
        {happy && <span className="char-sparkles motion-sparkles" aria-hidden="true">✦ ✧ ✦</span>}
      </div>
    );
  }

  const pose: PoseName = poseOverride
    || (greeting && idle ? idleGreetPose(character) : poseForMotion(character, motion));
  const handHeld = poseOverride === 'rock' || poseOverride === 'paper' || poseOverride === 'scissors';
  const cycle: CinematicCycle = greeting && idle ? 'signature'
    : motion === 'owl-teach' ? 'signature'
    : cycleForMotion(motion);

  return (
    <div
      className={`char-sprite-wrap motion-wrap ${className}`}
      data-character={character}
      data-motion={motion}
      data-pose={pose}
      role="img"
      aria-label={label}
      style={{
        ...(side ? ({ '--lunge': side } as React.CSSProperties) : null),
        ...(delay ? ({ '--motion-delay': `${delay}s` } as React.CSSProperties) : null),
      }}
    >
      <span className="char-sprite-shadow motion-shadow" aria-hidden="true" />
      {handHeld ? (
        <span className="pose-stage" aria-hidden="true">
          <img src={POSE_IMAGES[character]?.[pose] || ''} alt="" draggable={false}
            className="char-sprite motion-img pose-img pose-img-current" />
        </span>
      ) : (
        <PoseStage character={character} pose={pose} cycle={cycle} tickOffset={Math.abs(delay || 0) * 5 + [...character].reduce((a, c) => a + c.charCodeAt(0), 0) % 9} />
      )}
      {motion === 'ttt-placing' && (
        <span className="motion-stamp" aria-hidden="true">{stampSymbol || 'O'}</span>
      )}
      {motion.endsWith('-thinking') && <span className="char-think motion-think" aria-hidden="true">…</span>}
      {motion === 'c4-win' && (
        <span className="motion-confetti" aria-hidden="true">
          {CONFETTI.map(([x, color, d], i) => (
            <i key={i} style={{ '--cx': `${x}px`, '--cd': `${d}s`, background: color } as React.CSSProperties} />
          ))}
        </span>
      )}
      {(motion === 'ttt-win' || motion === 'owl-correct' || motion === 'memory-celebrate'
        || motion === 'hall-happy' || motion === 'rps-reveal-win') && (
        <span className="char-sparkles motion-sparkles" aria-hidden="true">✦ ✧ ✦</span>
      )}
      {motion === 'memory-encourage' && <span className="motion-encourage" aria-hidden="true">♥</span>}
    </div>
  );
};

/* Cinematic motion sheets (8 cols x 4 rows: idle/wave/win/think),
   lazy-loaded per character so only shown characters download. */
const MOTION_SHEET_LOADERS: Record<string, () => Promise<{ default: string }>> = {
  'taikpon-boy': () => import('../assets/characters/player-taikpon-boy-motion24.svg'),
  'acheik-girl': () => import('../assets/characters/player-acheik-girl-motion24.svg'),
  'shan-girl': () => import('../assets/characters/player-shan-girl-motion24.svg'),
  'football-boy': () => import('../assets/characters/player-football-boy-motion24.svg'),
  'thingyan-girl': () => import('../assets/characters/player-thingyan-girl-motion24.svg'),
  'royal-prince': () => import('../assets/characters/player-royal-prince-motion24.svg'),
};
const sheetCache = new Map<string, string>();

const REACTION_CYCLE: Record<PlayerReaction, PlayerCycle> = {
  idle: 'idle', win: 'win', think: 'think', lose: 'think',
};

/** Bag/shop player character with real cinematic frame animation:
    drawn idle (breathing/blink/weight shift), greeting wave,
    celebrate and thinking cycles on a 24-tick timing chart.
    Tap = signature wave; idle greets periodically. Pauses offscreen
    and when the tab is hidden; reduced-motion shows a still frame.
    Honest limit: 2.5D sprite frames, not rigged 3D. */
export const PlayerCharacter: React.FC<{
  reaction?: PlayerReaction;
  className?: string;
  label?: string;
  characterId?: string;
  /** Periodic greeting wave while idle. Default on. */
  greet?: boolean;
  /** Tap plays the signature wave (Bag/Shop cards). */
  tappable?: boolean;
}> = ({ reaction = 'idle', className = '', label, characterId, greet = true, tappable = false }) => {
  const equipped = useEquippedCharacter();
  const id = characterId || equipped;
  const reduced = usePrefersReducedMotion();
  const sheet = useDecodedSheet(MOTION_SHEET_LOADERS[id] || MOTION_SHEET_LOADERS[DEFAULT_CHARACTER_ID], sheetCache, id);
  const [waving, setWaving] = React.useState(false);
  const [waveNonce, setWaveNonce] = React.useState(0);
  const { ref: rootRef, visible } = useVisible<HTMLDivElement>();
  const cycle: PlayerCycle = waving ? 'wave' : REACTION_CYCLE[reaction];
  const offset = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 7;

  // Periodic greeting while idle, staggered per character.
  React.useEffect(() => {
    if (!greet || reduced || reaction !== 'idle' || !visible) return undefined;
    let t2 = 0;
    const t1 = window.setTimeout(function cycleGreet() {
      setWaving((w) => { if (!w) setWaveNonce((n) => n + 1); return true; });
      t2 = window.setTimeout(cycleGreet, 9000 + offset * 900);
    }, 5200 + offset * 1100);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [greet, reduced, reaction, visible, id, offset]);

  const waveMs = cycleTicks('wave') * tickMsForCycle('wave');
  return (
    <div ref={rootRef}
      className={`char-sprite-wrap motion-wrap player-char ${tappable ? 'player-char-tappable' : ''} ${className}`}
      data-player-character={id} data-pose={reaction}
      role="img" aria-label={label}
      onClick={() => { if (tappable && !reduced && reaction === 'idle') { setWaveNonce((n) => n + 1); setWaving(true); } }}>
      <span className="char-sprite-shadow motion-shadow" aria-hidden="true" />
      <span className={`pose-stage player-pose-${reaction}`} aria-hidden="true">
        {sheet ? (
          <AnimatedSheet sheet={sheet} cols={24} rows={4} className="player-motion-sheet"
            cycleKey={`${id}-${cycle}-${waveNonce}`} tickMs={tickMsForCycle(cycle)}
            offsetTicks={waving ? 0 : offset}
            frameAtTick={(t) => frameAt(cycle, t)} paused={reduced || !visible}
            onElapsed={waving ? (ms) => { if (ms >= waveMs) setWaving(false); } : undefined}
            dataAttrs={{ 'data-motion-cycle': cycle }} />
        ) : (
          <img key={id} src={playerCharacterImage(id)} alt="" draggable={false}
            className="char-sprite motion-img pose-img pose-img-current" />
        )}
      </span>
      {reaction === 'win' && <span className="char-sparkles motion-sparkles" aria-hidden="true">✦ ✧ ✦</span>}
      {reaction === 'think' && <span className="char-think motion-think" aria-hidden="true">…</span>}
    </div>
  );
};

export const MaPuTu3D: React.FC<{ mood: KidMood3D; className?: string; label?: string; stampSymbol?: string }> =
({ mood, className, label, stampSymbol }) => (
  <MotionCharacter character="maputu" label={label || 'Ma Pu Tu'} className={className} stampSymbol={stampSymbol}
    motion={mood === 'win' ? 'ttt-win' : mood === 'lose' ? 'ttt-lose' : mood === 'draw' ? 'ttt-draw'
      : mood === 'thinking' ? 'ttt-thinking' : mood === 'placing' ? 'ttt-placing' : 'ttt-idle'} />
);

export const PhoThar3D: React.FC<{ mood: PhoTharMood3D; className?: string; label?: string }> =
({ mood, className, label }) => (
  <MotionCharacter character="phothar" label={label || 'Maung Pho Thar'} className={className}
    motion={mood === 'happy' ? 'c4-win' : mood === 'crying' ? 'c4-lose' : mood === 'thinking' ? 'c4-thinking'
      : mood === 'dropping' ? 'c4-placing' : 'c4-idle'} />
);

export const OwlScene3D: React.FC<{ mood: OwlMood3D; className?: string; label?: string }> = ({ mood, className, label }) => (
  <div className={`char-stage ${className || ''}`} role="img" aria-label={label || 'Wise Owl'}>
    <MatchPaintingBg variant="square" />
    <MotionCharacter character="owl" label={label || 'Wise Owl'} className="char-stage-owl"
      motion={mood === 'happy' ? 'owl-correct' : mood === 'sad' ? 'owl-wrong'
        : mood === 'thinking' ? 'owl-thinking' : 'owl-teach'} />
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
  const reduced = usePrefersReducedMotion();
  const [tick, setTick] = React.useState(0);
  const [revealStage, setRevealStage] = React.useState<'hand' | 'result'>('hand');

  React.useEffect(() => {
    if (reduced || phase === 'reveal') return undefined;
    const ms = phase === 'pumping' ? 165 : 1050;
    const t = window.setInterval(() => setTick((v) => v + 1), ms);
    return () => window.clearInterval(t);
  }, [phase, reduced]);

  React.useEffect(() => {
    if (phase !== 'reveal') { setRevealStage('hand'); return undefined; }
    setRevealStage('hand');
    const t = window.setTimeout(() => setRevealStage('result'), reduced ? 60 : 820);
    return () => window.clearTimeout(t);
  }, [phase, p1Choice, p2Choice, winner, reduced]);

  const motionFor = (side: 'p1' | 'p2'): MotionState =>
    phase === 'pumping' ? 'rps-pump'
    : phase === 'reveal' && winner && winner !== 'draw' && revealStage === 'result'
      ? (winner === side ? 'rps-reveal-win' : 'rps-reveal-lose')
    : phase === 'reveal' ? 'rps-reveal-draw' : 'rps-ready';

  const outcomeFor = (side: 'p1' | 'p2') =>
    !winner ? null : winner === 'draw' ? 'draw' as const : winner === side ? 'win' as const : 'lose' as const;

  return (
    <div className={`char-stage ${className || ''}`} role="img" aria-label={label || 'Two kids playing rock paper scissors'}
      data-rps-phase={phase} data-rps-stage={phase === 'reveal' ? revealStage : phase}>
      <MatchPaintingBg variant="square" />
      <div className="char-rps-row">
        <div className="char-rps-side">
          <MotionCharacter character="rps-boy" motion={motionFor('p1')} side={1} className="char-rps-kid" greet={false}
            poseOverride={rpsPose('boy', phase, p1Choice, outcomeFor('p1'), tick, revealStage)} />
          {phase === 'reveal' && p1Choice && <span className="char-rps-badge char-rps-badge-p1" aria-hidden="true">{CHOICE_GLYPH[p1Choice]}</span>}
        </div>
        <div className="char-rps-side">
          <MotionCharacter character="rps-girl" motion={motionFor('p2')} side={-1} className="char-rps-kid" greet={false}
            poseOverride={rpsPose('girl', phase, p2Choice, outcomeFor('p2'), tick + 1, revealStage)} />
          {phase === 'reveal' && p2Choice && <span className="char-rps-badge char-rps-badge-p2" aria-hidden="true">{CHOICE_GLYPH[p2Choice]}</span>}
        </div>
      </div>
      {phase === 'pumping' && (
        <span className="motion-count" aria-hidden="true"><i>1</i><i>2</i><i>3</i></span>
      )}
      {phase === 'reveal' && revealStage === 'hand' && <span className="char-clash" aria-hidden="true">✦</span>}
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
