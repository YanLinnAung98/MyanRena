import React from 'react';
import { motion } from 'motion/react';
import { Check, Coins, Gift, Sparkles, Target, X } from 'lucide-react';
import type { Language } from '../types.ts';
import { soundEngine } from '../utils/sound.ts';
import {
  DAILY_MISSIONS, DAILY_REWARDS, canClaimReward, claimDailyReward, claimMission,
  loadDaily, saveDaily, todayRewardIndex, yangonDate, type DailyState, type MissionId,
} from '../utils/daily.ts';

/** Daily reward calendar + daily missions modal. */
export const DailyPanel: React.FC<{
  lang: Language;
  open: boolean;
  onClose: () => void;
}> = ({ lang, open, onClose }) => {
  const isMy = lang === 'my';
  const [state, setState] = React.useState<DailyState>(() => loadDaily());
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setState(loadDaily());
    const onDaily = (e: Event) => setState((e as CustomEvent<DailyState>).detail);
    window.addEventListener('myanrena-daily', onDaily);
    return () => window.removeEventListener('myanrena-daily', onDaily);
  }, [open]);

  if (!open) return null;

  const todayIdx = todayRewardIndex(state);
  const claimable = canClaimReward(state);

  const doClaimReward = () => {
    const res = claimDailyReward();
    if (!res) return;
    setState(res.state);
    soundEngine.playCoin();
    setToast(isMy ? `+${res.coins} ဒင်္ဂါး · +${res.xp} XP ရရှိပါပြီ!` : `+${res.coins} coins · +${res.xp} XP claimed!`);
  };

  const doClaimMission = (id: MissionId) => {
    const res = claimMission(id);
    if (!res) return;
    setState(res.state);
    soundEngine.playCoin();
    setToast(isMy ? `မစ်ရှင်ဆု +${res.coins} ဒင်္ဂါး · +${res.xp} XP` : `Mission reward +${res.coins} coins · +${res.xp} XP`);
  };

  const close = () => {
    const s = loadDaily();
    saveDaily({ ...s, seenModalDate: yangonDate() });
    soundEngine.playClick();
    onClose();
  };

  return (
    <div className="daily-overlay" role="dialog" aria-modal="true"
      aria-label={isMy ? 'နေ့စဉ်ဆုနှင့် မစ်ရှင်များ' : 'Daily rewards and missions'}>
      <motion.div initial={{ opacity: 0, y: 26, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: 'easeOut' }} className="daily-card aaa-frame">
        <header className="daily-head">
          <span className="daily-head-icon" aria-hidden="true"><Gift className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="aaa-gold-text daily-title">{isMy ? 'နေ့စဉ်ဆု' : 'Daily Reward'}</h2>
            <p className="daily-sub">
              {isMy ? `ဆက်တိုက်ဝင်ရောက်မှု ${state.streak} ရက်` : `${state.streak}-day streak`}
              {' · '}<Coins className="inline h-4 w-4 -mt-0.5 text-amber-300" /> {state.coins}
              {' · '}+{state.xpBonus} XP
            </p>
          </div>
          <button type="button" onClick={close} aria-label={isMy ? 'ပိတ်မည်' : 'Close'} className="daily-close">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="daily-calendar" role="list" aria-label={isMy ? '၇ ရက် ဆုပြက္ခဒိန်' : '7-day reward calendar'}>
          {DAILY_REWARDS.map((r, i) => {
            const isToday = i === todayIdx;
            const done = !claimable && i <= todayIdx;
            return (
              <div key={i} role="listitem"
                className={`daily-day ${isToday ? 'is-today' : ''} ${done ? 'is-done' : ''}`}>
                <span className="daily-day-label">{isMy ? `ရက် ${i + 1}` : `Day ${i + 1}`}</span>
                {done
                  ? <Check className="h-6 w-6 text-emerald-300" aria-hidden="true" />
                  : <Coins className="h-6 w-6 text-amber-300" aria-hidden="true" />}
                <span className="daily-day-coins">{r.coins}</span>
                <span className="daily-day-xp">+{r.xp} XP</span>
              </div>
            );
          })}
        </div>

        <button type="button" disabled={!claimable} onClick={doClaimReward}
          className="aaa-btn-gold daily-claim">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          {claimable
            ? isMy ? `ဒီနေ့ဆု ယူမည် (+${DAILY_REWARDS[todayIdx].coins} ဒင်္ဂါး)` : `Claim today's reward (+${DAILY_REWARDS[todayIdx].coins} coins)`
            : isMy ? 'ဒီနေ့ဆု ယူပြီးပါပြီ — မနက်ဖြန် ပြန်လာပါ' : 'Claimed today — come back tomorrow'}
        </button>

        <h3 className="daily-missions-title">
          <Target className="h-5 w-5 text-amber-300" aria-hidden="true" />
          {isMy ? 'ဒီနေ့ မစ်ရှင်များ' : "Today's Missions"}
        </h3>
        <div className="daily-missions">
          {DAILY_MISSIONS.map((m) => {
            const progress = Math.min(m.target, state.progress[m.id] || 0);
            const claimed = state.claimedMissions.includes(m.id);
            const ready = progress >= m.target && !claimed;
            return (
              <div key={m.id} className="daily-mission">
                <div className="min-w-0 flex-1">
                  <p className="daily-mission-name">{isMy ? m.my : m.en}</p>
                  <div className="daily-progress" role="progressbar" aria-valuemin={0} aria-valuemax={m.target} aria-valuenow={progress}>
                    <span style={{ width: `${(progress / m.target) * 100}%` }} />
                  </div>
                  <p className="daily-mission-meta">
                    {progress}/{m.target} · +{m.coins} {isMy ? 'ဒင်္ဂါး' : 'coins'} · +{m.xp} XP
                  </p>
                </div>
                <button type="button" disabled={!ready} onClick={() => doClaimMission(m.id)}
                  className={ready ? 'aaa-btn-gold daily-mission-btn' : 'daily-mission-btn is-locked'}>
                  {claimed
                    ? <><Check className="h-4 w-4" /> {isMy ? 'ယူပြီး' : 'Claimed'}</>
                    : isMy ? 'ဆုယူမည်' : 'Claim'}
                </button>
              </div>
            );
          })}
        </div>

        {toast && <p className="daily-toast" role="status">{toast}</p>}
      </motion.div>
    </div>
  );
};
