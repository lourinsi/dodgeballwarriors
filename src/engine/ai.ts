import { PLAYER_MAX_X, PLAYER_MIN_X } from './constants';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameState,
  type PlayerInput,
  type Projectile,
  type Team,
} from './types';

interface IncomingThreat {
  proj: Projectile;
  timeToArrival: number;
}

interface AiTuning {
  /** How far ahead (seconds) incoming balls are noticed */
  reactionWindow: number;
  /** Extra lateral margin used when deciding a ball is dangerous */
  dodgeMargin: number;
  /** Latest time-to-arrival at which the AI will still leap over a ball */
  leapWindow: number;
  /** Fraction of leap opportunities actually taken (deterministic by tick) */
  leapAccuracy: number;
  /** Fraction of Q throws followed by a W double-throw combo */
  comboRate: number;
  /** Max lateral offset to consider itself lined up for a shot */
  aimTolerance: number;
  /** Throw anyway every N ticks to keep pressure */
  pressureEvery: number;
  /** Strafe speed multiplier */
  moveScale: number;
}

const AI_TUNING: Readonly<Record<AiDifficulty, AiTuning>> = {
  chill: {
    reactionWindow: 0.5,
    dodgeMargin: 0.3,
    leapWindow: 0.14,
    leapAccuracy: 0.35,
    comboRate: 0.2,
    aimTolerance: 0.85,
    pressureEvery: 110,
    moveScale: 0.72,
  },
  normal: {
    reactionWindow: 0.92,
    dodgeMargin: 0.62,
    leapWindow: 0.24,
    leapAccuracy: 0.8,
    comboRate: 0.66,
    aimTolerance: 1.25,
    pressureEvery: 64,
    moveScale: 1,
  },
  sweaty: {
    reactionWindow: 1.15,
    dodgeMargin: 0.8,
    leapWindow: 0.3,
    leapAccuracy: 1,
    comboRate: 1,
    aimTolerance: 1.6,
    pressureEvery: 40,
    moveScale: 1,
  },
};

/** Deterministic 0..1 pseudo-random value from the tick (keeps replays stable) */
function tickNoise(tick: number, salt: number): number {
  const x = Math.sin(tick * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Pure TypeScript AI controller for Solo ("Vs AI") mode.
 * Zero React, Three.js, or DOM imports.
 */
export function computeAiInput(
  state: Readonly<GameState>,
  aiTeam: Team,
  dt: number,
  difficulty: AiDifficulty = 'normal',
): PlayerInput {
  void dt;

  if (state.phase !== 'playing' || state.status !== 'playing') {
    return createEmptyPlayerInput();
  }

  const tune = AI_TUNING[difficulty];
  const ai = state.fighters[aiTeam];
  const opponentTeam: Team = aiTeam === 0 ? 1 : 0;
  const opponent = state.fighters[opponentTeam];

  // 1. Scan incoming opponent projectiles heading toward aiTeam's baseline
  const threats: IncomingThreat[] = [];
  for (const proj of state.projectiles) {
    if (proj.ownerTeam === aiTeam || proj.vz === 0) continue;
    const tta = (ai.z - proj.z) / proj.vz;
    if (tta > -0.05 && tta < tune.reactionWindow) {
      threats.push({ proj, timeToArrival: tta });
    }
  }
  threats.sort((a, b) => a.timeToArrival - b.timeToArrival);

  const dodgeCorridor = ai.radius + 0.45 + tune.dodgeMargin;
  const primaryThreat =
    threats.find((t) => Math.abs(t.proj.x - ai.x) < dodgeCorridor) ?? null;

  let moveX = 0;
  let useJumpE = false;

  if (primaryThreat) {
    const { proj, timeToArrival } = primaryThreat;
    const lateralGap = Math.abs(proj.x - ai.x);
    const hitDangerWidth = ai.radius + proj.radius + 0.16;

    // Reactive leap (E) over very close / unavoidable shots or multi-ball traps
    const multiBallPinch =
      threats.length >= 2 &&
      Math.abs(threats[0].proj.x - threats[1].proj.x) > 0.65 &&
      timeToArrival < 0.36;

    const wantsLeap =
      (timeToArrival > 0 && timeToArrival < tune.leapWindow && lateralGap < hitDangerWidth) ||
      multiBallPinch;
    // Decide once per projectile so chill AI doesn't re-roll every tick
    const takesLeap = tickNoise(proj.id, 3) < tune.leapAccuracy;

    if (ai.skills.e.cooldown <= 0 && ai.jumpTimer <= 0 && wantsLeap && takesLeap) {
      useJumpE = true;
    }

    // Steer toward the side with more court room when pinched, or away from the ball
    const roomLeft = ai.x - PLAYER_MIN_X;
    const roomRight = PLAYER_MAX_X - ai.x;

    if (roomLeft < 1.15) {
      moveX = 1;
    } else if (roomRight < 1.15) {
      moveX = -1;
    } else if (Math.abs(ai.x - proj.x) > 0.22) {
      moveX = ai.x > proj.x ? 1 : -1;
    } else {
      moveX = roomRight >= roomLeft ? 1 : -1;
    }
  } else {
    // Smooth natural strafing toward the opponent's X with organic imperfection
    const organicOffset =
      Math.sin(state.tick * 0.041 + aiTeam * 1.9) * 1.08 +
      Math.cos(state.tick * 0.019) * 0.42;
    const targetX = Math.max(
      PLAYER_MIN_X + 0.35,
      Math.min(PLAYER_MAX_X - 0.35, opponent.x * 0.82 + organicOffset),
    );
    const deltaX = targetX - ai.x;
    if (Math.abs(deltaX) > 0.16) {
      moveX = Math.max(-1, Math.min(1, deltaX * 1.75));
    }
  }
  moveX *= tune.moveScale;

  // 2. Offense (Q + occasional W ~0.2s combo follow-up)
  const opponentAirborne = opponent.jumpTimer > 0.2;
  const alignedForShot = Math.abs(ai.x - opponent.x) < tune.aimTolerance;
  const pressureTick = state.tick % tune.pressureEvery === 0;

  const useThrowQ =
    !opponentAirborne &&
    ai.skills.q.cooldown <= 0 &&
    ai.throwLockout <= 0 &&
    state.tick > 24 &&
    (alignedForShot || pressureTick);

  const qTimeSinceCast = ai.skills.q.maxCooldown - ai.skills.q.cooldown;
  const comboWindow = qTimeSinceCast >= 0.17 && qTimeSinceCast <= 0.29;
  const wantsCombo = tickNoise(state.tick >> 4, 7) < tune.comboRate;
  const useSkillW =
    !useThrowQ &&
    !opponentAirborne &&
    ai.skills.w.cooldown <= 0 &&
    ai.throwLockout <= 0 &&
    comboWindow &&
    wantsCombo &&
    Math.abs(ai.x - opponent.x) < tune.aimTolerance + 0.5;

  // 3. Personality (R taunt): cheeky emote after landing a hit or leaping a shot
  const justLandedHit = opponent.hitFlashTimer > 0.17 && state.tick % 5 === 0;
  const stylishMidAirDodge =
    ai.jumpTimer > 0.18 &&
    ai.jumpTimer < 0.32 &&
    threats.length > 0 &&
    state.tick % 4 === 0;

  const useTauntR =
    ai.skills.r.cooldown <= 0 &&
    ai.tauntTimer <= 0 &&
    (justLandedHit || stylishMidAirDodge);

  return {
    moveX,
    q: useThrowQ,
    w: useSkillW,
    e: useJumpE,
    r: useTauntR,
  };
}

export function computeBotInput(
  state: Readonly<GameState>,
  botTeam: Team,
  difficulty: AiDifficulty = 'normal',
): PlayerInput {
  return computeAiInput(state, botTeam, 1 / 60, difficulty);
}
