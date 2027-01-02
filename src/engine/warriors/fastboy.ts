import {
  FIGHTER_MOVE_SPEED,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_SPEED,
} from '../constants';
import {
  FASTBOY_DASH_BALL_COOLDOWN_SEC,
  FASTBOY_SOS_COOLDOWN_SEC,
  SOS_CHANNEL_MAX_SEC,
  SOS_CHANNEL_SPEED_MULT,
  SOS_CRAMP_SEC,
  SOS_CRAMP_SLOW_MULT,
  SOS_MIN_CHANNEL_SEC,
  SOS_MOVE_MULT,
  SOS_Q_DAMAGE,
  SOS_Q_INTERVAL_SEC,
  SOS_Q_SPEED,
  QUICK_STEP_COOLDOWN_SEC,
  QUICK_STEP_SOS_COOLDOWN_SEC,
  QUICK_STEP_DODGE_DIST,
  QUICK_STEP_SHOCKWAVE_RADIUS,
  QUICK_STEP_SHOT_NAME,
  VOLT_BALL_DAMAGE,
  VOLT_BALL_SOS_DAMAGE,
  VOLT_BALL_SPEED,
} from './constants/fastboy_skills';
import type { ArmedSkillHooks, FighterId, FighterState, Projectile, WarriorDefinition } from '../types';
import type { GameSimulation } from '../simulation';

/**
 * Q: Dash Ball. During Speed of Sound: double speed, SOS_Q_INTERVAL_SEC recast, SOS_Q_DAMAGE each (Ink
 * still adds on top), and each one is aimed at the opponent's spot at the throw (like a Winion eyeball,
 * but it stays visible)
 */
function fireDashBall(fighter: FighterState, sim: GameSimulation): void {
  if (!sim.isSubSkillEnabled(fighter.id, 'fastboy_dash_ball_proj')) return;
  const supersonic = fighter.speedOfSoundTimer > 0;
  sim.spawnProjectile(fighter, {
    visualType: 'fastboy_bolt',
    speed: supersonic ? SOS_Q_SPEED : STANDARD_ATTACK_SPEED,
    aimX: supersonic ? sim.getOpponent(fighter).x : undefined,
    damage: supersonic ? SOS_Q_DAMAGE : STANDARD_ATTACK_DAMAGE,
  });
}

/**
 * W: Quick Step - arm it, like a Flick / Solar Wind. It waits on him with no time limit (W holds its
 * cooldown) while he keeps moving, throwing Dash Balls and casting or charging Speed of Sound: no
 * lockout of any kind. The sim sets it off the instant a dodgeable enemy attack reaches him
 * (GameSimulation.updateQuickStep's look-ahead for balls, and every dodgeable hit's contact check):
 * he blinks QUICK_STEP_DODGE_DIST sideways (a coin flip on the sim's RNG, the other way at a side
 * wall), the attack misses him, and he fires a free Volt Ball (fireVoltBall) angled at the enemy as a
 * lightning shockwave rolls out from where he landed, zapping the enemy skeletons it reaches
 * (GameSimulation.updateQuickStepWaves). The cooldown starts then, so this always returns false.
 * Classic arms it on a fresh W press (secondary.instant); Standard arms it whenever it is ready.
 * Retired Ws (Homing Ball, Fartboy, Vibrate) are archived in src/engine/skillBank.ts.
 */
function armQuickStep(fighter: FighterState, sim: GameSimulation): boolean {
  if (fighter.quickStepArmed || fighter.sosCrampTimer > 0) return false;
  fighter.quickStepArmed = true;
  sim.emitSkillActivated(fighter.id, 'quick_step', fighter.x, fighter.z);
  // Cooldown starts when it goes off, not now
  return false;
}

/** Quick Step's arm toggle hooks: armed = waiting for its first attack */
const QUICK_STEP_ARMED: ArmedSkillHooks = {
  isArmed: (fighter) => fighter.quickStepArmed,
  disarm: (fighter) => {
    fighter.quickStepArmed = false;
  },
};

/**
 * Quick Step's counter: a free Volt Ball (a yellow lightning-charged Dash Ball) from where he lands,
 * angled at the enemy's spot at the throw (a straight line, like a Speed of Sound Dash Ball, so it
 * answers from his new lane instead of flying past them). It costs no Q cooldown and leaves his
 * throwing hand alone.
 */
export function fireVoltBall(
  fighter: FighterState,
  sim: GameSimulation,
  damage: number = fighter.speedOfSoundTimer > 0 ? VOLT_BALL_SOS_DAMAGE : VOLT_BALL_DAMAGE,
): Projectile {
  return sim.spawnProjectile(fighter, {
    visualType: 'fastboy_volt',
    skillSlot: 'w',
    speed: VOLT_BALL_SPEED,
    damage,
    aimX: sim.getOpponent(fighter).x,
    offsetX: 0,
    swapHand: false,
  });
}

/** True when `fighterId` has already Quick Stepped away from `p` */
export function hasQuickSteppedShot(
  p: Readonly<Pick<Projectile, 'quickStepped' | 'quickSteppedBy' | 'quickSteppedBy2'>>,
  fighterId: FighterId,
): boolean {
  if (p.quickStepped !== true) return false;
  if (p.quickSteppedBy === undefined) return true;
  return p.quickSteppedBy === fighterId || p.quickSteppedBy2 === fighterId;
}

/** An enemy shot Quick Step steps out of: every flying, blockable shot (never unblockables or planted swords) */
export function quickStepDodgesShot(
  p: Readonly<Pick<Projectile, 'unblockableByShield' | 'isStuckSword' | 'stuckWallId'>>,
): boolean {
  return p.unblockableByShield !== true && p.isStuckSword !== true && p.stuckWallId === undefined;
}

/**
 * The enemy shots Quick Step would step out of that reach `owner`'s body within `lookaheadSec` on
 * their straight paths, sampled every simulation step with the sim's own body test (a box for a
 * wide Hellfire column, a circle for everything else). One he already stepped out of is not counted
 * again (in a 2v2 one his teammate stepped out of still is). Deterministic.
 */
export function quickStepThreats(
  owner: Readonly<Pick<FighterState, 'id' | 'team' | 'x' | 'z' | 'radius'>>,
  projectiles: readonly Projectile[],
  lookaheadSec: number,
): Projectile[] {
  const threats: Projectile[] = [];
  for (const p of projectiles) {
    if (p.ownerTeam === owner.team || !quickStepDodgesShot(p)) continue;
    if (hasQuickSteppedShot(p, owner.id)) continue;
    const hitRadius = p.radius + owner.radius;
    for (let i = 0; i * SIMULATION_STEP_SEC <= lookaheadSec + 1e-9; i++) {
      const t = i * SIMULATION_STEP_SEC;
      const dx = p.x + p.vx * t - owner.x;
      const dz = p.z + p.vz * t - owner.z;
      const touches =
        p.halfWidth !== undefined
          ? Math.abs(dx) <= p.halfWidth + owner.radius && Math.abs(dz) <= hitRadius
          : dx * dx + dz * dz <= hitRadius * hitRadius;
      if (touches) {
        threats.push(p);
        break;
      }
    }
  }
  return threats;
}

export const FASTBOY_WARRIOR: WarriorDefinition = {
  id: 'fastboy',
  name: 'Fastboy',
  maxHp: 100,
  baseMoveSpeed: FIGHTER_MOVE_SPEED,
  attackInterval: FASTBOY_DASH_BALL_COOLDOWN_SEC,
  projectileVisual: 'fastboy_bolt',
  /** Quick Step's Volt Ball */
  extraProjectileVisuals: ['fastboy_volt'],
  taunts: ['Fast!', 'Gotta zoom!', 'Catch me!', 'Too slow~'],
  innate: {
    name: 'Dash Ball & Quick Step',
    description: `Auto-throws a Dash Ball every ${FASTBOY_DASH_BALL_COOLDOWN_SEC}s. Quick Step arms whenever it is ready; the first enemy attack to reach him makes him blink ${QUICK_STEP_DODGE_DIST} units sideways out of its way and fire a free ${QUICK_STEP_SHOT_NAME}, landing in a lightning shockwave that zaps nearby enemy Skeletons.`,
  },
  primary: {
    name: 'Dash Ball',
    attackType: 'projectile',
    shortLabel: 'Dash',
    description: `Throws a speed ball (${STANDARD_ATTACK_DAMAGE} dmg). ${FASTBOY_DASH_BALL_COOLDOWN_SEC}s cooldown. During Speed of Sound: ${SOS_Q_INTERVAL_SEC}s cooldown, ${Number((SOS_Q_SPEED / STANDARD_ATTACK_SPEED).toFixed(1))}x speed, ${SOS_Q_DAMAGE} dmg each, and each one is aimed at where the enemy stands.`,
  },
  onPrimary: fireDashBall,
  secondary: {
    name: 'Quick Step',
    attackType: 'defense',
    shortLabel: 'STEP',
    icon: '🌩️',
    description: `Arm it: lightning crackles around you while it waits for an incoming attack (no time limit), and you keep moving, throwing and casting, even charging Speed of Sound without cancelling it. The instant a dodgeable enemy attack reaches you (a ball, a Hellfire column, a Tentacle Slap, a Sunray, a Skeleton, a landing Tangled Yarn), you blink ${QUICK_STEP_DODGE_DIST} units left or right (at random; away from a side wall) and it misses you completely: no damage, knockback, slow or stun (unless you land in Hellfire). Every Skeleton on you (latched on, waiting for a slot, or about to grab you) is sent to heaven, leaving no Skull Marker. Where you land, a lightning shockwave rolls out ${QUICK_STEP_SHOCKWAVE_RADIUS} units and zaps every enemy Skeleton it reaches to heaven too, even one on your teammate (it touches nothing else). You land firing a free ${QUICK_STEP_SHOT_NAME}, a lightning-charged Dash Ball (${VOLT_BALL_DAMAGE} dmg; ${VOLT_BALL_SOS_DAMAGE} dmg during Speed of Sound), angled straight at the enemy. Grounded/planted abilities (Mud Puddles, grounded Tangled Yarn Patches, planted Sacred Swords) and unblockable attacks (God's Hand) do not set it off and still hit, unless they land at the very instant you blink. ${QUICK_STEP_COOLDOWN_SEC}s cooldown from the blink (${QUICK_STEP_SOS_COOLDOWN_SEC}s during Speed of Sound; locked during cramp while cooldown keeps ticking).`,
    maxCooldown: QUICK_STEP_COOLDOWN_SEC,
    // The sim starts the cooldown when it goes off (never on arming)
    cooldownOnEnd: true,
    // No throw lockout or queue: arming it never staggers his throws (Classic)
    instant: true,
    // Armable while he holds a Speed of Sound charge, which carries on untouched
    castWhileChanneling: true,
    armed: QUICK_STEP_ARMED,
    onUse: armQuickStep,
  },
  ultimate: {
    name: 'Speed of Sound',
    attackType: 'mobility',
    extraTags: ['channeling'],
    shortLabel: 'SONIC',
    icon: '⚡',
    description: `HOLD to charge for at least ${SOS_MIN_CHANNEL_SEC}s (up to ${SOS_CHANNEL_MAX_SEC}s, when it fires by itself): you move at ${Math.round(SOS_CHANNEL_SPEED_MULT * 100)}% speed and cannot cast (except arming/using Quick Step without cancelling the charge). Release to go supersonic for as many seconds as you held: ${SOS_MOVE_MULT}x speed, ${SOS_Q_INTERVAL_SEC}s Q cooldown, ${Number((SOS_Q_SPEED / STANDARD_ATTACK_SPEED).toFixed(1))}x-speed ${SOS_Q_DAMAGE}-damage balls aimed at the enemy, and ${QUICK_STEP_SOS_COOLDOWN_SEC}s Quick Step cooldown (remaining CD clamps to ${QUICK_STEP_SOS_COOLDOWN_SEC}s on entry; ${QUICK_STEP_SHOT_NAME} deals ${VOLT_BALL_SOS_DAMAGE} dmg). In 2v2, your living teammate gains a reactive-only ${QUICK_STEP_SOS_COOLDOWN_SEC}s Quick Step while supersonic that also fires a ${VOLT_BALL_SOS_DAMAGE}-dmg ${QUICK_STEP_SHOT_NAME} (no shockwave or cramp). Let go before ${SOS_MIN_CHANNEL_SEC}s and nothing happens (no cooldown). When it runs out your legs cramp: ${Math.round((1 - SOS_CRAMP_SLOW_MULT) * 100)}% slower and Quick Step locked for ${SOS_CRAMP_SEC}s (cooldown keeps ticking). The ${FASTBOY_SOS_COOLDOWN_SEC}s cooldown starts when the supersonic run ends; a charge that fizzles or gets interrupted costs no cooldown.`,
    maxCooldown: FASTBOY_SOS_COOLDOWN_SEC,
    cooldownOnEnd: true,
    kind: 'channel',
  },
  onAutoAttackCycle: fireDashBall,
  // Held E is run by the sim (channel), so there is nothing to fire on a press
  onUseUltimate: () => false,
};
