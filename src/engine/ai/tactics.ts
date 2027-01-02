/**
 * Tactical reads shared by the scripted AI (the teacher, src/engine/ai.ts) and the trained
 * network's observation (observation.ts), so both see the game the same way: which shots are
 * the big ones, how soon the opponent's big hit can come, whether the opponent is pinned,
 * and where to dodge to.
 */
import {
  ARENA_HALF_WIDTH,
  CLASSIC_THROW_LOCKOUT,
  DOUBLE_SHOT_DELAY_SEC,
  FIGHTER_RADIUS,
  roundHalfUp,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_DAMAGE,
  STANDARD_ATTACK_SPEED,
  ULT_WINION_ABSORB,
  ULT_WINION_SHRINK_MULT,
} from '../constants';
import { COURT_1V1, aiCourtOf, type CourtGeometry } from '../court';
import { DEATHMATCH_OVERTIME_DURATION_SEC } from '../deathmatch';
import { currentMoveSpeed } from '../movement';
import { ritualCooldownGainPerSec } from '../teamBuffs';
import { godsHandImpactAge, godsHandImpactIn, godsHandStrike } from '../skills/godsHandTiming';
import { FLICK_ARMED_SKILL_ID } from '../skills/pass1Skills';
import type {
  AiDifficulty,
  BoneWall,
  FighterHookSummary,
  FighterHud,
  FighterLoadout,
  FighterState,
  GameState,
  Projectile,
  Skeleton,
  SkillEntitySnapshot,
  SunOrbOrigin,
  Team,
  Winion,
} from '../types';
import {
  BOAR_MUD_PUDDLE_RADIUS,
  BOAR_RAGE_DASH_SPEED,
  BOAR_RAGE_HOLD_Z,
  BOAR_RAGE_SIZE_MULT,
  BOAR_MUD_COOLDOWN_SEC,
  BOAR_RAGE_MUD_DAMAGE_BONUS,
} from '../warriors/constants/boar_skills';
import {
  SOLAR_WIND_BURN_SIZE,
  SOLAR_WIND_COOLDOWN_SEC,
  SOLAR_WIND_DURATION_SEC,
  SOLAR_WIND_MAX_TURN_DEG,
  SOLAR_WIND_RADIUS,
  SOLAR_WIND_SHRINK_MULT,
  SOLAR_WIND_SHRINK_SEC,
  SOLAR_WIND_SPEED_MULT,
  SOLAR_WIND_TURN_DEG_PER_SEC,
  SUN_BURNT_SHRAPNEL_DAMAGE,
  SUN_BURNT_SHRAPNEL_RADIUS,
  SUN_BURNT_SHRAPNEL_RANGE,
  SUN_BURNT_SHRAPNEL_SPEED,
  SUN_COUNTER_ORB_CURVE_DURATION_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_COUNTER_ORB_MAX_CURVE_RAD,
  SUN_COUNTER_ORB_RADIUS,
  SUN_COUNTER_ORB_SPEED_MULT,
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_HALF_WIDTH,
  SUNRAY_STEER_SPEED,
  SUNRAY_TICK_SEC,
} from '../warriors/constants/sun_skills';
import {
  computeSunCounterOrbCurve,
  predictCurveballArrivalSec,
  predictCurveballFlight,
  sunCounterOrbDamage,
  sunCounterOrbRadius,
  sunFusionIndex,
  sunOrbShatters,
  sunReleaseShoulderOffsetX,
  sunReleaseShoulderSpot,
  sunShrapnelCount,
  sunShrapnelDamage,
  sunShrapnelSpreadDeg,
  sunShrapnelVisual,
} from '../warriors/sun';
import {
  CAT_YARN_PATCH_DEPTH,
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_TICK_SEC,
  CAT_HAIRBALL_COOLDOWN_SEC,
  CAT_YARNBALL_COOLDOWN_SEC,
} from '../warriors/constants/cat_skills';
import {
  SOS_CHANNEL_SPEED_MULT,
  SOS_Q_DAMAGE,
  SOS_Q_INTERVAL_SEC,
  SOS_Q_SPEED,
  FASTBOY_DASH_BALL_COOLDOWN_SEC,
} from '../warriors/constants/fastboy_skills';
import {
  DEMZO_DIGEST_SEC,
  DEMZO_GRAB_SEC,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  HELLFIRE_LINGER_BURN_SEC,
  SIPHON_HEAL,
  SIPHON_MAX_STACKS,
  SIPHON_RANGE,
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_GUARD_SHRINK_MULT,
  HELLFIRE_TICK_SEC,
  HELLFIRE_WALL_TICK_SEC,
  SIPHON_COOLDOWN_SEC,
  HELLFIRE_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_DAMAGE,
  HELLFIRE_LINGER_TICK_SEC,
} from '../warriors/constants/demzo_skills';
import {
  canSiphonRegularMeal,
  demzoHellfireDimensions,
  findSiphonMeal,
  findSunrayGulpTarget,
  hellfireCenterX,
  isHellfireProjectile,
  siphonRangeFor,
  siphonYarnCat,
} from '../warriors/demzo';
import {
  GK_DEFLECT_SPEED_MULT,
  GK_PARRY_BASE_DEG,
  GK_PARRY_EDGE_DEG,
  GK_PARRY_OFFSET_DEG,
  GK_PARRY_SEC,
  GK_SWORD_RADIUS,
  GK_SWORD_SPEED,
  GK_SWORD_TICK_DAMAGE,
  GK_SWORD_TICK_SEC,
  GODS_HAND_DAMAGE,
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_RADIUS,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_STUN_ENABLED,
  GODS_HAND_STUN_SEC,
} from '../warriors/constants/gods_knight_skills';
import {
  INK_BURST_COUNT,
  INK_BURST_DELAY_SEC,
  INK_GLOB_SPEED,
  TENTACLE_BLOCKED_STUN_ENABLED,
  TENTACLE_SLAP_DAMAGE,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_LENGTH,
  TENTACLE_SWEEP_SEC,
  TENTACLE_WHIP_APEX_SEC,
  TENTACLE_WINION_ABSORB,
} from '../warriors/constants/hentopius_skills';
import {
  WINION_EYEBALL_COOLDOWN_SEC,
  WINION_LIFESPAN_SEC,
  winionRitualSpeed,
  WITCH_RITUAL_COOLDOWN_MULT,
  WITCH_RITUAL_DRAIN_HP,
  WITCH_RITUAL_DRAIN_SEC,
  witchRitualContains,
  witchRitualRadius,
  WITCH_HEX_COOLDOWN_SEC,
  WITCH_HEX_DAMAGE,
  WITCH_HEX_SPEED,
} from '../warriors/constants/witch_skills';
import { boneWallHitPower, getAbilityId, inkAmplified, isDamageReductionImmune } from '../combatHooks';
import {
  BONE_WALL_BREAK_SPAWN_SKELETONS,
  SKELLY_BALL_SPEED,
  BONE_WALL_EXPIRE_SPAWN_SKELETONS,
  REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC,
  REQUIEM_REVIVE_INTERVAL_SEC,
  REQUIEM_SKELETON_SPEED_MULT,
  REQUIEM_SPEED_MULT,
  SKELETON_DAMAGE,
  SKELETON_ENGAGE_RANGE,
  SKELETON_LATCH_BREAK_DIST,
  SKELETON_LOCK_AHEAD_Z,
  SKELETON_MAX_CHARGE_DEG,
  SKELETON_MAX_HITS,
  SKELETON_RADIUS,
  SKELETON_SPEED,
  SKELETON_SWING_SEC,
  SKELETON_TURN_RAD_PER_SEC,
  SKELLY_NON_BACKWALL_BOUNCE_MAX,
  SKELLY_NON_BACKWALL_BOUNCE_MIN,
  SKULL_MAX_PER_TEAM,
} from '../warriors/constants/skelly_belly_skills';
import { isBoarRaging, rageArmorOf, standZOf } from '../warriors/boar';
import { getWarriorDefinition, getWarriorLoadout } from '../warriors/registry';
import { isHunterSkeleton, requiemInEffect } from '../warriors/skellyBelly';
import { STANDARD_LEAP_DURATION_SEC } from '../warriors/standardKit';
import {
  tentacleExtendTime,
  tentacleSweepProgress,
  tentacleSweepTipX,
  tentacleWhipEndZ,
  tentacleWhipStartZ,
} from '../warriors/tentacle';
import { fighterSunrayBeam, sunrayHitsBody, sunrayLaneBeam, sunrayTickDamage } from '../warriors/sunray';
import { gulpsSunrayOf, ownerSlotOf, skeletonWindSun } from '../teams';

// =====================================================================================
// Loadout & SkillEntity Sensing Helpers (Tag + Position Driven)
// =====================================================================================

/** Canonical `{ Q, W, E }` skillId loadout for a fighter (reads `fighter.loadout` or registry definition). */
/** The match's fighters by slot: both of a 1v1, all four of a 2v2 (whose AI view shows only two of them) */
export function matchFighters(state: Readonly<GameState>): readonly FighterState[] {
  return state.match ?? state.fighters;
}

/** `team`'s enemies: the one it faces in a 1v1, both in a 2v2 (whoever this AI is on) */
export function enemiesInMatch(state: Readonly<GameState>, team: Team): readonly FighterState[] {
  return state.match ? state.match.filter((f) => f.team !== team) : [state.fighters[team === 0 ? 1 : 0]];
}

/**
 * Whoever may be holding the end of `sun`'s beam (fighterSunrayBeam's anchor): the other fighter of a 1v1;
 * in a 2v2 the Demzo gulping that very beam, be it our teammate or the enemy we are not on
 */
export function beamGulper(state: Readonly<GameState>, sun: Readonly<FighterState>): FighterState | undefined {
  if (!state.match) return state.fighters[sun.team === 0 ? 1 : 0];
  return state.match.find((f) => f.team !== sun.team && gulpsSunrayOf(f, sun));
}

/** The enemy Sun whose beam `me`'s Soul Siphon would grab within `range` (2v2: either one's, the first in slot order, as in the sim) */
export function gulpableSun(state: Readonly<GameState>, me: Readonly<FighterState>, range: number): FighterState | null {
  const court = aiCourtOf(state);
  for (const sun of enemiesInMatch(state, me.team)) {
    if (findSunrayGulpTarget(me, sun, range, court.halfWidth, court) !== null) return sun;
  }
  return null;
}

/** Seconds of play left: a Deathmatch goes on into its overtime when the clock runs out */
export function playTimeLeft(state: Readonly<GameState>): number {
  const overtimeToCome = state.isDeathmatch === true && state.deathmatchActive !== true;
  return state.timeRemaining + (overtimeToCome ? DEATHMATCH_OVERTIME_DURATION_SEC : 0);
}

/** How the match stands on the clock: when the time runs out, HP decides it (clockRead) */
export interface ClockRead {
  /** Seconds of play left (playTimeLeft) */
  readonly left: number;
  /** HP our side is ahead by (below 0: behind); a 2v2 adds up each team, as the referee does */
  readonly lead: number;
  /**
   * Time is running out on a match we are not winning: the last push. Nothing is saved for later any more, and a
   * risk beats waiting. The further behind, the sooner it starts
   */
  readonly lastPush: boolean;
  /**
   * Dire late-clock deficit ("panic mode"): trailing on HP as time runs out (or final-buzzer deadlock), where holding
   * back ultimates in a counter-standoff guarantees a time-up loss, so the losing warrior must cast to turn the tide
   */
  readonly panic: boolean;
}

/**
 * Whoever is ahead can afford to wait: if nothing more happens, they win. Whoever isn't has to make it happen, at
 * the latest with this long to go...
 */
const LAST_PUSH_SEC = 12;
/** ...and this much sooner for every HP they are behind (two of them catch up twice as fast) */
const LAST_PUSH_SEC_PER_HP = 0.4;
/** Panic mode clock window for a trailing warrior: breaks mutual ult standoffs before time runs out */
const PANIC_BASE_SEC = 7.5;
const PANIC_SEC_PER_HP = 0.35;
const PANIC_MAX_BONUS_SEC = 11.5;
const PANIC_TIE_BUZZER_SEC = 2.2;

export function clockRead(state: Readonly<GameState>, team: Team): ClockRead {
  const fighters = matchFighters(state);
  const perSide = Math.max(1, fighters.length / 2);
  let lead = 0;
  let ownHp = 0;
  for (const f of fighters) {
    const hp = Math.max(0, f.hp);
    lead += (f.team === team ? 1 : -1) * hp;
    if (f.team === team) ownHp += hp;
  }
  const left = playTimeLeft(state);
  const sooner = (-lead * LAST_PUSH_SEC_PER_HP) / perSide;
  const panicBonus = Math.min(PANIC_MAX_BONUS_SEC, (Math.max(0, -lead) * PANIC_SEC_PER_HP) / perSide);
  const direDefeat = lead <= -25 * perSide && ownHp <= 25 * perSide && left < 22;
  const panic =
    (lead < 0 && (left < PANIC_BASE_SEC + panicBonus || direDefeat)) ||
    (lead === 0 && left < PANIC_TIE_BUZZER_SEC);
  return { left, lead, lastPush: lead <= 0 && left < LAST_PUSH_SEC + sooner, panic };
}

export function loadoutOf(fighter: Readonly<FighterState>): FighterLoadout {
  if (fighter.loadout) return fighter.loadout;
  const w = getWarriorLoadout(fighter.warriorId);
  return { Q: w.Q.skillId, W: w.W ? w.W.skillId : null, E: w.E.skillId };
}

/** True when `team` currently holds a `sourceEntityId`-scoped `castLock`. */
export function hasFighterCastLock(state: Readonly<GameState>, team: Team): boolean {
  return Boolean(state.fighterHooks?.[team]?.castLock);
}

/** Remaining duration (s) on `team`'s `sourceEntityId`-scoped `castLock` (0 when unlocked). */
export function fighterCastLockRemaining(state: Readonly<GameState>, team: Team): number {
  const hooks = state.fighterHooks?.[team];
  return hooks?.castLock ? Math.max(0, hooks.castLockRemaining) : 0;
}

/** `team`'s God's Hand while its fist is still coming down (one at a time: the next waits for it to land). */
function comingGodsHand(state: Readonly<GameState>, team: Team): SkillEntitySnapshot | null {
  for (const e of state.skillEntities ?? []) {
    if (e.ownerId === team && e.skillId === 'gods_hand' && e.state !== 'fading' && e.state !== 'expired') return e;
  }
  return null;
}

/** True while `team` has a `gods_hand` on its way down (its cooldown has been running since the cast). */
export function hasPendingGodsHand(state: Readonly<GameState>, team: Team): boolean {
  return comingGodsHand(state, team) !== null;
}

/** Seconds until `team`'s `gods_hand` on its way down lands (0 when none is). */
export function pendingGodsHandRemaining(state: Readonly<GameState>, team: Team): number {
  const hand = comingGodsHand(state, team);
  return hand !== null ? godsHandImpactIn(hand.elapsed, hand.data) : 0;
}

export interface BlockerEntityRead {
  readonly entity: SkillEntitySnapshot;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly parryTimer: number;
}

/** Inspects `state.skillEntities` for an active `'blocker'` SkillEntity owned by `ownerTeam`. */
export function findActiveBlockerEntity(
  state: Readonly<GameState>,
  ownerTeam: Team,
): BlockerEntityRead | null {
  const entities = state.skillEntities;
  if (!entities) return null;
  for (const e of entities) {
    if (e.ownerId !== ownerTeam || e.state !== 'active' || !e.tags.includes('blocker')) continue;
    const radius =
      e.hitbox.kind === 'circle'
        ? e.hitbox.radius
        : e.hitbox.kind === 'rect'
          ? e.hitbox.halfWidth
          : state.fighters[ownerTeam].radius;
    return {
      entity: e,
      x: e.position.x,
      z: e.position.z,
      radius,
      parryTimer: Math.max(0, Number(e.data.parryTimer ?? 0)),
    };
  }
  return null;
}

/**
 * Whether our blocker (Sacred Aegis) can be left to take a hit landing in `sec`: its parry window is
 * already over (it soaks the hit) or still open by then (it parries it). In between, the parry would run
 * out just before the hit. False without a blocker.
 */
export function blockerHoldsFor(blocker: Readonly<BlockerEntityRead> | null, sec: number): boolean {
  return blocker !== null && (blocker.parryTimer <= 0 || blocker.parryTimer > sec + 0.05);
}

/** Lead time (s) before an active Aegis expires when God's Knight starts stepping out of a lingering Sunray */
export const AEGIS_SUNRAY_EXIT_LEAD_SEC = 0.28;

/**
 * Whether our raised Divine Aegis covers an enemy Sunray: blocking Sunray opens the full GK_PARRY_SEC
 * window without consuming parryHits, so a waiting shield always covers it; a ticking shield covers it
 * until just before parryTimer expires (unless the beam ends first).
 */
export function blockerCoversSunray(blocker: Readonly<BlockerEntityRead> | null, sunrayLeft: number): boolean {
  if (blocker === null) return false;
  if (blocker.parryTimer <= 0) return true;
  return blocker.parryTimer >= sunrayLeft || blocker.parryTimer > AEGIS_SUNRAY_EXIT_LEAD_SEC;
}

/**
 * Whether Sun should hold Sunray against an enemy's raised Divine Aegis (which blocks Sunray for its
 * entire GK_PARRY_SEC window without consuming parryHits): wait out a ticking shield, or let Q / orbs
 * trigger a waiting shield first unless trailing in the final seconds.
 */
export function sunShouldHoldRayForAegis(
  aegisUp: boolean,
  parryTimer: number,
  panic: boolean,
  clockLeft: number,
): boolean {
  if (!aegisUp) return false;
  if (parryTimer > 0) return clockLeft > parryTimer + 0.2;
  return !(panic && clockLeft <= SUNRAY_DURATION_SEC + 0.3);
}

/**
 * Whether an active Sunray is effectively shielded from dealing damage by an enemy Divine Aegis
 * (so Sun can prioritize dodging incoming hits over keeping a blocked beam pinned).
 */
export function sunrayShieldedByAegis(aegisUp: boolean, parryTimer: number, sunrayLeft: number): boolean {
  if (!aegisUp) return false;
  const shieldLeft = parryTimer > 0 ? parryTimer : GK_PARRY_SEC;
  return shieldLeft > Math.min(SUNRAY_TICK_SEC, sunrayLeft);
}

export interface ReflectorEntityRead {
  readonly entity: SkillEntitySnapshot;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** Inspects `state.skillEntities` for an active `'reflector'` SkillEntity owned by `ownerTeam`. */
export function findActiveReflectorEntity(
  state: Readonly<GameState>,
  ownerTeam: Team,
): ReflectorEntityRead | null {
  const entities = state.skillEntities;
  if (!entities) return null;
  for (const e of entities) {
    if (e.ownerId !== ownerTeam || e.state !== 'active' || !e.tags.includes('reflector')) continue;
    const radius =
      e.hitbox.kind === 'circle'
        ? e.hitbox.radius
        : e.hitbox.kind === 'rect'
          ? e.hitbox.halfWidth
          : state.fighters[ownerTeam].radius;
    return { entity: e, x: e.position.x, z: e.position.z, radius };
  }
  return null;
}

export interface CancelerThreatRead {
  readonly entity: SkillEntitySnapshot;
  readonly x: number;
  readonly z: number;
  /** Seconds since it was cast (what keys a read of it once per cast, and how far into its tell it is noticed) */
  readonly age: number;
  /**
   * The age of an unhurried God's Hand landing at the same moment (godsHandImpactAge): `age` itself unless a
   * Skelly Belly teammate's Requiem hurries its fall, so GODS_HAND_TELEGRAPH_SEC less it is when it lands
   */
  readonly impactAge: number;
  readonly edge: -1 | 0 | 1;
  readonly halfExtentX: number;
  readonly resolved: boolean;
}

/**
 * Inspects `state.skillEntities` for a telegraphed `'canceler'` SkillEntity owned by `ownerTeam`.
 * When `includeResolved` is false (default), returns only threats that have not yet landed.
 */
export function findActiveCancelerThreat(
  state: Readonly<GameState>,
  ownerTeam: Team,
  includeResolved = false,
): CancelerThreatRead | null {
  const entities = state.skillEntities;
  if (!entities) return null;
  for (const e of entities) {
    if (e.ownerId !== ownerTeam || e.state === 'expired' || !e.tags.includes('canceler')) continue;
    const resolved = Boolean(e.data.resolved) || e.state === 'fading';
    if (resolved && !includeResolved) continue;
    const rawEdge = Number(e.data.edge ?? 0);
    const edge: -1 | 0 | 1 =
      rawEdge < 0
        ? -1
        : rawEdge > 0
          ? 1
          : e.hitbox.kind === 'rect'
            ? e.position.x < 0
              ? -1
              : 1
            : 0;
    const halfExtentX =
      e.hitbox.kind === 'circle'
        ? e.hitbox.radius
        : e.hitbox.kind === 'rect'
          ? e.hitbox.halfWidth
          : edge === 0
            ? GODS_HAND_RADIUS
            : GODS_HAND_PUNCH_HALF_WIDTH;
    return {
      entity: e,
      x: e.position.x,
      z: e.position.z,
      age: e.elapsed,
      impactAge: godsHandImpactAge(e.elapsed, e.data),
      edge,
      halfExtentX,
      resolved,
    };
  }
  return null;
}

/** A Tentacle Slap's sweep under way: which way its tip slides, and when it began (on the slap's own clock) */
export interface SlapSweepRead {
  readonly dir: number;
  readonly startAt: number;
}

export interface ExtendingSweepThreatRead {
  readonly entity: SkillEntitySnapshot;
  readonly laneX: number;
  readonly tipX: number;
  readonly elapsed: number;
  readonly duration: number;
  readonly thrustResolved: boolean;
  readonly sweepHit: boolean;
  readonly blockedAt: number;
  readonly sizeMult: number;
  readonly halfWidth: number;
  readonly winionsKilled: number;
  readonly wallPassedId: number;
  readonly activeThreat: boolean;
  /** Still winding out down its lane: the sweep is yet to come */
  readonly thrusting: boolean;
  /** Its sweep, while it is under way and reaches the line the other side stands on (one knocked back by a guard falls short) */
  readonly sweep: SlapSweepRead | null;
}

/**
 * Inspects `state.skillEntities` for an owned `'extending'` / `'sweep'` (or retracting whip)
 * SkillEntity by tag, lifecycle state, and hitbox geometry.
 */
export function findActiveExtendingSweepEntity(
  state: Readonly<GameState>,
  ownerTeam: Team,
): ExtendingSweepThreatRead | null {
  const entities = state.skillEntities;
  if (!entities) return null;
  for (const e of entities) {
    if (e.ownerId !== ownerTeam || e.state === 'expired') continue;
    const isWhipEntity =
      e.tags.includes('extending') ||
      e.tags.includes('sweep') ||
      e.state === 'extending' ||
      e.state === 'sweeping' ||
      (e.state === 'retracting' && e.skillId === 'tentacle_slap');
    if (!isWhipEntity) continue;
    const sizeMult = Number(e.data.sizeMult ?? 1);
    const laneX = Number(e.data.laneX ?? e.position.x);
    const tipX = Number(e.data.tipX ?? laneX);
    const blockedAt = Number(e.data.blockedAt ?? -1);
    const sweepHit = Boolean(e.data.sweepHit);
    const thrustResolved = Boolean(e.data.thrustResolved);
    const halfWidth =
      e.hitbox.kind === 'ray'
        ? e.hitbox.halfWidth
        : e.hitbox.kind === 'arc'
          ? e.hitbox.halfThickness
          : TENTACLE_SLAP_HALF_WIDTH * sizeMult;
    // (one sweep, one hit in a 1v1; in a 2v2 it lashes each enemy it crosses, so it goes on after the first)
    const activeThreat =
      (e.tags.includes('extending') || e.tags.includes('sweep')) && blockedAt < 0 && (!sweepHit || state.match !== undefined);
    let sweep: SlapSweepRead | null = null;
    if (activeThreat && e.state === 'sweeping') {
      const target = state.fighters[ownerTeam === 0 ? 1 : 0];
      const dirZ = e.facing.z >= 0 ? 1 : -1;
      const startZ = e.position.z;
      const endZ =
        startZ + (tentacleWhipEndZ(Number(e.data.targetZ ?? 0), dirZ) - startZ) * Number(e.data.maxReach ?? 1);
      const dir = Number(e.data.sweepDir ?? 0);
      if (dir !== 0 && (target.z - endZ) * dirZ <= target.radius + TENTACLE_SWEEP_HALF_WIDTH) {
        sweep = { dir, startAt: Number(e.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC) };
      }
    }
    return {
      entity: e,
      laneX,
      tipX,
      elapsed: e.elapsed,
      duration: e.duration,
      thrustResolved,
      sweepHit,
      blockedAt,
      sizeMult,
      halfWidth,
      winionsKilled: Number(e.data.winionsKilled ?? 0),
      wallPassedId: Number(e.data.wallPassedId ?? 0),
      activeThreat,
      thrusting: activeThreat && e.state !== 'sweeping' && e.elapsed < TENTACLE_WHIP_APEX_SEC,
      sweep,
    };
  }
  return null;
}

/** Remaining time before a fighter can use any cast ability again. */
export function abilityLockTime(fighter: Readonly<FighterState>): number {
  return Math.max(0, fighter.statuses.stunned);
}

/**
 * A big shot: ultimate-class (Hellfire, a raging boulder), or one that stuns. A leap is saved
 * for these (the teacher's saveLeap). (The Homing Ball counted too; it is retired, archived in skillBank.ts.)
 */
export function isBigShot(p: Readonly<Projectile>): boolean {
  return (
    p.isUltimate === true ||
    p.isSpecial === true ||
    p.rageMud === true ||
    // p.homingPhase !== undefined || (Homing Ball retired (archived in skillBank.ts))
    (p.stunOnHit ?? 0) > 0
  );
}

/** A Speed of Sound bolt: a Dash Ball thrown supersonic (twice a plain ball's speed) */
export function isSupersonicBolt(p: Readonly<Projectile>): boolean {
  return p.visualType === 'fastboy_bolt' && Math.hypot(p.vx, p.vz) > (STANDARD_ATTACK_SPEED + SOS_Q_SPEED) / 2;
}

/**
 * Seconds until `foe`'s big hit can come at us (0 = it is on its way or under way): its E
 * (Sunray, Speed of Sound, God's Hand, Tentacle Slap, Rage). A Cat Leap or the Witch's Cursed
 * Ritual Circle deals no damage, Hellfire's slow, deep columns are walked around (they outlast any
 * escape), and Fastboy's Quick Step only answers with a plain Volt Ball, so none of those count.
 * (His retired Homing Ball counted too; see src/engine/skillBank.ts.)
 */
export function bigHitIn(state: Readonly<GameState>, foe: Readonly<FighterState>): number {
  if (state.projectiles.some((p) => p.ownerTeam === foe.team && isBigShot(p) && p.isSpecial !== true)) return 0;
  const castReady = (cooldown: number) => Math.max(cooldown, abilityLockTime(foe));
  switch (loadoutOf(foe).E) {
    case 'sunray':
      return foe.sunrayTimer > 0 ? 0 : castReady(foe.ultCooldown);
    case 'speed_of_sound':
      // (With the retired Homing Ball his W counted as a big hit too: Math.min(foe.ultCooldown,
      // foe.wCooldown). Quick Step, his W now, is no big hit)
      return foe.sosChanneling || foe.speedOfSoundTimer > 0
        ? 0
        : Math.max(abilityLockTime(foe), foe.ultCooldown);
    case 'gods_hand':
      // (its cooldown runs from the cast: what is left of it once the fist has landed is the wait for the next)
      return hasFighterCastLock(state, foe.team) || findActiveCancelerThreat(state, foe.team) !== null
        ? 0
        : castReady(foe.ultCooldown);
    case 'tentacle_slap':
      return findActiveExtendingSweepEntity(state, foe.team) !== null ? 0 : castReady(foe.ultCooldown);
    case 'rage':
      return foe.boarRageTimer > 0 || foe.boarDashingMid || foe.boarDashingHome ? 0 : castReady(foe.ultCooldown);
    default:
      return Infinity;
  }
}

/**
 * `foe` can barely step aside right now - rooted in a beam or cast, gulping, or crawling at
 * under half speed (a channel's crawl, a slow, a cramp) - so shots lined up on them land. A
 * raging Boar is his own case (the AI melts or avoids him).
 */
export function isPinned(
  state: Readonly<GameState>,
  foe: Readonly<FighterState>,
  ignoreCastLock = false,
): boolean {
  if (foe.statuses.stunned > 0) return true;
  // Full 2v2 states use slot ids. A duel view reindexes both arrays by team.
  const slot = state.fighters.length > 2 ? foe.id : foe.team;
  if (state.fightersHud[slot]?.boarRaging) return false;
  const hooks = state.fighterHooks?.[slot];
  // A missed cast must not leak through the speed check as a zero-speed target.
  const seenHooks = ignoreCastLock && hooks?.moveLock ? { ...hooks, moveLock: false } : hooks;
  return (
    foe.sunrayTimer > 0 ||
    foe.demzoGulpingSunray ||
    currentMoveSpeed(foe, seenHooks) < getWarriorDefinition(foe.warriorId).baseMoveSpeed * 0.45
  );
}

/**
 * One incoming ball's lane on our baseline (x from a to b), the stretch of time it is in it,
 * and what touching it costs: `cost` HP once, or every `tick` seconds of contact for a burning
 * column (Hellfire: a step through it costs one tick, standing in it the whole pass)
 */
export interface TimedLane {
  a: number;
  b: number;
  from: number;
  to: number;
  cost: number;
  tick: number;
  /**
   * A soft lane (an enemy skeleton's latch reach, a Tangled Yarn Patch) only makes a spot less
   * attractive: it never makes a spot unsafe, so it never turns a ball dodge into "every way
   * costs a hit". With a `tick` it costs per tick inside, like a burn.
   */
  soft?: boolean;
}

/** Seconds a ball stays in its lane once it arrives: a deep column (Hellfire) or slow shrapnel/eyeball takes longer to pass */
export function laneStaySec(p: Readonly<Projectile>): number {
  if (p.halfWidth !== undefined) return (2 * p.radius) / Math.max(0.1, Math.abs(p.vz));
  return Math.max(0.1, (2 * p.radius) / Math.max(0.5, Math.abs(p.vz)));
}

/**
 * The `tta` at which a shot is past a body of `bodyRadius` and no threat any more. A deep column (its `tta` is its front
 * edge reaching our middle) burns until its back edge has left our whole body; slow circular shots (4.5 u/s shrapnel, 3 u/s
 * eyeballs) also overlap our body until their trailing edge clears `(p.radius + bodyRadius) / |vz|`.
 */
export function passedAt(p: Readonly<Projectile>, bodyRadius: number): number {
  if (p.halfWidth !== undefined) return -(2 * p.radius + bodyRadius) / Math.abs(p.vz);
  return -Math.max(0.05, (p.radius + bodyRadius) / Math.max(0.5, Math.abs(p.vz)));
}

/** A ball's timed lane, from its lane interval, its arrival time and what a touch costs */
export function timedLane(
  a: number,
  b: number,
  timeToArrival: number,
  staySec: number,
  cost = STANDARD_ATTACK_DAMAGE,
  tick = 0,
): TimedLane {
  return { a, b, from: Math.max(0, timeToArrival - 0.06), to: timeToArrival + staySec, cost, tick };
}

/** How far ahead the lane of a shot still on its way past us is kept clear of (sweptLane) */
const LANE_LEAD_SEC = 0.35;

/**
 * The lane a shot sweeps along our line as it passes a body of `bodyRadius`, `tta` seconds from now: its middle, and
 * half its width with ours. A thrown one comes nearly straight down the court: just its own width. One sent back at an
 * angle (a Divine Aegis, a Rage dash, a Flick: up to about 60 degrees) sweeps more, and read as a straight one it hit
 * whoever had stopped just beside it. A Hellfire column takes a second or two to pass and drifts all the while: its lane
 * moves with it, so only the next LANE_LEAD_SEC of it count. `drift`: how much of the angle is read (human error).
 */
export function sweptLane(
  p: Readonly<Projectile>,
  tta: number,
  bodyRadius: number,
  drift = 1,
  wallHalf = ARENA_HALF_WIDTH,
): { x: number; half: number } {
  const vx = p.vx * drift;
  const vz = Math.max(0.1, Math.abs(p.vz));
  if (p.halfWidth === undefined) {
    let slant = 0;
    if (p.isCounterOrb && (p.curveRate ?? 0) !== 0 && (p.curveRemaining ?? 0) > 1e-6) {
      const theta0 = Math.atan2(p.vx, vz);
      const rem = Math.max(0, p.curveRemaining ?? 0);
      const thetaEnd = theta0 + (p.curveRate ?? 0) * Math.min(Math.max(0, tta), rem);
      slant = Math.tan(thetaEnd) * drift;
    } else if (vx !== 0) {
      slant = vx / vz;
    }
    return { x: ballXAfter(p, tta, drift, wallHalf), half: (p.radius + bodyRadius) * Math.hypot(1, slant) };
  }
  const width = p.burnShared
    ? Math.max(p.halfWidth, HELLFIRE_END_HALF_WIDTH * (p.attackScale ?? 1) * (p.sizeMult ?? 1))
    : p.halfWidth;
  // (a wide shot's `tta` is its front edge reaching our middle)
  const from = Math.max(0, tta - bodyRadius / vz);
  const to = Math.max(from, Math.min(from + LANE_LEAD_SEC, tta + (2 * p.radius + bodyRadius) / vz));
  return { x: ballXAfter(p, (from + to) / 2, drift, wallHalf), half: width + bodyRadius + (Math.abs(vx) * (to - from)) / 2 };
}

/** On top of its damage, what a hit that stuns (stunOnHit) or inks (a permanent stack) is worth avoiding */
const SLOW_HIT_COST = 15;
const INK_HIT_COST = 6;

/** Expected mid-point direct-hit bounce distance (u) of Skelly Belly's Q Skeleton Ball */
export const SKELLY_DIRECT_BOUNCE_MID = 0.5 * (SKELLY_NON_BACKWALL_BOUNCE_MIN + SKELLY_NON_BACKWALL_BOUNCE_MAX);

/**
 * What getting hit by a ball costs, for choosing which hit to take when not every one can be
 * dodged: its damage, plus a slow's or an Ink stack's lasting harm. A Hellfire column's is
 * per burn tick (see TimedLane).
 */
export function ballHitCost(damage: number, slows: boolean, inks: boolean): number {
  return damage + (slows ? SLOW_HIT_COST : 0) + (inks ? INK_HIT_COST : 0);
}

/**
 * True when a Burnt Solar Orb or Fused Orb shrapnel chunk can reach `lineZ` before crumbling at its
 * `shrapnelRemainingRange` limit, or has not cleared it yet (non-shrapnel projectiles always return true).
 */
export function shrapnelCanReachLine(
  p: Readonly<Projectile>,
  lineZ: number,
  bodyRadius: number,
): boolean {
  if (!p.isBurntShrapnel) return true;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed <= 1e-6 || Math.abs(p.vz) <= 1e-6) return false;
  const tta = (lineZ - p.z) / p.vz;
  // (past our line it is still beside us for a moment: a Fused Orb's outer chunks caught whoever stepped back in then)
  if (tta <= passedAt(p, bodyRadius)) return false;
  const reachDist = Math.max(0, tta) * speed - (p.radius + bodyRadius);
  return reachDist <= (p.shrapnelRemainingRange ?? SUN_BURNT_SHRAPNEL_RANGE) + 0.05;
}

/** ballHitCost of a live projectile (including a direct-hit Skeleton Ball's close-range follow-up skeleton) */
export function projectileHitCost(p: Readonly<Projectile>): number {
  const base = ballHitCost(p.damage, (p.stunOnHit ?? 0) > 0, p.isInk === true);
  if (!p.isSkeletonBall) return base;
  // A direct Skeleton Ball hit bounces SKELLY_NON_BACKWALL_BOUNCE_MIN..MAX units back and spawns a
  // SKELETON_SPEED charger right in front of us: weight follow-up pressure dynamically by speed / bounce.
  const closePressure = Math.min(SKELETON_DAMAGE, SKELETON_DAMAGE * (SKELETON_SPEED / Math.max(1.5, SKELLY_DIRECT_BOUNCE_MID * 2)));
  return base + closePressure;
}

/** A beat to turn before a dodge gets going */
const TURN_SEC = 0.05;

/**
 * How long (s) the way from `fromX` to `x` (at `speed`, after a beat to turn, then standing
 * there) is inside the lane (a, b) while it is live (from..to)
 */
function secondsInLane(fromX: number, x: number, speed: number, lane: Readonly<TimedLane>): number {
  const { a, b, from, to } = lane;
  const dist = Math.abs(x - fromX);
  if (dist < 1e-9) return fromX > a && fromX < b ? Math.max(0, to - from) : 0;
  const dir = Math.sign(x - fromX);
  // The stretch of the way (as distance gone) that is inside the lane
  const s0 = dir > 0 ? a - fromX : fromX - b;
  const s1 = dir > 0 ? b - fromX : fromX - a;
  if (s1 <= 0 || s0 >= dist) return 0;
  const tIn = s0 <= 0 ? -Infinity : TURN_SEC + s0 / speed;
  const tOut = s1 >= dist ? Infinity : TURN_SEC + s1 / speed;
  return Math.max(0, Math.min(to, tOut) - Math.max(from, tIn));
}
/** Whether the way from `fromX` to `x` (at `speed`, then standing there) is inside a hard lane while it is live */
export function wayCrossesLanes(fromX: number, x: number, speed: number, lanes: readonly TimedLane[]): boolean {
  return lanes.some((lane) => !lane.soft && secondsInLane(fromX, x, speed, lane) > 1e-6);
}

/** What a lane costs whoever is `inside` it that many seconds: a burn ticks on the first touch, then every `tick` */
const laneCost = (lane: Readonly<TimedLane>, inside: number): number =>
  lane.tick > 0 ? lane.cost * (1 + Math.floor(inside / lane.tick)) : lane.cost;

/** What the soft lanes on the way from `fromX` to `x` (at `speed`, then standing there) cost together */
export function softWayCost(fromX: number, x: number, speed: number, lanes: readonly TimedLane[]): number {
  let cost = 0;
  for (const lane of lanes) {
    if (!lane.soft) continue;
    const inside = secondsInLane(fromX, x, speed, lane);
    if (inside > 1e-6) cost += laneCost(lane, inside);
  }
  return cost;
}

/**
 * Scoring an unsafe spot (every way costs a hit): per HP it costs, and per unit of running /
 * of room after (both count far less than with safe spots: which hit to take is what matters,
 * so a 3-unit run through one 5 HP burn tick beats standing still under a 15 HP Ember)
 */
const COST_WEIGHT = 0.5;
const UNSAFE_DIST_WEIGHT = 0.6;
const UNSAFE_ROOM_WEIGHT = 0.5;
/** Score lost per HP a soft lane (a skeleton's swing, a Yarn Patch tick) costs on the way to a spot */
const SOFT_COST_WEIGHT = 0.35;

/**
 * Where to dodge to: the best spot whose way there (at `speed`, after a beat to turn) never
 * stands in a ball's lane while that ball is passing. (Merged lanes alone ran the AI through
 * a near ball on its way to a spot clear of a far one.) Candidates are the lane `edges` and
 * a grid across the court; a safe spot beats an unsafe one, then the nearer one, then the one
 * with more room behind it (a wall right behind is a trap). `safe` is false when no spot is:
 * then the cheapest way wins - e.g. a quick step through a Hellfire column (one 5 HP burn
 * tick) over standing in a gap that an Ember is coming down (15). `burnFear` > 1 overrates
 * burns (weaker players won't step into fire even when it is the cheaper hit).
 */
export function pickDodgeSpot(
  fromX: number,
  speed: number,
  lanes: readonly TimedLane[],
  edges: readonly number[],
  lo: number,
  hi: number,
  burnFear = 1,
): { x: number; safe: boolean; cost: number } | null {
  let softCost = 0;
  const wayCost = (x: number): number => {
    let cost = 0;
    softCost = 0;
    for (const lane of lanes) {
      const inside = secondsInLane(fromX, x, speed, lane);
      if (inside <= 1e-6) continue;
      if (lane.soft) {
        softCost += laneCost(lane, inside);
        continue;
      }
      cost += laneCost(lane, inside) * (lane.tick > 0 ? burnFear : 1);
    }
    return cost;
  };
  let best: { x: number; safe: boolean; cost: number } | null = null;
  let bestScore = -Infinity;
  const consider = (x: number) => {
    if (x < lo || x > hi) return;
    const dist = Math.abs(x - fromX);
    const cost = wayCost(x);
    const safe = cost === 0;
    const roomAfter = Math.min(2.2, x >= fromX ? hi - x : x - lo);
    const score =
      (safe
        ? 10 - dist * 2.2 + roomAfter * 1.4
        : -cost * COST_WEIGHT - dist * UNSAFE_DIST_WEIGHT + roomAfter * UNSAFE_ROOM_WEIGHT) -
      softCost * SOFT_COST_WEIGHT;
    if (score > bestScore) {
      bestScore = score;
      best = { x, safe, cost };
    }
  };
  for (const x of edges) consider(x);
  for (let x = lo; x <= hi + 1e-6; x += 0.25) consider(x);
  return best;
}

/**
 * An enemy Cat's Tangled Yarn Patch on our line: its x interval (where our center gets tangled),
 * and when it is live: `from` (its lob still in the air) to `to` (it unravels). Null when there
 * is none, or when it lies off the line we stand on.
 */
export interface YarnPatchRead {
  a: number;
  b: number;
  from: number;
  to: number;
}

export function enemyYarnPatch(state: Readonly<GameState>, team: Team): YarnPatchRead | null {
  const me = state.fighters[team];
  let best: YarnPatchRead | null = null;
  let bestGap = Infinity;
  // 2v2: the one nearest us, whichever enemy threw it
  for (const cat of enemiesInMatch(state, team)) {
    const flying = cat.yarnLobTimer > 0;
    if (!flying && cat.yarnPatchTimer <= 0) continue;
    if (Math.abs(me.z - cat.yarnPatchZ) > CAT_YARN_PATCH_DEPTH / 2) continue;
    const gap = Math.abs(me.x - cat.yarnPatchX);
    if (gap >= bestGap) continue;
    bestGap = gap;
    best = {
      a: cat.yarnPatchX - CAT_YARN_PATCH_HALF_WIDTH,
      b: cat.yarnPatchX + CAT_YARN_PATCH_HALF_WIDTH,
      from: flying ? cat.yarnLobTimer : 0,
      to: flying ? cat.yarnLobTimer + CAT_YARN_PATCH_DURATION_SEC : cat.yarnPatchTimer,
    };
  }
  return best;
}

/** What each burn tick in a Yarn Patch is worth avoiding: its 1 HP, plus crawling at half speed meanwhile */
const YARN_PATCH_TICK_COST = 3;

/** A Yarn Patch as a soft dodge lane (never a reason to take a ball): costs per burn tick inside */
export function yarnPatchLane(p: Readonly<YarnPatchRead>): TimedLane {
  return { a: p.a, b: p.b, from: p.from, to: p.to, cost: YARN_PATCH_TICK_COST, tick: CAT_YARN_PATCH_TICK_SEC, soft: true };
}

/** The lanes of incoming balls ([from, to]) as the steering keeps out of them */
export type BallLanes = ReadonlyArray<readonly [number, number]>;

/** Walking from `x` to `to` means stepping into one of these lanes (one we already stand in does not count) */
export function laneInTheWay(lanes: BallLanes, x: number, to: number): boolean {
  return lanes.some(([a, b]) => (to > x ? a >= x && a < to : b <= x && b > to));
}

/**
 * The nearer of two ways out (`left` / `right`) that stays on the court (`lo`..`hi`), or the other one when a ball
 * is coming down the near way and not that one. Null: neither is on the court
 */
function wayOut(left: number, right: number, fromX: number, lo: number, hi: number, lanes: BallLanes): number | null {
  if (left < lo || right > hi) return left >= lo ? left : right <= hi ? right : null;
  const [near, far] = Math.abs(fromX - left) <= Math.abs(fromX - right) ? [left, right] : [right, left];
  return laneInTheWay(lanes, fromX, near) && !laneInTheWay(lanes, fromX, far) ? far : near;
}

/**
 * Free movement around a Yarn Patch: a spot we want inside it moves out to its nearer edge
 * that stays on the court (`lo`..`hi`), the one on our side first, unless a ball in `lanes` is
 * coming down that way (wayOut)
 */
export function yarnPatchExitX(
  p: Readonly<YarnPatchRead>,
  fromX: number,
  x: number,
  lo: number,
  hi: number,
  lanes: BallLanes = [],
): number {
  if (x <= p.a || x >= p.b) return x;
  return wayOut(p.a - 0.25, p.b + 0.25, fromX, lo, hi, lanes) ?? x;
}

/**
 * An enemy Boar's Mud Puddle on our line: its x interval (where our center is slowed by 50%),
 * and how many seconds remain (`to`). Overlapping enemy puddles on our line merge into one span.
 */
export interface MudPuddleRead {
  a: number;
  b: number;
  to: number;
}

export function enemyMudPuddle(state: Readonly<GameState>, team: Team): MudPuddleRead | null {
  const puddles = state.mudPuddles;
  if (!puddles || puddles.length === 0) return null;
  const me = state.fighters[team];
  const spans: MudPuddleRead[] = [];
  for (const m of puddles) {
    if (m.ownerTeam === team || m.timer <= 0.05) continue;
    const dz = Math.abs(me.z - m.z);
    if (dz >= BOAR_MUD_PUDDLE_RADIUS) continue;
    const half = Math.sqrt(Math.max(0, BOAR_MUD_PUDDLE_RADIUS * BOAR_MUD_PUDDLE_RADIUS - dz * dz));
    if (half <= 0.05) continue;
    spans.push({ a: m.x - half, b: m.x + half, to: m.timer });
  }
  if (spans.length === 0) return null;
  spans.sort((x, y) => x.a - y.a);
  const merged: MudPuddleRead[] = [];
  for (const s of spans) {
    const last = merged.length > 0 ? merged[merged.length - 1] : null;
    if (last && s.a <= last.b + 0.1) {
      last.b = Math.max(last.b, s.b);
      last.to = Math.max(last.to, s.to);
    } else {
      merged.push({ ...s });
    }
  }
  const distTo = (p: MudPuddleRead) => (me.x < p.a ? p.a - me.x : me.x > p.b ? me.x - p.b : 0);
  return merged.reduce((best, cur) => (distTo(cur) < distTo(best) ? cur : best));
}

const MUD_PUDDLE_TICK_COST = 3;

/** A Mud Puddle as a soft dodge lane (never a reason to eat a boulder): prefer dry turf where safe */
export function mudPuddleLane(p: Readonly<MudPuddleRead>): TimedLane {
  return { a: p.a, b: p.b, from: 0, to: p.to, cost: MUD_PUDDLE_TICK_COST, tick: 0.5, soft: true };
}

/** Nearest dry spot outside an enemy Mud Puddle that stays within `lo`..`hi` */
export function mudPuddleExitX(
  p: Readonly<MudPuddleRead>,
  fromX: number,
  x: number,
  lo: number,
  hi: number,
  lanes: BallLanes = [],
): number {
  if (x <= p.a || x >= p.b) return x;
  return wayOut(p.a - 0.2, p.b + 0.2, fromX, lo, hi, lanes) ?? x;
}

/** Spend a point of HP for at least one extra second of cooldown progress. */
const RITUAL_GAIN_PER_SEC = ritualCooldownGainPerSec(WITCH_RITUAL_COOLDOWN_MULT);
/** Stepping out ahead of a ritual tick starts this much before the walk to the edge would have to */
const RITUAL_STEP_OUT_LEAD_SEC = 0.15;

/**
 * Whether being in `owner`'s Cursed Ritual Circle still pays for `self`, read off its drain clock (`clock`: hers, or
 * her teammate's). Every step in burns within WITCH_RITUAL_FIRST_TICK_SEC, so outside it is worth going (back) in only
 * when the gain pays for a tick, or for so little that it is gone before it burns. Inside, what is paid for is
 * used up, then out just ahead of a tick the circle would hardly outlast.
 */
export function ritualStillPays(
  self: Readonly<FighterState>, owner: Readonly<FighterState>, clock: number,
  moveSpeed = currentMoveSpeed(self),
): boolean {
  if (RITUAL_GAIN_PER_SEC <= 0) return false;
  const left = owner.witchRitualTime;
  const tickIn = Math.max(0, WITCH_RITUAL_DRAIN_SEC - clock);
  const radius = witchRitualRadius();
  const dz = self.z - owner.witchRitualZ;
  const half = Math.sqrt(Math.max(0, radius * radius - dz * dz));
  const edgeIn = Math.abs(Math.abs(self.x - owner.witchRitualX) - half) / Math.max(0.5, moveSpeed);
  if (witchRitualContains(self.x, self.z, owner.witchRitualX, owner.witchRitualZ)) {
    return tickIn > edgeIn + RITUAL_STEP_OUT_LEAD_SEC || left <= tickIn || (left - tickIn) * RITUAL_GAIN_PER_SEC >= WITCH_RITUAL_DRAIN_HP;
  }
  const stay = left - edgeIn;
  return stay > 0 && (stay <= tickIn || stay * RITUAL_GAIN_PER_SEC >= WITCH_RITUAL_DRAIN_HP);
}

/**
 * Below this HP floor, Witch steps just outside her Ritual Circle to pause its self-drain
 * while keeping 100% aimed Hex Bolts and aimed Mr. Eyeball shots.
 */
export const WITCH_RITUAL_SAFE_HP = 20;

/**
 * Whether Witch wants to be in her circle. `readsDrain`: she minds its drain clock (ritualStillPays); weaker players
 * don't, and walk straight back in whatever it costs
 */
export function witchShouldHoldCircle(
  me: Readonly<FighterState>,
  _foeHp: number,
  desperate: boolean,
  foeBarrage: boolean,
  unGuardedRage: boolean,
  foeSunray = false,
  readsDrain = true,
  moveSpeed?: number,
): boolean {
  if (!me.witchRitualActive || loadoutOf(me).E !== 'ritual') return false;
  if (foeBarrage || unGuardedRage || foeSunray) return false;
  if (readsDrain && !ritualStillPays(me, me, me.witchTickTimer, moveSpeed)) return false;
  if (desperate) return me.hp > 16;
  return me.hp > WITCH_RITUAL_SAFE_HP;
}

/**
 * Where Witch stands while her Cursed Ritual Circle is active (`holdCircle`: inside for CDR, else
 * just outside). With `weave` (high-skill `ritualSense`), she glides smoothly inside the circle so
 * her aimed Hex Bolts fire from shifting angles and fresh Winions spread across her lane without
 * ever stepping across the edge and triggering a re-entry burn.
 */
export function witchRitualRestX(
  me: Readonly<FighterState>,
  lo: number,
  hi: number,
  holdCircle: boolean,
  weave = false,
): number {
  if (!me.witchRitualActive) return me.x;
  const ritualRadius = witchRitualRadius();
  const dz = me.z - me.witchRitualZ;
  const half = Math.sqrt(Math.max(0, ritualRadius * ritualRadius - dz * dz));
  if (holdCircle) {
    const innerHalf = Math.max(0, half - 0.35);
    const sway = weave && innerHalf > 0.2 ? Math.sin(me.witchRitualTime * 2.4) * Math.min(1.0, innerHalf * 0.75) : 0;
    return Math.max(lo, Math.min(hi, me.witchRitualX + sway));
  }
  if (half <= 0.05) return me.x;
  const left = me.witchRitualX - half - 0.28;
  const right = me.witchRitualX + half + 0.28;
  if (me.x <= me.witchRitualX - half - 0.05 || me.x >= me.witchRitualX + half + 0.05) return me.x;
  const leftOk = left >= lo;
  const rightOk = right <= hi;
  if (leftOk && (!rightOk || Math.abs(me.x - left) <= Math.abs(me.x - right))) return left;
  return rightOk ? right : Math.max(lo, Math.min(hi, me.x));
}

/** The initiative (hasInitiative) changes hands this often */
const INITIATIVE_SEC = 3.0;

/**
 * Two fighters who each hold a skill back because of the other's (two Suns and their Sunrays, a Sunray and the Soul
 * Siphon waiting for it) would sit on both all match. So one of the two always has the initiative, and that one stops
 * waiting. They take turns by the match clock, so both sides agree on whose turn it is.
 */
export function hasInitiative(tick: number, team: Team): boolean {
  return Math.floor((tick * SIMULATION_STEP_SEC) / INITIATIVE_SEC) % 2 === team;
}

/** What a God's Hand cast right now would do (godsHandPlan) */
export interface GodsHandPlan {
  /**
   * They can't get out from under it unhurt: held (stunned, rooted in a beam), too slow for its tell, or with one
   * of our shots coming down their only way out
   */
  readonly windowOpen: boolean;
  /** One of our shots (a Sacred Sword on its way, or planted) is where they would step out toward the middle */
  readonly herded: boolean;
  /** Where our next sword should go to be that shot (swordHerdX) */
  readonly herdX: number;
  /** A sword thrown there now would burn up in their Solar Wind: none can herd them, the fist goes on its own */
  readonly swordBurns: boolean;
  /** Kept back on purpose: ahead on the clock, it is what keeps a Sun out of his Sunray */
  readonly holds: boolean;
  /** Worth casting now, our own cooldown apart: what the teacher casts on */
  readonly worthCasting: boolean;
  /** Seconds to spare on their quickest way out, leaving the moment it is cast (below 0: too late) */
  readonly slack: number;
}

/** A sharp player needs about this long to read the tell and get moving: with less to spare, the hand catches them */
const HAND_CATCH_SLACK_SEC = 0.2;
/** A shot of ours landing up to this long after the fist still meets them as they step out from under it */
const HAND_HERD_SEC = 0.45;
/** ...and this far beyond where they step out: they don't stop right there */
const HAND_HERD_PAST = 0.3;
/** Fallback naked-fist cadence when Sacred Sword is unavailable or on cooldown */
const HAND_OPENS_EVERY_SEC = 6;
/** A Sun whose Sunray is back within this long is about to root himself: a ready hand is what keeps him from it */
const HAND_WAITS_FOR_BEAM_SEC = 3;

/**
 * How long `foe` can't take a step from now on: stunned, rooted in a Sunray he can't cancel yet, gulping one, or
 * under a move lock (counted as the whole tell)
 */
function heldFor(foe: Readonly<FighterState>, hooks: Readonly<FighterHookSummary> | undefined, tell: number): number {
  if (foe.demzoGulpingSunray || hooks?.moveLock) return tell;
  const beamed = SUNRAY_DURATION_SEC - foe.sunrayTimer;
  const beam = foe.sunrayTimer > 0 ? Math.min(foe.sunrayTimer, Math.max(0, SUNRAY_CANCEL_DELAY_SEC - beamed)) : 0;
  return Math.max(foe.statuses.stunned, beam);
}

/**
 * God's Hand's tactics, shared by the teacher and the observation. It locks onto the closest enemy where he
 * stands on the cast and never follows him, so there is nothing to line up: all that counts is whether he can
 * be gone when it lands. This walks him out both ways at his speed (a way ends at the wall; one of our swords
 * coming down it must be let past first) and keeps the best: `slack`.
 *
 * Worth casting: whenever that leaves too little to react in (`windowOpen`), and otherwise to herd him onto a sword:
 * thrown first, then the fist, with the sword (on its way or planted) where he steps out toward the middle. That takes
 * three times the HP of a fist out of nowhere, and the next sword is never more than a throw away. It roots and locks
 * nobody, so God's Knight is the one who opens. Unless he is ahead on the clock (`playsClock`): the ready hand is what
 * keeps a Sun out of his Sunray, and time is on our side. Not into a raging Boar whose armor would soak it.
 */
export function godsHandPlan(state: Readonly<GameState>, team: Team, playsClock = true): GodsHandPlan {
  // 2v2: the closest enemy may not be the one this AI is on (teamView.ts)
  const lock = state.handLock;
  const foe = lock ? lock.foe : state.fighters[team === 0 ? 1 : 0];
  const hooks = lock ? lock.hooks : state.fighterHooks?.[foe.team];
  const raging = (lock ? lock.hud : state.fightersHud[foe.team]).boarRaging;
  const tell = GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / (lock ? lock.pace : 1);
  const court = aiCourtOf(state);
  const strike = godsHandStrike(foe.x, court);
  const reach = (strike.edge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH) + foe.radius;
  const held = heldFor(foe, hooks, tell);
  const speed = Math.max(0.5, held > 0 ? foe.moveSpeed : currentMoveSpeed(foe, hooks));

  let slack = -tell;
  for (const side of [-1, 1]) {
    const out = strike.x + side * reach;
    if (out < court.playerMinX || out > court.playerMaxX) continue;
    const walk = TURN_SEC + Math.max(0, (out - foe.x) * side) / speed;
    let spare = tell - held - walk;
    for (const p of state.projectiles) {
      if (p.ownerTeam !== team || p.isStuckSword || p.vz === 0) continue;
      const tta = ballArrivalSec(p, foe.z);
      if (tta <= 0 || tta > tell || (p.isSword && windBurnsSword(p, foe))) continue;
      const at = ballXAfter(p, tta, 1, court.halfWidth);
      const half = (p.halfWidth ?? p.radius) + foe.radius;
      const lane = timedLane(at - half, at + half, tta, laneStaySec(p));
      if (secondsInLane(foe.x, out, speed, lane) <= 0) continue;
      // It would hit him on this way: he lets it past first, unless it is coming down on him where he stands
      const standsInIt = foe.x > lane.a && foe.x < lane.b;
      spare = standsInIt ? -tell : Math.min(spare, tell - lane.to - walk);
    }
    slack = Math.max(slack, spare);
  }

  // The way toward the middle, where he has room to go on: is one of our shots there as he steps out?
  const inward = foe.x > 0 ? -1 : 1;
  const stepOut = strike.x + inward * reach;
  const inHerdZone = (shotX: number, half: number) => {
    const herdDist = (shotX - strike.x) * inward;
    return herdDist >= reach - half * 0.65 && herdDist <= reach + half + HAND_HERD_PAST;
  };
  const herded = state.projectiles.some((p) => {
    if (p.ownerTeam !== team) return false;
    const half = (p.halfWidth ?? p.radius) + foe.radius;
    if (p.isStuckSword) {
      return Math.abs(p.z - foe.z) < half && (p.groundTimer ?? 0) > tell && inHerdZone(p.x, half);
    }
    if (p.vz === 0 || (p.isSword && windBurnsSword(p, foe))) return false;
    const tta = ballArrivalSec(p, foe.z);
    return tta > 0 && tta <= tell + HAND_HERD_SEC && inHerdZone(ballXAfter(p, tta, 1, court.halfWidth), half);
  });

  const soaked =
    raging &&
    (foe.boarDashingMid ||
      foe.boarDashingHome ||
      foe.boarRageShield >= rageArmorOf(foe) - 1e-6 ||
      foe.boarRageTimer < tell + 0.15);
  const windowOpen = slack < HAND_CATCH_SLACK_SEC;
  const drift = Math.max(court.playerMinX, Math.min(court.playerMaxX, foe.x + foe.vx * tell));
  const staysUnder = Math.abs(drift - strike.x) < reach;
  const clock = clockRead(state, team);
  const foeUlt = loadoutOf(foe).E;
  const holds =
    playsClock &&
    foeUlt === 'sunray' &&
    foe.sunrayTimer <= 0 &&
    foe.ultCooldown <= HAND_WAITS_FOR_BEAM_SEC &&
    !clock.panic;
  const holdsNakedOpen =
    playsClock &&
    !clock.panic &&
    ((foeUlt === 'speed_of_sound' && !foe.sosChanneling && foe.speedOfSoundTimer <= 0 && foe.ultCooldown <= 2.2) ||
      (foeUlt === 'requiem' && !foe.skellyRequiem) ||
      (foeUlt === 'ritual' && !foe.witchRitualActive && foe.ultCooldown <= 2.2));
  const me = state.fighters[team];
  const herdX = stepOut + inward * HAND_HERD_PAST;
  const swordBurns = loadoutOf(me).Q === 'sacred_sword' && windBurnsSword(swordThrownFrom(me, herdX), foe);
  const qLeft = state.gameplayMode === 'classic' ? me.qCooldown : me.attackTimer;
  const opensAnyway =
    loadoutOf(me).Q !== 'sacred_sword' ||
    swordBurns ||
    (!holdsNakedOpen && qLeft > 0.75 && Math.floor(state.tick * SIMULATION_STEP_SEC) % HAND_OPENS_EVERY_SEC === HAND_OPENS_EVERY_SEC - 1);
  return {
    windowOpen,
    herded,
    herdX,
    swordBurns,
    holds,
    worthCasting: !soaked && (windowOpen || ((staysUnder || clock.panic) && (herded || opensAnyway || clock.panic) && !holds)),
    slack,
  };
}

/** With the fist back within this long, the sword thrown now is the one it will herd them onto (about its flight) */
const HERD_FIST_SEC = 1.2;
/** The sword leaves within this long: time to walk to where it should leave from */
const HERD_THROW_SEC = 1.0;
/** As near as this to the spot, a sword thrown now is where they step out */
export const HERD_THROW_REACH = 0.42;

/**
 * Sacred Sword, then God's Hand: where God's Knight throws the sword from (`throwIn`: seconds until it can leave) when
 * the fist comes next. Not at them, but where they will step out from under the fist toward the middle. Null: any
 * throw will do (the fist is not back in time, is being kept, a sword is in place already, or it would burn up on its way)
 */
export function swordHerdX(me: Readonly<FighterState>, plan: GodsHandPlan, throwIn: number): number | null {
  if (me.ultCooldown > HERD_FIST_SEC || throwIn > HERD_THROW_SEC || plan.herded || plan.holds || plan.swordBurns) return null;
  return plan.herdX;
}

/** Turn this far before a wall when running from a barrage */
const BARRAGE_TURN_PAD = 0.7;

/**
 * Running from a barrage (an enemy Speed of Sound: a stream of fast balls, each aimed at where
 * we stand as it is thrown): which way to keep running (-1 / 1). Stopping in a "safe" spot is
 * what gets hit - the next ball is aimed right at it - so keep going, turning before the
 * walls (ball after ball lands behind us), and start toward the side with more room.
 */
export function barrageRunDir(x: number, vx: number, speed: number, lo: number, hi: number): number {
  let dir = Math.abs(vx) > speed * 0.3 ? Math.sign(vx) : x > (lo + hi) / 2 ? -1 : 1;
  if (dir > 0 && x > hi - BARRAGE_TURN_PAD) dir = -1;
  else if (dir < 0 && x < lo + BARRAGE_TURN_PAD) dir = 1;
  return dir;
}

/** Our Flick is armed (waiting for its trigger) or its C-curve is live */
export function hasOwnFlick(state: Readonly<GameState>, team: Team): boolean {
  for (const e of state.skillEntities ?? []) {
    if (e.ownerId !== team || e.state !== 'active') continue;
    if (e.skillId === 'flick' || e.skillId === FLICK_ARMED_SKILL_ID) return true;
  }
  return false;
}

/**
 * A leap carries us over `foe`'s ultimate, so it is worth keeping one for it. Not over God's Hand: the fist
 * comes down from above and hits a leaper just the same (it is stepped out of: handEscapeSpots). Nor over Speed
 * of Sound: its stream of balls outlasts any leap, so it is run from (barrageRunDir).
 */
export function leapClearsUltOf(foe: Readonly<FighterState>): boolean {
  const ult = loadoutOf(foe).E;
  return ult !== 'gods_hand' && ult !== 'speed_of_sound';
}

/** Our escape (a leap) used now would still be coming back when the opponent's big hit can come */
export function mustSaveEscape(bigHitInSec: number, escapeCycleSec: number): boolean {
  return bigHitInSec < escapeCycleSec + 0.25;
}

/**
 * A leap now clears an enemy Tentacle Slap coming at us. In its lane the thrust (easing out)
 * reaches us ~0.3s before full reach and the sweep starts right where we stand: go up early
 * enough for both. Beside it only the sweep can come, from full reach on: go up just before.
 */
export function slapLeapNow(fromLane: number, apexInSec: number, bodyRadius: number): boolean {
  if (apexInSec <= 0) return false;
  if (fromLane < TENTACLE_SLAP_HALF_WIDTH + bodyRadius + 0.3) return apexInSec < 0.45;
  return fromLane < TENTACLE_SWEEP_LENGTH + TENTACLE_SWEEP_HALF_WIDTH + bodyRadius + 0.3 && apexInSec < 0.2;
}

/** A sweep already under way is leapt over once it is this near (s) */
export const SWEEP_LEAP_SEC = 0.2;

/** Seconds until a sweep under way reaches a body standing at `x` (Infinity: it slides the other way, has passed, or stops short) */
export function sweepReachesIn(
  x: number,
  bodyRadius: number,
  slap: Readonly<Pick<ExtendingSweepThreatRead, 'laneX' | 'elapsed'>>,
  sweep: Readonly<SlapSweepRead>,
  laneMax: number,
): number {
  const reach = TENTACLE_SWEEP_HALF_WIDTH + bodyRadius;
  const ahead = (after: number) =>
    (x - tentacleSweepTipX(slap.laneX, sweep.dir, tentacleSweepProgress(slap.elapsed + after, sweep.startAt), laneMax)) *
    sweep.dir;
  if (ahead(0) < -reach) return Infinity;
  const left = sweep.startAt + TENTACLE_SWEEP_SEC - slap.elapsed;
  for (let t = 0; t <= left + 1e-6; t += SIMULATION_STEP_SEC) if (ahead(t) <= reach) return t;
  return Infinity;
}

/** How far past the God's Hand fist's reach the teacher steps out (where the court has room) */
export const HAND_ESCAPE_PAD = 0.3;

/**
 * Where to step to be clear of an enemy God's Hand fist landing at `handX` (`edge` 0: the
 * slam, else an edge punch), one spot a side, nearer first: HAND_ESCAPE_PAD past its reach.
 * Against a wall that spot is the wall itself, as long as the wall is still clear of the fist (a
 * side the wall leaves no room on is no way out). Empty: we are not under it, or no side clears it.
 */
export function handEscapeSpots(
  meX: number,
  handX: number,
  edge: number,
  bodyRadius: number,
  lo: number,
  hi: number,
  halfExtentOverride?: number,
): number[] {
  const reach =
    (halfExtentOverride ?? (edge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH)) + bodyRadius;
  if (Math.abs(meX - handX) >= reach + HAND_ESCAPE_PAD) return [];
  const spots: number[] = [];
  for (const side of [-1, 1]) {
    const spot = Math.max(lo, Math.min(hi, handX + side * (reach + HAND_ESCAPE_PAD + 0.05)));
    if (Math.abs(spot - handX) >= reach + 0.05) spots.push(spot);
  }
  return spots.sort((a, b) => Math.abs(a - meX) - Math.abs(b - meX));
}

/** Safety margin around planted swords so easeStick momentum never slides into the exact hitbox edge */
export const SWORD_LANE_PAD = 0.18;

/** A perceived planted Sacred Sword on our line */
export interface PlantedSwordRead {
  readonly x: number;
  readonly half: number;
  readonly left?: number;
}

/**
 * A planted Sacred Sword as one more lane when picking a way (pickDodgeSpot): touching it costs a hit, standing in it
 * one more every GK_SWORD_TICK_SEC, for the `left` seconds it still stands
 */
export function plantedSwordLane(x: number, half: number, left: number, pad = SWORD_LANE_PAD): TimedLane {
  return { a: x - half - pad, b: x + half + pad, from: 0, to: left, cost: GK_SWORD_TICK_DAMAGE, tick: GK_SWORD_TICK_SEC };
}

/** The enemy's planted Sacred Swords on our line as lanes (plantedSwordLane) */
export function plantedSwordLanes(
  state: Readonly<GameState>,
  team: Team,
  pad = SWORD_LANE_PAD,
  filter?: (p: Readonly<Projectile>) => boolean,
  shiftX?: (p: Readonly<Projectile>) => number,
): TimedLane[] {
  const me = state.fighters[team];
  const lanes: TimedLane[] = [];
  for (const p of state.projectiles) {
    if (!p.isStuckSword || p.ownerTeam === team) continue;
    if (filter && !filter(p)) continue;
    const half = plantedSwordReach(p, me);
    if (half > 0) lanes.push(plantedSwordLane(p.x + (shiftX ? shiftX(p) : 0), half, p.groundTimer ?? 0, pad));
  }
  return lanes;
}

/**
 * Which way to step off a planted Sacred Sword overlapping our padded danger zone (0: clear of all swords).
 * Unlike hazardStepSide (built for a chasing Sunray), a planted sword is stationary and short-lived:
 * if already strictly outside the exact hitbox, NEVER cross through the sword center; stay outside
 * against the wall rather than walking across it.
 */
export function plantedSwordExitDir(
  meX: number,
  swords: readonly PlantedSwordRead[],
  lo: number,
  hi: number,
  pad = SWORD_LANE_PAD,
): -1 | 0 | 1 {
  let nearest: PlantedSwordRead | null = null;
  let nearestDist = Infinity;
  for (const s of swords) {
    const dist = Math.abs(meX - s.x);
    if (dist < s.half + pad && dist < nearestDist) {
      nearest = s;
      nearestDist = dist;
    }
  }
  if (nearest === null) return 0;

  const away: -1 | 1 = meX >= nearest.x ? 1 : -1;
  const exitDist = nearest.half + pad + 0.04;
  const leftExit = nearest.x - exitDist;
  const rightExit = nearest.x + exitDist;
  const hitsOther = (x: number) => swords.some((o) => o !== nearest && Math.abs(x - o.x) < o.half);
  const leftValid = leftExit >= lo && !hitsOther(leftExit);
  const rightValid = rightExit <= hi && !hitsOther(rightExit);

  // Already strictly outside the exact hitbox: never cross back through the sword center.
  if (Math.abs(meX - nearest.x) >= nearest.half + 0.04) {
    const awayExit = away > 0 ? rightExit : leftExit;
    if (awayExit >= lo && awayExit <= hi && !hitsOther(awayExit)) return away;
    return 0;
  }

  // Inside the exact hitbox: step toward the nearer valid exit.
  if (leftValid && rightValid) {
    return Math.abs(meX - leftExit) <= Math.abs(meX - rightExit) ? -1 : 1;
  }
  if (leftValid) return -1;
  if (rightValid) return 1;
  // Fallback when both padded exits clip walls/other swords: still escape along any in-bounds side.
  const leftIn = leftExit >= lo;
  const rightIn = rightExit <= hi;
  if (leftIn !== rightIn) return leftIn ? -1 : 1;
  return away;
}

/** True when current velocity is carrying us into a planted sword's padded danger zone (triggers urgent braking). */
export function approachingPlantedSword(
  meX: number,
  vx: number,
  swords: readonly PlantedSwordRead[],
  pad = SWORD_LANE_PAD,
): boolean {
  if (Math.abs(vx) <= 0.5) return false;
  const dir = Math.sign(vx);
  for (const s of swords) {
    const dx = s.x - meX;
    if (Math.sign(dx) === dir && Math.abs(dx) < s.half + pad + 0.25 + Math.abs(vx) * 0.22) {
      return true;
    }
  }
  return false;
}

/**
 * Clamp a movement target so we do not walk from outside a planted sword into or across it.
 * If already inside any sword's padded zone, returns `targetX` unchanged (handled by plantedSwordExitDir).
 */
export function clampTargetAroundSwords(
  fromX: number,
  targetX: number,
  swords: readonly PlantedSwordRead[],
  lo: number,
  hi: number,
  pad = SWORD_LANE_PAD,
): number {
  if (swords.length === 0 || Math.abs(targetX - fromX) <= 1e-6) return targetX;
  for (const s of swords) {
    if (Math.abs(fromX - s.x) < s.half + pad) return targetX;
  }
  let clamped = targetX;
  if (clamped > fromX) {
    for (const s of swords) {
      const a = s.x - s.half - pad;
      if (a >= fromX && a < clamped) clamped = Math.max(fromX, a - 0.04);
    }
  } else {
    for (const s of swords) {
      const b = s.x + s.half + pad;
      if (b <= fromX && b > clamped) clamped = Math.min(fromX, b + 0.04);
    }
  }
  return Math.max(lo, Math.min(hi, clamped));
}

/** Active enemy Tentacle Slap thrust lane as a timed dodge lane (prevents ball-dodging straight into the whip). */
export function enemySlapLane(
  me: Readonly<FighterState>,
  slap: Readonly<Pick<ExtendingSweepThreatRead, 'laneX' | 'halfWidth' | 'elapsed'>>,
  pad = 0.2,
): TimedLane | null {
  const apexIn = TENTACLE_WHIP_APEX_SEC - slap.elapsed;
  if (apexIn <= -0.05) return null;
  const half = slap.halfWidth + me.radius + pad;
  return timedLane(slap.laneX - half, slap.laneX + half, Math.max(0, apexIn - 0.12), 0.22, TENTACLE_SLAP_DAMAGE + me.inkStacks);
}

/** How near a planted sword's middle a body touches it (0: it is planted off that body's line) */
export function plantedSwordReach(sword: Readonly<Projectile>, body: Readonly<FighterState>): number {
  const reach = sword.radius + body.radius;
  const dz = sword.z - body.z;
  return Math.abs(dz) < reach ? Math.sqrt(reach * reach - dz * dz) : 0;
}

/** What a God's Hand on us costs, in HP as the balls' hits count: its damage, and its long true stun on top */
const HAND_HIT_COST = GODS_HAND_DAMAGE + (GODS_HAND_STUN_ENABLED && GODS_HAND_STUN_SEC > 0 ? SLOW_HIT_COST : 0);

/** Balls landing up to this long after the fist still count when picking the side to run to (s) */
export const HAND_DODGE_BALLS_SEC = 0.3;

/** An enemy God's Hand on its way down, as whoever it is coming down on reads it */
export interface HandRead {
  readonly x: number;
  /** 0: the slam; -1 / 1: the punch at that edge */
  readonly edge: number;
  readonly halfExtentX?: number;
  /** Seconds until it lands */
  readonly landsIn: number;
}

/**
 * An enemy God's Hand as one more lane among the balls': live as it lands, and as wide as the way out from
 * under it is long (handEscapeSpots). A side the wall leaves no way out on has no end.
 */
export function handLane(hand: HandRead, bodyRadius: number, lo: number, hi: number): TimedLane {
  const reach =
    (hand.halfExtentX ?? (hand.edge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH)) + bodyRadius;
  const left = Math.max(lo, hand.x - (reach + HAND_ESCAPE_PAD + 0.05));
  const right = Math.min(hi, hand.x + (reach + HAND_ESCAPE_PAD + 0.05));
  return {
    a: hand.x - left >= reach + 0.05 ? left + 0.01 : -Infinity,
    b: right - hand.x >= reach + 0.05 ? right - 0.01 : Infinity,
    from: Math.max(0, hand.landsIn - 0.05),
    to: hand.landsIn + 0.05,
    cost: HAND_HIT_COST,
    tick: 0,
  };
}

/**
 * Where to go from under an enemy God's Hand: the best spot past its reach (handEscapeSpots) whose way there
 * takes no ball either. The fist is one more lane among the balls' (`lanes`), so the side with a ball coming
 * down it, or too far to make in time, loses to the other one; after that the nearer spot wins, then the one
 * with more room behind it (pickDodgeSpot). Null: we are not under it, or no side clears it.
 */
export function handDodgeX(
  meX: number,
  speed: number,
  bodyRadius: number,
  hand: HandRead,
  lanes: readonly TimedLane[],
  lo: number,
  hi: number,
  burnFear = 1,
): number | null {
  const spots = handEscapeSpots(meX, hand.x, hand.edge, bodyRadius, lo, hi, hand.halfExtentX);
  if (spots.length <= 1) return spots.length === 1 ? spots[0] : null;
  const fist = handLane(hand, bodyRadius, lo, hi);
  const edges = [...spots, ...lanes.flatMap((l) => [l.a - 0.02, l.b + 0.02])];
  const spot = pickDodgeSpot(meX, speed, [...lanes, fist], edges, lo, hi, burnFear);
  return spot === null || (spot.x > fist.a && spot.x < fist.b) ? spots[0] : spot.x;
}

/** With less room than this to the wall on the near side, a step out of a hazard goes across it instead */
const HAZARD_STEP_ROOM = 0.9;
/** Already running (faster than this share of our speed) out of a hazard: keep that way... */
const HAZARD_COMMIT_SPEED = 0.3;
/** ...until the wall ahead is this near */
const HAZARD_TURN_ROOM = 0.45;
/** A run across the hazard (the wall behind was too near) carries on until that wall is this much further than HAZARD_STEP_ROOM */
const HAZARD_CROSS_BAND = 1.6;

/**
 * Which way to step out of a hazard centered on `hazardX` (a sword planted on our line, an enemy
 * Sunray's lane): away from it, or across it when the wall on that side is too near. Already on our
 * way (`vx`, out of the `speed` we can do), we keep going until the wall ahead is near: deciding
 * afresh every tick flipped the run each time a tracking beam slid past our center, or our x crossed
 * the HAZARD_STEP_ROOM line, which shook the fighter left and right inside a Sunray.
 */
export function hazardStepSide(meX: number, hazardX: number, lo: number, hi: number, vx = 0, speed = 0): -1 | 1 {
  const room = (dir: number) => (dir > 0 ? hi - meX : meX - lo);
  const away: -1 | 1 = meX >= hazardX ? 1 : -1;
  const going = speed > 0 && Math.abs(vx) > speed * HAZARD_COMMIT_SPEED ? (Math.sign(vx) as -1 | 1) : 0;
  if (
    going !== 0 &&
    room(going) >= HAZARD_TURN_ROOM &&
    (going === away || room(away) < HAZARD_STEP_ROOM + HAZARD_CROSS_BAND)
  ) {
    return going;
  }
  return room(away) < HAZARD_STEP_ROOM ? (-away as -1 | 1) : away;
}

/**
 * Where to step to from an enemy Tentacle Slap. Still thrusting out: past the end of its sweep when the
 * court and the time allow it (never across its lane: the thrust is coming down it), else just out of
 * the thrust's lane (its other side when that one has no room left). Already sweeping: past its end, when
 * we outrun it there. Null: it can't reach us, or no spot clears it in time.
 */
export function slapEscapeSpot(
  me: Readonly<FighterState>,
  slap: Readonly<Pick<ExtendingSweepThreatRead, 'laneX' | 'halfWidth' | 'elapsed'> & { sweep?: SlapSweepRead | null }>,
  dodgeMargin: number,
  lo: number,
  hi: number,
  moveSpeed = currentMoveSpeed(me),
): number | null {
  const lane = slap.laneX;
  const laneHalf = slap.halfWidth + me.radius + 0.25 + dodgeMargin * 0.3;
  const sweepReach = TENTACLE_SWEEP_HALF_WIDTH + me.radius + 0.2;
  const inLane = Math.abs(me.x - lane) < laneHalf;
  // The sweep will come our way: it reaches TENTACLE_SWEEP_LENGTH either side of the lane
  const inSweep = Math.abs(me.x - lane) < TENTACLE_SWEEP_LENGTH + sweepReach;
  const inCourt = (x: number) => x >= lo + 0.2 && x <= hi - 0.2;
  const speed = Math.max(0.5, moveSpeed);
  const { sweep } = slap;
  if (sweep) {
    if (sweepReachesIn(me.x, me.radius, slap, sweep, hi) === Infinity) return null;
    const past = tentacleSweepTipX(lane, sweep.dir, 1, hi) + sweep.dir * (sweepReach + 0.1);
    if (!inCourt(past)) return null;
    const run = Math.abs(past - me.x);
    const left = sweep.startAt + TENTACLE_SWEEP_SEC - slap.elapsed;
    for (let t = SIMULATION_STEP_SEC; t <= left + 1e-6; t += SIMULATION_STEP_SEC) {
      const x = me.x + sweep.dir * Math.min(run, speed * t);
      const tip = tentacleSweepTipX(lane, sweep.dir, tentacleSweepProgress(slap.elapsed + t, sweep.startAt), hi);
      if ((x - tip) * sweep.dir <= TENTACLE_SWEEP_HALF_WIDTH + me.radius) return null;
    }
    return past;
  }
  // Time until the sweep gets to us (it starts at the apex and slides at a steady pace)
  const timeLeft =
    TENTACLE_WHIP_APEX_SEC -
    slap.elapsed +
    (TENTACLE_SWEEP_SEC * Math.min(Math.abs(me.x - lane), TENTACLE_SWEEP_LENGTH)) / TENTACLE_SWEEP_LENGTH;
  const options: number[] = [];
  for (const side of [-1, 1]) {
    const x = lane + side * (TENTACLE_SWEEP_LENGTH + sweepReach + 0.1);
    // Never cross the lane to get there (the thrust is coming down it)
    const crossesLane = (me.x - lane) * side < 0;
    if (inCourt(x) && !crossesLane && timeLeft > Math.abs(x - me.x) / speed + 0.1) options.push(x);
  }
  if ((inLane || inSweep) && options.length > 0) {
    return options.reduce((best, x) => (Math.abs(x - me.x) < Math.abs(best - me.x) ? x : best));
  }
  if (!inLane) return null;
  const side = me.x >= lane ? 1 : -1;
  const near = lane + side * (laneHalf + 0.1);
  const across = lane - side * (laneHalf + 0.1);
  const acrossSweep = lane - side * (TENTACLE_SWEEP_LENGTH + sweepReach + 0.1);
  const nearRoom = side > 0 ? hi - lane : lane - lo;
  const farRoom = side > 0 ? lane - lo : hi - lane;
  const canCrossCleanly =
    inCourt(across) && TENTACLE_WHIP_APEX_SEC - slap.elapsed > Math.abs(across - me.x) / speed + 0.16;
  if (
    (inLane || inSweep) &&
    canCrossCleanly &&
    (inCourt(acrossSweep) || !inCourt(near) || (nearRoom < 1.4 && farRoom > nearRoom + 1.5))
  ) {
    return inCourt(acrossSweep) ? acrossSweep : across;
  }
  if (inCourt(near)) return near;
  // No room on our side of the lane (it runs along the wall): across it, as long as we are through before it lands
  if (inCourt(across) && TENTACLE_WHIP_APEX_SEC - slap.elapsed > Math.abs(across - me.x) / speed + 0.1) return across;
  return Math.max(lo, Math.min(hi, near));
}

/** A fighter's idle side-to-side stroll (units, about -1.5..1.5): slow, uneven, and never in step with another's */
export function strollOffset(tick: number, fighterId: number): number {
  return Math.sin(tick * 0.041 + fighterId * 1.9) * 1.08 + Math.cos(tick * 0.019) * 0.42;
}

/** The Classic reload spot strolls: this much further out on average, and by this share of strollOffset */
const RELOAD_STROLL_OUT = 0.6;
const RELOAD_STROLL_SHARE = 0.6;

/**
 * Classic, while the throws reload: a spot out of the opponent's lane, on our usual side of them unless a wall is
 * there. It strolls: at a fixed distance, two fighters who had both backed off to it stood frozen, facing each
 * other, until the next throw was ready.
 */
export function classicReloadX(
  me: Readonly<FighterState>,
  foeX: number,
  foeRadius: number,
  tick: number,
  minX: number,
  maxX: number,
): number {
  const distance = me.radius + foeRadius + 1.05;
  let side = me.team === 0 ? -1 : 1;
  const x = foeX + side * distance;
  if (x < minX + 0.5 || x > maxX - 0.5) side = -side;
  return foeX + side * (distance + RELOAD_STROLL_OUT + strollOffset(tick, me.id) * RELOAD_STROLL_SHARE);
}

/** Waiting beside a patch (besidePatchX): this far from its edge at the least, and by this share of strollOffset further out */
const PATCH_WAIT_GAP = 0.25;
const PATCH_WAIT_STROLL_SHARE = 0.5;

/**
 * Classic: the spot we want (`x`) lies in or beyond a Yarn Patch or Mud Puddle (`p`) beside us. Where to wait for it to
 * go: on our side of it, strolling. (At its edge, two fighters it kept apart stood still until it was gone.) Null:
 * nothing in the way, we stand in it (the way out comes first), or a wall leaves no room to wait there
 */
export function besidePatchX(
  p: Readonly<{ a: number; b: number }> | null,
  me: Readonly<FighterState>,
  x: number,
  tick: number,
  minX: number,
  maxX: number,
): number | null {
  if (p === null || (me.x > p.a && me.x < p.b)) return null;
  const side = me.x >= p.b ? 1 : -1;
  const edge = side > 0 ? p.b : p.a;
  const room = side > 0 ? maxX - 0.35 - edge : edge - (minX + 0.35);
  if ((x - edge) * side >= 0 || room < PATCH_WAIT_GAP) return null;
  const out = PATCH_WAIT_GAP + PATCH_WAIT_STROLL_SHARE * (1.5 + strollOffset(tick, me.id));
  return edge + side * Math.min(room, out);
}

/**
 * Classic, with a throw ready: one of `fences` (a Yarn Patch, a Mud Puddle, Hellfire columns) keeps us at `x` from
 * lining up on the opponent (within `reach` of `foeX`) for `backIn` seconds or longer. The throw is back by then, so
 * nothing is gained by saving it: two fighters penned in on different sides both stood there with their throws ready.
 */
export function pennedIn(
  fences: ReadonlyArray<Readonly<{ a: number; b: number; to: number }> | null>,
  x: number,
  foeX: number,
  reach: number,
  backIn: number,
): boolean {
  if (Math.abs(foeX - x) <= reach) return false;
  const spot = foeX + Math.sign(x - foeX) * reach;
  const lo = Math.min(x, spot);
  const hi = Math.max(x, spot);
  return fences.some((f) => f !== null && f.to >= backIn && Math.max(f.a, lo) < Math.min(f.b, hi));
}

/** The teacher's steering eases this share of the way to the wanted speed each tick in an emergency */
export const URGENT_STEER_EASE = 0.55;
/** ...and this share the rest of the time, so a flip-flopping wish averages out to a calm drift */
export const CALM_STEER_EASE = 0.12;

/**
 * The stick for a fighter who wants to go `want` (-1..1): eased there from the speed he is already moving
 * at (`vx`, out of the `reachable` he can do right now). Shared by the scripted AI and the trained one, so a
 * network only has to learn where to go, never how the stick glides there.
 */
export function easeStick(want: number, vx: number, reachable: number, urgent: boolean): number {
  const current = Math.max(-1, Math.min(1, vx / Math.max(0.01, reachable)));
  const stick = current + (want - current) * (urgent ? URGENT_STEER_EASE : CALM_STEER_EASE);
  return Math.abs(stick) < 0.05 ? 0 : stick;
}

// Homing Ball retired (archived in skillBank.ts): the AI's run from it (kept commented, not deleted, so it can be restored).
// /** A Homing Ball still drifting this close (in seconds) to the midline, or already surging, is run from */
// export const HOMING_RUN_LEAD_SEC = 0.25;

/**
 * Seconds until an enemy ball reaches the line at `lineZ`. (A Homing Ball drifting toward the
 * midline counted its surge too; Homing Ball is retired (archived in skillBank.ts), its branch kept commented.)
 */
export function ballArrivalSec(p: Readonly<Projectile>, lineZ: number): number {
  // if (p.homingPhase === 'pre_midline' && p.vz !== 0) {
  //   const toMidline = Math.max(0, -p.z * Math.sign(p.vz)) / Math.abs(p.vz);
  //   return toMidline + Math.abs(lineZ) / HOMING_SPEED;
  // }
  if (p.curveRemaining !== undefined && p.curveRemaining > 1e-6 && p.curveRate) {
    return predictCurveballArrivalSec(p.z, p.vx, p.vz, p.curveRate, p.curveRemaining, lineZ);
  }
  return (lineZ - p.z) / p.vz;
}

// Homing Ball retired (archived in skillBank.ts): the AI's run from it (kept commented, not deleted, so it can be restored).
//
// /**
//  * How far an enemy Homing Ball will pass from us (between the edges: 0 or less is a hit) if from
//  * now on we run along our line at `lineZ` in `dir` (-1 left, 0 stop, 1 right) at `speed`, turning
//  * as the teacher steers (URGENT_STEER_EASE a tick) and stopping at `lo` / `hi`. It flies the ball
//  * the way the engine does (simulation.steerHoming): straight to the midline, then the surge that
//  * bends after where we are for HOMING_WINDOW_SEC, then the slow straight drift.
//  */
// export function homingMissBy(
//   p: Readonly<Projectile>,
//   me: Readonly<FighterState>,
//   lineZ: number,
//   speed: number,
//   dir: number,
//   lo: number,
//   hi: number,
// ): number {
//   const dt = 1 / 60;
//   const zDir = p.vz < 0 ? -1 : 1;
//   const hitR = p.radius + me.radius;
//   let { x, z, vx, vz } = p;
//   let phase = p.homingPhase;
//   let timer = p.homingTimer ?? 0;
//   let meX = me.x;
//   let meVx = me.vx;
//   let closest = Infinity;
//   for (let i = 0; i < 150; i++) {
//     meVx += (dir * speed - meVx) * URGENT_STEER_EASE;
//     meX = Math.max(lo, Math.min(hi, meX + meVx * dt));
//     if (phase === 'pre_midline' && z * zDir >= 0) {
//       phase = 'homing';
//       timer = HOMING_WINDOW_SEC;
//       vz = zDir * HOMING_SPEED;
//     }
//     if (phase === 'homing') {
//       const ahead = (lineZ - z) * zDir;
//       if (ahead > 0) {
//         const reachIn = Math.max(0.08, ahead / Math.abs(vz));
//         const want = Math.max(-HOMING_MAX_STEER_SPEED, Math.min(HOMING_MAX_STEER_SPEED, (meX - x) / reachIn));
//         vx += Math.max(-HOMING_STEER_ACCEL * dt, Math.min(HOMING_STEER_ACCEL * dt, want - vx));
//       }
//       timer -= dt;
//       if (timer <= 0) {
//         phase = 'post_homing';
//         vx = 0;
//         vz = zDir * HOMING_SLOW_SPEED;
//       }
//     }
//     x += vx * dt;
//     z += vz * dt;
//     closest = Math.min(closest, Math.hypot(x - meX, z - lineZ) - hitR);
//     if ((z - lineZ) * zDir > hitR) break;
//   }
//   return closest;
// }
//
// /** Running from a Homing Ball: which way, and how far it then passes us (0 or less: it still hits) */
// export interface HomingRun {
//   dir: number;
//   missBy: number;
// }
//
// /**
//  * The enemy Homing Ball about to surge (or surging) at us that would hit us if we stopped:
//  * the way to run from it, the side that leaves it furthest off (the way we already run when
//  * that is about as good: no dithering). A step aside is not enough, as it bends after us: only
//  * a run that keeps going clears it. null: none coming, or stopping clears it already. (A raging
//  * Boar on the midline gets the ball sideways along his line instead: not covered.)
//  */
// export function homingRun(
//   state: Readonly<GameState>,
//   me: Readonly<FighterState>,
//   speed: number,
//   lo: number,
//   hi: number,
//   seen: (p: Readonly<Projectile>) => boolean = () => true,
// ): HomingRun | null {
//   if (state.fightersHud[me.team].boarRaging) return null;
//   let ball: Readonly<Projectile> | null = null;
//   let soonest = Infinity;
//   for (const p of state.projectiles) {
//     if (p.ownerTeam === me.team || p.vz === 0 || (p.homingPhase !== 'pre_midline' && p.homingPhase !== 'homing')) continue;
//     if ((me.z - p.z) * p.vz <= 0 || !seen(p)) continue;
//     if (p.homingPhase === 'pre_midline' && Math.abs(p.z / p.vz) > HOMING_RUN_LEAD_SEC) continue;
//     const t = ballArrivalSec(p, me.z);
//     if (t < soonest) {
//       soonest = t;
//       ball = p;
//     }
//   }
//   if (!ball || homingMissBy(ball, me, me.z, speed, 0, lo, hi) > 0.1) return null;
//   const left = homingMissBy(ball, me, me.z, speed, -1, lo, hi);
//   const right = homingMissBy(ball, me, me.z, speed, 1, lo, hi);
//   let dir = right > left ? 1 : -1;
//   const running = Math.abs(me.vx) > 0.5 ? Math.sign(me.vx) : 0;
//   if (running !== 0 && running !== dir && (running > 0 ? right : left) > Math.max(left, right) - 0.1) dir = running;
//   return { dir, missBy: dir > 0 ? right : left };
// }

/**
 * Legacy network observation: whether a normal Cat throw would occur during a leap and no ball
 * in our lane would arrive right as we land. Cat's apex throw is handled independently.
 */
export function leapThrowWindow(
  classic: boolean,
  me: Readonly<FighterState>,
  leapSec: number,
  nextBallInSec: number | null,
): boolean {
  const throwSoon = classic
    ? me.qCooldown <= 0.25 && me.throwLockout <= 0.25
    : me.attackTimer > 0.04 && me.attackTimer <= leapSec - DOUBLE_SHOT_DELAY_SEC - 0.15;
  const landsIntoBall = nextBallInSec !== null && nextBallInSec > leapSec - 0.1 && nextBallInSec < leapSec + 0.35;
  return throwSoon && !landsIntoBall;
}

/** A Cat Leap can safely trade a direct, non-persistent shot for dodge healing. */
export function catLeapHealOpportunity(
  me: Readonly<FighterState>,
  threat: {
    proj: Readonly<Projectile>;
    timeToArrival: number;
    arrivalX: number;
  } | null,
  threats: readonly {
    proj: Readonly<Projectile>;
    timeToArrival: number;
    arrivalX: number;
  }[],
  leapSec: number,
): boolean {
  if (me.hp >= me.maxHp || threat === null) return false;

  const crossesLane = (candidate: (typeof threats)[number]): boolean => {
    const halfWidth = candidate.proj.halfWidth ?? candidate.proj.radius;
    return Math.abs(candidate.arrivalX - me.x) <= me.radius + halfWidth + 0.15;
  };
  const { proj, timeToArrival } = threat;
  if (
    proj.dodgedBy ||
    proj.isSpecial ||
    proj.isStuckSword ||
    proj.burnShared ||
    timeToArrival <= 0.08 ||
    timeToArrival >= leapSec - 0.1 ||
    !crossesLane(threat)
  ) {
    return false;
  }

  return leapLandsClear(me, threats, leapSec);
}

/** No ball in our lane arrives right as a leap started now comes back down (it would hit us on landing) */
export function leapLandsClear(
  me: Readonly<FighterState>,
  threats: readonly {
    proj: Readonly<Projectile>;
    timeToArrival: number;
    arrivalX: number;
  }[],
  leapSec: number,
): boolean {
  return !threats.some(
    (t) =>
      t.timeToArrival >= leapSec - 0.1 &&
      t.timeToArrival < leapSec + 0.2 &&
      Math.abs(t.arrivalX - me.x) <= me.radius + (t.proj.halfWidth ?? t.proj.radius) + 0.15,
  );
}

/** Seconds in the air per leap for this warrior (leap ultimates) */
export function leapDurationOf(warriorId: string): number {
  return getWarriorDefinition(warriorId).leapDurationSec ?? STANDARD_LEAP_DURATION_SEC;
}

// =====================================================================================
// Where balls really go: wall bounces and the Divine Aegis parry
// =====================================================================================

/** Reflect `x` back into [-limit, limit] off the side walls, at most `bounces` times */
function foldOffWalls(x: number, limit: number, bounces: number): number {
  let y = x;
  for (let n = bounces; n > 0 && Math.abs(y) > limit; n--) y = Math.sign(y) * 2 * limit - y;
  return y;
}

/**
 * Where a ball will be on x after `t` more seconds of flight (`drift` < 1 underreads an angled
 * shot, as weaker players do). A flicked or parried ball ricochets off the side walls (up to
 * the bounces it has left), so it is folded back into the court: read straight on, it seemed
 * to fly off the court while it was really coming back at us. `wallHalf`: the court's side walls
 * (ARENA_HALF_WIDTH on the 1v1 court; aiCourtOf(state).halfWidth).
 */
export function ballXAfter(p: Readonly<Projectile>, t: number, drift = 1, wallHalf = ARENA_HALF_WIDTH): number {
  const dt = Math.max(0, t);
  const x =
    p.curveRemaining !== undefined && p.curveRemaining > 1e-6 && p.curveRate
      ? predictCurveballFlight(p.x, p.z, p.vx, p.vz, p.curveRate, p.curveRemaining, dt, drift).x
      : p.x + p.vx * dt * drift;
  if (!p.flickBounces) return x;
  return foldOffWalls(x, wallHalf - (p.halfWidth ?? p.radius), p.flickBounces);
}

/**
 * Where a ball parried by a Divine Aegis held at `gkX` (struck at `hitX`, at `fromZ`) comes
 * down at `targetZ`, side-wall bounces included (the sim's aegisParryProjectile), and the
 * cosine of its angle off straight ahead (its speed toward us is that share of its speed), on
 * `court` (the sim's own lane edge and side walls)
 */
export function predictAegisParryX(
  gkX: number,
  hitX: number,
  fromZ: number,
  targetZ: number,
  ballRadius: number,
  court: CourtGeometry = COURT_1V1,
): { x: number; cos: number; dir: number } {
  const edgeness = Math.min(1, Math.abs(gkX) / court.playerMaxX);
  const offset = Math.max(-1, Math.min(1, hitX - gkX));
  const angle =
    ((GK_PARRY_BASE_DEG + GK_PARRY_EDGE_DEG * edgeness + Math.abs(offset) * GK_PARRY_OFFSET_DEG) * Math.PI) / 180;
  const side = gkX > 0.6 ? -1 : gkX < -0.6 ? 1 : offset >= 0 ? -1 : 1;
  const unfolded = hitX + side * Math.abs(targetZ - fromZ) * Math.tan(angle);
  const limit = court.halfWidth - ballRadius;
  const span = 4 * limit;
  let y = (((unfolded + limit) % span) + span) % span;
  const turned = y > 2 * limit;
  if (turned) y = span - y;
  return { x: y - limit, cos: Math.cos(angle), dir: turned ? -side : side };
}

/** A God's Knight steps into a ball to parry it: one passing this far beside his body still gets parried */
const AEGIS_STEP_IN = 0.8;

/**
 * Our own balls an enemy God's Knight's raised Divine Aegis will parry, each as the ball it
 * comes back as: same size and damage, flying straight at where the parry brings it down on
 * our baseline, `tta` seconds from now. The parry angle is set by the rules (away from the
 * side he stands on), so a sharp player sees the return coming as soon as the ball leaves
 * the hand, and stays out of its lane instead of walking into it.
 */
export function predictedParries(state: Readonly<GameState>, team: Team): Array<{ proj: Projectile; tta: number }> {
  const me = state.fighters[team];
  const enemyTeam: Team = team === 0 ? 1 : 0;
  const blocker = findActiveBlockerEntity(state, enemyTeam);
  const out: Array<{ proj: Projectile; tta: number }> = [];
  if (!blocker) return out;
  const court = aiCourtOf(state);
  for (const p of state.projectiles) {
    if (p.ownerTeam !== team || p.vz === 0 || p.flickedAt !== undefined || p.isStuckSword || p.isSpecial) continue;
    // Skip unblockable shots and Skeleton Balls (Skeleton Balls keep Skelly Belly's Skeleton on break)
    if (p.unblockableByShield || p.isSkeletonBall) continue;
    const contactZ = blocker.z - Math.sign(p.vz) * (blocker.radius + p.radius);
    const tIn = (contactZ - p.z) / p.vz;
    if (tIn < 0) continue;
    if (p.isBurntShrapnel) {
      const inSpeed = Math.hypot(p.vx, p.vz);
      if (inSpeed * tIn > (p.shrapnelRemainingRange ?? SUN_BURNT_SHRAPNEL_RANGE) + p.radius) continue;
    }
    const hitX = ballXAfter(p, tIn, 1, court.halfWidth);
    if (Math.abs(hitX - blocker.x) > blocker.radius + p.radius + AEGIS_STEP_IN) continue;
    const speed = Math.hypot(p.vx, p.vz) * GK_DEFLECT_SPEED_MULT;
    const back = predictAegisParryX(blocker.x, hitX, contactZ, me.z, p.radius, court);
    const vz = -Math.sign(p.vz) * Math.max(0.1, speed * back.cos);
    const returnDist = Math.abs(me.z - contactZ) / Math.max(0.1, back.cos);
    if (p.isBurntShrapnel && returnDist > SUN_BURNT_SHRAPNEL_RANGE + p.radius + me.radius) continue;
    const tta = tIn + Math.abs(me.z - contactZ) / Math.abs(vz);
    // (on the last leg of its way, off its last wall)
    const vx = back.dir * Math.sqrt(Math.max(0, speed * speed - vz * vz));
    out.push({
      proj: {
        ...p,
        ownerTeam: enemyTeam,
        x: back.x - vx * tta,
        z: me.z - vz * tta,
        vx,
        vz,
        flickedAt: p.age,
        flickBounces: 0,
        homingPhase: undefined,
        homingTimer: undefined,
        rageMud: undefined,
        curveRate: undefined,
        curveRemaining: undefined,
        curveTargetX: undefined,
        ...(p.isBurntShrapnel ? { shrapnelRemainingRange: SUN_BURNT_SHRAPNEL_RANGE, shrapnelImmuneSlot: undefined } : {}),
      },
      tta,
    });
  }
  return out;
}

/** Soft-lane dodge weight of a Burnt Solar Orb's shrapnel chunk: worth a clean sidestep when safe, never over a real ball */
const SHRAPNEL_DODGE_COST = 10;

/** ...of a chunk that deals `damage`: a Fused Orb's harder ones are kept out of that much more */
export function shrapnelDodgeCost(damage: number): number {
  return (SHRAPNEL_DODGE_COST * damage) / Math.max(1, SUN_BURNT_SHRAPNEL_DAMAGE);
}

/**
 * Predicted volcanic shrapnel chunks from enemy Burnt Solar Orbs and Fused Orbs (sunOrbShatters)
 * currently in flight (including orbs that just passed our baseline heading to the back wall) or spinning
 * up on Sun's release shoulder. Models the exact `shatterBurntSolarOrb` impact surface (`'blocker'` on our
 * Winion/Bone Wall/teammate, `'side_wall'` inward mirror, or `'back_wall'` rebound) so skilled AIs anticipate
 * the splash cone before shatter instead of dodging into the rebound zone or camping behind a 1-HP guard.
 */
export function predictedBurntOrbSplash(
  state: Readonly<GameState>,
  team: Team,
): Array<{ proj: Projectile; tta: number; parentId: number }> {
  const me = state.fighters[team];
  const enemyTeam: Team = team === 0 ? 1 : 0;
  const court = aiCourtOf(state);
  const fighters = matchFighters(state);
  const out: Array<{ proj: Projectile; tta: number; parentId: number }> = [];
  const r = SUN_BURNT_SHRAPNEL_RADIUS;
  const orbSpeed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;

  const traceOrb = (
    origin: SunOrbOrigin | undefined,
    parentId: number,
    parentAge: number,
    x0: number,
    z0: number,
    vx0: number,
    vz0: number,
    curveRate: number,
    curveRem: number,
    orbR: number,
    tOffset: number,
    canBounceWall: boolean,
    fusedGuardPierced = false,
  ) => {
    const speed = Math.hypot(vx0, vz0);
    if (speed <= 1e-6 || Math.abs(vz0) <= 1e-6) return;
    const forward = vz0 >= 0 ? 1 : -1;
    // Only care about shattering orbs heading toward our side of the court
    if (me.z * forward < 0) return;

    const wallZ = forward * (court.halfLength - orbR);
    let tBest = predictCurveballArrivalSec(z0, vx0, vz0, curveRate, curveRem, wallZ);
    if (!Number.isFinite(tBest) || tBest < -0.02 || tOffset + tBest > 1.35) return;
    tBest = Math.max(0, tBest);
    const backPos = predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, tBest, 1);
    let surface: 'blocker' | 'side_wall' | 'back_wall' | 'fighter' = 'back_wall';
    let impactX = Math.max(-court.halfWidth + orbR, Math.min(court.halfWidth - orbR, backPos.x));
    let impactZ = wallZ;
    let consumedWinionId = -1;
    let consumedWallId = -1;

    // Check side-wall collision before back wall (unparried ones shatter on side walls)
    if (!canBounceWall) {
      const sideLimit = court.halfWidth - orbR;
      const samples = 10;
      for (let s = 1; s <= samples; s++) {
        const ts = (tBest * s) / samples;
        const pos = predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, ts, 1);
        if (Math.abs(pos.x) >= sideLimit) {
          let lo = (tBest * (s - 1)) / samples;
          let hi = ts;
          for (let b = 0; b < 4; b++) {
            const mid = 0.5 * (lo + hi);
            if (Math.abs(predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, mid, 1).x) >= sideLimit) hi = mid;
            else lo = mid;
          }
          const hitPos = predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, hi, 1);
          tBest = hi;
          surface = 'side_wall';
          impactX = Math.sign(hitPos.x || 1) * sideLimit;
          impactZ = hitPos.z;
          break;
        }
      }
    }

    // Collect our Bone Walls and Winions along flight path (a Fused Orb breaks through its 1st guard before shattering)
    const guardHits: Array<{
      t: number;
      impactX: number;
      impactZ: number;
      wallId: number;
      wallHitsLeft: number;
      winionId: number;
    }> = [];
    for (const bw of state.boneWalls) {
      if (!bw.active || bw.ownerTeam !== team || bw.hitsLeft <= 0) continue;
      const contactZ = bw.z - forward * (bw.halfDepth + orbR);
      if ((contactZ - z0) * forward < -0.1) continue;
      const tW = Math.max(0, predictCurveballArrivalSec(z0, vx0, vz0, curveRate, curveRem, contactZ));
      if (tW >= tBest || tOffset + tW > bw.maxDuration - bw.age) continue;
      const pos = predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, tW, 1);
      if (Math.abs(pos.x - bw.x) <= boneWallReach(bw) + orbR) {
        guardHits.push({
          t: tW,
          impactX: Math.max(bw.x - bw.halfWidth, Math.min(bw.x + bw.halfWidth, pos.x)),
          impactZ: contactZ,
          wallId: bw.id,
          wallHitsLeft: bw.hitsLeft,
          winionId: -1,
        });
      }
    }

    for (const w of state.winions) {
      if (!w.active || w.ownerTeam !== team) continue;
      const contactZ = w.z - forward * (w.radius + orbR) * 0.7;
      if ((contactZ - z0) * forward < -0.1) continue;
      const tWin = Math.max(0, predictCurveballArrivalSec(z0, vx0, vz0, curveRate, curveRem, contactZ));
      if (tWin >= tBest || tOffset + tWin > WINION_LIFESPAN_SEC - w.age) continue;
      const pos = predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, tWin, 1);
      if (Math.abs(pos.x - w.x) <= w.radius + orbR - 0.05) {
        guardHits.push({ t: tWin, impactX: w.x, impactZ: w.z, wallId: -1, wallHitsLeft: 0, winionId: w.id });
      }
    }

    guardHits.sort((a, b) => a.t - b.t);
    const orbPower = origin === 'fused' ? 2 : 1;
    const firstGuard = guardHits[0];
    const skipFirstGuard =
      origin === 'fused' &&
      !fusedGuardPierced &&
      firstGuard !== undefined &&
      (firstGuard.wallId < 0 || firstGuard.wallHitsLeft <= orbPower)
        ? 1
        : 0;
    const stopGuard = guardHits[skipFirstGuard];
    if (stopGuard && stopGuard.t < tBest) {
      tBest = stopGuard.t;
      surface = 'blocker';
      impactX = stopGuard.impactX;
      impactZ = stopGuard.impactZ;
      // Only mark the Bone Wall consumed if this orb actually breaks it; a surviving 2-hit wall still blocks the shrapnel
      consumedWallId = stopGuard.wallId >= 0 && stopGuard.wallHitsLeft <= orbPower ? stopGuard.wallId : -1;
      consumedWinionId = stopGuard.winionId;
    }

    // 2v2: check living teammate standing ahead of us (e.g. Iron Hide Boar bodyblocking)
    for (const ally of fighters) {
      if (ally.team !== team || ally.id === me.id || ally.hp <= 0) continue;
      if ((me.z - ally.z) * forward <= 0.2) continue;
      const contactZ = ally.z - forward * (ally.radius + orbR) * 0.75;
      if ((contactZ - z0) * forward < -0.1) continue;
      const tAlly = Math.max(0, predictCurveballArrivalSec(z0, vx0, vz0, curveRate, curveRem, contactZ));
      if (tAlly >= tBest) continue;
      const pos = predictCurveballFlight(x0, z0, vx0, vz0, curveRate, curveRem, tAlly, 1);
      if (Math.abs(pos.x - ally.x) <= ally.radius + orbR - 0.05) {
        tBest = tAlly;
        surface = 'fighter';
        impactX = pos.x;
        impactZ = contactZ;
        consumedWinionId = -1;
        consumedWallId = -1;
      }
    }

    const theta0 = Math.atan2(vx0, Math.abs(vz0));
    const thetaEnd = theta0 + curveRate * Math.min(tBest, Math.max(0, curveRem));
    let dirX = Math.sin(thetaEnd);
    let dirZ = forward * Math.cos(thetaEnd);
    if (surface === 'back_wall') {
      const wallSide = Math.sign(impactZ) || Math.sign(dirZ) || 1;
      dirZ = -Math.abs(dirZ) * wallSide;
      if (Math.abs(dirZ) < 0.25) dirZ = -wallSide;
    } else if (surface === 'side_wall') {
      const wallSide = Math.sign(impactX) || Math.sign(dirX) || 1;
      dirX = -Math.max(Math.abs(dirX), 0.35) * wallSide;
    }
    const norm = Math.hypot(dirX, dirZ) || 1;
    dirX /= norm;
    dirZ /= norm;

    const spawnX = Math.max(-court.halfWidth + r + 0.01, Math.min(court.halfWidth - r - 0.01, impactX));
    const spawnZ = Math.max(-court.halfLength + r + 0.01, Math.min(court.halfLength - r - 0.01, impactZ));
    const baseAngle = Math.atan2(dirX, dirZ);

    const chunkCount = sunShrapnelCount(origin);
    const spreadRad = (sunShrapnelSpreadDeg(origin) * Math.PI) / 180;
    const halfCount = (chunkCount - 1) * 0.5;
    for (let k = 0; k < chunkCount; k++) {
      const angle = baseAngle + (k - halfCount) * spreadRad;
      const vx = Math.sin(angle) * SUN_BURNT_SHRAPNEL_SPEED;
      const vz = Math.cos(angle) * SUN_BURNT_SHRAPNEL_SPEED;
      if (Math.abs(vz) <= 1e-6) continue;
      const flightTta = (me.z - spawnZ) / vz;
      if (flightTta < -0.05) continue;
      const reachDist = Math.max(0, flightTta) * SUN_BURNT_SHRAPNEL_SPEED - (r + me.radius);
      if (reachDist > SUN_BURNT_SHRAPNEL_RANGE + 0.05) continue;
      const totalTta = tOffset + tBest + flightTta;
      if (totalTta <= -0.05 || totalTta >= 1.48) continue;
      const arrivalX = spawnX + vx * flightTta;
      if (Math.abs(arrivalX) > court.halfWidth + me.radius) continue;

      // Check if another surviving guard between spawnZ and me.z will crumble this chunk first
      const chunkSign = Math.sign(vz);
      let blockedByOtherGuard = false;
      for (const w of state.winions) {
        if (!w.active || w.ownerTeam !== team || w.id === consumedWinionId) continue;
        if ((w.z - spawnZ) * chunkSign <= 0 || (me.z - w.z) * chunkSign <= 0) continue;
        const xAtW = spawnX + vx * ((w.z - spawnZ) / vz);
        if (Math.abs(xAtW - w.x) < w.radius + r - 0.06) {
          blockedByOtherGuard = true;
          break;
        }
      }
      if (!blockedByOtherGuard) {
        for (const bw of state.boneWalls) {
          if (!bw.active || bw.ownerTeam !== team || bw.hitsLeft <= 0 || bw.id === consumedWallId) continue;
          if ((bw.z - spawnZ) * chunkSign <= 0 || (me.z - bw.z) * chunkSign <= 0) continue;
          const xAtBw = spawnX + vx * ((bw.z - spawnZ) / vz);
          if (Math.abs(xAtBw - bw.x) < boneWallReach(bw) + r) {
            blockedByOtherGuard = true;
            break;
          }
        }
      }
      if (blockedByOtherGuard) continue;

      out.push({
        parentId,
        tta: totalTta,
        proj: {
          id: parentId * 16 + 9 + k,
          ownerTeam: enemyTeam,
          visualType: sunShrapnelVisual(origin),
          x: arrivalX - vx * totalTta,
          y: 0.65,
          z: me.z - vz * totalTta,
          vx,
          vz,
          radius: r,
          damage: sunShrapnelDamage(origin),
          damageType: 'standard',
          age: parentAge,
          isBurntShrapnel: true,
          shrapnelRemainingRange: SUN_BURNT_SHRAPNEL_RANGE,
        },
      });
    }
  };

  for (const p of state.projectiles) {
    if (p.ownerTeam === team || p.isBurntShrapnel || !sunOrbShatters(p.counterOrbOrigin) || p.vz === 0) continue;
    traceOrb(
      p.counterOrbOrigin,
      p.id,
      p.age,
      p.x,
      p.z,
      p.vx,
      p.vz,
      p.curveRate ?? 0,
      p.curveRemaining ?? 0,
      p.radius,
      0,
      Boolean(p.flickBounces && p.flickBounces > 0),
      p.fusedGuardPierced === true,
    );
  }

  for (const launch of state.sunOrbLaunches ?? []) {
    if (launch.ownerTeam === team || !sunOrbShatters(launch.origin)) continue;
    const sun = fighters[ownerSlotOf(launch)] ?? state.fighters[launch.ownerTeam];
    if (!sun || sun.hp <= 0) continue;
    const snapIn = Math.max(0, launch.duration - launch.elapsed);
    const spot = sunReleaseShoulderSpot(sun, court, launch.spinDir, sunCounterOrbRadius(launch.origin));
    const preferred = launch.targetSlot !== undefined ? fighters[launch.targetSlot] : undefined;
    const target = preferred && preferred.team !== sun.team && preferred.hp > 0 ? preferred : me;
    const curve = computeSunCounterOrbCurve(spot.x, spot.z, sun.facingZ, target.x, target.z, orbSpeed);
    traceOrb(
      launch.origin,
      launch.id,
      launch.elapsed,
      spot.x,
      spot.z,
      0,
      sun.facingZ * orbSpeed,
      curve.curveRate,
      curve.curveDuration,
      sunCounterOrbRadius(launch.origin),
      snapIn,
      false,
    );
  }

  return out;
}

// =====================================================================================
// Our Winions as cover (Witch)
// =====================================================================================

/**
 * Which of `balls` (sorted by arrival) our own Winions eat before they reach us. Each Winion
 * stops one ball and dies; a tough or ultimate-class shot (the Sacred Sword, a raging boulder)
 * takes ULT_WINION_ABSORB of them and Hellfire HELLFIRE_GUARD_ABSORB (minus any guard it already
 * broke), plowing through fewer, killing them. Counting one Winion as cover for every ball in its lane is
 * what let the second ball of a volley through unwatched.
 */
export function winionGuarded(state: Readonly<GameState>, team: Team, balls: readonly Projectile[]): Set<Projectile> {
  const guarded = new Set<Projectile>();
  const used = new Set<number>();
  const wallHalf = aiCourtOf(state).halfWidth;
  const meZ = state.fighters[team].z;
  for (const p of balls) {
    const dirZ = Math.sign(p.vz);
    if (dirZ === 0) continue;
    const path: Array<{ id: number; along: number }> = [];
    for (const w of state.winions) {
      if (!w.active || w.ownerTeam !== team || used.has(w.id)) continue;
      const along = (w.z - p.z) * dirZ;
      if (along <= -0.1 || (meZ - w.z) * dirZ <= 0) continue;
      const xAt = ballXAfter(p, (w.z - p.z) / p.vz, 1, wallHalf);
      if (Math.abs(xAt - w.x) < w.radius + (p.halfWidth ?? p.radius) - 0.08) path.push({ id: w.id, along });
    }
    // (a big shot only grazing the first one is told apart below: it is worn down all the same)
    const big = wearsDown(p);
    if (path.length === 0 && !big) continue;
    if (p.isBurntShrapnel) {
      // Shrapnel crumbles harmlessly against Mr. Eyeball without killing it
      guarded.add(p);
      continue;
    }
    path.sort((a, b) => a.along - b.along);
    const needed =
      big || p.isUltimate
        ? (big ? ULT_WINION_ABSORB : HELLFIRE_GUARD_ABSORB) - (p.winionsDestroyed ?? 0)
        : p.counterOrbOrigin === 'fused' && !p.fusedGuardPierced
          ? 2
          : 1;
    for (const w of path.slice(0, Math.max(1, needed))) used.add(w.id);
    // (a big shot is smaller past the first one: it may slip by the next)
    if (big ? shotPastGuards(state, team, p) === null : path.length >= needed) guarded.add(p);
  }
  return guarded;
}

// =====================================================================================
// Sacred Swords worn down: smaller past a Mr. Eyeball or Bone Wall, burned up in a Solar Wind
// =====================================================================================

/** What it takes to follow a sword through a Solar Wind */
type SwordFlight = Pick<Projectile, 'x' | 'z' | 'vx' | 'vz' | 'radius' | 'windBaseSpeed' | 'windSide' | 'windShrinkTimer'>;

/** The Sacred Sword `me` would throw right now standing at `x` */
export function swordThrownFrom(me: Readonly<FighterState>, x: number): SwordFlight {
  return {
    x,
    z: me.z + me.facingZ * (me.radius + GK_SWORD_RADIUS + 0.12),
    vx: 0,
    vz: me.facingZ * GK_SWORD_SPEED,
    radius: GK_SWORD_RADIUS,
  };
}

/**
 * `sun`'s Solar Wind burns this enemy sword up before it touches him, if he stays about where he is: armed, the sword
 * sets it off itself; blowing, it has to blow for long enough. Flown as the engine does (simulation.applySolarWind)
 */
export function windBurnsSword(sword: Readonly<SwordFlight>, sun: Readonly<FighterState>): boolean {
  if (!sun.sunWindArmed || sun.hp <= 0 || sword.vz === 0) return false;
  let dx = sword.x - sun.x;
  let dz = sword.z - sun.z;
  let windLeft = sun.sunWindTimer > 0 ? sun.sunWindTimer : SOLAR_WIND_DURATION_SEC;
  if (sword.windBaseSpeed === undefined) {
    // Straight on to the edge of the field, on its way at him
    const speedSq = sword.vx * sword.vx + sword.vz * sword.vz;
    const closing = -(dx * sword.vx + dz * sword.vz);
    const outside = dx * dx + dz * dz - SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS;
    if (outside > 0) {
      const disc = closing * closing - speedSq * outside;
      if (closing <= 0 || disc <= 0) return false;
      const enterIn = (closing - Math.sqrt(disc)) / speedSq;
      if (sun.sunWindTimer > 0) windLeft -= enterIn;
      dx += sword.vx * enterIn;
      dz += sword.vz * enterIn;
    }
    if (dz * sword.vz >= 0) return false;
  }
  const side =
    sword.windSide ??
    (Math.abs(dx) > 0.05 ? Math.sign(dx) : Math.abs(sword.vx) > 0.05 ? Math.sign(sword.vx) : sun.x >= 0 ? -1 : 1);
  const dirZ = Math.sign(sword.vz);
  const speed = (sword.windBaseSpeed ?? Math.hypot(sword.vx, sword.vz)) * SOLAR_WIND_SPEED_MULT;
  const maxTurn = (SOLAR_WIND_MAX_TURN_DEG * Math.PI) / 180;
  const turnStep = ((SOLAR_WIND_TURN_DEG_PER_SEC * Math.PI) / 180) * SIMULATION_STEP_SEC;
  let angle = Math.atan2(side * sword.vx, Math.abs(sword.vz));
  let radius = sword.radius;
  let shrinkTimer = sword.windShrinkTimer ?? 0;
  for (let t = SIMULATION_STEP_SEC; t <= windLeft + 1e-6; t += SIMULATION_STEP_SEC) {
    if (angle < maxTurn) angle = Math.min(maxTurn, angle + turnStep);
    shrinkTimer += SIMULATION_STEP_SEC;
    if (shrinkTimer >= SOLAR_WIND_SHRINK_SEC - 1e-6) {
      shrinkTimer -= SOLAR_WIND_SHRINK_SEC;
      radius *= SOLAR_WIND_SHRINK_MULT;
      if (radius < SOLAR_WIND_BURN_SIZE) return true;
    }
    dx += side * Math.sin(angle) * speed * SIMULATION_STEP_SEC;
    dz += dirZ * Math.cos(angle) * speed * SIMULATION_STEP_SEC;
    const distSq = dx * dx + dz * dz;
    if (distSq > SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS) return false;
    if (distSq <= (radius + sun.radius) * (radius + sun.radius)) return false;
  }
  return false;
}

/**
 * Which of `balls` are swords our own Solar Wind burns up on their way in while we are rooted in our Sunray: no threat, as
 * if a guard stopped them. Only then: on his feet he walks, and a sword he walks away from is let go at full speed
 */
export function windBurnedSwords(state: Readonly<GameState>, team: Team, balls: readonly Projectile[]): Set<Projectile> {
  const me = state.fighters[team];
  if (me.sunrayTimer <= 0) return new Set();
  return new Set(balls.filter((p) => p.isSword === true && !p.isStuckSword && windBurnsSword(p, me)));
}

/** A shot that breaks through the first guard in its way, smaller: a Sacred Sword or a raging boulder (Hellfire has its own count) */
const wearsDown = (p: Readonly<Projectile>): boolean =>
  p.isSword === true || ((p.isUltimate === true || p.winionTough === true) && getAbilityId(p) !== 'hellfire');

/**
 * An enemy guard-piercing shot (Sacred Sword, raging boulder, Fused Orb, or Hellfire) as it comes out
 * past our own guards in its way: each Mr. Eyeball or Bone Wall it punches through wears it down (shrunk,
 * and halved damage for non-immune shots; Hellfire ticks and shrinks once per Bone Wall hit). Null: our
 * guards stop or extinguish it. Any other shot, or one with nothing in its way, comes back as it is. A
 * wall something else breaks before this shot arrives (`broken`, boneWallReads) is not in its way.
 */
export function shotPastGuards(
  state: Readonly<GameState>,
  team: Team,
  thrown: Projectile,
  broken?: BoneWallReads['broken'],
): Projectile | null {
  const isHellfire = getAbilityId(thrown) === 'hellfire';
  const isFused = thrown.counterOrbOrigin === 'fused';
  if ((!wearsDown(thrown) && !isHellfire && !isFused) || thrown.isStuckSword || thrown.stuckWallId !== undefined || thrown.vz === 0) {
    return thrown;
  }
  const wallHalf = aiCourtOf(state).halfWidth;
  const meZ = state.fighters[team].z;
  const dirZ = Math.sign(thrown.vz);
  const power = boneWallHitPower(thrown);
  const dmgImmune = isDamageReductionImmune(thrown);
  let shot = thrown;
  /** Guards at or before this many seconds from now are behind it */
  let passed = -0.1;
  let guardsBroken = thrown.winionsDestroyed ?? 0;
  let fusedPierced = thrown.fusedGuardPierced === true;
  const cut = new Set<number>();
  for (;;) {
    let at = Infinity;
    let guard: Readonly<Winion> | null = null;
    let wall: Readonly<BoneWall> | null = null;
    for (const w of state.winions) {
      if (!w.active || w.ownerTeam !== team || cut.has(w.id) || (meZ - w.z) * dirZ <= 0) continue;
      // Touching it from `half` before its nearest to it until `half` after
      const level = (w.z - shot.z) / shot.vz;
      const beside = ballXAfter(shot, level, 1, wallHalf) - w.x;
      const reach = w.radius + (shot.halfWidth ?? shot.radius);
      const speedSq = shot.vx * shot.vx + shot.vz * shot.vz;
      const nearest = level - (beside * shot.vx) / speedSq;
      const missBySq = (beside * shot.vz) ** 2 / speedSq;
      if (missBySq >= reach * reach) continue;
      const half = Math.sqrt((reach * reach - missBySq) / speedSq);
      const tIn = nearest - half;
      if (tIn >= at || nearest + half <= passed) continue;
      at = Math.max(passed, tIn);
      guard = w;
    }
    for (const bw of state.boneWalls) {
      if (!bw.active || bw.ownerTeam !== team || shot.boneWallPassedId === bw.id || cut.has(bw.id) || (meZ - bw.z) * dirZ <= 0) continue;
      const tIn = boneWallTouchIn(shot, bw, wallHalf);
      if (tIn === null || tIn < passed || tIn >= at || tIn > bw.maxDuration - bw.age) continue;
      const breaks = broken?.get(bw.id);
      if (breaks && breaks.by !== thrown && breaks.at <= tIn + 1e-6) continue;
      at = tIn;
      guard = null;
      wall = bw;
    }
    if (guard === null && wall === null) return shot;
    passed = at;
    cut.add((guard ?? wall)!.id);
    if (isHellfire) {
      const ticks = wall !== null ? Math.min(wall.hitsLeft, Math.max(1, HELLFIRE_GUARD_ABSORB - guardsBroken)) : 1;
      guardsBroken += ticks;
      if (guardsBroken >= HELLFIRE_GUARD_ABSORB) return null;
      const shrink = HELLFIRE_GUARD_SHRINK_MULT ** ticks;
      shot = {
        ...shot,
        radius: shot.radius * shrink,
        ...(shot.halfWidth !== undefined ? { halfWidth: shot.halfWidth * shrink } : {}),
      };
    } else if (isFused) {
      if (fusedPierced || (wall !== null && wall.hitsLeft > power)) return null;
      fusedPierced = true;
      if (wall !== null) {
        shot = {
          ...shot,
          radius: shot.radius * ULT_WINION_SHRINK_MULT,
          damage: roundHalfUp(shot.damage * 0.5),
        };
      }
    } else {
      guardsBroken += 1;
      if (guardsBroken >= ULT_WINION_ABSORB || (wall !== null && wall.hitsLeft > power)) return null;
      shot = {
        ...shot,
        radius: shot.radius * ULT_WINION_SHRINK_MULT,
        damage: dmgImmune ? shot.damage : roundHalfUp(shot.damage * 0.5),
      };
    }
  }
}

// =====================================================================================
// Stealth eyeballs: what a player at each level keeps track of
// =====================================================================================

/**
 * How a player follows the enemy Mr. Eyeballs' stealth eyeballs. Each one is in view for its
 * first WINION_EYEBALL_STEALTH_SEC, then hidden until it is WINION_EYEBALL_REVEAL_DIST from our
 * line: it pops back ~0.45s before it reaches us. The same numbers drive the scripted AI and the
 * trained network's human model, for every warrior alike.
 */
export interface StealthSense {
  /**
   * Chance a hidden eyeball is still followed (where it is, where it will land), rolled once per
   * eyeball. Followed, it is dodged like any ball; otherwise it is out of mind until it pops back.
   */
  track: number;
  /**
   * Overwhelmed: every other enemy attack flying at us divides that chance by (1 + this). A
   * swarm of eyeballs and Hex Bolts is too much to keep in mind at once.
   */
  trackLoad: number;
  /**
   * An eyeball that was not followed pops back as a surprise: it is reacted to this much later,
   * on top of the usual reaction time
   */
  revealLateSec: number;
  /** A followed eyeball's landing spot is guessed this many times worse while it is hidden */
  hiddenMisjudge: number;
}

/**
 * Per difficulty. A popped-back eyeball reaches a fighter 0.45s (dead center) to 0.7s (grazing)
 * later, and a step out of its lane takes well under 0.1s: only a surprise that, with the
 * reaction time (Chill 0.33s, Normal 0.2s, Sweaty 0.13s), eats up most of that window makes it
 * land. (About half of the eyeballs still on course when they pop back miss anyway: the fighter
 * was already walking out of the lane.)
 * - Chill never follows a hidden eyeball and is dumbfounded when one pops back: it lands unless
 *   Chill was walking out of its lane anyway.
 * - Normal follows one now and then (~1 in 4 with a couple of attacks in the air, fewer as the
 *   swarm grows); the rest pop back too late to react to, but for the ones that only graze it.
 * - Sweaty follows nearly all of them, and reacts in time to the few it lost.
 * - Perfect follows every one exactly, however many fly at once (no human could).
 */
export const STEALTH_SENSE: Readonly<Record<AiDifficulty, StealthSense>> = {
  chill: { track: 0, trackLoad: 1, revealLateSec: 0.45, hiddenMisjudge: 2 },
  normal: { track: 0.3, trackLoad: 0.35, revealLateSec: 0.35, hiddenMisjudge: 2 },
  sweaty: { track: 0.95, trackLoad: 0.05, revealLateSec: 0.04, hiddenMisjudge: 1.5 },
  perfect: { track: 1, trackLoad: 0, revealLateSec: 0, hiddenMisjudge: 1 },
};

/**
 * Enemy attacks flying at `team` right now, hidden eyeballs included: what splits a player's
 * attention (a planted sword stays put: it does not count)
 */
export function attacksAt(state: Readonly<GameState>, team: Team): number {
  const lineZ = state.fighters[team].z;
  let n = 0;
  for (const p of state.projectiles) {
    if (p.ownerTeam === team || p.vz === 0 || p.isStuckSword) continue;
    if ((lineZ - p.z) / p.vz > 0) n += 1;
  }
  return n;
}

/** Chance a hidden eyeball is followed while `load` enemy attacks (itself included) fly at us */
export function eyeballFollowChance(sense: Readonly<StealthSense>, load: number): number {
  return sense.track / (1 + sense.trackLoad * Math.max(0, load - 1));
}

/**
 * Per match (keyed by its Winion pool, which lives as long as the match), per side: whether each
 * enemy eyeball was followed, settled the moment it vanished
 */
const followMemo = new WeakMap<object, [Map<number, boolean>, Map<number, boolean>]>();

/**
 * `team` follows enemy stealth eyeball `p` through its hidden stretch. Settled once, the first
 * time it is asked about while hidden, from how many attacks fly at us at that moment (busy then,
 * it is lost for good: a lost eyeball is not picked up again when things calm down). `roll` is
 * the caller's fixed 0..1 draw for this eyeball. Before it vanishes the answer does not matter
 * (it is in plain view): false.
 */
export function eyeballFollowed(
  state: Readonly<GameState>,
  team: Team,
  p: Readonly<Projectile>,
  sense: Readonly<StealthSense>,
  roll: number,
): boolean {
  if (p.isStealthEyeball !== true) return false;
  if (sense.track >= 1 && sense.trackLoad <= 0) return true;
  if (sense.track <= 0) return false;
  let memo = followMemo.get(state.winions);
  if (!memo) {
    memo = [new Map(), new Map()];
    followMemo.set(state.winions, memo);
  }
  const known = memo[team].get(p.id);
  if (known !== undefined) return known;
  if (p.isInvisible !== true) return false;
  const followed = roll < eyeballFollowChance(sense, attacksAt(state, team));
  memo[team].set(p.id, followed);
  return followed;
}

/** `team` keeps track of enemy eyeball `p` through its hidden stretch, as settled when it vanished (eyeballFollowed) */
export function eyeballKnown(
  state: Readonly<GameState>,
  team: Team,
  p: Readonly<Projectile>,
  sense: Readonly<StealthSense>,
): boolean {
  if (sense.track >= 1 && sense.trackLoad <= 0) return true;
  return followMemo.get(state.winions)?.[team].get(p.id) ?? false;
}

/**
 * An enemy shot is in view right now: a hidden eyeball only when `followed`, and one that was
 * not followed only revealLateSec after it pops back (the surprise)
 */
export function stealthInView(p: Readonly<Projectile>, followed: boolean, sense: Readonly<StealthSense>): boolean {
  if (p.isStealthEyeball !== true) return p.isInvisible !== true;
  if (followed) return true;
  if (p.isInvisible === true) return false;
  return p.revealedAt === undefined || (p.flightElapsed ?? 0) - p.revealedAt >= sense.revealLateSec;
}

/**
 * Mr. Eyeball beat: seconds between spits at the current cooldown tick rate.
 */
export function eyeballBeatSec(fighters: readonly FighterState[], w: Readonly<Winion>): number {
  return WINION_EYEBALL_COOLDOWN_SEC / winionRitualSpeed(fighters, w);
}

/**
 * Seconds until `w` spits its next eyeball at the current beat (its spit clock counts down
 * in cooldown seconds, run faster by the Ritual). Read off the Winion's rhythm: the eyeball
 * itself is aimed at the spot its target stands on at that moment.
 */
export function nextSpitIn(w: Readonly<Winion>, fighters: readonly FighterState[]): number {
  return Math.max(0, w.attackTimer) / winionRitualSpeed(fighters, w);
}

// =====================================================================================
// Skelly Belly: Bone Walls as cover, skeletons as lanes to keep out of
// =====================================================================================

/**
 * How far to either side of its middle `wall`'s bones really reach: its outer femurs end a little short of its
 * `halfWidth` (simulation.boneWallHitsPoint), so a ball just past them flies by
 */
const boneWallReach = (wall: Readonly<BoneWall>): number => (wall.halfWidth * 1.18) / 1.25;

/** Seconds until `p` first touches `wall` (0: touching it now), or null if it passes beside it or already has */
function boneWallTouchIn(p: Readonly<Projectile>, wall: Readonly<BoneWall>, wallHalf: number): number | null {
  const dirZ = Math.sign(p.vz);
  const across = Math.abs(ballXAfter(p, ballArrivalSec(p, wall.z), 1, wallHalf) - wall.x);
  // Its C bows toward the shooter, most in the middle
  const bow = 0.22 - Math.min(1, across / (wall.halfWidth / 1.25)) * 0.16;
  const backZ = wall.z + dirZ * (wall.halfDepth - bow + p.radius);
  if ((backZ - p.z) * dirZ <= 0) return null;
  const tIn = Math.max(0, ballArrivalSec(p, wall.z - dirZ * (wall.halfDepth + bow + p.radius)));
  const tOut = ballArrivalSec(p, backZ);
  // (exact, no margin: a ball that only grazes the bones takes the hit too, and the one behind it gets through)
  const reach = boneWallReach(wall) + (p.halfWidth ?? p.radius);
  const offIn = ballXAfter(p, tIn, 1, wallHalf) - wall.x;
  if (Math.abs(offIn) <= reach) return tIn;
  // Drifting in from the side while it is level with the bones
  const offOut = ballXAfter(p, tOut, 1, wallHalf) - wall.x;
  if (offIn * offOut > 0 && Math.abs(offOut) > reach) return null;
  return tIn + ((tOut - tIn) * (Math.abs(offIn) - reach)) / Math.abs(offOut - offIn);
}

/** Seconds into its thrust a Tentacle Slap from `startZ` at a target on `targetZ` gets to `wall` (Infinity: never) */
function whipReachesWallIn(wall: Readonly<BoneWall>, startZ: number, targetZ: number, facingZ: number): number {
  const dir = facingZ >= 0 ? 1 : -1;
  const span = (tentacleWhipEndZ(targetZ, dir) - startZ) * dir;
  const face = (wall.z - dir * wall.halfDepth - startZ) * dir;
  return span > 1e-3 && face >= 0 && face <= span ? tentacleExtendTime(face / span) : Infinity;
}

export interface BoneWallReads {
  /** The shots our walls stop before they reach us */
  guarded: Set<Projectile>;
  /** The walls about to break, by id: in how many seconds, and on which shot (null: on a whip, a beam, burn, or a Skeleton) */
  broken: Map<number, { at: number; by: Projectile | null }>;
  /** Hits left on each active wall after all currently incoming shots and non-ball hits resolve */
  remainingHits: Map<number, number>;
}

/**
 * What `team`'s Bone Walls will do about `balls`, played out chronologically alongside active non-ball
 * wall hits (Sunray ticks, Hellfire wall burn ticks, extending Tentacle Slap, latched Skeleton swings).
 * A Bone Wall has hits (BONE_WALL_MAX_HITS = 2), not HP:
 * - Ordinary projectiles remove 1 hit and are absorbed (2 to break).
 * - Heavy / guard-piercing shots worth 2 hits (Sacred Sword, raging boulder, Fused Orb) break a 2-hit
 *   wall on contact and punch through worn down unless hits still remain or they hit their guard cap.
 * - Hellfire ticks 1 hit every HELLFIRE_TICK_SEC while crawling against the wall (taking 2 ticks & 2
 *   shrinks on a fresh 2-hit wall, extinguishing on its HELLFIRE_GUARD_ABSORB-th guard hit).
 * - Sunray ticks 1 hit every SUNRAY_TICK_SEC (2 ticks on a fresh 2-hit wall, no damage/size reduction).
 * - Shrapnel crumbles on the bones at 0 hit cost.
 */
export function boneWallReads(state: Readonly<GameState>, team: Team, balls: readonly Projectile[]): BoneWallReads {
  const guarded = new Set<Projectile>();
  const broken: BoneWallReads['broken'] = new Map();
  const hitsLeft = new Map<number, number>();
  type WallEvent =
    | { kind: 'nonball'; wall: BoneWall; at: number }
    | { kind: 'ball'; wall: BoneWall; at: number; p: Projectile };
  const events: WallEvent[] = [];
  const wallHalf = aiCourtOf(state).halfWidth;
  const meZ = state.fighters[team].z;
  const fighters = matchFighters(state);

  for (const wall of state.boneWalls) {
    if (!wall.active || wall.ownerTeam !== team || wall.hitsLeft <= 0) continue;
    const stands = wall.maxDuration - wall.age;
    hitsLeft.set(wall.id, wall.hitsLeft);

    // 1. Active enemy Sunray locked onto this wall (1 hit every SUNRAY_TICK_SEC)
    for (const f of fighters) {
      if (f.team === wall.ownerTeam || f.sunrayTimer <= 0 || f.sunrayWallId !== wall.id) continue;
      const first = Math.max(f.sunraySlideTimer, f.sunrayTickTimer);
      for (let k = 0; k < wall.hitsLeft; k++) {
        const at = first + k * SUNRAY_TICK_SEC;
        if (at <= f.sunrayTimer + 1e-6 && at < stands) events.push({ kind: 'nonball', wall, at });
      }
    }
    // 2. Active Hellfire lingering burn on this wall (1 hit every HELLFIRE_WALL_TICK_SEC)
    if (wall.hellfireBurnTimer > 0) {
      const first = Math.max(0, wall.hellfireBurnTickTimer);
      for (let k = 0; k < wall.hitsLeft; k++) {
        const at = first + k * HELLFIRE_WALL_TICK_SEC;
        if (at <= wall.hellfireBurnTimer + 1e-6 && at < stands) events.push({ kind: 'nonball', wall, at });
      }
    }
    // 3. Extending enemy Tentacle Slap down this wall's lane (thrust = 1 hit, halted sweep = 1 hit -> 2 hits total),
    //    or an active sweeping Tentacle Slap that hasn't hit this wall yet (1 hit)
    for (const e of state.skillEntities ?? []) {
      if (e.skillId !== 'tentacle_slap') continue;
      if (fighters.find((f) => f.id === e.ownerId)?.team === wall.ownerTeam) continue;
      if (e.state === 'extending' && !e.data.thrustResolved) {
        if (Number(e.data.blockedAt ?? -1) >= 0 || Number(e.data.wallPassedId ?? 0) === wall.id) continue;
        const laneHalf = TENTACLE_SLAP_HALF_WIDTH * Number(e.data.sizeMult ?? 1);
        if (Math.abs(wall.x - Number(e.data.laneX ?? e.position.x)) > laneHalf + wall.halfWidth) continue;
        const at = Math.max(0, whipReachesWallIn(wall, e.position.z, Number(e.data.targetZ ?? 0), e.facing.z) - e.elapsed);
        if (at < stands) {
          events.push({ kind: 'nonball', wall, at });
          if (at + SIMULATION_STEP_SEC < stands) events.push({ kind: 'nonball', wall, at: at + SIMULATION_STEP_SEC });
        }
      } else if (e.state === 'sweeping' && !e.hitTargetIds.includes(`wall:${wall.id}`)) {
        if (Number(e.data.wallPassedId ?? 0) === wall.id) {
          events.push({ kind: 'nonball', wall, at: 0 });
        }
      }
    }
    // 4. Latched enemy Skeletons hacking at this wall (1 hit per swing)
    for (const skel of state.skeletons) {
      if (!skel.active || !skel.latched || skel.ownerTeam === wall.ownerTeam || skel.latchTargetId !== wall.id) continue;
      const swingsLeft = Math.max(1, SKELETON_MAX_HITS - skel.hitCount);
      const first = Math.max(0, skel.swingTimer);
      for (let k = 0; k < Math.min(swingsLeft, wall.hitsLeft); k++) {
        const at = first + k * SKELETON_SWING_SEC;
        if (at < stands) events.push({ kind: 'nonball', wall, at });
      }
    }
    // 5. Incoming enemy projectiles
    for (const p of balls) {
      if (p.vz === 0 || p.isStuckSword || p.stuckWallId !== undefined || p.boneWallPassedId === wall.id) continue;
      if ((meZ - wall.z) * Math.sign(p.vz) <= 0) continue;
      const at = boneWallTouchIn(p, wall, wallHalf);
      if (at === null || at >= stands) continue;
      if (getAbilityId(p) === 'hellfire') {
        const t0 = at <= 1e-6 ? Math.max(0, p.wallTickTimer ?? 0) : at;
        const maxTicks = Math.min(wall.hitsLeft, HELLFIRE_GUARD_ABSORB);
        for (let k = 0; k < maxTicks; k++) {
          const tickAt = t0 + k * HELLFIRE_TICK_SEC;
          if (tickAt < stands) events.push({ kind: 'ball', wall, at: tickAt, p });
        }
      } else {
        events.push({ kind: 'ball', wall, at, p });
      }
    }
  }

  events.sort((a, b) => a.at - b.at || (a.kind === b.kind ? 0 : a.kind === 'nonball' ? -1 : 1));
  const guardsPassed = new Map<Projectile, number>();

  for (const ev of events) {
    const left = hitsLeft.get(ev.wall.id) ?? 0;
    if (left <= 0) continue;
    if (ev.kind === 'nonball') {
      const nextLeft = left - 1;
      hitsLeft.set(ev.wall.id, nextLeft);
      if (nextLeft <= 0) broken.set(ev.wall.id, { at: ev.at, by: null });
      continue;
    }
    const { p, wall, at } = ev;
    if (guarded.has(p)) continue;
    const power = boneWallHitPower(p);
    if (power === 0) {
      guarded.add(p);
      continue;
    }
    const passed = guardsPassed.get(p) ?? p.winionsDestroyed ?? 0;
    let stopped = true;
    if (getAbilityId(p) === 'hellfire') {
      const nextLeft = left - 1;
      const nextPassed = passed + 1;
      hitsLeft.set(wall.id, nextLeft);
      guardsPassed.set(p, nextPassed);
      if (nextLeft <= 0) broken.set(wall.id, { at, by: p });
      stopped = nextPassed >= HELLFIRE_GUARD_ABSORB;
    } else if (p.counterOrbOrigin === 'fused') {
      const nextLeft = Math.max(0, left - power);
      hitsLeft.set(wall.id, nextLeft);
      guardsPassed.set(p, passed + 1);
      if (nextLeft <= 0) broken.set(wall.id, { at, by: p });
      stopped = left > power || p.fusedGuardPierced === true || passed > 0;
    } else if (wearsDown(p)) {
      const nextLeft = Math.max(0, left - power);
      hitsLeft.set(wall.id, nextLeft);
      guardsPassed.set(p, passed + 1);
      if (nextLeft <= 0) broken.set(wall.id, { at, by: p });
      stopped = left > power || passed + 1 >= ULT_WINION_ABSORB;
    } else {
      const nextLeft = Math.max(0, left - power);
      hitsLeft.set(wall.id, nextLeft);
      if (nextLeft <= 0) broken.set(wall.id, { at, by: p });
      stopped = true;
    }
    if (stopped) guarded.add(p);
  }
  return { guarded, broken, remainingHits: hitsLeft };
}

/** Which of `balls` our own Bone Walls stop before they reach us (boneWallReads) */
export function boneWallGuarded(state: Readonly<GameState>, team: Team, balls: readonly Projectile[]): Set<Projectile> {
  return boneWallReads(state, team, balls).guarded;
}

/**
 * Whether every Winion/Bone Wall on a Sunray lane will expire naturally before the beam can
 * burn through it. Skilled Sun AIs can wait for those blockers rather than spend a ray.
 */
export function sunrayBlockerWillExpireBeforeBreak(
  state: Readonly<GameState>,
  team: Team,
  targetX: number,
): boolean {
  const sun = state.fighters[team];
  const enemyTeam: Team = team === 0 ? 1 : 0;
  const court = aiCourtOf(state);
  const beam = sunrayLaneBeam(sun, targetX, court);
  let blockers = 0;
  for (const winion of state.winions) {
    if (!winion.active || winion.ownerTeam !== enemyTeam || !sunrayHitsBody(beam, winion.x, winion.z, winion.radius)) {
      continue;
    }
    blockers += 1;
    if (WINION_LIFESPAN_SEC - winion.age > SUNRAY_TICK_SEC) return false;
  }
  for (const wall of state.boneWalls) {
    if (!wall.active || wall.ownerTeam !== enemyTeam || !sunrayHitsBody(beam, wall.x, wall.z, wall.halfWidth)) {
      continue;
    }
    blockers += 1;
    const ticks = Math.max(1, wall.hitsLeft);
    if (wall.maxDuration - wall.age > ticks * SUNRAY_TICK_SEC) return false;
  }
  return blockers > 0;
}

/** Requiem affects travel speed for the entire side, including during the release animation. */
function teamShotMultiplier(state: Readonly<GameState>, team: Team): number {
  return matchFighters(state).some(f => f.team === team && requiemInEffect(f)) ? REQUIEM_SKELETON_SPEED_MULT : 1;
}

/** Straight-line speed before deflections. Read the equipped Q and any active team boost. */
export function primaryShotSpeed(me: Readonly<FighterState>, state?: Readonly<GameState>): number {
  let speed = STANDARD_ATTACK_SPEED;
  switch (loadoutOf(me).Q) {
    case 'sacred_sword': speed = GK_SWORD_SPEED; break;
    case 'ink': speed = INK_GLOB_SPEED; break;
    case 'skeleton_ball': speed = SKELLY_BALL_SPEED; break;
    case 'hex_bolt': speed = WITCH_HEX_SPEED; break;
    case 'dash_ball': if (me.speedOfSoundTimer > 0) speed = SOS_Q_SPEED; break;
  }
  return state ? speed * teamShotMultiplier(state, me.team) : speed;
}

/** Earliest release of shot n if we keep firing. Ink may already be partway through a burst. */
export function wallShotDelay(me: Readonly<FighterState>, classic: boolean, shots: number): number {
  const kit = loadoutOf(me);
  let q = Math.max(0, classic ? me.qCooldown : me.attackTimer);
  let free = classic ? me.throwLockout : 0;
  if (kit.Q === 'ink') {
    if (shots <= me.inkBurstRemaining) return me.inkBurstTimer + (shots - 1) * INK_BURST_DELAY_SEC;
    const index = shots - me.inkBurstRemaining - 1;
    const burst = Math.max(1, INK_BURST_COUNT);
    return Math.max(q, free) + Math.floor(index / burst) * me.attackInterval + (index % burst) * INK_BURST_DELAY_SEC;
  }
  if (kit.W === 'yarnball') {
    // Q and W can both fire again before a long cooldown on the other runs out.
    let w = Math.max(0, me.wCooldown);
    let at = 0;
    for (let i = 0; i < shots; i++) {
      at = Math.max(free, Math.min(q, w));
      if (q <= w) q = at + me.attackInterval;
      else w = at + CAT_YARNBALL_COOLDOWN_SEC;
      free = classic ? at + CLASSIC_THROW_LOCKOUT : 0;
    }
    return at;
  }
  return Math.max(free, q) + (shots - 1) * me.attackInterval;
}

/**
 * Situational score for popping an enemy Bone Wall with Q (> 0 = worth
 * popping, <= 0 = leave alone). Breaking a Bone Wall early launches BONE_WALL_BREAK_SPAWN_SKELETONS (1)
 * invulnerable skeleton forward vs BONE_WALL_EXPIRE_SPAWN_SKELETONS (2) on natural expiration — denying 1
 * forward-launched skeleton — so this rewards breaking enemy Bone Walls when `me` can actually finish all
 * `hitsNeeded` hits before the wall expires (accounting for 2-hit Qs like Sacred Sword / raging mud,
 * multi-hit bursts like Ink / Cat Q+W / Speed of Sound, and multi-cycle 1-hit Qs), while avoiding futile
 * chips on a 2-hit wall about to expire or pops while already overwhelmed by enemy skeletons.
 */
export function enemyBoneWallPopScore(
  state: Readonly<GameState>,
  me: Readonly<FighterState>,
  opponent: Readonly<FighterState>,
  wall: Readonly<BoneWall>,
  hitsNeeded: number = wall.hitsLeft,
): number {
  if (!wall.active || wall.hitsLeft <= 0 || hitsNeeded <= 0 || wall.ownerTeam === me.team) return -Infinity;
  const remaining = Math.max(0, wall.maxDuration - wall.age);
  const myLoadout = loadoutOf(me);
  const qPower = myLoadout.Q === 'sacred_sword' || (myLoadout.Q === 'mud_throw' && isBoarRaging(me)) ? 2 : 1;
  const shotsNeeded = Math.max(1, Math.ceil(hitsNeeded / qPower));
  const classic = state.gameplayMode === 'classic';
  const qCd = Math.max(0, classic ? me.qCooldown : me.attackTimer);
  const ballTravelSec = Math.abs(wall.z - me.z) / primaryShotSpeed(me, state);
  const timeToBreak = wallShotDelay(me, classic, shotsNeeded) + ballTravelSec;

  const deniedSkels = Math.max(0, BONE_WALL_EXPIRE_SPAWN_SKELETONS - BONE_WALL_BREAK_SPAWN_SKELETONS);
  const guardsEnemy = Math.abs(wall.x - opponent.x) <= wall.halfWidth + opponent.radius + 0.35;
  const myUlt = myLoadout.E;
  const wallBlockedUlt =
    myUlt === 'tentacle_slap' || myUlt === 'sunray' || myUlt === 'hellfire_firestorm' || myUlt === 'rage';
  const blocksUlt =
    wallBlockedUlt &&
    me.ultCooldown <= 1.25 &&
    (Math.abs(wall.x - opponent.x) <= wall.halfWidth + 0.85 || Math.abs(wall.x - me.x) <= wall.halfWidth + 0.45);
  const requiemSpawner = opponent.skellyRequiem && remaining > 0.4;
  const inkBurstReady = myLoadout.Q === 'ink' && (qCd <= 0.25 || me.inkBurstRemaining > 0);
  const cheapQReady = inkBurstReady || (qCd <= 0.2 && (me.attackInterval <= 1.25 || qPower >= 2));

  // Too close to natural expiration to land all remaining hits needed to break it
  if (remaining <= timeToBreak + 0.05 && !blocksUlt) {
    return -2.0;
  }

  let score = 0;
  if (guardsEnemy) score += 3.0;
  if (requiemSpawner) score += 3.5;
  if (blocksUlt) score += 2.5;
  if (hitsNeeded === 1 && wall.maxHits > 1) {
    // Already chipped down to its final hit: easy finish
    score += 1.0;
  } else if (shotsNeeded >= 2 && !guardsEnemy && !blocksUlt && !requiemSpawner) {
    // Spending 2+ cycles on a non-blocking distant wall is less attractive than a 1-hit pop
    score -= (shotsNeeded - 1) * 0.9;
  }
  if (deniedSkels > 0) {
    // Breaking early denies `deniedSkels` forward-launched skeleton(s): reward popping early with Q
    score += deniedSkels * (cheapQReady ? 2.6 : 1.8);
    if (remaining >= timeToBreak + 0.8) score += 0.5 * deniedSkels;
  } else if (cheapQReady && (guardsEnemy || blocksUlt || requiemSpawner)) {
    score += 0.6;
  }

  // If breaking does NOT deny any skeletons, penalize popping distant non-threatening walls
  const distant = !guardsEnemy && !blocksUlt && !requiemSpawner && Math.abs(wall.x - opponent.x) > wall.halfWidth + opponent.radius + 0.5;
  if (deniedSkels <= 0 && distant) {
    score -= 3.5 + BONE_WALL_BREAK_SPAWN_SKELETONS * 0.5;
  }

  // Overwhelmed by active + airborne enemy skeletons: avoid launching another invulnerable forward-hopping
  // skeleton straight toward us off a non-critical wall
  let activeEnemySkels = 0;
  for (const s of state.skeletons) {
    if (s.active && s.ownerTeam !== me.team) activeEnemySkels += 1;
  }
  for (const b of state.skellyBounces) {
    if (b.team !== me.team && b.fizzledAt === undefined) activeEnemySkels += 1;
  }
  if (activeEnemySkels >= (deniedSkels > 0 ? 3 : 2) && !requiemSpawner && !blocksUlt) {
    score -= 2.4 + BONE_WALL_BREAK_SPAWN_SKELETONS * 0.8;
  }
  return score;
}

/** Highest-scoring enemy Bone Wall worth popping with Q right now, or null if none should be popped. */
export function bestEnemyBoneWallToPop(
  state: Readonly<GameState>,
  me: Readonly<FighterState>,
  opponent: Readonly<FighterState>,
): BoneWall | null {
  let best: BoneWall | null = null;
  let bestScore = 0;
  let reads: BoneWallReads | null = null;
  for (const wall of state.boneWalls) {
    if (!wall.active || wall.ownerTeam === me.team) continue;
    // Skip walls our in-flight shots, whip, beam, burn, or skeletons will already break; otherwise
    // score using the remaining hits still needed after in-flight attacks land.
    reads ??= boneWallReads(state, wall.ownerTeam, state.projectiles.filter((p) => p.ownerTeam === me.team));
    if (reads.broken.has(wall.id)) continue;
    const hitsNeeded = reads.remainingHits.get(wall.id) ?? wall.hitsLeft;
    const score = enemyBoneWallPopScore(state, me, opponent, wall, hitsNeeded);
    if (score > bestScore) {
      bestScore = score;
      best = wall;
    }
  }
  return best;
}

/** Deterministic uniform `[0, 1)` roll keyed once per `(wallId, fighterId)` for per-wall AI discipline */
function wallDecisionHash01(wallId: number, fighterId: number): number {
  let h = (Math.imul(wallId ^ 0x9e3779b9, 2654435761) ^ Math.imul(fighterId + 173, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

/**
 * Nearest standing enemy Bone Wall sitting directly in `laneX` that would halt a Tentacle Slap thrust
 * (ignoring walls that will expire or be broken by our own already-in-flight projectiles/attacks before
 * the whip arrives), or null if the lane is clear.
 */
export function blockingTentacleBoneWall(
  state: Readonly<GameState>,
  hen: Readonly<FighterState>,
  laneX: number,
  targetZ: number,
): BoneWall | null {
  const dir = hen.facingZ;
  const startZ = tentacleWhipStartZ(hen.z, dir);
  let reads: BoneWallReads | null = null;
  let nearest: BoneWall | null = null;
  let nearestReach = Infinity;
  for (const wall of state.boneWalls) {
    if (!wall.active || wall.ownerTeam === hen.team || wall.hitsLeft <= 0) continue;
    if (Math.abs(wall.x - laneX) > TENTACLE_SLAP_HALF_WIDTH + wall.halfWidth) continue;
    const reachesIn = whipReachesWallIn(wall, startZ, targetZ, dir);
    // (one that crumbles before the whip gets there is in nobody's way)
    if (reachesIn >= wall.maxDuration - wall.age) continue;
    // (one our own in-flight Ink globs / attacks are already about to break before the whip arrives is clear too)
    reads ??= boneWallReads(state, wall.ownerTeam, state.projectiles.filter((p) => p.ownerTeam === hen.team));
    const breaks = reads.broken.get(wall.id);
    if (breaks && breaks.at <= reachesIn - 0.02) continue;
    if (reachesIn < nearestReach) {
      nearestReach = reachesIn;
      nearest = wall;
    }
  }
  return nearest;
}

/**
 * True when a standing enemy Bone Wall sits directly in `laneX` and would halt a Tentacle Slap thrust
 * (unless it will expire or our own already-in-flight projectiles/attacks will break it before the whip arrives).
 */
export function wallBlocksTentacleLane(
  state: Readonly<GameState>,
  hen: Readonly<FighterState>,
  laneX: number,
  targetZ: number,
): boolean {
  return blockingTentacleBoneWall(state, hen, laneX, targetZ) !== null;
}

/**
 * Whether deliberately spending Tentacle Slap (thrust 1 + sweep 1 = 2 hits, instant break in 1 cast)
 * on a blocking Bone Wall is actually worth the 5s E cooldown.
 *
 * Mostly NO: Ink Q breaks 2-hit Bone Walls cleanly while saving Tentacle Slap for 16+ dmg kill pressure.
 * Returns true only in rare high-value spots when Ink Q is on cooldown and cannot handle the wall in time:
 *  1. An enemy Skelly Belly is actively channeling Requiem and this wall is churning out Requiem skeletons
 *     every 0.75s (smashing it immediately shuts down the skeleton factory).
 *  2. In 2v2, a live teammate's active Sunray is truncated by this wall, or a friendly Hellfire column is
 *     actively stuck crawling against it (smashing the wall immediately unleashes their ultimate).
 */
export function tentacleSlapWorthBreakingWall(
  state: Readonly<GameState>,
  hen: Readonly<FighterState>,
  wall: Readonly<BoneWall>,
  targetZ: number,
): boolean {
  if (tentacleWouldBeStunnedByWall(state, hen, wall.x, targetZ)) return false;
  const dir = hen.facingZ;
  const reachesIn = whipReachesWallIn(wall, tentacleWhipStartZ(hen.z, dir), targetZ, dir);
  const remaining = wall.maxDuration - wall.age;
  // Wall is about to expire on its own: never spend E on it
  if (remaining <= reachesIn + 0.35) return false;
  // If Ink Q is mid-burst, ready, or about to come off cooldown, always break the wall with Ink instead
  const classic = state.gameplayMode === 'classic';
  const inkReadyIn = hen.inkBurstRemaining > 0 ? hen.inkBurstTimer : classic ? hen.qCooldown : hen.attackTimer;
  if (hen.inkBurstRemaining > 0 || inkReadyIn <= 0.9) return false;

  const fighters = matchFighters(state);
  // 1. Active Requiem spawner wall: stops rapid Requiem skeleton pops when Ink can't arrive in time
  const enemyRequiem = fighters.some((f) => f.team === wall.ownerTeam && f.hp > 0 && f.skellyRequiem);
  if (
    enemyRequiem &&
    remaining >= REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC * 1.15 &&
    inkReadyIn >= Math.min(remaining, REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC * 1.35)
  ) {
    return true;
  }

  // 2. 2v2: a teammate's active Sunray or Hellfire is currently blocked/crawling against this exact wall
  for (const ally of fighters) {
    if (ally.team !== hen.team || ally.id === hen.id || ally.hp <= 0) continue;
    if (ally.sunrayTimer > 0.45 && ally.sunrayWallId === wall.id) return true;
  }
  for (const p of state.projectiles) {
    if (
      p.ownerTeam === hen.team &&
      p.burnShared === true &&
      Math.abs(p.x - wall.x) <= (p.halfWidth ?? p.radius) + wall.halfWidth + 0.35 &&
      Math.abs(p.z - wall.z) <= p.radius + wall.halfDepth + 0.35
    ) {
      return true;
    }
  }
  return false;
}

export interface TentacleWallDecision {
  /** True when the AI holds Tentacle Slap because the Bone Wall blocks the lane */
  blocked: boolean;
  /** True when the AI intentionally chooses to smash this Bone Wall with Tentacle Slap (thrust + sweep) */
  shouldBreak: boolean;
}

/**
 * Difficulty-scaled Tentacle Slap vs. Bone Wall decision shared by the scripted AI, observation, and policy net:
 *  - `readsWallBreak` (Sweaty / Perfect): checks the rare high-value spots where smashing the wall with E
 *    (thrust + sweep = 2 hits) is genuinely optimal (`tentacleSlapWorthBreakingWall`; mostly false).
 *  - `wallDiscipline` (Chill 0.20 · Normal 0.60 · Sweaty 0.92 · Perfect 1.00): deterministic once-per-wall
 *    chance to hold E and break the wall with Ink instead of wasting Tentacle Slap into it.
 */
export function tentacleWallDecision(
  state: Readonly<GameState>,
  hen: Readonly<FighterState>,
  laneX: number,
  targetZ: number,
  wallDiscipline: number,
  readsWallBreak: boolean,
): TentacleWallDecision {
  const wall = blockingTentacleBoneWall(state, hen, laneX, targetZ);
  if (!wall) return { blocked: false, shouldBreak: false };
  if (readsWallBreak && tentacleSlapWorthBreakingWall(state, hen, wall, targetZ)) {
    return { blocked: false, shouldBreak: true };
  }
  if (wallDiscipline >= 1) return { blocked: true, shouldBreak: false };
  if (wallDiscipline <= 0) return { blocked: false, shouldBreak: false };
  return { blocked: wallDecisionHash01(wall.id, hen.id) < wallDiscipline, shouldBreak: false };
}

/** A planned Tentacle Slap will hit a multi-hit Bone Wall that survives the thrust and stun its Hentopius. */
export function tentacleWouldBeStunnedByWall(
  state: Readonly<GameState>,
  hen: Readonly<FighterState>,
  laneX: number,
  targetZ: number,
): boolean {
  if (!TENTACLE_BLOCKED_STUN_ENABLED) return false;
  const dir = hen.facingZ;
  const startZ = tentacleWhipStartZ(hen.z, dir);
  const endZ = tentacleWhipEndZ(targetZ, dir);
  const span = Math.abs(endZ - startZ);
  if (span <= 1e-3) return false;
  const activeSlap = findActiveExtendingSweepEntity(state, hen.team);
  const sizeMult = activeSlap ? activeSlap.sizeMult : 1;
  for (const wall of state.boneWalls) {
    if (!wall.active || wall.ownerTeam === hen.team) continue;
    if (Math.abs(wall.x - laneX) > TENTACLE_SLAP_HALF_WIDTH * sizeMult + wall.halfWidth) continue;
    const nearWall = ((wall.z - dir * wall.halfDepth) - startZ) * dir;
    if (nearWall < 0 || nearWall > span) continue;
    if (wall.hitsLeft > 1) return true;
  }
  return false;
}

/**
 * An enemy `'extending'` / `'sweep'` SkillEntity thrust gets blocked by `team`'s guards before it
 * lands: the 2nd of our Winions in its lane blocks it (counted on top of the ones it already went
 * through), and any Bone Wall in its lane blocks it outright. A blocked thrust is knocked back
 * before it sweeps, so it reaches neither us nor our sweep zone behind the block.
 */
export function slapSoakedBy(
  state: Readonly<GameState>,
  team: Team,
  slap: Readonly<ExtendingSweepThreatRead> | null,
): boolean {
  if (!slap) return false;
  const laneHalf = TENTACLE_SLAP_HALF_WIDTH * slap.sizeMult;
  let guards = slap.winionsKilled;
  for (const w of state.winions) {
    if (w.active && w.ownerTeam === team && Math.abs(w.x - slap.laneX) <= laneHalf + w.radius) guards += 1;
  }
  for (const bw of state.boneWalls) {
    if (!bw.active || bw.ownerTeam !== team || bw.id === slap.wallPassedId) continue;
    if (Math.abs(bw.x - slap.laneX) > laneHalf + bw.halfWidth) continue;
    // (winding out, it only stops at a wall still up when it gets there)
    const { entity } = slap;
    if (entity.state !== 'extending') return true;
    const reachesIn =
      whipReachesWallIn(bw, entity.position.z, Number(entity.data.targetZ ?? 0), entity.facing.z) - slap.elapsed;
    if (reachesIn < bw.maxDuration - bw.age) return true;
  }
  return guards >= TENTACLE_WINION_ABSORB;
}

/** Our own Bone Wall standing in front of us (we are behind it), or null */
export function coveringBoneWall(state: Readonly<GameState>, me: Readonly<FighterState>): BoneWall | null {
  let best: BoneWall | null = null;
  for (const bw of state.boneWalls) {
    if (!bw.active || bw.ownerTeam !== me.team) continue;
    if (Math.abs(bw.x - me.x) > bw.halfWidth - 0.15) continue;
    if (!best || Math.abs(bw.x - me.x) < Math.abs(best.x - me.x)) best = bw;
  }
  return best;
}

/**
 * How fast an enemy skeleton walks right now: its owner's Requiem in effect (ON, or its linger as his
 * arms come down) speeds it up REQUIEM_SKELETON_SPEED_MULT times, and inside the field of its target's
 * armed Solar Wind it crawls (the wind goes off as it walks in)
 */
export function skeletonSpeedOf(state: Readonly<GameState>, skel: Readonly<Skeleton>): number {
  const fighters = matchFighters(state);
  const foe =
    skel.targetSlot === undefined ? state.fighters[skel.ownerTeam === 0 ? 1 : 0] : fighters[skel.targetSlot];
  const owner = fighters[ownerSlotOf(skel)];
  return (
    SKELETON_SPEED *
    (owner && requiemInEffect(owner) ? REQUIEM_SKELETON_SPEED_MULT : 1) *
    (skeletonWindSun(skel, foe, fighters) !== null ? SOLAR_WIND_SPEED_MULT : 1)
  );
}

/** Enemy skeletons further out than this (seconds) are not worried about yet */
export const SKELETON_HORIZON_SEC = 2.5;

/**
 * An enemy skeleton, read like a ball: where it crosses our line and when (`tta` 0: within
 * reach or latched), how wide its latch reach is there, and how long it takes to pass. A latched
 * one lets go once we get `escapeHalf` away from it on our line, then marches on like any other
 * (out of its path it walks off past our baseline; back in it, it latches on again). A `hunter`
 * (raised by Requiem) walks straight at us instead: it arrives wherever we are, and never gives
 * up or walks off, so there is no lane to leave and no running it off (shoot it, or stop it).
 */
export interface SkeletonRead {
  id: number;
  x: number;
  arrivalX: number;
  tta: number;
  half: number;
  stay: number;
  latched: boolean;
  escapeHalf: number;
  hunter: boolean;
}

/**
 * Enemy skeletons coming at `me` (or latched on), soonest first. In a 2v2 one that is after our teammate
 * is only a lane to keep out of (it takes whoever steps into its reach): no hunter of ours, nor one
 * hacking at us
 */
export function enemySkeletons(state: Readonly<GameState>, me: Readonly<FighterState>): SkeletonRead[] {
  const out: SkeletonRead[] = [];
  const laneMax = aiCourtOf(state).playerMaxX;
  for (const s of state.skeletons) {
    if (!s.active || s.ownerTeam === me.team) continue;
    const reach = s.radius + me.radius + SKELETON_ENGAGE_RANGE;
    const dz = Math.abs(me.z - s.z);
    const breakDist = SKELETON_LATCH_BREAK_DIST + Math.max(0, me.radius - FIGHTER_RADIUS);
    const escapeHalf = Math.sqrt(Math.max(0.01, breakDist * breakDist - dz * dz)) + 0.2;
    const afterAlly = s.targetSlot !== undefined && s.targetSlot !== me.id;
    if (afterAlly && s.latched && s.latchTargetId === 0) continue;
    const hunter = isHunterSkeleton(s) && !afterAlly;
    // Latched on us (one hacking at a Mr. Eyeball of ours is read as on its way: it comes on once that is gone)
    if (s.latched && s.latchTargetId === 0) {
      out.push({ id: s.id, x: s.x, arrivalX: s.x, tta: 0, half: reach, stay: Infinity, latched: true, escapeHalf, hunter });
      continue;
    }
    const speed = skeletonSpeedOf(state, s);
    if (hunter) {
      // Straight at us: it gets to wherever we are once it has covered the distance
      const tta = Math.max(0, (Math.hypot(me.x - s.x, me.z - s.z) - reach) / speed);
      if (tta > SKELETON_HORIZON_SEC) continue;
      out.push({ id: s.id, x: s.x, arrivalX: me.x, tta, half: reach, stay: Infinity, latched: false, escapeHalf, hunter: true });
      continue;
    }
    const vz = s.dirZ * speed;
    if (Math.abs(vz) < 1e-6) continue;
    const forward = Math.sign(vz);
    const ahead = (me.z - s.z) * forward;
    // Walked past our line: it never turns back
    if (ahead < -reach) continue;
    // Dynamically integrate the skeleton's forward charge steering using SKELETON_MAX_CHARGE_DEG,
    // SKELETON_TURN_RAD_PER_SEC, and SKELETON_LOCK_AHEAD_Z (matching GameSimulation.updateSkeletons).
    const maxAngle = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
    const wallHalf = aiCourtOf(state).halfWidth;
    const maxX = wallHalf - s.radius;
    let simX = s.x;
    let simZ = s.z;
    let dirX = s.dirX;
    let dirZ = s.dirZ;
    let tta = 0;
    const stepDt = 0.1;
    for (let iter = 0; iter < 30 && tta < SKELETON_HORIZON_SEC - 1e-6; iter++) {
      const remZ = (me.z - simZ) * forward - reach;
      if (remZ <= 1e-4) break;
      const curVz = Math.max(0.1, dirZ * forward * speed);
      const dtStep = Math.min(stepDt, remZ / curVz, SKELETON_HORIZON_SEC - tta);
      if (dtStep <= 1e-6) break;
      const aheadZ = (me.z - simZ) * forward;
      if (aheadZ > SKELETON_LOCK_AHEAD_Z) {
        const desiredAngle = Math.max(-maxAngle, Math.min(maxAngle, Math.atan2(me.x - simX, aheadZ)));
        const currentAngle = Math.atan2(dirX, dirZ * forward);
        const maxTurn = SKELETON_TURN_RAD_PER_SEC * dtStep;
        const delta = Math.max(-maxTurn, Math.min(maxTurn, desiredAngle - currentAngle));
        const nextAngle = Math.max(-maxAngle, Math.min(maxAngle, currentAngle + delta));
        dirX = Math.sin(nextAngle);
        dirZ = forward * Math.cos(nextAngle);
      }
      simX = Math.max(-maxX, Math.min(maxX, simX + dirX * speed * dtStep));
      simZ += dirZ * speed * dtStep;
      tta += dtStep;
    }
    if ((me.z - simZ) * forward - reach > 0.08 || tta > SKELETON_HORIZON_SEC) continue;
    const arrivalX = Math.max(-laneMax, Math.min(laneMax, simX));
    const endVz = Math.max(0.1, Math.abs(dirZ * speed));
    out.push({ id: s.id, x: s.x, arrivalX, tta, half: reach, stay: (2 * reach) / endVz, latched: false, escapeHalf, hunter: false });
  }
  return out.sort((a, b) => a.tta - b.tta);
}

/** A skeleton lane as a timed lane (latched: the stretch it chases us within until it lets go) */
export function skeletonLane(r: Readonly<SkeletonRead>, soft: boolean): TimedLane {
  const lane = r.latched
    ? { a: r.x - r.escapeHalf, b: r.x + r.escapeHalf, from: 0, to: Infinity, cost: SKELETON_DAMAGE, tick: 0 }
    : timedLane(r.arrivalX - r.half - 0.15, r.arrivalX + r.half + 0.15, r.tta, r.stay, SKELETON_DAMAGE);
  return soft ? { ...lane, soft: true } : lane;
}

/** Step aside for a skeleton this close (seconds) to latching onto us */
export const SKELETON_REACT_SEC = 1.0;

/** A ball stopper (Flick, Aegis, Soul Siphon) goes up for a hunter this close (seconds) to latching on */
export const HUNTER_STOP_SEC = 0.35;

/**
 * An airborne enemy skeleton bounce (`state.skellyBounces`: Bone Wall forward launch, Q Skeleton Ball
 * knock-back, or Requiem payout). While `airTimer > 0` it is completely invulnerable (GK Swords, Flick,
 * Aegis, and projectiles cannot hit or banish it), so enemies must neither waste defensive stoppers nor
 * fire shots that arrive before touchdown — instead pre-positioning out of its predicted post-landing
 * lane or timing a cheap Q shot to arrive right after it hits the ground.
 */
export interface AirborneSkeletonRead {
  id: number;
  landX: number;
  landZ: number;
  airTimer: number;
  arrivalX: number;
  tta: number;
  half: number;
  stay: number;
  hunter: boolean;
  boneWall: boolean;
}

/**
 * Airborne enemy skeleton launches coming down toward `me`, soonest total arrival (`airTimer + marchSec`)
 * first. Integrates the same 24-deg forward steering as `enemySkeletons` from the landing spot `(b.x, b.z)`
 * and accounts for enemy Requiem speed boosts.
 */
export function enemyAirborneSkeletons(
  state: Readonly<GameState>,
  me: Readonly<FighterState>,
): AirborneSkeletonRead[] {
  if (state.skellyBounces.length === 0) return [];
  const out: AirborneSkeletonRead[] = [];
  const court = aiCourtOf(state);
  const laneMax = court.playerMaxX;
  const maxX = court.halfWidth - SKELETON_RADIUS;
  const maxAngle = (SKELETON_MAX_CHARGE_DEG * Math.PI) / 180;
  const fighters = matchFighters(state);
  const reach = SKELETON_RADIUS + me.radius + SKELETON_ENGAGE_RANGE;

  for (const b of state.skellyBounces) {
    if (b.team === me.team || b.fizzledAt !== undefined) continue;
    const airTimer = Math.max(0, b.airTimer);
    const owner = fighters[b.ownerSlot ?? b.team];
    const speed = SKELETON_SPEED * (owner && requiemInEffect(owner) ? REQUIEM_SKELETON_SPEED_MULT : 1);
    const hunter = b.hunter === true;
    const boneWall = b.boneWall === true;

    if (hunter) {
      const marchSec = Math.max(0, (Math.hypot(me.x - b.x, me.z - b.z) - reach) / speed);
      const tta = airTimer + marchSec;
      if (tta > SKELETON_HORIZON_SEC) continue;
      out.push({
        id: b.ballId,
        landX: b.x,
        landZ: b.z,
        airTimer,
        arrivalX: me.x,
        tta,
        half: reach,
        stay: Infinity,
        hunter: true,
        boneWall,
      });
      continue;
    }

    const forward = b.team === 0 ? -1 : 1;
    const aheadStart = (me.z - b.z) * forward;
    if (aheadStart < -reach) continue;
    const initDz = Math.max(1.5, aheadStart);
    const initAngle = Math.max(-maxAngle, Math.min(maxAngle, Math.atan2(me.x - b.x, initDz)));
    let simX = b.x;
    let simZ = b.z;
    let dirX = Math.sin(initAngle);
    let dirZ = forward * Math.cos(initAngle);
    let marchSec = 0;
    const stepDt = 0.1;
    const maxMarch = Math.max(0, SKELETON_HORIZON_SEC - airTimer);
    for (let iter = 0; iter < 30 && marchSec < maxMarch - 1e-6; iter++) {
      const remZ = (me.z - simZ) * forward - reach;
      if (remZ <= 1e-4) break;
      const curVz = Math.max(0.1, dirZ * forward * speed);
      const dtStep = Math.min(stepDt, remZ / curVz, maxMarch - marchSec);
      if (dtStep <= 1e-6) break;
      const aheadZ = (me.z - simZ) * forward;
      if (aheadZ > SKELETON_LOCK_AHEAD_Z) {
        const desiredAngle = Math.max(-maxAngle, Math.min(maxAngle, Math.atan2(me.x - simX, aheadZ)));
        const currentAngle = Math.atan2(dirX, dirZ * forward);
        const maxTurn = SKELETON_TURN_RAD_PER_SEC * dtStep;
        const delta = Math.max(-maxTurn, Math.min(maxTurn, desiredAngle - currentAngle));
        const nextAngle = Math.max(-maxAngle, Math.min(maxAngle, currentAngle + delta));
        dirX = Math.sin(nextAngle);
        dirZ = forward * Math.cos(nextAngle);
      }
      simX = Math.max(-maxX, Math.min(maxX, simX + dirX * speed * dtStep));
      simZ += dirZ * speed * dtStep;
      marchSec += dtStep;
    }
    const tta = airTimer + marchSec;
    if ((me.z - simZ) * forward - reach > 0.08 || tta > SKELETON_HORIZON_SEC) continue;
    const arrivalX = Math.max(-laneMax, Math.min(laneMax, simX));
    const endVz = Math.max(0.1, Math.abs(dirZ * speed));
    out.push({
      id: b.ballId,
      landX: b.x,
      landZ: b.z,
      airTimer,
      arrivalX,
      tta,
      half: reach,
      stay: (2 * reach) / endVz,
      hunter: false,
      boneWall,
    });
  }
  return out.sort((a, b) => a.tta - b.tta);
}

/**
 * Timed post-touchdown snipe for an airborne enemy skeleton launch (Bone Wall forward popout or Q
 * direct-hit hunter bounce): ONLY aligns to shoot when our Q shot will arrive *after* `airTimer`
 * touchdown (`attackReadyIn + shotTravelSec >= airTimer + 0.02`), avoiding wasted shots while the
 * popping skeleton is invulnerable in midair.
 */
export function airborneBounceSnipeX(
  bounces: readonly AirborneSkeletonRead[],
  me: Readonly<FighterState>,
  speed: number,
  ballLanes: readonly TimedLane[],
  attackReadyIn: number,
  lo: number,
  hi: number,
  state?: Readonly<GameState>,
): number | null {
  if (attackReadyIn > 0.28 || bounces.length === 0) return null;
  const shotSpeed = primaryShotSpeed(me, state);
  let best: AirborneSkeletonRead | null = null;
  for (const b of bounces) {
    if (!b.hunter && !b.boneWall) continue;
    if (b.tta > 1.65) continue;
    const shotTravelSec = Math.abs(me.z - b.landZ) / shotSpeed;
    // Never waste a shot that would pass through the skeleton while it is still invulnerable in the air
    if (attackReadyIn + shotTravelSec < b.airTimer + 0.02) continue;
    if (!best || (b.hunter && !best.hunter) || (b.hunter === best.hunter && b.tta < best.tta)) {
      best = b;
    }
  }
  if (!best) return null;
  const x = Math.max(lo, Math.min(hi, best.landX));
  if (wayCrossesLanes(me.x, x, speed, ballLanes)) return null;
  return x;
}

/**
 * Pre-emptive sidestep out of the predicted landing/march lane of a non-hunter airborne enemy skeleton
 * (such as a Bone Wall forward launch hopping 2-3u forward and 0.7u off-lane), keeping clear of incoming
 * balls (`ballLanes`). Returns the x to move to, or null when no airborne launch threatens our lane.
 */
export function airborneBounceEscapeX(
  bounces: readonly AirborneSkeletonRead[],
  fromX: number,
  speed: number,
  ballLanes: readonly TimedLane[],
  lo: number,
  hi: number,
): number | null {
  const reactSec = SKELETON_REACT_SEC + 0.35;
  const near = bounces.filter(
    (b) => !b.hunter && b.tta < reactSec && Math.abs(b.arrivalX - fromX) < b.half + 0.2,
  );
  if (near.length === 0) return null;
  const lanes: TimedLane[] = [...ballLanes];
  const edges: number[] = [];
  for (const b of bounces) {
    if (b.hunter) continue;
    const lane = timedLane(b.arrivalX - b.half - 0.15, b.arrivalX + b.half + 0.15, b.tta, b.stay, SKELETON_DAMAGE);
    lanes.push(lane);
    edges.push(lane.a - 0.02, lane.b + 0.02);
  }
  const spot = pickDodgeSpot(fromX, speed, lanes, edges, lo, hi);
  return spot === null ? null : spot.x;
}

/**
 * High-skill counterplay vs Skelly Belly's approaching Hunters: when an unlatched hunter is closing in
 * and our piercing Q is about to fire (and stepping into its lane doesn't cross any incoming ball),
 * step into its x-lane to snipe it cleanly before it latches.
 */
export function hunterSnipeX(
  reads: readonly SkeletonRead[],
  fromX: number,
  speed: number,
  ballLanes: readonly TimedLane[],
  attackReadyIn: number,
  lo: number,
  hi: number,
  maxTta = 1.4,
): number | null {
  if (attackReadyIn > 0.32) return null;
  let best: SkeletonRead | null = null;
  for (const r of reads) {
    if (!r.hunter || r.latched || r.tta > maxTta) continue;
    if (!best || r.tta < best.tta) best = r;
  }
  if (!best) return null;
  const x = Math.max(lo, Math.min(hi, best.x));
  if (wayCrossesLanes(fromX, x, speed, ballLanes)) return null;
  return x;
}

/** A hunter (raised by Requiem) latched on us, or about to: only a stopper or a ball gets rid of it */
export function hunterAtUs(reads: readonly SkeletonRead[]): boolean {
  return reads.some((r) => r.hunter && (r.latched || r.tta < HUNTER_STOP_SEC));
}

/**
 * Getting clear of enemy skeletons: run from one latched on us (it lets go once we are far enough
 * and marches on, its lane then kept clear like any other; never by a way a ball in `ballLanes` is
 * coming down, so the teacher also runs while a ball lands beside us), or step
 * out of the lane of one about to latch, to the best spot that also keeps out of the balls' lanes (`ballLanes`).
 * Hunters are left out: they follow us anywhere. Returns the x to go to, or null (no skeleton needs it).
 */
export function skeletonEscapeX(
  reads: readonly SkeletonRead[],
  fromX: number,
  vx: number,
  speed: number,
  ballLanes: readonly TimedLane[],
  lo: number,
  hi: number,
): number | null {
  const latched = reads.find((r) => r.latched && !r.hunter);
  if (latched) {
    // Keep running the way we already go when that way has room, else away from it, else the roomier side
    const room = (dir: number) => (dir > 0 ? hi - fromX : fromX - lo);
    const away = fromX >= latched.x ? 1 : -1;
    const going = Math.abs(vx) > speed * 0.3 ? Math.sign(vx) : 0;
    let dir = going !== 0 && room(going) > latched.escapeHalf * 0.6 ? going : away;
    if (room(dir) < latched.escapeHalf * 0.6) dir = -dir;
    const runTo = (d: number) => Math.max(lo, Math.min(hi, fromX + d * (latched.escapeHalf + 0.3)));
    // Never run into a ball on the way: out past it when its lane covers where we would stop, else the
    // other side when that is clear, else stay (a swing costs less than a ball)
    const clearRun = (d: number): number | null => {
      const stops = [runTo(d)];
      for (const lane of ballLanes) {
        const edge = d > 0 ? lane.b + 0.02 : lane.a - 0.02;
        if ((edge - stops[0]) * d > 0 && edge >= lo && edge <= hi) stops.push(edge);
      }
      stops.sort((p, q) => Math.abs(p - fromX) - Math.abs(q - fromX));
      return stops.find((x) => !wayCrossesLanes(fromX, x, speed, ballLanes)) ?? null;
    };
    const run = clearRun(dir);
    if (run !== null) return run;
    return room(-dir) >= latched.escapeHalf * 0.6 ? clearRun(-dir) : null;
  }
  const near = reads.filter((r) => !r.hunter && r.tta < SKELETON_REACT_SEC && Math.abs(r.arrivalX - fromX) < r.half + 0.15);
  if (near.length === 0) return null;
  const lanes: TimedLane[] = [...ballLanes];
  const edges: number[] = [];
  for (const r of reads) {
    if (r.hunter) continue;
    const lane = skeletonLane(r, false);
    lanes.push(lane);
    edges.push(lane.a - 0.02, lane.b + 0.02);
  }
  const spot = pickDodgeSpot(fromX, speed, lanes, edges, lo, hi);
  return spot === null ? null : spot.x;
}

// =====================================================================================
// Skelly Belly's Requiem (aura farming: no cooldown, but he crawls at REQUIEM_SPEED_MULT and has
// no Q / W while it plays nor for REQUIEM_QW_UNLOCK_SEC after)
//
// The plan is an army call, not a trickle, and the same in Auto and Classic: farm skulls first
// (Skeleton Balls on cooldown while he dodges, and he hides behind the Bone Wall whenever it
// stands; the wall goes up whenever W is ready, as Auto casts it). It only goes on when it pays:
// a Bone Wall of his standing in his lane (it pops a Skeleton every
// REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC while it plays, and covers the crawl) with REQUIEM_WALL_MIN_SKULLS
// skulls ready to raise beside it, or REQUIEM_PAYOFF_SKULLS
// skulls ready to raise once the army is there (or the clock, or a skull timing out, calls it).
// One or two skulls never do, about to time out or not: they are not worth the crawl and the tied
// hands. Once on, it plays while it pays (skulls left to raise, or a wall of his standing):
// stopping early costs the arms-down lock and a fresh start (the countdowns never start ready).
// His skeletons alone never keep it on: they fight on without it (a raised hunter still chases),
// only without its REQUIEM_SKELETON_SPEED_MULT boost, while he gets his full speed and Skeleton Balls
// back. With neither left it goes off at once, the same at every difficulty (a plan, read off the
// live state: no late look, no hesitation); only dropping the crawl for a hit or a fist is a reaction.
// =====================================================================================

/**
 * Skulls a Requiem waits for: an 8-skull army under the 10-skull cap (one hunter every 0.5s, a 4s
 * call). With oldest-first revives, Skelly Belly can patiently farm up to 8 skulls (or behind a fresh
 * Bone Wall) without panic-calling Requiem early for a distant expiring skull.
 */
export const REQUIEM_ARMY_SKULLS = 8;
/** At this much HP or less he may not live to see the full army: he calls it at... */
export const REQUIEM_LOW_HP = 50;
/** ...this many skulls instead */
export const REQUIEM_LOW_HP_ARMY = 4;
/** Hunters still out (an army raised a moment ago, the Requiem dropped to dodge) and this many skulls left: finish raising it */
export const REQUIEM_RESUME_SKULLS = 2;
/**
 * A Requiem with no wall of his to pop Skeletons pays for its crawl and tied hands only with at least
 * this many skulls ready to raise (buried, see revivableSkulls): one or two never start it, about to
 * time out or not
 */
export const REQUIEM_PAYOFF_SKULLS = 3;
/** A Bone Wall of his pays for a Requiem while it stands long enough for this many of its pops */
export const REQUIEM_WALL_PAYOFF_POPS = 2;
/**
 * ...and only with at least this many skulls ready to raise (buried, see revivableSkulls) beside it: the wall
 * goes down on its first hit, often before its first pop, and a call with nothing to raise is then only tied hands
 */
export const REQUIEM_WALL_MIN_SKULLS = 1;
/** Skulls are worth nothing at the buzzer: late in the match, raise what lies there (at least this many)... */
export const REQUIEM_LATE_MIN_SKULLS = 2;
/** ...once the clock is down to the raising itself plus this long (the hunters still have to walk and swing) */
export const REQUIEM_LATE_SLACK_SEC = 6;
/**
 * A Bone Wall covers a Requiem while it can still take a hit and stands at least this long: a
 * fresh one (it stands BONE_WALL_DURATION_SEC), so the crawl starts right after it rises
 */
export const REQUIEM_COVER_SEC = 3;

/**
 * Our skeletons still on their way (not latched on anyone): what a Requiem's speed-up
 * (REQUIEM_SKELETON_SPEED_MULT) rushes. A latched one is swinging already; speed does nothing for it
 */
export function skeletonsOnTheirWay(state: Readonly<GameState>, team: Team): number {
  let n = 0;
  for (const sk of state.skeletons) if (sk.active && sk.ownerTeam === team && !sk.latched) n++;
  return n;
}

/** Hunters of ours (raised by Requiem) still on the field */
export function huntersOut(state: Readonly<GameState>, team: Team): boolean {
  for (const sk of state.skeletons) if (sk.active && sk.ownerTeam === team && sk.revived) return true;
  return false;
}

/** Our own Bone Wall nearest `x` (cover to stand behind), or null */
export function ownBoneWall(state: Readonly<GameState>, team: Team, x: number): BoneWall | null {
  let best: BoneWall | null = null;
  for (const bw of state.boneWalls) {
    if (bw.active && bw.ownerTeam === team && (!best || Math.abs(bw.x - x) < Math.abs(best.x - x))) best = bw;
  }
  return best;
}

/** A Bone Wall that will still guard a Requiem started now (hits left, and most of its time left standing) */
export function wallCoversRequiem(wall: Readonly<BoneWall> | null): boolean {
  return wall !== null && wall.hitsLeft > 0 && wall.maxDuration - wall.age >= REQUIEM_COVER_SEC;
}

/**
 * Our skulls a Requiem could raise right now: on the ground and buried (not still flying off a back
 * wall or burying), not cremated
 */
export function revivableSkulls(state: Readonly<GameState>, team: Team): number {
  let n = 0;
  for (const sk of state.skulls) {
    if (sk.active && sk.ownerTeam === team && sk.state !== 'transitioning' && sk.state !== 'cremated') n++;
  }
  return n;
}

/**
 * A Bone Wall of ours pays for a Requiem started now, with safe spacing: it can still take a hit,
 * stands long enough for REQUIEM_WALL_PAYOFF_POPS of its pops (the first comes
 * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC after the call), he stands in its lane (`x`), behind it
 * for the crawl, and REQUIEM_WALL_MIN_SKULLS skulls lie ready to raise (`revivable`, revivableSkulls):
 * the wall alone never pays, whatever that is tuned to
 */
export function wallPaysRequiem(wall: Readonly<BoneWall> | null, x: number, revivable: number): boolean {
  return (
    revivable >= Math.max(1, REQUIEM_WALL_MIN_SKULLS) &&
    wall !== null &&
    wall.active &&
    wall.hitsLeft > 0 &&
    wall.maxDuration - wall.age >= REQUIEM_WALL_PAYOFF_POPS * REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC &&
    Math.abs(x - wall.x) <= wall.halfWidth
  );
}

/**
 * Skulls the army waits for at `hp`: `army` (REQUIEM_ARMY_SKULLS at full skill; the scripted
 * Chill / Normal call theirs sooner), down to REQUIEM_LOW_HP_ARMY once he is at REQUIEM_LOW_HP
 * or less (skulls are worth nothing to a beaten Skelly Belly)
 */
export function requiemArmyAt(hp: number, army = REQUIEM_ARMY_SKULLS): number {
  return hp <= REQUIEM_LOW_HP ? Math.min(army, REQUIEM_LOW_HP_ARMY) : army;
}

/** Late enough that whatever skulls lie on the field are raised now, wall or no wall */
export function requiemLate(skulls: number, timeRemaining: number): boolean {
  return skulls >= REQUIEM_LATE_MIN_SKULLS && timeRemaining <= skulls * REQUIEM_REVIVE_INTERVAL_SEC + REQUIEM_LATE_SLACK_SEC;
}

/**
 * Slack on top of the first revive beat (REQUIEM_REVIVE_INTERVAL_SEC) before the oldest skull would
 * time out (SKULL_LIFESPAN_SEC). Because Requiem always revives the soonest-to-expire skull first
 * (and revives at 0.5s/skull, faster than Q spawns new skulls), rescuing the oldest skull in time
 * automatically outruns every younger skull behind it—no need to scale the lead by total skull count.
 */
export const REQUIEM_EXPIRY_SLACK_SEC = 1.0;

/**
 * Seconds until the first of `team`'s revivable Skull Markers times out unrevived (its
 * `lifeTimer`), Infinity with none. Skulls still being buried have not started their lifespan.
 */
export function soonestSkullExpiry(state: Readonly<GameState>, team: Team): number {
  let soonest = Infinity;
  for (const sk of state.skulls) {
    if (!sk.active || sk.ownerTeam !== team || sk.state === 'transitioning' || sk.state === 'cremated') continue;
    if (sk.lifeTimer < soonest) soonest = sk.lifeTimer;
  }
  return soonest;
}

/**
 * The oldest skull will ascend unrevived unless the Requiem starts soon: oldest-first revive only
 * needs one beat (REQUIEM_REVIVE_INTERVAL_SEC) plus REQUIEM_EXPIRY_SLACK_SEC to rescue it (once it
 * pays: requiemArmyReady wants REQUIEM_PAYOFF_SKULLS ready to raise, so one or two never do).
 */
export function requiemExpiring(skulls: number, soonestExpiry: number): boolean {
  return skulls >= 1 && soonestExpiry <= REQUIEM_REVIVE_INTERVAL_SEC + REQUIEM_EXPIRY_SLACK_SEC;
}

/**
 * Enough skulls lie on the field to call the army: `army` of them (see requiemArmyAt; capped by
 * what the field can hold), the rest of an army whose hunters are still out, whatever is there
 * once the clock is running out, or before a skull times out (`soonestExpiry`, soonestSkullExpiry).
 * Never under REQUIEM_PAYOFF_SKULLS ready to raise (`revivable`, revivableSkulls): one or two
 * skulls are not worth it, about to time out or not.
 */
export function requiemArmyReady(
  skulls: number,
  hunters: boolean,
  timeRemaining: number,
  army = REQUIEM_ARMY_SKULLS,
  soonestExpiry = Infinity,
  revivable = skulls,
): boolean {
  if (revivable < REQUIEM_PAYOFF_SKULLS) return false;
  if (skulls >= Math.min(army, SKULL_MAX_PER_TEAM)) return true;
  if (hunters && skulls >= REQUIEM_RESUME_SKULLS) return true;
  return requiemLate(skulls, timeRemaining) || requiemExpiring(skulls, soonestExpiry);
}

/**
 * A Requiem worth starting now: a Bone Wall of his pays for it (wallPaysRequiem: it pops Skeletons
 * while it plays and guards him, with REQUIEM_WALL_MIN_SKULLS ready to raise); or, with no such wall,
 * the army of skulls is ready (REQUIEM_PAYOFF_SKULLS at the very least) and either enough buried skulls
 * are already ready to reach the army target (revivable >= min(army, SKULL_MAX_PER_TEAM), so extra
 * skulls don't overflow the cap) or the clock running out / a skull about to time out calls it now.
 * Otherwise it waits for the next wall (Auto raises it the moment W is ready, Classic presses it),
 * farming on meanwhile. `x`: where he stands (the wall's lane).
 */
export function requiemWorthStarting(
  skulls: number,
  hunters: boolean,
  timeRemaining: number,
  wall: Readonly<BoneWall> | null,
  army = REQUIEM_ARMY_SKULLS,
  soonestExpiry = Infinity,
  x = wall?.x ?? 0,
  revivable = skulls,
): boolean {
  if (wallPaysRequiem(wall, x, revivable)) return true;
  if (!requiemArmyReady(skulls, hunters, timeRemaining, army, soonestExpiry, revivable)) return false;
  if (revivable >= Math.min(army, SKULL_MAX_PER_TEAM)) return true;
  return requiemLate(skulls, timeRemaining) || requiemExpiring(skulls, soonestExpiry);
}

/**
 * The army is ready and W is up with no wall of his paying for the Requiem: raise the wall first,
 * then the Requiem (it only holds the call for the tick the wall takes to rise). `wDisabled`
 * (FighterHud.wDisabled, a W-off replay): no wall is coming, so there is nothing to hold it for.
 */
export function requiemWallFirst(
  skulls: number,
  hunters: boolean,
  timeRemaining: number,
  wall: Readonly<BoneWall> | null,
  wCooldown: number,
  army = REQUIEM_ARMY_SKULLS,
  soonestExpiry = Infinity,
  x = wall?.x ?? 0,
  revivable = skulls,
  wDisabled = false,
): boolean {
  return (
    !wDisabled &&
    wCooldown <= 0 &&
    !wallPaysRequiem(wall, x, revivable) &&
    requiemArmyReady(skulls, hunters, timeRemaining, army, soonestExpiry, revivable)
  );
}

/**
 * A running Requiem worth keeping on: skulls left to raise (flying and still burying ones included)
 * or a Bone Wall of his standing to pop Skeletons. His skeletons alone never keep it on (they fight
 * on without it, only slower); with neither left, straight back to Skeleton Balls
 */
export function requiemWorthKeeping(skulls: number, wallUp = false): boolean {
  return skulls > 0 || wallUp;
}

/** Skelly Belly's hands are busy: Requiem on, or his arms still coming down after it (no Q / W) */
export function skellyHandsBusy(me: Readonly<FighterState>): boolean {
  return me.skellyRequiem || me.skellyHandsLockTimer > 0;
}

// =====================================================================================
// Timing the big commitments
// =====================================================================================

/**
 * Seconds the opponent's ball stopper stays down, for a Rage to wait on: Solar Wind (it slows,
 * bends and shrinks the mud) and Flick (it bats a boulder straight back). 0 = it could stop a
 * ball right now; Infinity = no stopper worth waiting for (the Divine Aegis is held for the
 * Rage itself, so it is dodged, not waited out; a Soul Siphon eats one boulder at most).
 */
export function ballStopperDownFor(
  foe: Readonly<FighterState>,
  state?: Readonly<GameState>,
): number {
  const wSkillId = loadoutOf(foe).W ?? getWarriorLoadout(foe.warriorId).W?.skillId ?? null;
  if (wSkillId === 'solar_wind') return foe.sunWindArmed ? 0 : Math.max(foe.wCooldown, abilityLockTime(foe));
  if (wSkillId === 'flick') {
    // Armed (waiting for its trigger) or live: either way the next ball gets flicked
    const activeReflector = state
      ? findActiveReflectorEntity(state, foe.team) !== null ||
        (state.skillEntities ?? []).some((e) => e.ownerId === foe.team && e.skillId === 'flick_armed' && e.state === 'active')
      : foe.tentacleFlickArmed;
    return activeReflector ? 0 : Math.max(foe.wCooldown, abilityLockTime(foe));
  }
  return Infinity;
}

/** A Rage needs this long with the stopper down: the dash in plus the first boulders */
export const RAGE_WINDOW_SEC = 2.0;

/**
 * A good moment to Rage: they are pinned (a Sun rooted in his Sunray, a slowed/cramped target), or
 * their ball stopper stays down long enough for the boulders to get through (never into an active
 * supersonic Speed of Sound barrage, which outruns the boulders and shreds the Rage shield).
 */
export function rageWindowOpen(state: Readonly<GameState>, foe: Readonly<FighterState>): boolean {
  return rageWindowRead(isPinned(state, foe), ballStopperDownFor(foe, state), foe.speedOfSoundTimer,
    foe.sunWindArmed, foe.sunWindTimer);
}

/** The observation passes perceived timers so lower difficulties can still miss a barrage. */
export function rageWindowRead(pinned: boolean, stopperDown: number, barrage: number, windArmed: boolean, windLeft: number): boolean {
  if (barrage > 0 || (windArmed && (windLeft <= 0 || windLeft >= 1.1))) return false;
  return pinned || stopperDown >= RAGE_WINDOW_SEC;
}

/**
 * Seconds until `foe` can punish someone rooted in a channel (a Sunray) with a hit that lands
 * on a body that can't step aside: a Rage (aimed boulders) or God's Hand (it also cuts the
 * channel short). 0 = right now (a Rage already running counts too); Infinity = no such punish, or none
 * that could still land before the time is up.
 */
export function rootPunishIn(state: Readonly<GameState>, foe: Readonly<FighterState>): number {
  const eSkillId = loadoutOf(foe).E;
  const castIn = Math.max(foe.ultCooldown, abilityLockTime(foe));
  /** One that takes `sec` to hurt, unless the time is up first */
  const inTime = (sec: number) => (castIn + sec > playTimeLeft(state) ? Infinity : castIn);
  if (eSkillId === 'rage') return state.fightersHud[foe.team].boarRaging ? 0 : inTime(RAGE_WINDOW_SEC);
  if (eSkillId === 'gods_hand') {
    return hasFighterCastLock(state, foe.team) || findActiveCancelerThreat(state, foe.team) !== null
      ? 0
      : inTime(GODS_HAND_RAISE_SEC + GODS_HAND_LAUNCH_SEC / teamShotMultiplier(state, foe.team));
  }
  return Infinity;
}

/** Fixed seconds scale for the trained root-punish input. */
export const ROOT_PUNISH_SCALE_SEC = 3;

/**
 * How far ahead `foe`'s root punish (rootPunishIn) keeps a Sun out of his Sunray. A Rage: the whole beam. God's
 * Hand: only until he could drop the beam (SUNRAY_CANCEL_DELAY_SEC): one cast on him later than that leaves him
 * its whole tell to cancel and walk out from under it. He never beams into a ready one, not even to end a wait:
 * rooted, he takes it for certain. God's Knight, whom his own cast doesn't root, moves first (godsHandPlan). When he
 * won't, because he is ahead, a Sun saves his beam for the last moment: one no fist can answer in time (rootPunishIn).
 */
export function rootPunishHorizon(me: Readonly<FighterState>, foe: Readonly<FighterState>): number {
  // Non-beam policies learned a generic danger flag with these windows. Changing
  // Sun's channel must not move that feature in e.g. Knight vs Boar.
  if (loadoutOf(me).E !== 'sunray') {
    return loadoutOf(foe).E === 'gods_hand' ? 0.5 : ROOT_PUNISH_SCALE_SEC;
  }
  return loadoutOf(foe).E === 'gods_hand' ? SUNRAY_CANCEL_DELAY_SEC : SUNRAY_DURATION_SEC;
}

/** The center and width used by Demzo's cast, including the court edge clamp. */
export function hellfireAim(x: number, stacks: number, courtHalfWidth: number) {
  const width = demzoHellfireDimensions(stacks).endHalfWidth;
  const center = hellfireCenterX(x, courtHalfWidth, width);
  const half = Math.min(width, courtHalfWidth - 0.05);
  return { center, half };
}

/** Allow some room for the enemy to move before the fan reaches the far baseline. */
export function hellfireCovers(
  aim: ReturnType<typeof hellfireAim>, targetX: number, radius: number, steeringError = 0,
): boolean {
  const offset = Math.abs(targetX - aim.center);
  return Math.min(offset, Math.abs(offset - HELLFIRE_END_SPACING)) < aim.half + radius * 0.5 - steeringError;
}

// Classic pre-arms a little before contact. Auto uses the trigger's actual reach.
export const SIPHON_CLASSIC_RAY_ARM_RANGE = SIPHON_RANGE + 1.2;
export const SIPHON_RESERVE_SEC = DEMZO_DIGEST_SEC + SIPHON_COOLDOWN_SEC + 1;
export const SIPHON_GRAB_RISK_SEC = DEMZO_GRAB_SEC + 0.25;

export function anticipatedSiphonMeal(state: Readonly<GameState>, me: Readonly<FighterState>) {
  const classic = state.gameplayMode === 'classic';
  const range = classic ? SIPHON_RANGE + 1.4 : siphonRangeFor(false);
  if (!canSiphonRegularMeal(me, classic)) {
    return findSiphonMeal(me, state.projectiles.filter(isHellfireProjectile), [], range);
  }
  const yarn = siphonYarnCat(me, enemiesInMatch(state, me.team));
  return findSiphonMeal(me, state.projectiles, state.skeletons, range, yarn);
}

/** Shared by the teacher and the delayed observation. Only pass threats the AI has perceived. */
export function wantsSiphonProjectile(me: Readonly<FighterState>, read: {
  offset: number;
  half: number;
  primary: boolean;
  big: boolean;
  hellfire: boolean;
  reserve: boolean;
  grabSafe: boolean;
  dodgeFails: boolean;
}): boolean {
  const { offset, half, primary, big, hellfire, reserve, grabSafe, dodgeFails } = read;
  const low = me.hp < me.maxHp * 0.35;
  const wouldHit = offset < me.radius + half + 0.15;
  const growing = me.siphonStacks < SIPHON_MAX_STACKS * 0.4;
  const inReach = wouldHit || (growing && offset < me.radius + half + 0.45);
  if (hellfire) {
    // Extinguishing a column still applies the non-stacking burn. Only complete ticks land.
    const ticks = Math.floor((HELLFIRE_LINGER_BURN_SEC + 1e-6) / HELLFIRE_LINGER_TICK_SEC);
    const burnCost = inkAmplified(HELLFIRE_LINGER_TICK_DAMAGE, me.inkStacks) * ticks;
    const heal = Math.min(SIPHON_HEAL, Math.max(0, me.maxHp - me.hp));
    const gain = me.hellfireBurnTimer > 0 ? heal > 0 : heal > burnCost;
    const trapped = (primary && dodgeFails) || me.inHellfire;
    return (wouldHit && trapped && (!reserve || low)) ||
      (wouldHit && low && !reserve) || (!reserve && grabSafe && inReach && gain);
  }
  if (me.hp >= me.maxHp) return false;
  return (primary && wouldHit && (reserve ? dodgeFails && low : dodgeFails || low)) ||
    (!reserve && primary && grabSafe && inReach && (growing || me.hp <= me.maxHp * 0.85)) ||
    (!reserve && big && offset < me.radius + half + 0.6);
}

/**
 * Seconds until `foe`'s Soul Siphon can grab a Sunray (0: ready, or armed; its cooldown only starts once he has
 * digested). Infinity: he has none
 */
export function siphonReadyIn(foe: Readonly<FighterState>): number {
  if (loadoutOf(foe).W !== 'soul_siphon') return Infinity;
  if (foe.demzoSiphonArmed || foe.demzoGulpingSunray) return 0;
  const back = foe.demzoDigestTimer > 0 ? foe.demzoDigestTimer + SIPHON_COOLDOWN_SEC : foe.wCooldown;
  return Math.max(0, back, abilityLockTime(foe));
}

/**
 * A Soul Siphon back sooner than this keeps a Sun out of his Sunray. It grabs the beam at any HP and drinks it to
 * the end: healing and growing on it, with both of them rooted there and no way to drop it any more. So he beams
 * while it is spent, for as long as he must hold the beam and a tick...
 */
export const SIPHON_BEAM_WAIT_SEC = SUNRAY_CANCEL_DELAY_SEC + SUNRAY_TICK_SEC;
/** ...and drops it this long before the Siphon is back */
export const SIPHON_BEAM_DROP_SEC = 0.15;

/** One side of two Sunrays burning each other: when its beam KOs `hp` (Infinity: it ends first), and what it deals */
function sunrayBurn(target: Readonly<FighterState>, nextTick: number, left: number): { koIn: number; damage: number } {
  let damage = 0;
  for (let t = nextTick; t <= left + 1e-6; t += SUNRAY_TICK_SEC) {
    damage += inkAmplified(sunrayTickDamage(), target.inkStacks);
    if (damage >= target.hp) return { koIn: t, damage };
  }
  return { koIn: Infinity, damage };
}

/** Shield damage per second for a continuous beam on a raging Boar. */
export const SUNRAY_RAGE_MELT_DPS = sunrayTickDamage() / SUNRAY_TICK_SEC;

/** Decide per incoming hit so that a cheap shot cannot mask a lethal one behind it.
 * Keep a beam that can finish in the next three ticks, unless the incoming hit is lethal
 * or Sun is low. A charging orb can delay only an optional dodge.
 */
export function sunShouldDodgeHit(
  sun: Readonly<FighterState>, classic: boolean, damagingTarget: boolean,
  foeHp: number, foeInk: number, damage: number, burns: boolean,
): boolean {
  const hit = inkAmplified(damage, sun.inkStacks);
  if (sun.hp < sun.maxHp * 0.3 || hit >= sun.hp) return true;
  const ticks = Math.max(0, 1 + Math.floor((sun.sunrayTimer - sun.sunrayTickTimer + 1e-6) / SUNRAY_TICK_SEC));
  const finish = Math.min(3, ticks) * inkAmplified(sunrayTickDamage(), foeInk);
  if ((hit >= 10 || burns) && (!damagingTarget || foeHp > finish)) return true;
  return !damagingTarget && !sunShouldHoldForOrb(sun, classic);
}

/** The two armor layers absorb separate hits. A hit breaking Hide never spills into Rage.
 * Contact rates below are aim estimates. Only direct Hellfire ticks touch armor.
 */
export function rageBreakSec(me: Readonly<FighterState>, boar: Readonly<FighterState>): number {
  const hide = boar.hideState === 'up' ? boar.hideArmor : 0;
  const shield = boar.boarRageShield;
  const time = (damage: number, interval: number, contact = 1) => {
    const hit = inkAmplified(damage, boar.inkStacks);
    if (hit <= 0 || interval <= 0) return Infinity;
    return (Math.ceil(hide / hit) + Math.ceil(shield / hit)) * interval / contact;
  };
  const kit = loadoutOf(me);
  if (kit.E === 'sunray') return time(sunrayTickDamage(), SUNRAY_TICK_SEC);
  if (kit.E === 'hellfire_firestorm') return time(HELLFIRE_TICK_DAMAGE, HELLFIRE_TICK_SEC, 0.6);
  if (kit.W === 'divine_aegis') return time(STANDARD_ATTACK_DAMAGE + BOAR_RAGE_MUD_DAMAGE_BONUS, BOAR_MUD_COOLDOWN_SEC, 8 / 9);
  if (kit.Q === 'dash_ball') {
    return me.speedOfSoundTimer > 0
      ? time(SOS_Q_DAMAGE, SOS_Q_INTERVAL_SEC, 0.8)
      : time(STANDARD_ATTACK_DAMAGE, FASTBOY_DASH_BALL_COOLDOWN_SEC, 0.8);
  }
  if (kit.Q === 'hex_bolt') return time(WITCH_HEX_DAMAGE, WITCH_HEX_COOLDOWN_SEC, 0.8);
  if (kit.Q === 'hairball') {
    const rate = 1 / CAT_HAIRBALL_COOLDOWN_SEC + (kit.W === 'yarnball' ? 1 / CAT_YARNBALL_COOLDOWN_SEC : 0);
    return time(STANDARD_ATTACK_DAMAGE, 1 / rate, 0.4);
  }
  return Infinity;
}

/** Remaining immune dash time and return to the baseline, or Iron Hide's forward stance. */
export function boarRageTimes(boar: Readonly<FighterState>, p1BaselineZ: number) {
  const holdZ = (boar.team === 0 ? 1 : -1) * BOAR_RAGE_HOLD_Z;
  const homeZ = standZOf(boar, p1BaselineZ);
  const untilHolding = boar.boarDashingMid ? Math.abs(boar.z - holdZ) / BOAR_RAGE_DASH_SPEED : 0;
  const untilHome = boar.boarDashingHome
    ? Math.abs(boar.z - homeZ) / BOAR_RAGE_DASH_SPEED
    : boar.boarRageTimer + Math.abs(holdZ - homeZ) / BOAR_RAGE_DASH_SPEED;
  return { untilHolding, untilHome };
}

export const RAGE_MELT_MARGIN_SEC = 0.5;
export const SUN_RAGE_BEAM_MARGIN_SEC = 0.8;

/** Hold a soft Sunray cancel up to this long (s) when the next orbiting counter-orb is about to finish charging */
export const SUN_ORB_HOLD_WINDOW_SEC = 0.2;

/**
 * True when Sun is channeling Sunray with a use for another counter-orb (room on the ring, or a Burnt one
 * there to fuse with) and Q's cooldown is about to finish within SUN_ORB_HOLD_WINDOW_SEC, so holding a soft
 * cancel banks 1 more orb.
 */
export function sunShouldHoldForOrb(sun: Readonly<FighterState>, classic: boolean): boolean {
  if (sun.sunrayTimer <= 0) return false;
  if (sun.sunOrbCount >= SUN_COUNTER_ORB_MAX && sunFusionIndex(sun.sunOrbs, 'sunray_q') < 0) return false;
  const qLeft = classic ? sun.qCooldown : sun.attackTimer;
  return qLeft > 1e-6 && qLeft <= SUN_ORB_HOLD_WINDOW_SEC && sun.sunrayTimer >= qLeft + 0.02;
}

/** Effective horizontal steering speed (u/s) of `sun`'s Sunray, reading SUNRAY_STEER_SPEED dynamically. */
export function sunrayEffectiveSteerSpeed(state: Readonly<GameState>, sun: Readonly<FighterState>): number {
  return SUNRAY_STEER_SPEED * teamShotMultiplier(state, sun.team);
}

/**
 * Lateral weave target X against an active enemy Sunray (abusing SUNRAY_STEER_SPEED = 4.5 vs
 * fighter move speed 8.0): hides at an unreachable far corner if free, otherwise outruns the beam
 * and commits cleanly across it with velocity hysteresis before stalling against a reachable wall.
 */
export function sunrayWeaveTargetX(
  state: Readonly<GameState>,
  me: Readonly<FighterState>,
  sun: Readonly<FighterState>,
  court: CourtGeometry,
  rayX: number = sun.sunrayX,
): number {
  const laneMin = court.playerMinX;
  const laneMax = court.playerMaxX;
  const leftSafe = !sunrayHitsBody(sunrayLaneBeam(sun, laneMin, court), laneMin, me.z, me.radius, 0.02);
  const rightSafe = !sunrayHitsBody(sunrayLaneBeam(sun, laneMax, court), laneMax, me.z, me.radius, 0.02);
  // If we are already on the side of an unreachable far corner, hide there for 0 damage
  if (leftSafe && me.x <= rayX - 0.15) return laneMin;
  if (rightSafe && me.x >= rayX + 0.15) return laneMax;

  const mySpeed = currentMoveSpeed(me, state.fighterHooks?.[me.team]);
  const steerSpeed = sunrayEffectiveSteerSpeed(state, sun);
  const beamGap = Math.abs(me.x - rayX);
  const oneSideSafe = leftSafe !== rightSafe;
  const safeDir: -1 | 1 = leftSafe ? -1 : 1;
  // If we start near the center of the beam and exactly one far corner is completely out of Sunray's reach,
  // exit directly toward that safe corner (0 crossovers needed and forces Sun's unreachable soft-cancel).
  let oneCornerSafeDir: -1 | 0 | 1 =
    oneSideSafe && beamGap < SUNRAY_HALF_WIDTH + me.radius * 0.65 ? safeDir : 0;
  // If one corner is 100% unreachable by Sunray and we are on the unsafe side, check whether the unsafe wall
  // is a trap before running deeper into it.
  if (oneSideSafe && oneCornerSafeDir === 0 && (me.x - rayX) * safeDir < 0) {
    const unsafeWallX = safeDir > 0 ? laneMin + 0.1 : laneMax - 0.1;
    const distToUnsafe = Math.max(0, Math.abs(unsafeWallX - rayX) - (SUNRAY_HALF_WIDTH + me.radius + 0.12));
    const timeToUnsafe = steerSpeed > 1e-6 ? distToUnsafe / steerSpeed : Infinity;
    if (
      sun.sunrayTimer - timeToUnsafe > 0.5 &&
      beamGap < SUNRAY_HALF_WIDTH + me.radius + 1.35 &&
      mySpeed > steerSpeed + 0.5
    ) {
      oneCornerSafeDir = safeDir;
    } else if (mySpeed <= steerSpeed + 0.5) {
      const safeEdge = safeDir > 0 ? laneMax : laneMin;
      const timeToSafe = mySpeed > 1e-6 ? Math.abs(safeEdge - me.x) / mySpeed : Infinity;
      if (timeToSafe < sun.sunrayTimer - 0.35) oneCornerSafeDir = safeDir;
    }
  }
  const awayDir =
    oneCornerSafeDir !== 0
      ? oneCornerSafeDir
      : beamGap < 0.15
        ? me.x >= 0
          ? -1
          : 1
        : me.x > rayX
          ? 1
          : -1;
  const roomAway = awayDir > 0 ? laneMax - me.x : me.x - laneMin;
  const roomCross = awayDir > 0 ? me.x - laneMin : laneMax - me.x;
  const crossDir = -awayDir;
  // Use the full court up to the wall (roomAway < 0.35) before committing to a crossover, so the
  // Sunray has to traverse the entire width instead of forcing repeated mid-court crossovers.
  const crossWallRoom = 0.35;
  const crossBeamGap = SUNRAY_HALF_WIDTH + me.radius + 0.22;
  // Catch even the first turnaround tick from easeStick (URGENT_STEER_EASE = 0.55) and hold commitment until crossing rayX
  const crossingAlready =
    mySpeed > 0 &&
    me.vx * crossDir > mySpeed * 0.05 &&
    roomCross >= HAZARD_TURN_ROOM &&
    (roomAway < crossWallRoom + HAZARD_CROSS_BAND || beamGap < crossBeamGap + 0.4);
  const awayWallX = awayDir > 0 ? laneMax - 0.1 : laneMin + 0.1;
  const distForBeamToCorner = Math.max(0, Math.abs(awayWallX - rayX) - (SUNRAY_HALF_WIDTH + me.radius + 0.12));
  const timeUntilCornered = steerSpeed > 1e-6 ? distForBeamToCorner / steerSpeed : Infinity;
  // Dynamic threshold from SUNRAY_STEER_SPEED: never suicide-cross late when staying at the wall takes fewer ticks.
  const crossTime = (SUNRAY_HALF_WIDTH + me.radius) / Math.max(0.5, mySpeed - steerSpeed);
  const crossThreshold = oneSideSafe ? 0.5 : Math.min(0.75, Math.max(0.55, crossTime * 0.9));
  const worthCrossingBeforeEnd = sun.sunrayTimer - timeUntilCornered > crossThreshold;

  // When we outrun Sunray's steer speed and running away would pin us against a reachable wall long enough
  // to burn multiple ticks, reverse sharply across the beam into the wide open side instead of stalling.
  const wallOnAwaySideSafe = awayDir > 0 ? rightSafe : leftSafe;
  if (
    !wallOnAwaySideSafe &&
    mySpeed > steerSpeed + 0.5 &&
    (crossingAlready || (worthCrossingBeforeEnd && roomAway < crossWallRoom && roomCross > 2.2 && beamGap < crossBeamGap))
  ) {
    return crossDir > 0 ? laneMax : laneMin;
  }
  return awayDir > 0 ? laneMax : laneMin;
}

/**
 * Active enemy Sunray on our baseline as a burning `TimedLane` for ball-dodge `pickDodgeSpot`, so
 * dodging an incoming projectile never treats standing inside a live Sunray beam as safe.
 */
export function enemySunrayLane(
  state: Readonly<GameState>,
  team: Team,
  rayX?: number,
  pad = 0.15,
): TimedLane | null {
  const me = state.fighters[team];
  const foe = state.fighters[team === 0 ? 1 : 0];
  if (foe.sunrayTimer <= 0 || foe.hp <= 0) return null;
  const court = aiCourtOf(state);
  const beam = fighterSunrayBeam(
    foe.sunrayAegisDistance != null && findActiveBlockerEntity(state, team) !== null
      ? { ...foe, sunrayAegisDistance: undefined }
      : foe,
    beamGulper(state, foe),
    court.halfWidth,
    court,
  );
  const center = rayX ?? foe.sunrayX;
  // Verify the live beam reaches our baseline (not truncated short by a Bone Wall / Winion / gulp or corner length)
  const liveCrossX = Math.max(court.playerMinX, Math.min(court.playerMaxX, foe.sunrayX));
  if (!sunrayHitsBody(beam, liveCrossX, me.z, me.radius, pad)) return null;
  const half = SUNRAY_HALF_WIDTH + me.radius + pad;
  return {
    a: center - half,
    b: center + half,
    from: 0,
    to: foe.sunrayTimer,
    cost: sunrayTickDamage() + me.inkStacks,
    tick: SUNRAY_TICK_SEC,
  };
}

/**
 * Sun AI prefers starting Sunray once Solar Wind is off cooldown & armed (safer channel + burn-orb
 * synergy). Includes an explicit deadlock guard for W-off replays (`hud.wDisabled`) and a fallback
 * override so Sun never permanently stops casting Sunray.
 */
export function sunShouldWaitForSolarWind(
  sun: Readonly<FighterState>,
  hud: Readonly<FighterHud>,
  tick: number,
  desperate: boolean,
  opponentPinned: boolean,
  foeHp: number,
): boolean {
  if (hud.wDisabled) return false;
  if (sun.sunWindArmed) return false;
  if (desperate || opponentPinned || foeHp <= 25 || sun.hp < sun.maxHp * 0.3) return false;
  if (sun.wCooldown > SOLAR_WIND_COOLDOWN_SEC + 0.1) return false;
  if (sun.wCooldown > 1e-6) return true;
  // W is off cooldown and not yet armed: wait briefly for W to arm, with a periodic fallback guard
  // so an externally suppressed W input can never deadlock Sunray.
  return tick % 45 < 35;
}

/** True when `foe` currently has armed counter-orbs orbiting (not paused mid-Sunray) */
export function enemyArmedCounterOrbs(foe: Readonly<FighterState>): boolean {
  return foe.sunOrbCount > 0 && foe.sunrayTimer <= 0;
}

/**
 * True when an opponent should avoid feeding speculative/off-line Q spam into an enemy Sun's
 * Solar Wind: either Sun has armed counter-orbs ready to fire on intercept, or Solar Wind is
 * actively blowing and can burn extra projectiles into free `'solar_wind_w'` orbs (or, with a Sunray one in orbit, a Fused one).
 */
export function enemySunWindFeedsOrbs(foe: Readonly<FighterState>): boolean {
  if (!foe.sunWindArmed) return false;
  if (enemyArmedCounterOrbs(foe)) return true;
  return (
    foe.sunWindTimer > 0 &&
    (foe.sunOrbCount < SUN_COUNTER_ORB_MAX || sunFusionIndex(foe.sunOrbs, 'solar_wind_w') >= 0)
  );
}

/** Exact clamped world X of `sun`'s straight-ahead release shoulder lane. */
export function enemySunShoulderX(state: Readonly<GameState>, sun: Readonly<FighterState>): number {
  return sunReleaseShoulderSpot(sun, aiCourtOf(state)).x;
}

/** Where `sun` should stand so his release-shoulder lane aligns with `targetX`. */
export function sunShoulderAlignX(sun: Readonly<FighterState>, targetX: number, court: CourtGeometry): number {
  const raw = targetX - sunReleaseShoulderOffsetX(sun.facingZ);
  return Math.max(court.playerMinX + 0.35, Math.min(court.playerMaxX - 0.35, raw));
}

export interface PeelingCounterOrbRead {
  /** Number of enemy counter-orbs currently in their catch-up spin toward the release shoulder */
  readonly count: number;
  /** Seconds until the soonest spinning-up orb releases off the shoulder tangent (Infinity if none) */
  readonly minSnapIn: number;
  /** Entity id of the soonest spinning-up orb (0 if none) */
  readonly soonestId: number;
  /** Exact clamped release-shoulder world X where the soonest orb launches off the tangent */
  readonly shoulderX: number;
  /** Predicted baseline arrival world X after applying the fixed curveball arc */
  readonly predictedArrivalX: number;
  /** Fixed curveball angular bend rate (rad/s) predicted at launch */
  readonly curveRate: number;
  /** Fixed curveball bend window (s) predicted at launch */
  readonly curveDuration: number;
  /** Variant of the soonest spinning-up orb (`'fused'`, `'solar_wind_w'` Burnt Solar Orb or `'sunray_q'` Golden) */
  readonly origin: SunOrbOrigin | null;
  /** Total seconds until the soonest spinning-up orb reaches `team`'s baseline (Infinity if none) */
  readonly arrivalIn: number;
}

/**
 * Enemy Sun counter-orbs currently in their catch-up spin (<= 0.15s) before launching off Sun's
 * release shoulder onto a fixed curveball arc (one speed, radius and damage by origin).
 */
export function enemyPeelingCounterOrbs(
  state: Readonly<GameState>,
  team: Team,
  minElapsed = 0,
  _selfSlot?: number,
): PeelingCounterOrbRead {
  const launches = state.sunOrbLaunches;
  if (!launches || launches.length === 0) {
    return {
      count: 0,
      minSnapIn: Infinity,
      soonestId: 0,
      shoulderX: 0,
      predictedArrivalX: 0,
      curveRate: 0,
      curveDuration: 0,
      origin: null,
      arrivalIn: Infinity,
    };
  }
  const court = aiCourtOf(state);
  const fighters = matchFighters(state);
  const me = state.fighters[team];
  const speed = STANDARD_ATTACK_SPEED * SUN_COUNTER_ORB_SPEED_MULT;
  let count = 0;
  let minSnapIn = Infinity;
  let soonestId = 0;
  let shoulderX = 0;
  let predictedArrivalX = 0;
  let curveRate = 0;
  let curveDuration = 0;
  let origin: SunOrbOrigin | null = null;
  let arrivalIn = Infinity;
  for (const launch of launches) {
    if (launch.ownerTeam === team) continue;
    if (launch.elapsed < minElapsed) continue;
    const sun = fighters[ownerSlotOf(launch)] ?? state.fighters[launch.ownerTeam];
    if (!sun || sun.hp <= 0) continue;
    count += 1;
    const snapIn = Math.max(0, launch.duration - launch.elapsed);
    const spot = sunReleaseShoulderSpot(sun, court, launch.spinDir, sunCounterOrbRadius(launch.origin));
    const preferred = launch.targetSlot !== undefined ? fighters[launch.targetSlot] : undefined;
    const target =
      preferred && preferred.team !== sun.team && preferred.hp > 0 ? preferred : me;
    const curve = computeSunCounterOrbCurve(spot.x, spot.z, sun.facingZ, target.x, target.z, speed);
    const vz0 = sun.facingZ * speed;
    const flightTta = predictCurveballArrivalSec(spot.z, 0, vz0, curve.curveRate, curve.curveDuration, me.z);
    const landing = predictCurveballFlight(spot.x, spot.z, 0, vz0, curve.curveRate, curve.curveDuration, flightTta, 1);
    const totalTta = snapIn + flightTta;
    if (snapIn < minSnapIn) {
      minSnapIn = snapIn;
      soonestId = launch.id;
      shoulderX = spot.x;
      const r = sunCounterOrbRadius(launch.origin);
      predictedArrivalX = Math.max(court.minX + r, Math.min(court.maxX - r, landing.x));
      curveRate = curve.curveRate;
      curveDuration = curve.curveDuration;
      origin = launch.origin;
      arrivalIn = totalTta;
    }
  }
  return { count, minSnapIn, soonestId, shoulderX, predictedArrivalX, curveRate, curveDuration, origin, arrivalIn };
}

/** Timed lane for an active enemy slingshot counter-orb spinning up onto its fixed curveball arc. */
export function enemySlingshotOrbLane(
  me: Readonly<FighterState>,
  read: Readonly<PeelingCounterOrbRead>,
  pad: number,
): TimedLane {
  const half = me.radius + sunCounterOrbRadius(read.origin) + pad;
  const arrivalX = Number.isFinite(read.predictedArrivalX) ? read.predictedArrivalX : read.shoulderX;
  return timedLane(arrivalX - half, arrivalX + half, read.arrivalIn, 0.1, sunCounterOrbDamage(read.origin) + me.inkStacks);
}

/**
 * Lateral dodge/strafe direction while an enemy Sun counter-orb is spinning up on his ring to fire
 * onto its fixed curveball arc: steps cleanly out of the predicted curved landing lane `targetX`
 * (to the roomier ball-clear side) instead of walking into the curveball path.
 */
export function peelingOrbStrafeDir(
  x: number,
  vx: number,
  speed: number,
  lo: number,
  hi: number,
  lanes: BallLanes = [],
  predictedX?: number,
  orbRadius: number = SUN_COUNTER_ORB_RADIUS,
): number {
  if (predictedX !== undefined) {
    const gap = x - predictedX;
    const clearDist = FIGHTER_RADIUS + orbRadius + 0.38;
    if (Math.abs(gap) < clearDist) {
      const away = Math.abs(gap) > 0.08 ? Math.sign(gap) : x >= 0 ? -1 : 1;
      const roomAway = away > 0 ? hi - x : x - lo;
      const preferred = roomAway >= clearDist ? away : -away;
      const step = Math.min(1.4, clearDist - Math.abs(gap) + 0.35);
      const probe = Math.max(lo, Math.min(hi, x + preferred * step));
      if (!laneInTheWay(lanes, x, probe)) return preferred;
      const alt = -preferred;
      const altProbe = Math.max(lo, Math.min(hi, x + alt * step));
      if (Math.abs(altProbe - x) > 0.2 && !laneInTheWay(lanes, x, altProbe)) return alt;
      return preferred;
    }
    // Already clear of the predicted curveball landing lane: hold outside it instead of drifting back in
    return 0;
  }
  const dir = barrageRunDir(x, vx, speed, lo, hi);
  const step = Math.min(1.2, speed * 0.18);
  const probe = Math.max(lo, Math.min(hi, x + dir * step));
  if (!laneInTheWay(lanes, x, probe)) return dir;
  const alt = -dir;
  const altProbe = Math.max(lo, Math.min(hi, x + alt * step));
  if (Math.abs(altProbe - x) > 0.2 && !laneInTheWay(lanes, x, altProbe)) return alt;
  return 0;
}

/** Normalization helper exported for AI observations */
export const SUN_COUNTER_ORB_CURVE_RATE_MAX =
  SUN_COUNTER_ORB_CURVE_DURATION_SEC > 0 ? SUN_COUNTER_ORB_MAX_CURVE_RAD / SUN_COUNTER_ORB_CURVE_DURATION_SEC : 1;

/**
 * Sun against Sun, both rooted in each other's Sunray (ours running, or cast now; `foeLeft`: seconds theirs still
 * has): compare time to KO, then total damage if both survive.
 */
export function winsSunrayRace(me: Readonly<FighterState>, foe: Readonly<FighterState>, foeLeft: number): boolean {
  const beaming = me.sunrayTimer > 0;
  const ours = sunrayBurn(
    foe,
    beaming ? me.sunrayTickTimer : SUNRAY_TICK_SEC,
    beaming ? me.sunrayTimer : SUNRAY_DURATION_SEC,
  );
  const theirTick = Math.max(0, Math.min(SUNRAY_TICK_SEC, foe.sunrayTickTimer));
  const theirs = sunrayBurn(me, theirTick, foeLeft);
  if (ours.koIn !== Infinity || theirs.koIn !== Infinity) return ours.koIn < theirs.koIn - 1e-6;
  return ours.damage > theirs.damage;
}

/**
 * Sun against Sun: hold our Sunray for now? With theirs out (`foeLeft` seconds to go), we answer it only in a race
 * ours wins. With theirs ready too, only the one with the initiative beams, so they never both root themselves in
 * the other's beam at the same moment.
 */
export function sunrayDuelWait(
  me: Readonly<FighterState>,
  foe: Readonly<FighterState>,
  foeLeft: number,
  tick: number,
): boolean {
  if (loadoutOf(foe).E !== 'sunray') return false;
  if (foeLeft > 0) return !winsSunrayRace(me, foe, foeLeft);
  return foe.ultCooldown <= SUNRAY_CANCEL_DELAY_SEC && !hasInitiative(tick, me.team);
}

/**
 * An enemy Hellfire column has yet to pass the line a raging Boar (of `team`) would hold, or
 * still overlaps it: raging now walks him into it at twice his size, where no gap fits him
 * (once it has crept past, the line behind it is the safe side)
 */
export function fireOnRageLine(state: Readonly<GameState>, team: Team, bodyRadius: number): boolean {
  const side = team === 0 ? 1 : -1;
  const reach = BOAR_RAGE_HOLD_Z + bodyRadius * BOAR_RAGE_SIZE_MULT + 0.2;
  return state.projectiles.some(
    (p) => p.ownerTeam !== team && p.burnShared === true && p.z * side < reach + p.radius,
  );
}

/**
 * How fast a warrior's own crawl skill (Speed of Sound charge, Requiem) lets it move:
 * share of full speed
 */
export function crawlSpeedMultOf(me: Readonly<FighterState>): number {
  switch (loadoutOf(me).E) {
    case 'speed_of_sound': return SOS_CHANNEL_SPEED_MULT;
    case 'requiem': return REQUIEM_SPEED_MULT;
    default: return 1;
  }
}

/** Leave this much slack when dropping a crawl just in time to step out of a ball */
export const CRAWL_DROP_SLACK_SEC = 0.2;

/** Deliberate opening pauses, independent of the equipped skill's own cooldown. */
export const BASIC_DELAY_TICKS = Math.round(0.4 / SIMULATION_STEP_SEC);
export const ULT_DELAY_TICKS = Math.round((2 / 3) / SIMULATION_STEP_SEC);

/** The Classic aim and pressure rhythm the observation mirrors from the teacher. */
export const TEACHER_AIM_TOLERANCE = 1.6;
export const TEACHER_PRESSURE_TICKS = 40;

/** The opening of a match: ultimates that need no aim go out at once */
export const OPENING_SEC = 1.5;
