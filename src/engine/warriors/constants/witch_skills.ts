import type { FighterState, Winion } from '../../types';
import { PLAYER_MAX_X, PLAYER_MIN_X } from '../../constants';

/** Q Hex Bolt */
export const WITCH_HEX_COOLDOWN_SEC = 1.0;
export const WITCH_HEX_DAMAGE = 15;
export const WITCH_HEX_SPEED = 14;
export const WITCH_HEX_RADIUS = 0.45;

/** W Summon Winion */
export const WITCH_WINION_COOLDOWN_SEC = 3.0;
/** Winion: a 1 HP immobile turret summoned this far in front of Witch */
export const WINION_HP = 1;
export const WINION_RADIUS = 0.46;
export const WINION_FORWARD_OFFSET = 1.15;
/** A Winion that is never killed expires after this long */
export const WINION_LIFESPAN_SEC = 6.0;
/**
 * Winions are never replaced: each lives out its lifespan, so W can be spammed. Pre-allocated
 * slots per team (far more than can be alive at once); at the cap a summon is simply declined.
 */
export const WINION_MAX_PER_TEAM = 16;
/** When a Winion's eyeball hits an enemy warrior, Witch regains this much HP (currently 0 / disabled) */
export const WINION_EYEBALL_HEAL = 0;
/** Winion eyeball: the cooldown at its normal tick speed. */
export const WINION_EYEBALL_COOLDOWN_SEC = 3.0;
export const WINION_EYEBALL_DAMAGE = 3;
/** Slow on purpose: you watch it come out, lose it, then it pops back in right before it lands */
export const WINION_EYEBALL_SPEED = 4.0;
export const WINION_EYEBALL_RADIUS = 0.15;
/**
 * Stealth timeline (straight down the lane, ~10.3 units from the Winion to the enemy
 * baseline at 3 u/s): visible for its first 1.0s, then invisible, then it pops back into
 * view once it is within REVEAL_DIST of the target's line (~1.0s before impact).
 */
export const WINION_EYEBALL_STEALTH_SEC = 1.0;
export const WINION_EYEBALL_REVEAL_DIST = 3.0;

/** E Cursed Ritual Circle */
export const WITCH_RITUAL_COOLDOWN_SEC = 7.0;
export const WITCH_RITUAL_DURATION_SEC = 4.0;
export const WITCH_RITUAL_CIRCLE_WIDTH_FRAC = 0.4;
/** 50% CDR while Ritual is active (cooldownMultiplier = 0.5 -> 2.0x cooldown tick speed) */
export const WITCH_RITUAL_COOLDOWN_MULT = 0.5;
export const WITCH_RITUAL_CD_SPEED_MULT = 1 / WITCH_RITUAL_COOLDOWN_MULT;
/** The first ritual tick: the drain comes this soon after stepping into the circle, every time (the cast counts as one) */
export const WITCH_RITUAL_FIRST_TICK_SEC = 0.25;
/** ...and then this often while inside */
export const WITCH_RITUAL_DRAIN_SEC = 1;
export const WITCH_RITUAL_DRAIN_HP = 1;

/**
 * The drain clock (seconds counted toward the next drain, which comes at WITCH_RITUAL_DRAIN_SEC) as someone steps
 * into the circle: the first ritual tick away. One that was already closer when they stepped out stays closer, so
 * hopping over the edge never puts a drain off.
 */
export function witchRitualEntryClock(clock = 0): number {
  return Math.max(clock, WITCH_RITUAL_DRAIN_SEC - WITCH_RITUAL_FIRST_TICK_SEC);
}

/** The Cursed Ritual Circle's radius: a share of the standard 1v1 lane, the same size on every court (2v2, Deathmatch) */
export function witchRitualRadius(): number {
  return ((PLAYER_MAX_X - PLAYER_MIN_X) * WITCH_RITUAL_CIRCLE_WIDTH_FRAC) / 2;
}

/** Whether a ground position lies inside Witch's active Cursed Ritual Circle. */
export function witchRitualContains(x: number, z: number, centerX: number, centerZ: number): boolean {
  const radius = witchRitualRadius();
  return Math.hypot(x - centerX, z - centerZ) <= radius + 1e-6;
}

/** A Witch inside her circle speeds up every allied Mr. Eyeball. Outside, only guards
 * standing in the circle keep the bonus. Overlapping circles never stack. */
export function winionRitualSpeed(fighters: readonly FighterState[], guard: Readonly<Winion>): number {
  for (const witch of fighters) {
    if (!witch.witchRitualActive || witch.hp <= 0 || witch.team !== guard.ownerTeam) continue;
    const { witchRitualX: x, witchRitualZ: z } = witch;
    if (witchRitualContains(witch.x, witch.z, x, z) || witchRitualContains(guard.x, guard.z, x, z)) {
      return WITCH_RITUAL_CD_SPEED_MULT;
    }
  }
  return 1;
}
