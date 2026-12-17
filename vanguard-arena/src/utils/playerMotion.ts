/* Cinematic frame timing for bag/shop player characters.
   Each character has a real drawn sprite sheet: 8 columns x 4 rows.
   Row 0 idle (breathing/blink/weight shift), row 1 greeting wave,
   row 2 celebrate jump, row 3 thinking. Playback uses a 24-tick
   cinematic timing chart at 12 ticks/sec: anticipation holds, eased
   spacing (frames held longer at extremes), follow-through settles —
   never a linear loop and never a transformed still image. */

export type PlayerCycle = 'idle' | 'wave' | 'win' | 'think';

export const SHEET_COLS = 8;
export const SHEET_ROWS = 4;
export const TICK_MS = 1000 / 12; // cinematic 12fps chart (on twos)

/** Fast action on ones: celebrate plays at 24fps, others on twos. */
export function tickMsForCycle(cycle: PlayerCycle): number {
  return cycle === 'win' ? 1000 / 24 : TICK_MS;
}

export const CYCLE_ROW: Record<PlayerCycle, number> = {
  idle: 0, wave: 1, win: 2, think: 3,
};

/** 24-tick timing charts: sheet column shown on each tick.
    Holds at extremes = ease in/out; quick spacing mid-action = snap. */
export const TIMING_CHARTS: Record<PlayerCycle, number[]> = {
  // breathing in (0-3), blink frame 4 held briefly, breathe out,
  // weight settles back — ping-pong so the loop has no pop.
  idle: [0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7, 7, 6, 6, 5, 5, 3, 2, 1, 0],
  // anticipation crouch (0-1), arm rises (2-3), three wave swings
  // (4-5-4-5-4), arm lowers (6), settle hold (7).
  wave: [0, 0, 1, 2, 3, 4, 5, 4, 5, 4, 5, 4, 5, 4, 3, 3, 2, 2, 1, 0, 7, 7, 7, 7],
  // crouch anticipation, launch, airborne peak held, fall, squash
  // landing, recover, happy settle — then loop while celebrating.
  win: [0, 0, 1, 1, 2, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 0, 0, 1, 2, 3, 4, 4, 5, 6],
  // hand rises to chin, head tilt held with a blink, sway, relax.
  think: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0, 0],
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
