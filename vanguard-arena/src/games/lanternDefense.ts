/* မီးပုံးပျံ ကာကွယ်ရေး Lantern Festival Defense — pure game logic (unit-tested).
   Logical stage is 540×960. Glowing hot-air lantern balloons rise from the
   festival ground; the player drags them to dodge storm clouds and wind
   gusts. Balloons reaching the top are saved; balloons destroyed or blown
   off-screen hurt the festival meter. */

export const LF_W = 540;
export const LF_H = 960;
export const LF_GROUND_Y = 838; // festival ground line
export const LF_MAX_BALLOONS = 6;
export const LF_START_ENERGY = 70;
export const LF_MAX_ENERGY = 120;

export type LfPhase = 'ready' | 'playing' | 'wave-clear' | 'lost';

export interface Balloon {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  hp: number; maxHp: number;
  hue: number;          // envelope colour variant 0..4
  shieldUntil: number;  // clock seconds
  dragX: number | null; // drag target while held
  dragY: number | null;
  wobble: number;       // phase offset for sway/flame
  flash: number;        // damage flash timer
}

export interface StormCloud {
  id: number;
  x: number; y: number;
  vx: number;
  r: number;            // radius
  rain: boolean;
  seed: number;
}

export interface Gust {
  dir: 1 | -1;          // wind blowing toward +x or -x
  warnUntil: number;    // warning phase ends
  until: number;        // gust ends
  strength: number;
}

export interface LfState {
  phase: LfPhase;
  wave: number;
  clock: number;
  score: number;
  energy: number;
  festivalHp: number;
  balloons: Balloon[];
  clouds: StormCloud[];
  gust: Gust | null;
  quota: number;        // balloons to launch this wave
  launched: number;
  saved: number;        // this wave
  lost: number;         // this wave
  savedTotal: number;
  cloudTimer: number;
  gustTimer: number;
  cooldowns: { shield: number; fan: number; repair: number; launch: number };
  nextId: number;
  rewardedWave: number;
}

export const LF_COSTS = { shield: 25, fan: 20, repair: 20, launch: 30 } as const;
export const LF_COOLDOWNS = { shield: 12, fan: 8, repair: 6, launch: 2.5 } as const;

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function quotaForWave(wave: number): number {
  return 4 + wave;
}

export function freshLfState(wave = 1, carry?: Partial<LfState>): LfState {
  return {
    phase: 'ready',
    wave,
    clock: 0,
    score: carry?.score ?? 0,
    energy: carry?.energy ?? LF_START_ENERGY,
    festivalHp: carry?.festivalHp ?? 100,
    balloons: [],
    clouds: [],
    gust: null,
    quota: quotaForWave(wave),
    launched: 0,
    saved: 0,
    lost: 0,
    savedTotal: carry?.savedTotal ?? 0,
    cloudTimer: 1.2,
    gustTimer: 7,
    cooldowns: { shield: 0, fan: 0, repair: 0, launch: 0 },
    nextId: carry?.nextId ?? 1,
    rewardedWave: carry?.rewardedWave ?? 0,
  };
}

export function launchBalloon(state: LfState, rand: () => number = Math.random): boolean {
  if (state.phase !== 'playing') return false;
  if (state.launched >= state.quota) return false;
  if (state.balloons.length >= LF_MAX_BALLOONS) return false;
  if (state.energy < LF_COSTS.launch || state.cooldowns.launch > 0) return false;
  state.energy -= LF_COSTS.launch;
  state.cooldowns.launch = LF_COOLDOWNS.launch;
  state.launched += 1;
  state.balloons.push({
    id: state.nextId++,
    x: LF_W * (0.28 + rand() * 0.44),
    y: LF_GROUND_Y - 46,
    vx: 0, vy: -26,
    hp: 100, maxHp: 100,
    hue: Math.floor(rand() * 5),
    shieldUntil: 0,
    dragX: null, dragY: null,
    wobble: rand() * Math.PI * 2,
    flash: 0,
  });
  return true;
}

/** Free first launch at wave start so the player always has a balloon. */
export function launchFree(state: LfState, rand: () => number = Math.random): boolean {
  const energy = state.energy;
  const cd = state.cooldowns.launch;
  state.energy = Math.max(state.energy, LF_COSTS.launch);
  state.cooldowns.launch = 0;
  const ok = launchBalloon(state, rand);
  state.energy = energy;
  state.cooldowns.launch = cd;
  return ok;
}

export function useShield(state: LfState): boolean {
  if (state.phase !== 'playing' || state.balloons.length === 0) return false;
  if (state.energy < LF_COSTS.shield || state.cooldowns.shield > 0) return false;
  state.energy -= LF_COSTS.shield;
  state.cooldowns.shield = LF_COOLDOWNS.shield;
  for (const b of state.balloons) b.shieldUntil = state.clock + 4;
  return true;
}

export function useFan(state: LfState): boolean {
  if (state.phase !== 'playing') return false;
  if (state.energy < LF_COSTS.fan || state.cooldowns.fan > 0) return false;
  state.energy -= LF_COSTS.fan;
  state.cooldowns.fan = LF_COOLDOWNS.fan;
  // Fan gust blows every cloud away from screen centre and calms the wind.
  for (const c of state.clouds) {
    c.vx += (c.x < LF_W / 2 ? -1 : 1) * 130;
  }
  if (state.gust) state.gust.until = Math.min(state.gust.until, state.clock + 0.4);
  return true;
}

export function useRepair(state: LfState): Balloon | null {
  if (state.phase !== 'playing') return null;
  if (state.energy < LF_COSTS.repair || state.cooldowns.repair > 0) return null;
  const target = [...state.balloons].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (!target || target.hp >= target.maxHp) return null;
  state.energy -= LF_COSTS.repair;
  state.cooldowns.repair = LF_COOLDOWNS.repair;
  target.hp = Math.min(target.maxHp, target.hp + 45);
  return target;
}

export interface LfEvents {
  saved: Balloon[];
  destroyed: Balloon[];
  blownAway: Balloon[];
  gustWarning: 1 | -1 | null;
  gustStarted: boolean;
  waveCleared: boolean;
  festivalLost: boolean;
}

function spawnCloud(state: LfState, rand: () => number): void {
  const fromLeft = rand() < 0.5;
  const rainChance = Math.min(0.65, 0.25 + state.wave * 0.06);
  const speed = (34 + state.wave * 7) * (0.8 + rand() * 0.5);
  state.clouds.push({
    id: state.nextId++,
    x: fromLeft ? -90 : LF_W + 90,
    y: 130 + rand() * 470,
    vx: (fromLeft ? 1 : -1) * speed,
    r: 52 + rand() * 34,
    rain: rand() < rainChance,
    seed: rand() * 100,
  });
}

/** Advance the game by dt seconds (mutates state, returns events). */
export function stepLf(state: LfState, dt: number, rand: () => number = Math.random): LfEvents {
  const events: LfEvents = {
    saved: [], destroyed: [], blownAway: [],
    gustWarning: null, gustStarted: false, waveCleared: false, festivalLost: false,
  };
  if (state.phase !== 'playing') return events;
  state.clock += dt;
  state.energy = Math.min(LF_MAX_ENERGY, state.energy + 4.2 * dt);
  for (const k of Object.keys(state.cooldowns) as (keyof LfState['cooldowns'])[]) {
    state.cooldowns[k] = Math.max(0, state.cooldowns[k] - dt);
  }

  // clouds
  state.cloudTimer -= dt;
  if (state.cloudTimer <= 0) {
    spawnCloud(state, rand);
    const base = Math.max(1.5, 4.4 - state.wave * 0.42);
    state.cloudTimer = base * (0.7 + rand() * 0.6);
  }
  for (const c of state.clouds) c.x += c.vx * dt;
  state.clouds = state.clouds.filter((c) => c.x > -190 && c.x < LF_W + 190);

  // wind gusts: warning, then push
  state.gustTimer -= dt;
  if (!state.gust && state.gustTimer <= 0) {
    const dir = rand() < 0.5 ? 1 : -1;
    state.gust = {
      dir: dir as 1 | -1,
      warnUntil: state.clock + 1.6,
      until: state.clock + 1.6 + 2.6,
      strength: 64 + state.wave * 9,
    };
    events.gustWarning = dir as 1 | -1;
  }
  let windX = Math.sin(state.clock * 0.35) * 7; // gentle ambient drift
  if (state.gust) {
    if (state.clock >= state.gust.warnUntil && state.clock < state.gust.until) {
      if (!events.gustStarted && state.clock - dt < state.gust.warnUntil) events.gustStarted = true;
      windX += state.gust.dir * state.gust.strength;
    }
    if (state.clock >= state.gust.until) {
      state.gust = null;
      state.gustTimer = Math.max(4.5, 10 - state.wave * 0.7) * (0.75 + rand() * 0.5);
    }
  }

  // balloons
  for (const b of [...state.balloons]) {
    b.flash = Math.max(0, b.flash - dt);
    const shielded = state.clock < b.shieldUntil;
    if (b.dragX !== null && b.dragY !== null) {
      // held: spring toward the finger, wind still tugs
      b.vx += ((b.dragX - b.x) * 14 - b.vx * 6) * dt + windX * 0.35 * dt;
      b.vy += ((b.dragY - b.y) * 14 - b.vy * 6) * dt;
    } else {
      // free: flame lift vs drag, wind pushes
      const lift = b.hp > 35 ? -34 : -12; // damaged flame lifts weakly
      b.vy += (lift - b.vy) * Math.min(1, dt * 1.6);
      b.vx += (windX - b.vx) * Math.min(1, dt * 0.9);
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.y = Math.min(b.y, LF_GROUND_Y - 30);

    // storm damage: inside a cloud, rain hurts more
    if (!shielded) {
      for (const c of state.clouds) {
        const dx = b.x - c.x;
        const dy = (b.y - 30) - c.y;
        const dist = Math.hypot(dx, dy * 1.25);
        if (dist < c.r + 26) {
          const dps = c.rain ? 17 + state.wave * 1.6 : 8 + state.wave;
          b.hp -= dps * dt;
          b.flash = 0.12;
          b.vx += (dx >= 0 ? 1 : -1) * 26 * dt; // turbulence shove
        } else if (c.rain && Math.abs(dx) < c.r * 0.8 && b.y > c.y && b.y < c.y + 190) {
          b.hp -= 6 * dt; // rain column under the cloud
          b.flash = Math.max(b.flash, 0.05);
        }
      }
    }

    if (b.y < 56) {
      state.balloons.splice(state.balloons.indexOf(b), 1);
      state.saved += 1;
      state.savedTotal += 1;
      state.score += 100 + Math.round(b.hp);
      state.energy = Math.min(LF_MAX_ENERGY, state.energy + 7);
      events.saved.push(b);
    } else if (b.x < -64 || b.x > LF_W + 64) {
      state.balloons.splice(state.balloons.indexOf(b), 1);
      state.lost += 1;
      state.festivalHp -= 12;
      events.blownAway.push(b);
    } else if (b.hp <= 0) {
      state.balloons.splice(state.balloons.indexOf(b), 1);
      state.lost += 1;
      state.festivalHp -= 12;
      events.destroyed.push(b);
    }
  }

  if (state.festivalHp <= 0) {
    state.festivalHp = 0;
    state.phase = 'lost';
    events.festivalLost = true;
  } else if (state.launched >= state.quota && state.balloons.length === 0) {
    if (state.saved > 0) { state.phase = 'wave-clear'; events.waveCleared = true; }
    else { state.phase = 'lost'; events.festivalLost = true; } // losing every balloon is a failed wave, not a clear
  }
  return events;
}

export interface LfReward { coins: number; xp: number }
export function waveReward(wave: number, saved: number, lost: number): LfReward {
  return {
    coins: Math.max(0, 18 + wave * 10 + saved * 4 - lost * 3),
    xp: saved > 0 ? 14 + wave * 8 + saved * 2 : 0,
  };
}
export function lostReward(savedTotal: number): LfReward {
  return { coins: savedTotal * 3, xp: savedTotal * 2 };
}
