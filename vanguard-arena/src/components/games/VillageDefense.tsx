/* ရွာကာကွယ်ရေး Village Defense — first Survival game.
   Build phase: place lantern posts / fences / guard huts / watchtowers with wood.
   Battle phase: waves of boars, monkeys, thieves and tigers walk the lanes
   toward the village; defenses shoot, slow and block them. */
import React from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Coins, FastForward, Gift, Heart, MessageCircle, Moon, Pause, Play, Send, Shield, TreePine, Trophy, X } from 'lucide-react';
import type { Language } from '../../types.ts';
import { soundEngine } from '../../utils/sound.ts';
import { grantItem, loadBag } from '../../utils/bag.ts';
import { recordMission } from '../../utils/daily.ts';
import {
  DEFENSES, ENEMIES, VD_COLS, VD_LANES, battleOver, freshVdState, nightReward,
  placeDefense, removeDefense, stepVd,
  type DefenseType, type EnemyType, type VdState,
} from '../../games/villageDefense.ts';
import { MotionCharacter, PlayerCharacter } from '../CharacterSprites.tsx';
import boarImg from '../../assets/characters/vd-boar.svg';
import monkeyImg from '../../assets/characters/vd-monkey.svg';
import thiefImg from '../../assets/characters/vd-thief.svg';
import tigerImg from '../../assets/characters/vd-tiger.svg';
import lanternImg from '../../assets/characters/vd-lantern-post.svg';
import fenceImg from '../../assets/characters/vd-fence.svg';
import hutImg from '../../assets/characters/vd-guard-hut.svg';
import banyanImg from '../../assets/characters/vd-banyan.svg';
import watchtowerImg from '../../assets/characters/vd-watchtower.svg';

const ENEMY_IMG: Record<EnemyType, string> = {
  boar: boarImg, monkey: monkeyImg, thief: thiefImg, tiger: tigerImg,
};
const DEFENSE_IMG: Record<DefenseType, string> = {
  lantern: lanternImg, fence: fenceImg, hut: hutImg, shrine: watchtowerImg,
};
const DEFENSE_ORDER: DefenseType[] = ['lantern', 'fence', 'hut', 'shrine'];
const BEST_KEY = 'myanrena_vd_best_night';

type Phase = 'build' | 'battle' | 'won' | 'lost';

interface Props {
  lang: Language;
  onBack: () => void;
  onWallet?: (deltaCoins: number, deltaXp: number) => void;
  onNotify?: (level: 'success' | 'error' | 'info', message: string) => void;
}

export const VillageDefense: React.FC<Props> = ({ lang, onBack, onWallet, onNotify }) => {
  const isMy = lang === 'my';
  const levels = React.useMemo(() => {
    const u = loadBag().defenseUpgrades;
    return {
      lantern: u.lantern || 1, fence: u.fence || 1, hut: u.hut || 1, shrine: u.shrine || 1,
    } as Record<DefenseType, number>;
  }, []);
  const stateRef = React.useRef<VdState>(freshVdState(1, levels));
  const [phase, setPhase] = React.useState<Phase>('build');
  const [selected, setSelected] = React.useState<DefenseType>('lantern');
  const [speed, setSpeed] = React.useState(1);
  const [paused, setPaused] = React.useState(false);
  const [, setTick] = React.useState(0);
  const rewardedRef = React.useRef(0);
  /* Collapsible villager chat: edge arrow, badge on new message, closed by
     default so it never covers the game. Local villager tips (not online). */
  interface ChatMsg { id: number; from: 'phothar' | 'maputu' | 'owl' | 'you'; textMy: string; textEn: string }
  const [chatOpen, setChatOpen] = React.useState(false);
  const [chatUnread, setChatUnread] = React.useState(0);
  const [chatInput, setChatInput] = React.useState('');
  const [banner, setBanner] = React.useState<string | null>(null);
  const [floaters, setFloaters] = React.useState<{ id: number; x: number; lane: number; text: string }[]>([]);
  const [justPlaced, setJustPlaced] = React.useState<number>(-1);
  const [chatMsgs, setChatMsgs] = React.useState<ChatMsg[]>([]);
  const chatIdRef = React.useRef(0);
  const chatOpenRef = React.useRef(false);
  chatOpenRef.current = chatOpen;
  const pushChat = React.useCallback((from: ChatMsg['from'], textMy: string, textEn: string) => {
    chatIdRef.current += 1;
    setChatMsgs((prev) => [...prev.slice(-29), { id: chatIdRef.current, from, textMy, textEn }]);
    if (!chatOpenRef.current && from !== 'you') setChatUnread((u) => u + 1);
  }, []);
  React.useEffect(() => {
    if (phase === 'build') {
      pushChat('phothar', 'မီးပုံးတိုင်တွေကို လမ်းကြောင်းတိုင်းမှာ ထားပါ။ ခြံစည်းရိုးက ရန်သူကို နှေးစေတယ်။',
        'Put lantern posts on every lane. Fences slow enemies down.');
    } else if (phase === 'battle') {
      pushChat('maputu', 'ရန်သူတွေ လာနေပြီ! သစ်သားရရင် ထပ်တည်ဆောက်ပါ။',
        'Enemies incoming! Build more as wood comes in.');
    } else if (phase === 'won') {
      pushChat('owl', 'ကောင်းလိုက်တာ! ရွာသားတွေက ဆုချီးမြှင့်လိုက်ပြီ။',
        'Well defended! The villagers sent rewards.');
    } else if (phase === 'lost') {
      pushChat('phothar', 'မပူပါနဲ့၊ နောက်တစ်ခေါက် ထပ်ကြိုးစားကြမယ်။',
        "Don't worry — we will try again.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    pushChat('you', text, text);
    window.setTimeout(() => {
      pushChat('maputu', 'ဟုတ်ကဲ့! ရွာကို အတူတူ ကာကွယ်ကြမယ်။', 'Yes! We defend the village together.');
    }, 1100);
  };
  const st = stateRef.current;
  const best = Number(localStorage.getItem(BEST_KEY) || 0);

  React.useEffect(() => {
    if (phase !== 'battle' || paused) return undefined;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * speed;
      last = now;
      const events = stepVd(stateRef.current, dt);
      if (events.leaks.length) { soundEngine.vibrate(24); }
      if (events.kills.length) {
        const fresh = events.kills.map((k) => ({
          id: Math.random(), x: k.x, lane: k.lane, text: `+${k.reward} 🪵`,
        }));
        setFloaters((prev) => [...prev.slice(-8), ...fresh]);
        window.setTimeout(() => {
          setFloaters((prev) => prev.filter((f) => !fresh.includes(f)));
        }, 900);
      }
      const over = battleOver(stateRef.current);
      acc += dt;
      if (acc > 0.033 || over) { acc = 0; setTick((t) => t + 1); }
      if (over) {
        if (over === 'won') {
          const s = stateRef.current;
          if (rewardedRef.current !== s.night) {
            rewardedRef.current = s.night;
            const reward = nightReward(s.night, s.villageHp);
            onWallet?.(reward.coins, reward.xp);
            if (reward.item) grantItem(reward.item, 1);
            recordMission('play'); recordMission('win');
            const prevBest = Number(localStorage.getItem(BEST_KEY) || 0);
            if (s.night > prevBest) localStorage.setItem(BEST_KEY, String(s.night));
            soundEngine.playCoin();
          }
          setPhase('won');
        } else {
          recordMission('play');
          setPhase('lost');
        }
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused, speed, onWallet]);

  const press = () => { soundEngine.playClick?.(); soundEngine.vibrate(10); };

  const tapCell = (lane: number, col: number) => {
    if (phase === 'won' || phase === 'lost') return;
    const existing = st.defenses.find((d) => d.lane === lane && d.col === col);
    if (existing) {
      if (phase === 'build' && removeDefense(st, lane, col)) { press(); setTick((t) => t + 1); }
      return;
    }
    const res = placeDefense(st, selected, lane, col);
    if (res === 'ok') {
      press();
      setJustPlaced(st.defenses[st.defenses.length - 1]?.id ?? -1);
      setTick((t) => t + 1);
    }
    else if (res === 'no-wood') {
      soundEngine.vibrate(28);
      onNotify?.('error', isMy ? 'သစ်သား မလုံလောက်ပါ — ရန်သူ သတ်လျှင် သစ်သား ရမည်' : 'Not enough wood — defeat enemies to earn wood');
    }
  };

  const startBattle = () => {
    press(); setPaused(false); setPhase('battle');
    setBanner(isMy ? `ည ${st.night} — ရန်သူများ လာနေပြီ!` : `Night ${st.night} — enemies incoming!`);
    soundEngine.playNotify?.();
    window.setTimeout(() => setBanner(null), 1900);
  };
  const nextNight = () => {
    press();
    const s = stateRef.current;
    const reward = nightReward(s.night, s.villageHp);
    const carryWood = s.wood + reward.woodBonus;
    const carryDefenses = s.defenses.map((d) => ({ ...d, hp: d.maxHp, cooldown: 0 }));
    const next = freshVdState(s.night + 1, levels);
    next.wood = carryWood;
    next.defenses = carryDefenses;
    next.villageHp = Math.min(20, s.villageHp + 5);
    stateRef.current = next;
    setPhase('build');
    setTick((t) => t + 1);
  };
  const retry = () => {
    press();
    stateRef.current = freshVdState(st.night, levels);
    rewardedRef.current = 0;
    setPhase('build');
    setTick((t) => t + 1);
  };

  const reward = nightReward(st.night, st.villageHp);
  const enemiesLeft = st.spawnQueue.length + st.enemies.length;
  const isoX = (x: number, lane: number) => 3 + ((x - lane + 4) / 12.6) * 94;
  const isoY = (x: number, lane: number) => 9 + (((x + lane) * 0.5) / 6.3) * 84;
  const isoLeft = (x: number, lane: number) => `${isoX(x, lane)}%`;
  const isoTop = (x: number, lane: number) => `${isoY(x, lane)}%`;

  return (
    <section className="vd-screen" aria-label={isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'} data-vd-phase={phase}>
      <header className="vd-head">
        <button type="button" className="s2-back" onClick={() => { press(); onBack(); }}
          aria-label={isMy ? 'နောက်သို့' : 'Back'}>
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="aaa-gold-text vd-title">{isMy ? 'ရွာကာကွယ်ရေး' : 'Village Defense'}</h1>
          <p className="vd-sub">
            {isMy ? `ည ${st.night}` : `Night ${st.night}`}
            {best > 0 && (isMy ? ` · အကောင်းဆုံး ည ${best}` : ` · Best night ${best}`)}
            {' · '}{phase === 'build'
              ? (isMy ? 'တည်ဆောက်ချိန်' : 'Build phase')
              : phase === 'battle' ? (isMy ? `ရန်သူ ${enemiesLeft} ကောင် ကျန်` : `${enemiesLeft} enemies left`)
              : phase === 'won' ? (isMy ? 'ညကို ကာကွယ်နိုင်ခဲ့ပြီ!' : 'Night defended!')
              : (isMy ? 'ရွာ ကျဆုံးသွားပြီ' : 'The village fell')}
          </p>
        </div>
        <span className="vd-chip" data-vd-wood aria-label={isMy ? `သစ်သား ${st.wood}` : `${st.wood} wood`}>
          <TreePine className="h-4 w-4 text-emerald-300" aria-hidden="true" />
          <b className="tabular-nums">{st.wood}</b>
        </span>
        <span className="vd-chip vd-night-badge" aria-label={isMy ? `ည ${st.night}` : `Night ${st.night}`}>
          <Moon className="h-4 w-4 text-amber-200" aria-hidden="true" />
          <b className="tabular-nums">{st.night}</b>
        </span>
        <span className="vd-chip" data-vd-hp aria-label={isMy ? `ရွာ အသက် ${st.villageHp}` : `Village HP ${st.villageHp}`}>
          <span className="vd-hearts" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <Heart key={i} className={`h-3.5 w-3.5 ${st.villageHp > i * 4 ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`} />
            ))}
          </span>
          <b className="tabular-nums">{Math.max(0, st.villageHp)}</b>
        </span>
      </header>

      <div className="vd-board vd-iso" data-vd-board>
        {/* 2.5D isometric village: banyan tree west, jungle edges east,
            diamond grid, depth-sorted sprites, lantern glow. */}
        <span className="vd-moon" aria-hidden="true" />
        <span className="vd-jungle vd-jungle-top" aria-hidden="true" />
        <span className="vd-jungle vd-jungle-bottom" aria-hidden="true" />
        <span className="vd-village-iso" aria-hidden="true"
          style={{ left: isoLeft(-0.7, 2), top: isoTop(-0.7, 2) }}>
          <img src={banyanImg} alt="" draggable={false} className="vd-village-iso-img" />
          <span className="vd-village-hpbar"><i style={{ width: `${Math.max(0, st.villageHp) * 5}%` }} /></span>
        </span>
        {Array.from({ length: VD_LANES }, (_, lane) =>
          Array.from({ length: VD_COLS }, (_, col) => {
            const d = st.defenses.find((x) => x.lane === lane && x.col === col);
            return (
              <button key={`${lane}-${col}`} type="button"
                className={`vd-iso-cell ${(lane + col) % 2 ? 'is-alt' : ''} ${d ? 'has-defense' : ''}`}
                data-vd-cell={`${lane}-${col}`}
                style={{ left: isoLeft(col + 0.5, lane), top: isoTop(col + 0.5, lane), zIndex: 2 }}
                aria-label={d
                  ? (isMy ? DEFENSES[d.type].nameMy : DEFENSES[d.type].nameEn)
                  : (isMy ? 'တည်ဆောက်ရန် နေရာ' : 'Build spot')}
                onClick={() => tapCell(lane, col)} />
            );
          }))}
        {st.defenses.map((d) => (
          <span key={d.id} className="vd-iso-sprite" aria-hidden="true"
            style={{
              left: isoLeft(d.col + 0.5, d.lane), top: isoTop(d.col + 0.5, d.lane),
              zIndex: 10 + Math.round((d.lane + d.col) * 4),
            }}>
            {(d.type === 'lantern' || d.type === 'shrine') && <span className="vd-glow" />}
            <img src={DEFENSE_IMG[d.type]} alt="" draggable={false}
              className={`vd-iso-img ${d.id === justPlaced ? 'vd-place-pop' : ''}`} />
            {d.hp < d.maxHp && (
              <span className="vd-hpbar"><i style={{ width: `${(d.hp / d.maxHp) * 100}%` }} /></span>
            )}
            {levels[d.type] > 1 && <span className="vd-level">Lv.{levels[d.type]}</span>}
          </span>
        ))}
        <svg className="vd-tracers" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {st.tracers.map((t, i) => (
            <line key={i}
              x1={isoX(t.x1, t.y1)} y1={isoY(t.x1, t.y1) - 4}
              x2={isoX(t.x2, t.y2)} y2={isoY(t.x2, t.y2) - 3}
              stroke={t.kind === 'shrine' ? '#ffe9a8' : '#f6b73c'} strokeWidth={0.7}
              strokeLinecap="round" opacity={Math.min(1, t.ttl * 6)} />
          ))}
        </svg>
        {st.enemies.map((e) => (
          <span key={e.id} className={`vd-iso-enemy vd-enemy-${e.type} ${e.flash > 0 ? 'is-hit' : ''}`}
            data-vd-enemy={e.type} aria-hidden="true"
            style={{
              left: isoLeft(e.x, e.lane), top: isoTop(e.x, e.lane),
              zIndex: 12 + Math.round((e.lane + e.x) * 4),
            }}>
            <img src={ENEMY_IMG[e.type]} alt="" draggable={false} className="vd-enemy-img" />
            <span className="vd-hpbar vd-enemy-hp"><i style={{ width: `${Math.max(0, (e.hp / e.maxHp) * 100)}%` }} /></span>
          </span>
        ))}
        {floaters.map((f) => (
          <span key={f.id} className="vd-floater" aria-hidden="true"
            style={{ left: isoLeft(f.x, f.lane), top: isoTop(f.x, f.lane) }}>{f.text}</span>
        ))}
        {banner && (
          <div className="vd-wave-banner" data-vd-banner role="status">
            <Moon className="h-6 w-6 text-amber-200" aria-hidden="true" />
            <span>{banner}</span>
          </div>
        )}
        <div className="vd-characters" aria-hidden="true">
          <MotionCharacter character="phothar" className="vd-char"
            motion={phase === 'won' ? 'c4-win' : phase === 'lost' ? 'c4-lose' : phase === 'battle' ? 'c4-thinking' : 'c4-idle'} />
          <PlayerCharacter className="vd-char"
            reaction={phase === 'won' ? 'win' : phase === 'lost' ? 'lose' : phase === 'battle' ? 'think' : 'idle'} />
        </div>
      </div>

      <div className="vd-controls">
        <div className="vd-cards" role="group" aria-label={isMy ? 'ကာကွယ်မှု ရွေးရန်' : 'Choose defense'}>
          {DEFENSE_ORDER.map((type) => {
            const def = DEFENSES[type];
            const afford = st.wood >= def.cost;
            return (
              <button key={type} type="button" data-vd-card={type}
                className={`vd-card ${selected === type ? 'is-selected' : ''} ${afford ? '' : 'cant-afford'}`}
                aria-pressed={selected === type}
                onClick={() => { press(); setSelected(type); }}>
                <img src={DEFENSE_IMG[type]} alt="" draggable={false} className="vd-card-img" />
                <span className="vd-card-name">{isMy ? def.nameMy : def.nameEn}</span>
                <span className="vd-card-cost"><TreePine className="h-3.5 w-3.5" aria-hidden="true" /> {def.cost}</span>
                {levels[type] > 1 && <span className="vd-level">Lv.{levels[type]}</span>}
              </button>
            );
          })}
        </div>
        <div className="vd-actions">
          {phase === 'build' && (
            <button type="button" className="aaa-btn-gold vd-start" data-vd-start onClick={startBattle}>
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              {isMy ? `ည ${st.night} စတင်မည်` : `Start Night ${st.night}`}
            </button>
          )}
          {phase === 'battle' && (
            <>
              <button type="button" className="aaa-btn-navy vd-action-btn" data-vd-pause
                aria-label={paused ? (isMy ? 'ဆက်ကစားမည်' : 'Resume') : (isMy ? 'ခဏရပ်မည်' : 'Pause')}
                onClick={() => { press(); setPaused((p) => !p); }}>
                {paused ? <Play className="h-5 w-5 fill-current" /> : <Pause className="h-5 w-5" />}
              </button>
              <button type="button" className="aaa-btn-navy vd-action-btn" data-vd-speed
                aria-label={isMy ? 'အမြန်နှုန်း' : 'Speed'}
                onClick={() => { press(); setSpeed((s) => (s === 1 ? 2 : s === 2 ? 3 : 1)); }}>
                <FastForward className="h-5 w-5" aria-hidden="true" /> ×{speed}
              </button>
              <span className="vd-battle-note">
                <Shield className="h-4 w-4" aria-hidden="true" />
                {isMy ? 'သစ်သားရလျှင် ထပ်တည်ဆောက်နိုင်သည်' : 'Build more as wood comes in'}
              </span>
            </>
          )}
          {(phase === 'won' || phase === 'lost') && (
            <span className="vd-battle-note">
              {phase === 'won'
                ? (isMy ? 'ရွာသားများက ဆုချီးမြှင့်ပါသည်' : 'The villagers reward you')
                : (isMy ? 'ထပ်ကြိုးစားကြည့်ပါ' : 'Try again, defender')}
            </span>
          )}
        </div>
        <p className="vd-hint">
          {isMy
            ? `${DEFENSES[selected].nameMy} — ${DEFENSES[selected].descMy} · ကွက်ကို နှိပ်၍ တည်ဆောက်ပါ${phase === 'build' ? ' · တည်ဆောက်ပြီးသားကို နှိပ်လျှင် ဖျက်၍ သစ်သား တစ်ဝက် ပြန်ရမည်' : ''}`
            : `${DEFENSES[selected].nameEn} — ${DEFENSES[selected].descEn} · Tap a cell to build${phase === 'build' ? ' · Tap a built defense to remove it for half refund' : ''}`}
        </p>
      </div>

      {(phase === 'won' || phase === 'lost') && (
        <div className="vd-overlay" role="dialog" aria-modal="true"
          aria-label={phase === 'won' ? (isMy ? 'အနိုင်ရပါပြီ' : 'Victory') : (isMy ? 'ရှုံးနိမ့်ပါပြီ' : 'Defeat')}>
          <div className={`vd-overlay-card aaa-frame ${phase === 'won' ? 'is-sunrise' : ''}`}>
            <span className="s2-sparkles" aria-hidden="true">✦ ✧ ✦ ✧ ✦</span>
            {phase === 'won' && (
              <span className="vd-stars" data-vd-stars aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={st.villageHp >= [1, 10, 18][i] ? 'is-on' : ''}>★</span>
                ))}
              </span>
            )}
            <span className="vd-overlay-chars" aria-hidden="true">
              <MotionCharacter character="phothar" className="vd-char"
                motion={phase === 'won' ? 'c4-win' : 'c4-lose'} />
              <MotionCharacter character="maputu" className="vd-char"
                motion={phase === 'won' ? 'ttt-win' : 'ttt-lose'} />
              <PlayerCharacter className="vd-char" reaction={phase === 'won' ? 'win' : 'lose'} />
            </span>
            <h2 className="aaa-gold-text vd-overlay-title">
              {phase === 'won'
                ? (isMy ? `ည ${st.night} ကို ကာကွယ်နိုင်ခဲ့ပြီ!` : `Night ${st.night} defended!`)
                : (isMy ? 'ရွာ ကျဆုံးသွားပြီ…' : 'The village fell…')}
            </h2>
            <p className="vd-overlay-detail">
              {isMy
                ? `ရန်သူ ${st.killed} ကောင် နှိမ်နင်းပြီး · ${st.leaked} ကောင် ဝင်ရောက်ခဲ့သည်`
                : `${st.killed} enemies defeated · ${st.leaked} slipped through`}
            </p>
            {phase === 'won' && (
              <span className="vd-chest" aria-hidden="true"><Gift className="h-12 w-12" /></span>
            )}
            {phase === 'won' && (
              <p className="vd-rewards" data-vd-rewards>
                <span><Coins className="h-4 w-4" aria-hidden="true" /> +{reward.coins}</span>
                <span>+{reward.xp} XP</span>
                <span><TreePine className="h-4 w-4" aria-hidden="true" /> +{reward.woodBonus}</span>
                {reward.item && <span>{reward.item === 'hint-token' ? '💡' : '🛡️'} {isMy ? 'အိတ်ထဲ ထည့်ပြီး' : 'in your bag'}</span>}
              </p>
            )}
            <div className="vd-overlay-btns">
              {phase === 'won' ? (
                <button type="button" className="aaa-btn-gold vd-start" data-vd-next onClick={nextNight}>
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                  {isMy ? `ည ${st.night + 1} သို့ ဆက်မည်` : `Continue to Night ${st.night + 1}`}
                </button>
              ) : (
                <button type="button" className="aaa-btn-gold vd-start" data-vd-retry onClick={retry}>
                  <Shield className="h-5 w-5" aria-hidden="true" />
                  {isMy ? 'ထပ်ကြိုးစားမည်' : 'Try Again'}
                </button>
              )}
              <button type="button" className="aaa-btn-navy vd-start" onClick={() => { press(); onBack(); }}>
                <X className="h-5 w-5" aria-hidden="true" />
                {isMy ? 'ဂိမ်းခန်းမသို့' : 'Game Hall'}
              </button>
            </div>
          </div>
        </div>
      )}
      <button type="button" className="vd-chat-arrow" data-vd-chat-arrow
        aria-label={chatOpen
          ? (isMy ? 'စကားပြောခန်း ပိတ်မည်' : 'Close chat')
          : (isMy ? 'စကားပြောခန်း ဖွင့်မည်' : 'Open chat')}
        aria-expanded={chatOpen}
        onClick={() => {
          press();
          setChatOpen((o) => !o);
          setChatUnread(0);
        }}>
        {chatOpen ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {!chatOpen && chatUnread > 0 && (
          <span className="vd-chat-badge" data-vd-chat-badge>{chatUnread}</span>
        )}
      </button>
      {chatOpen && (
        <aside className="vd-chat-panel" data-vd-chat-panel aria-label={isMy ? 'ရွာသားများ စကားပြောခန်း' : 'Villager chat'}>
          <header className="vd-chat-head">
            <strong>{isMy ? 'ရွာသားများ' : 'Villagers'}</strong>
            <button type="button" className="vd-chat-close" aria-label={isMy ? 'ပိတ်မည်' : 'Close'}
              onClick={() => { press(); setChatOpen(false); }}>
              <X className="h-4 w-4" />
            </button>
          </header>
          <div className="vd-chat-msgs">
            {chatMsgs.map((m) => (
              <div key={m.id} className={`vd-chat-msg ${m.from === 'you' ? 'is-you' : ''}`}>
                <span className="vd-chat-from">
                  {m.from === 'you' ? (isMy ? 'သင်' : 'You')
                    : m.from === 'phothar' ? (isMy ? 'ဖိုးသား' : 'Phothar')
                    : m.from === 'maputu' ? (isMy ? 'မပုတု' : 'Maputu')
                    : (isMy ? 'ပညာရှိ ဇီးကွက်' : 'Wise Owl')}
                </span>
                <span>{isMy ? m.textMy : m.textEn}</span>
              </div>
            ))}
          </div>
          <div className="vd-chat-input-row">
            <input className="vd-chat-input" value={chatInput} data-vd-chat-input
              placeholder={isMy ? 'စာရေးပါ…' : 'Type a message…'}
              aria-label={isMy ? 'စာရေးပါ' : 'Type a message'}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendChat(); }} />
            <button type="button" className="vd-chat-send" data-vd-chat-send
              aria-label={isMy ? 'ပို့မည်' : 'Send'} onClick={sendChat}>
              <Send className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}
      <span className="vd-enemy-legend" aria-hidden="true">
        {(Object.keys(ENEMIES) as EnemyType[]).map((t) => (
          <span key={t}>{isMy ? ENEMIES[t].nameMy : ENEMIES[t].nameEn}</span>
        ))}
      </span>
    </section>
  );
};
