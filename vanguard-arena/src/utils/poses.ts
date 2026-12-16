/* Pose-state animation logic (pure, unit-tested).
   Characters are sliced pose frames from generated pose sheets — arms, legs,
   body and face genuinely change between poses. The component crossfades
   between pose frames with anticipation squash; this module decides WHICH
   pose a game state shows. Honest limit: pose-frame animation, not rigged 3D. */

export type PoseCharacterId =
  | 'phothar' | 'maputu' | 'rps-boy' | 'rps-girl' | 'rps-kids' | 'owl' | 'memory-girl';

export type PoseName =
  | 'idle' | 'wave' | 'think' | 'place' | 'celebrate' | 'sad'
  | 'teach' | 'stern' | 'pump-up' | 'pump-down' | 'rock' | 'paper' | 'scissors';

export const CHARACTER_POSES: Record<PoseCharacterId, PoseName[]> = {
  phothar: ['idle', 'wave', 'think', 'place', 'celebrate', 'sad'],
  maputu: ['idle', 'wave', 'think', 'place', 'celebrate', 'sad'],
  owl: ['idle', 'teach', 'think', 'celebrate', 'stern'],
  'rps-boy': ['pump-up', 'pump-down', 'rock', 'paper', 'celebrate', 'sad'],
  'rps-girl': ['pump-up', 'pump-down', 'scissors', 'rock', 'sad', 'celebrate'],
  'rps-kids': ['pump-up', 'pump-down', 'celebrate', 'sad'],
  'memory-girl': ['pump-up', 'pump-down', 'scissors', 'rock', 'sad', 'celebrate'],
};

/** Motion states (existing API) -> pose frame. */
const MOTION_POSE: Record<string, PoseName> = {
  'c4-idle': 'idle', 'c4-thinking': 'think', 'c4-placing': 'place',
  'c4-win': 'celebrate', 'c4-lose': 'sad',
  'ttt-idle': 'idle', 'ttt-thinking': 'think', 'ttt-placing': 'place',
  'ttt-win': 'celebrate', 'ttt-lose': 'sad', 'ttt-draw': 'wave',
  'rps-ready': 'pump-up', 'rps-pump': 'pump-down',
  'rps-reveal-win': 'celebrate', 'rps-reveal-lose': 'sad', 'rps-reveal-draw': 'rock',
  'owl-idle': 'idle', 'owl-teach': 'teach', 'owl-thinking': 'think',
  'owl-correct': 'celebrate', 'owl-wrong': 'stern',
  'memory-idle': 'pump-down', 'memory-peek': 'scissors',
  'memory-celebrate': 'celebrate', 'memory-encourage': 'pump-up',
  'hall-idle-sway': 'idle', 'hall-idle-bounce': 'idle', 'hall-idle-duel': 'pump-up',
  'hall-idle-flap': 'idle', 'hall-idle-peek': 'scissors', 'hall-happy': 'celebrate',
};

const IDLE_MOTIONS = new Set([
  'c4-idle', 'ttt-idle', 'owl-idle', 'memory-idle', 'rps-ready',
  'hall-idle-sway', 'hall-idle-bounce', 'hall-idle-duel', 'hall-idle-flap', 'hall-idle-peek',
]);

export function isIdleMotion(motion: string): boolean {
  return IDLE_MOTIONS.has(motion);
}

/** Occasional greeting pose during idle (periodic wave / teach / pump). */
export function idleGreetPose(character: PoseCharacterId): PoseName {
  switch (character) {
    case 'phothar': case 'maputu': return 'wave';
    case 'owl': return 'teach';
    default: return 'pump-up';
  }
}

export function poseForMotion(character: PoseCharacterId, motion: string): PoseName {
  const pose = MOTION_POSE[motion] || 'idle';
  return CHARACTER_POSES[character].includes(pose) ? pose : CHARACTER_POSES[character][0];
}

export type RpsChoice = 'rock' | 'paper' | 'scissors';

/**
 * RPS pose sequence: pump-up/pump-down alternate while pumping; reveal shows
 * the actual hand pose first (boy has rock/paper frames, girl scissors/rock;
 * the missing hand falls back to the closest reveal frame + hand badge in UI),
 * then celebrate/sad once the result stage begins.
 */
export function rpsPose(
  side: 'boy' | 'girl',
  phase: 'idle' | 'pumping' | 'reveal',
  choice: RpsChoice | null | undefined,
  outcome: 'win' | 'lose' | 'draw' | null | undefined,
  tick: number,
  revealStage: 'hand' | 'result' = 'result',
): PoseName {
  if (phase === 'pumping') return tick % 2 === 0 ? 'pump-up' : 'pump-down';
  if (phase === 'reveal') {
    if (revealStage === 'hand' || outcome === 'draw' || !outcome) {
      if (choice === 'rock') return 'rock';
      if (choice === 'paper') return side === 'boy' ? 'paper' : 'rock';
      if (choice === 'scissors') return side === 'girl' ? 'scissors' : 'rock';
      return 'pump-up';
    }
    return outcome === 'win' ? 'celebrate' : 'sad';
  }
  return tick % 2 === 0 ? 'pump-up' : 'pump-down';
}

/** Player-character reaction pose name (single idle frame; motion via CSS). */
export type PlayerReaction = 'idle' | 'win' | 'lose' | 'think';
export function playerMotionClass(reaction: PlayerReaction): string {
  return `player-pose-${reaction}`;
}
