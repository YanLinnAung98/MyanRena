/* Cinematic motion standard (Yan, 2026-12-17) for every being:
   12 unique drawings/sec base (on twos), fast action on ones (24fps),
   idle 12-16 frame loop over 1.5-2s, signature action, attack split
   anticipation/strike/follow-through/recover, easing via holds.
   No PNG transform, no crossfade ghosting — frames only.
   Sheet layout for hall/match/owl/RPS beings: 12 cols x 4 rows
   row0 idle, row1 signature (wave/teach/pump), row2 win, row3 think/lose.
   Enemy attack/death sheet: 12 cols x 2 rows (attack, death). */

export type CinematicCycle = 'idle' | 'signature' | 'win' | 'thinklose' | 'pump' | 'attack' | 'death';

export const SHEET_COLS_12 = 12;

/** Milliseconds per tick: base on twos = 12fps; fast action on ones = 24fps. */
export function tickMsFor(cycle: CinematicCycle): number {
  return cycle === 'win' || cycle === 'attack' || cycle === 'death' ? 1000 / 24 : 1000 / 12;
}

/** Timing charts: sheet column shown on each tick. Holds at extremes
    create ease-in/out; consecutive columns mid-action create snap. */
export const CINEMATIC_CHARTS: Record<CinematicCycle, number[]> = {
  // 24 ticks @12fps = 2s loop, 12 unique, ping-pong settle, blink held.
  idle: [0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 0],
  // 20 ticks @12fps ≈ 1.67s: anticipation hold, rise, swings, settle.
  signature: [0, 0, 1, 2, 3, 4, 5, 6, 5, 6, 7, 8, 7, 8, 9, 9, 10, 10, 11, 11],
  // Fist pump: 12 ticks @12fps = 1s, down-up x3 with eased spacing.
  pump: [0, 1, 2, 3, 2, 1, 4, 5, 6, 5, 4, 0],
  // 24 ticks @24fps = 1s on ones: crouch hold, launch, peak held, squash.
  win: [0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 11],
  // 24 ticks @12fps = 2s: tilt in, hold with blink, sway, droop settle.
  thinklose: [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 11, 11],
  // 16 ticks @24fps ≈ 0.67s: anticipation 0-2 held, strike 3-5 on ones,
  // follow-through 6-8, recover 9-11 held.
  attack: [0, 0, 1, 2, 2, 3, 4, 5, 6, 7, 8, 8, 9, 10, 11, 11],
  // 24 ticks @24fps = 1s: recoil, stagger, fall, settle still.
  death: [0, 0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 11, 11],
};

export const CYCLE_ROW: Record<CinematicCycle, number> = {
  idle: 0, signature: 1, pump: 1, win: 2, thinklose: 3, attack: 0, death: 1,
};

export function cinematicFrame(cycle: CinematicCycle, tick: number): { row: number; col: number } {
  const chart = CINEMATIC_CHARTS[cycle];
  const t = ((tick % chart.length) + chart.length) % chart.length;
  return { row: CYCLE_ROW[cycle], col: chart[t] };
}

export function cinematicTicks(cycle: CinematicCycle): number {
  return CINEMATIC_CHARTS[cycle].length;
}

/** Game motion state -> cinematic cycle (hall/match/owl/memory). */
export function cycleForMotion(motion: string): CinematicCycle {
  if (motion.endsWith('-win') || motion === 'owl-correct' || motion === 'memory-celebrate' || motion === 'hall-happy') return 'win';
  if (motion.endsWith('-thinking') || motion.endsWith('-lose') || motion === 'owl-wrong' || motion === 'memory-encourage') return 'thinklose';
  if (motion === 'rps-pump') return 'pump';
  if (motion.endsWith('-placing') || motion === 'memory-peek' || motion === 'ttt-draw') return 'signature';
  return 'idle';
}
