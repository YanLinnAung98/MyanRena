/* Cinematic motion standard (Yan, 2026-12-17) for every being:
   12 unique drawings/sec base (on twos), fast action on ones (24fps),
   idle 12-16 frame loop over 1.5-2s, signature action, attack split
   anticipation/strike/follow-through/recover, easing via holds.
   No PNG transform, no crossfade ghosting — frames only.
   Sheet layout for hall/match/owl/RPS beings: 12 cols x 4 rows
   row0 idle, row1 signature (wave/teach/pump), row2 win, row3 think/lose.
   Enemy attack/death sheet: 12 cols x 2 rows (attack, death). */

export type CinematicCycle = 'idle' | 'signature' | 'win' | 'thinklose' | 'pump' | 'attack' | 'death';

export const SHEET_COLS_12 = 24; /* vd19 cinematic24: 12 drawn + 12 flow inbetweens */

/** Milliseconds per tick: base on twos = 12fps; fast action on ones = 24fps. */
export function tickMsFor(cycle: CinematicCycle): number {
  /* vd19: every cycle plays cinematic frames on ones — idle/think 16fps
     (24 frames = 1.5s loop), signature/pump 20fps, action 24fps. */
  if (cycle === 'idle' || cycle === 'thinklose') return 1000 / 16;
  if (cycle === 'signature' || cycle === 'pump') return 1000 / 20;
  return 1000 / 24;
}
const FWD24 = Array.from({ length: 24 }, (_, i) => i);
const REV = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => from - i);

/** Timing charts: sheet column shown on each tick. Holds at extremes
    create ease-in/out; consecutive columns mid-action create snap. */
export const CINEMATIC_CHARTS: Record<CinematicCycle, number[]> = {
  /* vd19 cinematic24: sheets carry 24 frames/cycle (12 drawn + 12 optical-flow
     inbetweens, alignment-normalized). Forward loops include the wrap
     inbetween, so no ping-pong reversal and no loop pop. */
  idle: FWD24,
  signature: [...FWD24, ...REV(22, 12)],
  pump: FWD24,
  win: [...FWD24, ...REV(22, 8)],
  thinklose: FWD24,
  attack: FWD24,
  death: [...FWD24, 23, 23, 23, 23],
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
