import { PLAYER_MAX_X, PLAYER_MIN_X } from './constants';
import {
  createEmptyPlayerInput,
  type GameState,
  type PlayerInput,
  type Projectile,
  type Team,
} from './types';

interface IncomingThreat {
  proj: Projectile;
  timeToArrival: number;
}

/**
 * Pure TypeScript AI controller for Solo ("Vs AI") mode.
 * Zero React, Three.js, or DOM imports.
 */
export function computeAiInput(
  state: Readonly<GameState>,
  aiTeam: Team,
  dt: number,
): PlayerInput {
  void dt;

  if (state.status !== 'playing') {
    return createEmptyPlayerInput();
  }

  const ai = state.fighters[aiTeam];
  const opponentTeam: Team = aiTeam === 0 ? 1 : 0;
  const opponent = state.fighters[opponentTeam];

  // 1. Scan incoming opponent projectiles heading toward aiTeam's baseline
  const threats: IncomingThreat[] = [];
  for (const proj of state.projectiles) {
    if (proj.ownerTeam === aiTeam || proj.vz === 0) continue;
    const dz = ai.z - proj.z;
    const tta = dz / proj.vz;
    if (tta > -0.05 && tta < 0.92) {
      threats.push({ proj, timeToArrival: tta });
    }
  }
  threats.sort((a, b) => a.timeToArrival - b.timeToArrival);

  const dodgeCorridor = ai.radius + 0.45 + 0.62;
  const primaryThreat =
    threats.find((t) => Math.abs(t.proj.x - ai.x) < dodgeCorridor) ?? null;

  let moveX = 0;
  let useJumpE = false;

  if (primaryThreat) {
    const { proj, timeToArrival } = primaryThreat;
    const lateralGap = Math.abs(proj.x - ai.x);
    const hitDangerWidth = ai.radius + proj.radius + 0.16;

    // Reactive Cat Jump (E): leap over very close / unavoidable shots or multi-ball traps
    const multiBallPinch =
      threats.length >= 2 &&
      Math.abs(threats[0].proj.x - threats[1].proj.x) > 0.65 &&
      timeToArrival < 0.36;

    if (
      ai.skills.e.cooldown <= 0 &&
      ai.jumpTimer <= 0 &&
      ((timeToArrival > 0 && timeToArrival < 0.24 && lateralGap < hitDangerWidth) ||
        multiBallPinch)
    ) {
      useJumpE = true;
    }

    // Steer away toward the side with more court room when pinched, or away from ball center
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
    // Smooth natural strafing toward opponent's X with gentle organic imperfection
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

  // 2. Offense (Q Paw Toss + occasional W Quick Paw ~0.2s combo follow-up)
  const opponentAirborne = opponent.jumpTimer > 0.2;
  const alignedForShot = Math.abs(ai.x - opponent.x) < 1.25;
  const pressureTick = state.tick % 64 === 0;

  const useThrowQ =
    !opponentAirborne &&
    ai.skills.q.cooldown <= 0 &&
    ai.throwLockout <= 0 &&
    state.tick > 24 &&
    (alignedForShot || pressureTick);

  // Chain W ~0.18s–0.28s after Q on ~2/3 of combos for rapid 1-2 double yarn bursts
  const qTimeSinceCast = ai.skills.q.maxCooldown - ai.skills.q.cooldown;
  const comboWindow = qTimeSinceCast >= 0.17 && qTimeSinceCast <= 0.29;
  const wantsCombo = (state.tick >> 4) % 3 !== 0;
  const useSkillW =
    !useThrowQ &&
    !opponentAirborne &&
    ai.skills.w.cooldown <= 0 &&
    ai.throwLockout <= 0 &&
    comboWindow &&
    wantsCombo &&
    Math.abs(ai.x - opponent.x) < 1.75;

  // 3. Personality (R Taunt): cheeky rare emote right after landing a hit or leaping a shot
  const justLandedHit =
    opponent.hitFlashTimer > 0.17 && state.tick % 5 === 0;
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
): PlayerInput {
  return computeAiInput(state, botTeam, 1 / 60);
}
