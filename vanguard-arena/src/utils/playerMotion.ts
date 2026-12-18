/* Cinematic frame timing for bag/shop player characters.
   Each character has a real drawn sprite sheet: 8 columns x 4 rows.
   Row 0 idle (breathing/blink/weight shift), row 1 greeting wave,
   row 2 celebrate jump, row 3 thinking. Playback uses a 24-tick
   cinematic timing chart at 12 ticks/sec: anticipation holds, eased
   spacing (frames held longer at extremes), follow-through settles —
   never a linear loop and never a transformed still image. */

export type PlayerCycle = 'idle' | 'wave' | 'win' | 'think';

export const SHEET_COLS = 24; /* vd19: 8 drawn + 16 flow inbetweens */
export const SHEET_ROWS = 4;
export const TICK_MS = 1000 / 16; // vd19 cinematic24: idle/think 24 frames over 1.5s

/** Fast action on ones: celebrate plays at 24fps, others on twos. */
export function tickMsForCycle(cycle: PlayerCycle): number {
  return cycle === 'win' ? 1000 / 24 : cycle === 'wave' ? 1000 / 20 : TICK_MS;
}
const FWD24 = Array.from({ length: 24 }, (_, i) => i);
const REV = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => from - i);

export const CYCLE_ROW: Record<PlayerCycle, number> = {
  idle: 0, wave: 1, win: 2, think: 3,
};

/** 24-tick timing charts: sheet column shown on each tick.
    Holds at extremes = ease in/out; quick spacing mid-action = snap. */
export const TIMING_CHARTS: Record<PlayerCycle, number[]> = {
  /* vd19 cinematic24 forward loops (wrap inbetween included, no ping-pong). */
  idle: FWD24,
  wave: [...FWD24, ...REV(22, 12)],
  win: [...FWD24, ...REV(22, 8)],
  think: FWD24,
};

export function frameAt(cycle: PlayerCycle, tick: number): { row: number; col: number } {
  const chart = TIMING_CHARTS[cycle];
  const t = ((tick % chart.length) + chart.length) % chart.length;
  return { row: CYCLE_ROW[cycle], col: chart[t] };
}

/** One-shot cycles (wave) finish after one chart pass. */
export function cycleTicks(cycle: PlayerCycle): number {
  return TIMING_CHARTS[cycle].length;
}
