import {
  FIGHTER_RADIUS,
  MATCH_DURATION_SEC,
  SIMULATION_STEP_SEC,
  STANDARD_ATTACK_RADIUS,
} from './constants';
import {
  BOAR_RAGE_HOLD_Z,
  BOAR_RAGE_MUD_RADIUS,
} from './warriors/constants/boar_skills';
import {
  SUNRAY_HALF_WIDTH,
  SUNRAY_DURATION_SEC,
} from './warriors/constants/sun_skills';
import {
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WHIP_APEX_SEC,
} from './warriors/constants/hentopius_skills';
import { SOS_CHANNEL_MAX_SEC, SOS_MIN_CHANNEL_SEC } from './warriors/constants/fastboy_skills';
import {
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_TICK_SEC,
  HELLFIRE_END_SPACING,
  SIPHON_AUTO_RANGE,
} from './warriors/constants/demzo_skills';
import { GK_SWORD_RADIUS, GODS_HAND_DAMAGE, GODS_HAND_TELEGRAPH_SEC } from './warriors/constants/gods_knight_skills';
import { witchRitualRadius } from './warriors/constants/witch_skills';
import {
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_LOB_DURATION_SEC,
} from './warriors/constants/cat_skills';
import { inkAmplified } from './combatHooks';
import { currentMoveSpeed, isSlowed, selfCastSpeedMult } from './movement';
import { isBoarRageDashing } from './warriors/boar';
import { aiCourtOf, courtLandmarkX } from './court';
import {
  TAUNT_CYCLE,
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameState,
  type PlayerInput,
  type Projectile,
  type Team,
} from './types';
import {
  canSiphonRegularMeal,
  demzoEmberRadius,
  findSunrayGulpTarget,
  isHellfireProjectile,
  siphonRangeFor,
} from './warriors/demzo';
import { sunCounterOrbRadius } from './warriors/sun';
import { canCancelSunray, fighterSunrayBeam, sunrayHitsBody } from './warriors/sunray';
import { THREAT_HORIZON_SEC } from './ai/observation';
import { computePolicyPlayerInput } from './ai/policyNet';
import { FLICK_ARMED_SKILL_ID, sweepReachesBehindDefense } from './skills/pass1Skills';
import {
  CRAWL_DROP_SLACK_SEC,
  BASIC_DELAY_TICKS,
  OPENING_SEC,
  TEACHER_AIM_TOLERANCE,
  TEACHER_PRESSURE_TICKS,
  ULT_DELAY_TICKS,
  boarRageTimes,
  rageBreakSec,
  SUNRAY_RAGE_MELT_DPS,
  RAGE_MELT_MARGIN_SEC,
  SUN_RAGE_BEAM_MARGIN_SEC,
  bestEnemyBoneWallToPop,
  easeStick,
  enemyArmedCounterOrbs,
  enemyMudPuddle,
  enemyPeelingCounterOrbs,
  enemySlingshotOrbLane,
  enemySunrayLane,
  enemySunWindFeedsOrbs,
  godsHandPlan,
  hasInitiative,
  hasOwnFlick,
  leapClearsUltOf,
  mudPuddleExitX,
  mudPuddleLane,
  peelingOrbStrafeDir,
  pennedIn,
  sunrayWeaveTargetX,
  sunShouldDodgeHit,
  sunShouldWaitForSolarWind,
  sunShoulderAlignX,
  wallBlocksTentacleLane,
  witchRitualRestX,
  witchShouldHoldCircle,
  abilityLockTime,
  ballArrivalSec,
  ballXAfter,
  barrageRunDir,
  beamGulper,
  matchFighters,
  besidePatchX,
  bigHitIn,
  blockerCoversSunray,
  blockerHoldsFor,
  boneWallGuarded,
  sunrayShieldedByAegis,
  sunShouldHoldRayForAegis,
  boneWallReads,
  catLeapHealOpportunity,
  classicReloadX,
  clockRead,
  crawlSpeedMultOf,
  airborneBounceEscapeX,
  airborneBounceSnipeX,
  enemyAirborneSkeletons,
  enemySkeletons,
  eyeballFollowed,
  findActiveBlockerEntity,
  findActiveCancelerThreat,
  findActiveExtendingSweepEntity,
  findActiveReflectorEntity,
  fireOnRageLine,
  gulpableSun,
  HAND_DODGE_BALLS_SEC,
  HERD_THROW_REACH,
  handDodgeX,
  handEscapeSpots,
  handLane,
  hasFighterCastLock,
  hasPendingGodsHand,
  hazardStepSide,
  // homingRun, (Homing Ball retired (archived in skillBank.ts))
  hunterAtUs,
  hunterSnipeX,
  huntersOut,
  isBigShot,
  isPinned,
  laneInTheWay,
  laneStaySec,
  leapDurationOf,
  leapLandsClear,
  loadoutOf,
  mustSaveEscape,
  passedAt,
  pickDodgeSpot,
  plantedSwordExitDir,
  plantedSwordLane,
  plantedSwordReach,
  approachingPlantedSword,
  clampTargetAroundSwords,
  enemySlapLane,
  SWORD_LANE_PAD,
  predictAegisParryX,
  predictedBurntOrbSplash,
  projectileHitCost,
  predictedParries,
  rageWindowOpen,
  ownBoneWall,
  REQUIEM_ARMY_SKULLS,
  requiemArmyAt,
  requiemWallFirst,
  requiemWorthKeeping,
  requiemWorthStarting,
  revivableSkulls,
  rootPunishHorizon,
  rootPunishIn,
  shrapnelCanReachLine,
  shrapnelDodgeCost,
  anticipatedSiphonMeal,
  hellfireAim,
  hellfireCovers,
  wantsSiphonProjectile,
  SIPHON_CLASSIC_RAY_ARM_RANGE,
  SIPHON_GRAB_RISK_SEC,
  SIPHON_RESERVE_SEC,
  SIPHON_BEAM_DROP_SEC,
  SIPHON_BEAM_WAIT_SEC,
  siphonReadyIn,
  sunrayDuelWait,
  winsSunrayRace,
  enemyYarnPatch,
  yarnPatchExitX,
  yarnPatchLane,
  sunrayBlockerWillExpireBeforeBreak,
  swordHerdX,
  shotPastGuards,
  swordThrownFrom,
  sweptLane,
  skeletonEscapeX,
  softWayCost,
  skeletonLane,
  skellyHandsBusy,
  soonestSkullExpiry,
  slapEscapeSpot,
  slapLeapNow,
  slapSoakedBy,
  STEALTH_SENSE,
  stealthInView,
  strollOffset,
  sweepReachesIn,
  SWEEP_LEAP_SEC,
  tentacleWallDecision,
  tentacleWouldBeStunnedByWall,
  type StealthSense,
  timedLane,
  type TimedLane,
  wayCrossesLanes,
  windBurnedSwords,
  windBurnsSword,
  winionGuarded,
} from './ai/tactics';

/**
 * Speed of Sound, timed (AiTuning.timesSpeedOfSound). A run costs a whole cooldown however short it is, so the
 * charge is held to the cap, and let go early only for a hit he would take: this long before a ball lands...
 */
const SOS_HIT_RELEASE_SEC = 0.2;
/**
 * ...or as an enemy Sunray fires: supersonic, he outruns the beam, and its caster stands rooted in front of his
 * Dash Balls. So against one the charge only starts this long before the next Sunray is ready: it counts by the
 * time the beam comes, and the run is not already spent (or its cramp still on him) when it does
 */
const SOS_SUNRAY_LEAD_SEC = 1.8;

interface IncomingThreat {
  proj: Projectile;
  timeToArrival: number;
  /** Where on our baseline it will cross (angled shots - aimed Hex Bolts, mid-leap balls - drift) */
  arrivalX: number;
  /** Half the lane it sweeps there, our body included (tactics.sweptLane) */
  laneHalf: number;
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
  /** Classic mode: lateral tolerance to take a shot */
  aimTolerance: number;
  /** Classic mode: throw anyway every N ticks */
  pressureEvery: number;
  /** Classic mode: fraction of Q throws followed by W */
  comboRate: number;
  /** Strafe speed multiplier */
  moveScale: number;
  /** Chance per ~0.5s decision window that a ready skill is actually used */
  abilityRate: number;
  /** How tightly a channeled Sunray tracks the target (0..1) */
  trackSkill: number;
  /** How well angled shots are read (0 = dodges where the ball is now, 1 = where it will land) */
  angleRead: number;
  /** Human error: seconds a ball must be in view before the AI reacts to it */
  noticeDelay: number;
  /** Human error: chance a ball is not noticed at all (stealth eyeballs: x2.5; never Hellfire) */
  blindChance: number;
  /** Human error: how far off (units) the AI may misjudge where a ball will land */
  misjudge: number;
  /** Human error: chance (per ~0.5s) to waste a skill into a bad moment, e.g. a Sunray into a raging Boar */
  badTiming: number;
  /** God's Hand: chance to read the telegraph at all, and how late (s) a read reaction starts (to a Sunray too: SOS_SUNRAY_LEAD_SEC) */
  handRead: number;
  handReactSec: number;
  /**
   * When every dodge costs something, how much more a Hellfire burn tick seems to cost than it
   * does (1 = read right: a quick step through fire beats eating an Ember; weaker players
   * won't step into fire)
   */
  burnFear: number;
  /** Chance (per ~0.5s) to keep running from a Speed of Sound barrage instead of stopping to dodge */
  barrageRun: number;
  /** Chance (per ~4s) to play the clock: ahead, sit on a ready skill that keeps theirs away (weaker players just use it) */
  clockSense: number;
  /**
   * Chance (per ~4s) to mind her own Ritual Circle's drain clock: every step in burns, so stay in it to dodge and don't
   * go back in for less than the burn is worth (tactics.ritualStillPays). Weaker players wander out and in, burned each time
   */
  ritualSense: number;
  /**
   * Speed of Sound is held to the cap and let go just before a hit or as an enemy Sunray fires (see
   * SOS_HIT_RELEASE_SEC); weaker players let go after a random while and shy away from a Sunray instead
   */
  timesSpeedOfSound: boolean;
  /** Skelly Belly: skulls his Requiem waits for (the army it raises at once; Normal calls it a little sooner) */
  requiemArmy: number;
  /** Chance (per Burnt Solar Orb) to anticipate its on-impact shrapnel splash before shatter */
  splashRead: number;
  /** Chance (per planted Sacred Sword) to notice and avoid it as a ground hazard */
  swordRead: number;
  /** Enemy stealth eyeballs: followed while hidden, overwhelmed by a swarm, surprised when one pops back */
  stealth: StealthSense;
}

const AI_TUNING: Readonly<Record<Exclude<AiDifficulty, 'perfect'>, AiTuning>> = {
  chill: {
    reactionWindow: 0.5,
    dodgeMargin: 0.3,
    leapWindow: 0.14,
    leapAccuracy: 0.35,
    aimTolerance: 0.85,
    pressureEvery: 110,
    comboRate: 0.2,
    moveScale: 0.72,
    abilityRate: 0.35,
    trackSkill: 0.35,
    angleRead: 0.3,
    noticeDelay: 0.3,
    blindChance: 0.25,
    misjudge: 0.6,
    badTiming: 0.8,
    handRead: 0.2,
    handReactSec: 0.5,
    burnFear: 2,
    barrageRun: 0.1,
    clockSense: 0,
    ritualSense: 0,
    timesSpeedOfSound: false,
    // The full army, as Sweaty waits for (the plan is the same: farm, then call it behind a fresh wall)
    requiemArmy: REQUIEM_ARMY_SKULLS,
    splashRead: 0,
    swordRead: 0.15,
    stealth: STEALTH_SENSE.chill,
  },
  normal: {
    reactionWindow: 0.92,
    dodgeMargin: 0.62,
    leapWindow: 0.24,
    leapAccuracy: 0.8,
    aimTolerance: 1.25,
    pressureEvery: 64,
    comboRate: 0.66,
    moveScale: 1,
    abilityRate: 0.75,
    trackSkill: 0.55,
    angleRead: 0.6,
    noticeDelay: 0.18,
    blindChance: 0.12,
    misjudge: 0.35,
    badTiming: 0.4,
    handRead: 0.4,
    handReactSec: 0.38,
    burnFear: 1.5,
    barrageRun: 0.35,
    clockSense: 0,
    ritualSense: 0.35,
    timesSpeedOfSound: false,
    requiemArmy: 5,
    splashRead: 0.2,
    swordRead: 0.6,
    stealth: STEALTH_SENSE.normal,
  },
  sweaty: {
    reactionWindow: 1.15,
    dodgeMargin: 0.8,
    leapWindow: 0.3,
    leapAccuracy: 1,
    aimTolerance: TEACHER_AIM_TOLERANCE,
    pressureEvery: TEACHER_PRESSURE_TICKS,
    comboRate: 1,
    moveScale: 1,
    abilityRate: 1,
    trackSkill: 0.9,
    angleRead: 0.75,
    noticeDelay: 0.05,
    blindChance: 0.02,
    misjudge: 0.06,
    badTiming: 0.08,
    handRead: 0.8,
    handReactSec: 0.15,
    burnFear: 1,
    barrageRun: 0.7,
    clockSense: 0.3,
    ritualSense: 0.85,
    timesSpeedOfSound: true,
    requiemArmy: REQUIEM_ARMY_SKULLS,
    splashRead: 0.85,
    swordRead: 0.92,
    stealth: STEALTH_SENSE.sweaty,
  },
};

/**
 * The trained network's teacher (scripts/train-ai.ts): Sweaty's tactics with every human-error
 * knob at perfect (no late notice, no misjudged landings, perfect Sunray tracking and
 * God's Hand reads, no fumbled timing). The skills of every warrior are executed equally
 * cleanly here; the trained AI's difficulty levels then add the same human limits (reaction
 * delay, misreads, hesitation) to all of them alike (HUMAN_MODELS in ai/policyNet.ts).
 */
const TEACHER_TUNING: Readonly<AiTuning> = {
  ...AI_TUNING.sweaty,
  leapAccuracy: 1,
  comboRate: 1,
  moveScale: 1,
  abilityRate: 1,
  trackSkill: 1,
  angleRead: 1,
  noticeDelay: 0,
  blindChance: 0,
  misjudge: 0,
  badTiming: 0,
  handRead: 1,
  handReactSec: 0,
  burnFear: 1,
  barrageRun: 1,
  clockSense: 1,
  ritualSense: 1,
  timesSpeedOfSound: true,
  splashRead: 1,
  swordRead: 1,
  // Every hidden eyeball followed exactly, however many fly at once
  stealth: STEALTH_SENSE.perfect,
};

/** Every difficulty's knobs: Perfect is the teacher itself */
const DIFFICULTY_TUNING: Readonly<Record<AiDifficulty, AiTuning>> = { ...AI_TUNING, perfect: TEACHER_TUNING };

/**
 * Lanes (x intervals) on our baseline that incoming balls will sweep, merged where they
 * overlap, for balls landing within `horizon` seconds. Hellfire columns use their full
 * end width (they keep widening on the way).
 */
function blockedLanes(
  threats: readonly IncomingThreat[],
  margin: number,
  horizon: number,
  /** Keep at least this far from every ball Soul Siphon could eat (Demzo saving his Siphon) */
  edibleBerth = 0,
  includeShrapnel = true,
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  for (const t of threats) {
    if (t.timeToArrival > horizon) continue;
    if (!includeShrapnel && t.proj.isBurntShrapnel) continue;
    let half = t.laneHalf + 0.12 + margin * 0.25;
    const edible = (!t.proj.isSpecial || isHellfireProjectile(t.proj)) && !t.proj.isStuckSword && !t.proj.isBurntShrapnel;
    if (edible && edibleBerth > 0) half = Math.max(half, (t.proj.halfWidth ?? 0) + edibleBerth);
    raw.push([t.arrivalX - half, t.arrivalX + half]);
  }
  raw.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

/** Deterministic 0..1 pseudo-random value from the tick (keeps replays stable) */
function tickNoise(tick: number, salt: number): number {
  const x = Math.sin(tick * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Flick (W) is armed like a Solar Wind: it waits on us for its own trigger (the first attack about
 * to reach the C), so arm it whenever it is ready and not already armed or live. A fresh press
 * (Classic) only lands when this goes false -> true, i.e. once per cooldown.
 * Shared by the scripted AI and the trained network's Classic W override.
 */
function flickArmPress(state: Readonly<GameState>, aiTeam: Team): boolean {
  const ai = state.fighters[aiTeam];
  if (ai.wCooldown > 0 || state.tick <= BASIC_DELAY_TICKS) return false;
  return !hasOwnFlick(state, aiTeam);
}

/**
 * Quick Step (W) is armed like a Flick: it waits on us for its own trigger (the first dodgeable
 * attack to reach us), so arm it whenever W is off cooldown and it is not already armed. A fresh
 * press (Classic) only lands when this goes false -> true, i.e. once per cooldown.
 * Shared by the scripted AI and the trained network's Classic W override.
 */
function quickStepArmPress(state: Readonly<GameState>, aiTeam: Team): boolean {
  const ai = state.fighters[aiTeam];
  if (ai.wCooldown > 0 || ai.sosCrampTimer > 0 || state.tick <= BASIC_DELAY_TICKS) return false;
  return !ai.quickStepArmed;
}

/**
 * Pure TypeScript AI controller for Solo ("Vs AI") and AI vs AI modes.
 * Zero React, Three.js, or DOM imports.
 *
 * Plays the trained network (`src/engine/ai/policyNet.ts`) for every warrior that
 * `trainedWeights.json` has one for, and the scripted AI (`computeHeuristicAiInput`) otherwise.
 */
export function computeAiInput(
  state: Readonly<GameState>,
  aiTeam: Team,
  dt: number,
  difficulty: AiDifficulty = 'normal',
): PlayerInput {
  return keepPreToggleW(state, aiTeam, computeAiInputRaw(state, aiTeam, dt, difficulty));
}

function computeAiInputRaw(
  state: Readonly<GameState>,
  aiTeam: Team,
  dt: number,
  difficulty: AiDifficulty,
): PlayerInput {
  if (state.phase !== 'playing' || state.status !== 'playing') {
    return createEmptyPlayerInput();
  }

  const ai = state.fighters[aiTeam];
  const opponent = state.fighters[aiTeam === 0 ? 1 : 0];
  // Personality: the same cheeky taunts as the scripted AI (after landing a hit, or mid-leap over a ball)
  const justLandedHit = opponent.hitFlashTimer > 0.17 && state.tick % 5 === 0;
  const stylishMidAirDodge =
    ai.jumpTimer > 0.18 &&
    ai.jumpTimer < 0.32 &&
    state.projectiles.some((p) => p.ownerTeam !== aiTeam && !p.isInvisible) &&
    state.tick % 4 === 0;
  const taunt =
    ai.tauntCooldown <= 0 && ai.tauntTimer <= 0 && (justLandedHit || stylishMidAirDodge) ? TAUNT_CYCLE : null;
  const policyInput = computePolicyPlayerInput(state, aiTeam, difficulty, taunt);
  let input = policyInput ?? computeHeuristicAiInput(state, aiTeam, dt, difficulty);
  if (policyInput !== null && timesOwnSpeedOfSound(state, aiTeam, difficulty)) {
    input = { ...policyInput, ult: computeHeuristicAiInput(state, aiTeam, dt, difficulty).ult };
  }
  if (abilityLockTime(ai) > 0) return { ...input, moveX: 0, ult: false, q: false, w: false };
  return input;
}

/**
 * Fastboy's E in a 1v1 at Sweaty and Perfect is played on the scripted plan (AiTuning.timesSpeedOfSound), the
 * network plays the rest: when to let go hangs on the moment a beam or a ball lands, which the networks copy
 * loosely (they let go halfway, whatever was coming). Chill, Normal and every 2v2: the network's own press.
 */
function timesOwnSpeedOfSound(state: Readonly<GameState>, team: Team, difficulty: AiDifficulty): boolean {
  return (
    DIFFICULTY_TUNING[difficulty].timesSpeedOfSound &&
    loadoutOf(state.fighters[team]).E === 'speed_of_sound' &&
    aiCourtOf(state).format !== '2v2'
  );
}

/**
 * The scripted AI at a difficulty (its own AI_TUNING knobs). The game falls back to it for a
 * warrior `trainedWeights.json` has no network for; `npm run sim -- --ai scripted` runs it.
 */
export function computeHeuristicAiInput(
  state: Readonly<GameState>,
  aiTeam: Team,
  dt: number,
  difficulty: AiDifficulty = 'normal',
): PlayerInput {
  void dt;
  return scriptedAiInput(state, aiTeam, DIFFICULTY_TUNING[difficulty]);
}

/** The scripted AI at perfect execution: the trained network's teacher (see TEACHER_TUNING) */
export function computeTeacherAiInput(state: Readonly<GameState>, aiTeam: Team): PlayerInput {
  return scriptedAiInput(state, aiTeam, TEACHER_TUNING);
}

/** What the scripted AI had in mind besides its input, for the trainers */
export interface SteerTrace {
  /** Where the stick wants to go (-1..1), before it is eased there (tactics.easeStick) */
  want: number;
}

/** The teacher's input, with the stick it wants in `trace`: what the networks learn to copy */
export function computeTeacherLabel(state: Readonly<GameState>, aiTeam: Team, trace: SteerTrace): PlayerInput {
  trace.want = 0;
  return scriptedAiInput(state, aiTeam, TEACHER_TUNING, trace);
}

function scriptedAiInput(
  state: Readonly<GameState>,
  aiTeam: Team,
  tune: Readonly<AiTuning>,
  trace?: SteerTrace,
): PlayerInput {
  return keepPreToggleW(state, aiTeam, scriptedAiInputRaw(state, aiTeam, tune, trace));
}

/**
 * Our W skill is armed or still up (Divine Aegis raised or parrying, Flick armed or live, Solar
 * Wind armed or blowing, Soul Siphon armed, Quick Step armed): pressing W again would
 * only unarm it now.
 */
function ownWArmedOrUp(state: Readonly<GameState>, team: Team): boolean {
  const ai = state.fighters[team];
  if (ai.sunWindArmed || ai.demzoSiphonArmed || ai.quickStepArmed) return true;
  for (const e of state.skillEntities ?? []) {
    if (e.ownerId !== team || e.state === 'expired') continue;
    if (e.skillId === 'divine_aegis' || e.skillId === 'flick' || e.skillId === FLICK_ARMED_SKILL_ID) return true;
  }
  return false;
}

/**
 * The AIs were built when W on an armed skill was a no-op and Soul Siphon could only be cast
 * with something in reach. Arming is now a toggle and Siphon arms with nothing in reach, so
 * keep their play disciplined: never press W while it is armed / up (that would unarm it), and
 * in Classic only press Siphon when an incoming meal or enemy Sunray is within pre-arm reach.
 */
function keepPreToggleW(state: Readonly<GameState>, team: Team, input: PlayerInput): PlayerInput {
  if (!input.w) return input;
  if (ownWArmedOrUp(state, team)) return { ...input, w: false };
  const ai = state.fighters[team];
  if (loadoutOf(ai).W === 'quick_step' && ai.sosCrampTimer > 0) return { ...input, w: false };
  if (state.gameplayMode === 'classic' && loadoutOf(ai).W === 'soul_siphon') {
    const inReach =
      gulpableSun(state, ai, SIPHON_CLASSIC_RAY_ARM_RANGE) !== null ||
      anticipatedSiphonMeal(state, ai) !== null;
    if (!inReach) return { ...input, w: false };
  }
  return input;
}

function scriptedAiInputRaw(
  state: Readonly<GameState>,
  aiTeam: Team,
  tune: Readonly<AiTuning>,
  trace?: SteerTrace,
): PlayerInput {
  if (state.phase !== 'playing' || state.status !== 'playing') {
    return createEmptyPlayerInput();
  }

  const ai = state.fighters[aiTeam];
  const abilityLocked = abilityLockTime(ai) > 0;
  if (abilityLocked) {
    if (trace) trace.want = 0;
    return createEmptyPlayerInput();
  }
  const opponentTeam: Team = aiTeam === 0 ? 1 : 0;
  const opponent = state.fighters[opponentTeam];
  // The court this match is played on: exactly the 1v1 constants, or a 2v2 view's wider court (its
  // lane, side walls and wall landmarks; skill sizes such as the Ritual Circle stay as they are)
  const court = aiCourtOf(state);
  const laneMin = court.playerMinX;
  const laneMax = court.playerMaxX;
  const wallHalf = court.halfWidth;
  const warriorId = ai.warriorId;
  const aiLoadout = loadoutOf(ai);
  const foeLoadout = loadoutOf(opponent);
  const aiHooks = state.fighterHooks?.[aiTeam];
  const aiSpeed = currentMoveSpeed(ai, aiHooks);
  const foeHooks = state.fighterHooks?.[opponentTeam];
  const myBlocker = findActiveBlockerEntity(state, aiTeam);
  const foeBlocker = findActiveBlockerEntity(state, opponentTeam);
  const myReflector = findActiveReflectorEntity(state, aiTeam);
  const foeReflector = findActiveReflectorEntity(state, opponentTeam);
  const mySlap = findActiveExtendingSweepEntity(state, aiTeam);
  const foeSlap = findActiveExtendingSweepEntity(state, opponentTeam);
  const foeCanceler = findActiveCancelerThreat(state, opponentTeam);
  const myCastLock = hasFighterCastLock(state, aiTeam);
  const foeCastLock = hasFighterCastLock(state, opponentTeam);
  const myHandPending = hasPendingGodsHand(state, aiTeam);
  const foeHandPending = hasPendingGodsHand(state, opponentTeam);
  const dxToOpponent = Math.abs(ai.x - opponent.x);
  const opponentAirborne = opponent.jumpTimer > 0.2;
  /** One deterministic roll per ~0.5s window, so lower difficulties hesitate with skills */
  // Late and not ahead: stop hesitating, save nothing, use every skill as soon as it is sensible
  const clock = clockRead(state, aiTeam);
  const timeLeft = clock.left;
  const desperate = clock.lastPush;
  const panic = clock.panic;
  const skillRoll = (salt: number) => desperate || panic || tickNoise(state.tick >> 5, salt) < tune.abilityRate;
  // Enemy stealth eyeballs: each one is followed through its hidden stretch or lost, settled as
  // it vanishes (the more attacks fly at us then, the likelier it is lost). One that is lost is
  // out of mind until it pops back, and then it is a surprise (tune.stealth).
  const followed = (p: Readonly<Projectile>) =>
    eyeballFollowed(state, aiTeam, p, tune.stealth, tickNoise(p.id, 233));
  const inView = (p: Readonly<Projectile>) => stealthInView(p, followed(p), tune.stealth);

  // Demzo gulping Sunray: locked in place and channeling until the beam ends or is interrupted
  if (ai.demzoGulpingSunray) {
    return createEmptyPlayerInput();
  }

  // Sun channeling Sunray: rooted, so moveX steers the beam onto the target's predicted lane
  if (ai.sunrayTimer > 0) {
    // Human error: weaker AIs lag behind a moving target and wobble around it
    const lead = opponent.x + opponent.vx * (0.15 * tune.trackSkill - (1 - tune.trackSkill) * 0.25);
    const wobble =
      (1 - tune.trackSkill) * (Math.sin(state.tick * 0.13) * 0.95 + Math.sin(state.tick * 0.051 + ai.id) * 0.55);
    const steer = Math.max(-1, Math.min(1, (lead + wobble - ai.sunrayX) * 2.4));
    // Solar Wind can be armed mid-beam (it waits for a ball, so arm it whenever it is ready)
    const armWind = ai.wCooldown <= 0 && !ai.sunWindArmed;
    // E can release the root for a dodge while the cast cooldown runs, unless Demzo has the beam.
    const canCancel = !ai.ultWasDown && canCancelSunray(ai, matchFighters(state), aiHooks?.cancelLock);
    let cancelRay = false;
    if (canCancel && tickNoise(state.tick >> 4, 157) < tune.trackSkill) {
      // A shield we cannot melt makes it worth dodging even a light hit.
      let shielded = false;
      if (state.fightersHud[opponentTeam].boarRaging) {
        const { untilHolding, untilHome } = boarRageTimes(opponent, court.p1BaselineZ);
        const meltIn = untilHolding + rageBreakSec(ai, opponent);
        const breaksIt =
          !opponent.boarDashingHome && meltIn <= Math.min(opponent.boarRageTimer, ai.sunrayTimer) - 0.05;
        const catchesSwell = ai.sunrayTimer > untilHome + 0.4;
        shielded = !breaksIt && !catchesSwell;
      }
      if (sunrayShieldedByAegis(foeBlocker !== null, foeBlocker?.parryTimer ?? 0, ai.sunrayTimer)) {
        shielded = true;
      }
      // A ball about to hit him while the beam is missing anyway (or he is low / lethal), or an
      // unblockable God's Hand coming down on his rooted spot: drop it and dodge
      const onTarget = sunrayHitsBody(
        fighterSunrayBeam(ai, beamGulper(state, ai), wallHalf, court),
        opponent.x,
        opponent.z,
        opponent.radius,
      );
      const incoming = state.projectiles
        .filter((p) => p.ownerTeam !== aiTeam && !p.isStuckSword && p.vz !== 0 && inView(p))
        .sort((a, b) => (ai.z - a.z) / a.vz - (ai.z - b.z) / b.vz);
      // (2v2: a teammate's Winions and Bone Walls stop some before they get here)
      const stopped = winionGuarded(state, aiTeam, incoming);
      for (const p of boneWallGuarded(state, aiTeam, incoming)) stopped.add(p);
      for (const p of windBurnedSwords(state, aiTeam, incoming)) stopped.add(p);
      const dodgeHit = incoming.some((p) => {
        if (stopped.has(p) || p.isBurntShrapnel) return false;
        // A deep Hellfire column burns from its front edge until its back edge has passed
        const depthSec = p.halfWidth !== undefined ? p.radius / Math.abs(p.vz) : 0;
        const tta = ballArrivalSec(p, ai.z) - depthSec;
        const arriveX = ballXAfter(p, Math.max(0, tta), tune.angleRead, wallHalf);
        const hits =
          tta > -2 * depthSec &&
          tta < 0.6 &&
          Math.abs(arriveX - ai.x) < ai.radius + (p.halfWidth ?? p.radius) + 0.1;
        // Solar Wind bends any off-center ball outward past Sun: only dead-on or lethal shots threaten a wind-shielded Sunray
        if (hits && ai.sunWindArmed && p.halfWidth === undefined && Math.abs(arriveX - ai.x) > 0.38) return false;
        return hits && sunShouldDodgeHit(
          ai, state.gameplayMode === 'classic', onTarget && !shielded,
          opponent.hp, opponent.inkStacks, p.damage, p.burnShared === true,
        );
      });
      const handOnRootedSun =
        foeCanceler !== null &&
        foeCanceler.age >= tune.handReactSec &&
        tickNoise(state.tick - Math.round(foeCanceler.age / SIMULATION_STEP_SEC), 97) < tune.handRead &&
        Math.abs(ai.x - foeCanceler.x) < foeCanceler.halfExtentX + ai.radius + 0.15;
      // A Soul Siphon about to be back would grab the beam, and then it can't be dropped any more
      const siphonBack = siphonReadyIn(opponent) < SIPHON_BEAM_DROP_SEC;
      // Burning in their Sunray as well, and ours will not finish first: drop it and step out
      const losingRace =
        opponent.sunrayTimer > 0 &&
        sunrayHitsBody(fighterSunrayBeam(opponent, beamGulper(state, opponent), wallHalf, court), ai.x, ai.z, ai.radius) &&
        !winsSunrayRace(ai, opponent, opponent.sunrayTimer);
      cancelRay = siphonBack || losingRace || handOnRootedSun || dodgeHit;
    }
    if (trace) trace.want = steer;
    return { moveX: steer, ult: cancelRay, taunt: null, q: false, w: armWind };
  }

  // Our own Winions (Witch): stationary bodyguards, each eating one enemy shot through it (an
  // ultimate-class or Winion-tough shot takes two; see winionGuarded)
  const myWinions = state.winions.filter((w) => w.active && w.ownerTeam === aiTeam);
  // Enemy Witch's Winions: 1 HP guards that each eat one basic attack. Never shy away from
  // them: they are free to pop, and Witch returns to her Cursed Ritual Circle after dodging.
  const enemyWinions = state.winions.filter((w) => w.active && w.ownerTeam === opponentTeam);
  const huntWitch = opponent.warriorId === 'witch' && (enemyWinions.length > 0 || opponent.witchRitualActive);
  // The Winion nearest our lane (cover to heal behind)
  let coverWinion: (typeof myWinions)[number] | null = null;
  for (const w of myWinions) {
    if (!coverWinion || Math.abs(w.x - ai.x) < Math.abs(coverWinion.x - ai.x)) coverWinion = w;
  }

  // Enemy Boar raging on the center line: his 2x mud arrives in half the time, so watch for
  // it earlier and keep well out of his lane
  const enemyRaging = state.fightersHud[opponentTeam].boarRaging;
  /** Raging Boar on the midline (not dashing in or home: immune then) */
  const boarHolding = enemyRaging && !opponent.boarDashingMid && !opponent.boarDashingHome;
  // A raging Boar is huge and his Rage ends when its shield breaks: melters go after it instead
  // of running, as long as there is time left to break it (late in the Rage the shield drops by
  // itself anyway: back off and punish him once he is home, swollen with no shield). Human
  // error: weaker AIs misjudge the time left, and still panic and back off now and then.
  const rageTimes = enemyRaging ? boarRageTimes(opponent, court.p1BaselineZ) : { untilHolding: 0, untilHome: 0 };
  const rageLeft =
    opponent.boarDashingHome ? 0 : opponent.boarRageTimer + (tickNoise(state.tick >> 6, 163) - 0.5) * 3 * tune.misjudge;
  const breakSec = enemyRaging ? rageBreakSec(ai, opponent) : Infinity;
  const rageMeltable = (margin: number) =>
    enemyRaging && !opponent.boarDashingHome && rageLeft >= rageTimes.untilHolding + breakSec + margin;
  const sunWindCovers = ai.sunWindArmed && (ai.sunWindTimer <= 0 || ai.sunWindTimer >= breakSec);
  const sunBeamsRage = ai.sunrayTimer > 0 ||
    (ai.ultCooldown <= 0 && breakSec <= SUNRAY_DURATION_SEC && sunWindCovers && rageMeltable(SUN_RAGE_BEAM_MARGIN_SEC));
  const meltsRage =
    enemyRaging &&
    aiLoadout.W !== 'divine_aegis' &&
    (aiLoadout.E === 'sunray' ? sunBeamsRage : rageMeltable(RAGE_MELT_MARGIN_SEC)) &&
    tickNoise(state.tick >> 6, 161) >= tune.badTiming * 0.5;
  // God's Knight vs Boar: the Aegis is saved for the Rage (parrying the big raging mud back
  // into him); his plain mud is dodged, not parried. A parry already running (its first hit
  // taken) is fair game: it only lasts its window anyway.
  const hasAegisKit = aiLoadout.W === 'divine_aegis';
  const gkSavesAegis =
    hasAegisKit &&
    foeLoadout.E === 'rage' &&
    !enemyRaging &&
    (myBlocker === null || myBlocker.parryTimer <= 0);
  // The Aegis is still up when a ball `sec` away gets here: a running parry window (its first
  // hit taken) drops when it ends - stepping into a ball that lands just after is eating it
  const aegisHoldsFor = (sec: number) => blockerHoldsFor(myBlocker, sec);
  const aegisCoversRay = blockerCoversSunray(myBlocker, opponent.sunrayTimer);
  // God's Knight vs a raging Boar: a parried boulder carries its damage back (enough to break
  // his Rage shield). Stand where the parry comes down on his huge body: the boulder is aimed
  // at us, so it strikes the shield dead center and the angle is down to where we stand. Human error:
  // weaker AIs misjudge the spot.
  let gkParrySpotX: number | null = null;
  if (
    hasAegisKit &&
    enemyRaging &&
    !opponent.boarDashingHome &&
    (myBlocker !== null || ai.wCooldown <= 0)
  ) {
    const boarZ = (opponent.team === 0 ? 1 : -1) * BOAR_RAGE_HOLD_Z;
    const shieldZ = ai.z + Math.sign(boarZ - ai.z) * (ai.radius + BOAR_RAGE_MUD_RADIUS);
    const boarX = opponent.x + opponent.vx * 0.35;
    const reach = opponent.radius + BOAR_RAGE_MUD_RADIUS - 0.25;
    let bestScore = Infinity;
    for (let x = laneMin + 0.2; x <= laneMax - 0.2 + 1e-6; x += 0.1) {
      // Right in the middle the launch side depends on where it strikes: not reliable
      if (Math.abs(x) <= 0.7) continue;
      const parry = predictAegisParryX(x, x, shieldZ, boarZ, BOAR_RAGE_MUD_RADIUS, court);
      const miss = Math.abs(parry.x - boarX) * parry.cos;
      // Any spot that lands it will do: take the nearest; failing that, the closest call
      const score = (miss < reach ? 0 : 50 + miss * 10) + miss * 0.3 + Math.abs(x - ai.x) * 0.6;
      if (score < bestScore) {
        bestScore = score;
        gkParrySpotX = x;
      }
    }
    if (gkParrySpotX !== null) {
      gkParrySpotX = Math.max(
        laneMin + 0.2,
        Math.min(laneMax - 0.2, gkParrySpotX + (tickNoise(state.tick >> 6, 167) - 0.5) * 3 * tune.misjudge),
      );
    }
  }
  /** Divine Aegis holder: parrying raging mud back is still worth standing in his lane for */
  const gkParriesRage =
    hasAegisKit && rageMeltable(RAGE_MELT_MARGIN_SEC) && (myBlocker !== null || ai.wCooldown <= 0);
  /** How much wider than a normal fighter the target is (a raging Boar, a fat Demzo): easier to aim at */
  const targetHalf = Math.max(0, opponent.radius - FIGHTER_RADIUS);
  const aiHud = state.fightersHud[aiTeam];
  /** Seconds until the opponent's big hit can come at us (see bigHitIn) */
  const bigIn = bigHitIn(state, opponent);
  // The leap is an escape first: a decisive player never spends it on a plain ball (or on
  // offense) while that big hit could come before the leap is back (in the last push nothing is saved)
  /** Seconds in the air per leap (leap ultimates) */
  const leapSec = leapDurationOf(warriorId);
  // Once Sunray is winding down (<= leapSec + 0.45s left), leaping lands around/after beam end and comes back before the next Sunray
  const sunrayEndingSoon =
    foeLoadout.E === 'sunray' &&
    opponent.sunrayTimer > CAT_YARN_PATCH_LOB_DURATION_SEC &&
    opponent.sunrayTimer <= leapSec + 0.45;
  const saveLeap =
    aiHud.ultLeap &&
    !panic &&
    !sunrayEndingSoon &&
    leapClearsUltOf(opponent) &&
    mustSaveEscape(bigIn, leapSec + ai.ultMaxCooldown);
  // The opponent can barely step aside right now (rooted, gulping, crawling: see isPinned):
  // shots lined up on them land. Every warrior punishes it.
  const opponentPinned = isPinned(state, opponent);

  // Boar with Iron Hide up vs a pinned opponent: our throws lined up on them land, and the armor
  // soaks their plain balls (not a slow) - stand in their lane and trade instead of stepping out
  const armorTrade = warriorId === 'boar' && ai.hideState === 'up' && ai.hideArmor > 0 && opponentPinned && !aiHud.boarRaging;

  // 1. Scan incoming opponent projectiles heading toward aiTeam's baseline
  //    (a hidden eyeball only when it is followed; one our Winion or Bone Wall will stop is no
  //    threat; a Skeleton Ball is a plain 15-dmg straight shot, its skeleton is read below)
  let threats: IncomingThreat[] = [];
  const seenBalls = state.projectiles
    .filter(
      (p) =>
        p.ownerTeam !== aiTeam &&
        p.vz !== 0 &&
        inView(p) &&
        !(p.isBurntShrapnel && (p.shrapnelImmuneSlot === ai.id || !shrapnelCanReachLine(p, ai.z, ai.radius))),
    )
    .sort((a, b) => (ai.z - a.z) / a.vz - (ai.z - b.z) / b.vz);
  // Each Winion eats one ball: the first to reach it (the next one in that lane gets through).
  // A 2-hit Bone Wall absorbs 2 plain balls; shots worth 2 hits (Sacred Sword, raging boulder, Fused Orb)
  // punch straight through worn down, and Hellfire ticks it twice while crawling slowly before pushing through.
  const guarded = winionGuarded(state, aiTeam, seenBalls);
  const wallReads = boneWallReads(state, aiTeam, seenBalls);
  for (const p of wallReads.guarded) guarded.add(p);
  // ...and our own Solar Wind burns a Sacred Sword up on its way in to our Sunray
  for (const p of windBurnedSwords(state, aiTeam, seenBalls)) guarded.add(p);
  // Our own balls a raised Divine Aegis will send back: seen coming as they leave the hand
  // (human error: weaker AIs don't see the parry coming, only the ball once it is on its way)
  const parryReturns = predictedParries(state, aiTeam)
    .map((r) => r.proj)
    .filter((p) => tickNoise(p.id, 191) < tune.angleRead);
  // Predicted volcanic shrapnel splash from enemy Burnt Solar Orbs and Fused Orbs before they shatter on a wall or
  // blocker (higher difficulties expect the splash cone; lower difficulties don't realize they shatter into shrapnel)
  const splashPredictions =
    tune.splashRead <= 0
      ? []
      : predictedBurntOrbSplash(state, aiTeam)
          .filter((r) => tickNoise(r.parentId, 241) < tune.splashRead)
          .map((r) => r.proj);
  for (const proj of [...seenBalls, ...parryReturns, ...splashPredictions]) {
    if (guarded.has(proj)) continue;
    // Human error: a ball is only reacted to once it has been in view for a moment (a stealth
    // eyeball that was not followed: from when it pops back, after the surprise), and some are
    // missed outright - those eyeballs more often. Wide Hellfire walls are never missed.
    const sneaky = proj.isStealthEyeball === true && !followed(proj);
    const seenFor =
      sneaky && proj.revealedAt !== undefined && proj.flightElapsed !== undefined
        ? proj.flightElapsed - proj.revealedAt - tune.stealth.revealLateSec
        : proj.age;
    if (seenFor < tune.noticeDelay) continue;
    if (proj.halfWidth === undefined && tickNoise(proj.id, 71) < tune.blindChance * (sneaky ? 2.5 : 1)) continue;
    // Deep Hellfire columns arrive when their front edge does (a drifting Homing Ball did when its surge
    // did: retired, archived in skillBank.ts)
    // (a Sacred Sword or raging boulder as our guards in its way leave it: smaller)
    const shot = shotPastGuards(state, aiTeam, proj, wallReads.broken);
    if (shot === null) continue;
    const tta =
      ballArrivalSec(shot, ai.z) - (proj.halfWidth !== undefined ? proj.radius / Math.abs(proj.vz) : 0);
    // A slow wall of fire is seen coming from further off than a ball (up to the trained AI's view)
    const window = proj.burnShared
      ? Math.max(tune.reactionWindow, Math.min(THREAT_HORIZON_SEC, tune.reactionWindow + 0.6))
      : tune.reactionWindow + (enemyRaging ? 0.3 : 0);
    if (tta > passedAt(proj, ai.radius) && tta < window) {
      // ...and where it lands is misjudged a little (fixed per ball; a hidden eyeball's more)
      const misjudge =
        (tickNoise(proj.id, 89) - 0.5) * 2 * tune.misjudge * (proj.isInvisible === true ? tune.stealth.hiddenMisjudge : 1);
      // (Homing Ball retired (archived in skillBank.ts): `(proj.homingPhase ? proj.x : ballXAfter(...))` read it where it was)
      const lane = sweptLane(shot, tta, ai.radius, tune.angleRead, wallHalf);
      threats.push({ proj, timeToArrival: tta, arrivalX: lane.x + misjudge, laneHalf: lane.half });
    }
  }
  threats.sort((a, b) => a.timeToArrival - b.timeToArrival);
  if (armorTrade) {
    // (a stun or an Ink stack goes through the armor)
    threats = threats.filter(
      (t) =>
        isBigShot(t.proj) ||
        t.proj.damage + ai.inkStacks > ai.hideArmor ||
        projectileHitCost(t.proj) > t.proj.damage,
    );
  }

  // Enemy skeletons (Skelly Belly): slow chargers that latch on in melee and swing (twice at
  // most, then they crumble). They block nothing and never turn back, so they are read apart
  // from the balls: stepped out of when no ball needs dodging, run from once latched (it lets go
  // and marches on, to be stepped out of like the rest), and kept in mind when picking where to
  // dodge a ball. Human error: weaker AIs miss some.
  const skeletonReads = enemySkeletons(state, ai).filter((r) => tickNoise(r.id, 211) >= tune.blindChance);
  // ...except hunters (raised by his Requiem): they walk straight at us and never give up, so
  // there is no lane to keep out of. A ball stopper (Flick, Aegis, Soul Siphon) is the answer
  // once one is on us or about to be.
  const laneReads = skeletonReads.filter((r) => !r.hunter);
  const hunterClose = hunterAtUs(skeletonReads);
  // Enemy Cat's Tangled Yarn Patch (50% slow and a 1 HP burn tick every 0.5s inside, its lob
  // telegraphed where it lands): kept out of when no ball needs dodging, and a cost when picking
  // where to dodge one (never a reason to take a ball). A Boar on his Rage dashes shrugs off its slow.
  // Witch respects it even during Ritual (her aimed Hex Bolts & eyeballs stay active outside the circle).
  const yarnPatch = isBoarRageDashing(ai) || ai.jumpTimer > 0 ? null : enemyYarnPatch(state, aiTeam);
  // Enemy Boar's Mud Puddle (50% slow inside): avoided and exited the same way as a Yarn Patch.
  const mudPuddle = isBoarRageDashing(ai) || ai.jumpTimer > 0 ? null : enemyMudPuddle(state, aiTeam);
  const classicNeutralTrade =
    state.gameplayMode === 'classic' &&
    aiLoadout.E !== 'requiem' &&
    !abilityLocked &&
    !ai.sosChanneling &&
    ai.speedOfSoundTimer <= 0 &&
    ai.sunrayTimer <= 0 &&
    ai.boarRageTimer <= 0 &&
    !ai.witchRitualActive &&
    mySlap === null &&
    !ai.demzoGulpingSunray;
  // Our own Bone Wall nearest our lane (Skelly Belly: cover to stand behind)
  const myWall = ownBoneWall(state, aiTeam, ai.x);
  // Skelly Belly's Requiem plans (see the 'skelly_belly' ultimate below), the same in Auto and
  // Classic: farm skulls with Skeleton Balls (and walls crumbling into skeletons) until an army
  // lies on the field (tune.requiemArmy, fewer once he is low on HP), then raise it all at once
  // right after a fresh Bone Wall rises. No wall can rise while it plays, nor for
  // REQUIEM_QW_UNLOCK_SEC after, but W's cooldown keeps running: so a ready wall goes up first.
  const isSkelly = warriorId === 'skelly_belly';
  const skellySkulls = isSkelly ? aiHud.skullCount : 0;
  // Skulls ready to raise right now (buried): a Requiem needs REQUIEM_PAYOFF_SKULLS of them, or a wall of his
  // and REQUIEM_WALL_MIN_SKULLS
  const skellyRevivable = isSkelly ? revivableSkulls(state, aiTeam) : 0;
  const skellyHunters = isSkelly && huntersOut(state, aiTeam);
  const skellyArmy = requiemArmyAt(ai.hp, tune.requiemArmy);
  // Skulls time out (SKULL_LIFESPAN_SEC): the army is called early rather than let one ascend unraised
  const skellyExpiry = isSkelly ? soonestSkullExpiry(state, aiTeam) : Infinity;
  const skellyAuraWorth =
    isSkelly &&
    !ai.skellyRequiem &&
    requiemWorthStarting(
      skellySkulls,
      skellyHunters,
      timeLeft,
      myWall,
      skellyArmy,
      skellyExpiry,
      ai.x,
      skellyRevivable,
    );
  const skellyWallFirst =
    isSkelly &&
    !ai.skellyRequiem &&
    requiemWallFirst(
      skellySkulls,
      skellyHunters,
      timeLeft,
      myWall,
      ai.wCooldown,
      skellyArmy,
      skellyExpiry,
      ai.x,
      skellyRevivable,
      aiHud.wDisabled,
    );

  // Demzo vs Sun: Soul Siphon is the answer to Sunray (it gulps the whole beam: no damage,
  // +HP, +souls), so while the next Sunray would come before Siphon is back he saves it and
  // dodges solar orbs instead of eating them. Human error: weaker AIs forget and eat anyway.
  // (A Sun stays out of his beam while the Siphon is ready. In Classic neither would ever move, so unless he is
  // ahead on the clock Demzo stops saving it when he has the initiative. In Standard any ball that comes near sets
  // it off anyway.) In the last push he saves nothing.
  const siphonReady =
    aiLoadout.W === 'soul_siphon' && ai.wCooldown <= 0 && ai.demzoDigestTimer <= 0 && !ai.demzoGulpingSunray;
  const reserveSiphon =
    siphonReady &&
    foeLoadout.E === 'sunray' &&
    opponent.sunrayTimer <= 0 &&
    opponent.ultCooldown < SIPHON_RESERVE_SEC &&
    !desperate &&
    !(state.gameplayMode === 'classic' && clock.lead <= 0 && hasInitiative(state.tick, aiTeam)) &&
    tickNoise(state.tick >> 6, 141) >= tune.badTiming;
  // Standard: Siphon fires by itself on any ball within SIPHON_AUTO_RANGE when eligible,
  // so saving it means passing balls with a wider berth than a plain dodge would
  const siphonBerth =
    reserveSiphon && state.gameplayMode !== 'classic' && canSiphonRegularMeal(ai, false) ? SIPHON_AUTO_RANGE + 0.15 : 0;

  const dodgeCorridor = ai.radius + 0.45 + tune.dodgeMargin;
  // A Hellfire column whose lane we already stand clear of (a gap, or outside the fan) is
  // just a wall to keep out of, not the ball to dodge: as the "first" threat its early
  // arrival cut the Ember coming down our gap out of the dodge's horizon, and we stood still
  const besideFire = (t: IncomingThreat) =>
    t.proj.burnShared === true &&
    Math.abs(t.arrivalX - ai.x) >=
      Math.max(t.laneHalf + 0.05, siphonBerth > 0 ? (t.proj.halfWidth ?? 0) + siphonBerth : 0);
  // The same for a ball whose lane we already stand clear of. As the ball to dodge it only ever said "hold": two
  // fighters whose shots kept landing just beside each other both held for the next one, and never moved again
  const clearOf = (t: IncomingThreat) =>
    Math.abs(t.arrivalX - ai.x) >=
    blockedLanes([t], tune.dodgeMargin, Infinity, siphonBerth)[0][1] - t.arrivalX;
  // Wide Hellfire walls count their half-width too.
  // Burnt Solar Orb and Fused Orb shrapnel chunks (small dmg) have low dodge priority: prefer real projectiles first,
  // and only treat shrapnel as primary when no real projectile is threatening us.
  const matchesPrimaryCorridor = (t: IncomingThreat) => {
    const extraBerth =
      siphonBerth > 0 && (!t.proj.isSpecial || isHellfireProjectile(t.proj)) && !t.proj.isStuckSword
        ? (t.proj.halfWidth ?? 0) + siphonBerth
        : 0;
    return (
      !besideFire(t) &&
      !clearOf(t) &&
      Math.abs(t.arrivalX - ai.x) < Math.max(dodgeCorridor + (t.proj.halfWidth ?? 0), extraBerth)
    );
  };
  const realPrimaryThreat = threats.find((t) => !t.proj.isBurntShrapnel && matchesPrimaryCorridor(t)) ?? null;
  const shrapnelPrimaryThreat =
    realPrimaryThreat === null ? (threats.find((t) => t.proj.isBurntShrapnel === true && matchesPrimaryCorridor(t)) ?? null) : null;
  const primaryThreat = realPrimaryThreat;
  /** The balls landing within `horizon` seconds as timed lanes, for picking a way that takes none of them */
  const ballLanesWithin = (horizon: number, berth = 0) =>
    threats
      // (a slow Hellfire column further off still counts: dodge into where its gap will be)
      .filter((t) => t.timeToArrival <= horizon || t.proj.burnShared === true)
      .map((t) => {
        const margin = t.proj.isBurntShrapnel ? Math.min(tune.dodgeMargin, 0.15) : tune.dodgeMargin;
        const [[a, b]] = blockedLanes([t], margin, Infinity, berth);
        const burns = t.proj.burnShared === true;
        // A rectangular column's box burns from when its front edge reaches our front; circular shots touch laterally at tta
        const zPad = burns ? ai.radius / Math.max(0.1, Math.abs(t.proj.vz)) : 0;
        const lane = timedLane(
          a,
          b,
          t.timeToArrival - zPad,
          laneStaySec(t.proj) + 2 * zPad,
          burns
            ? t.proj.damage + ai.inkStacks
            : t.proj.isBurntShrapnel
              ? shrapnelDodgeCost(t.proj.damage) + ai.inkStacks
              : projectileHitCost(t.proj) + ai.inkStacks,
          burns ? HELLFIRE_TICK_SEC : 0,
        );
        // Shrapnel chunks are soft dodge lanes: strongly avoided when a 0-hit spot exists, never causing a dodge into a real hit
        if (t.proj.isBurntShrapnel) lane.soft = true;
        return lane;
      });
  // Their Sacred Swords planted on our line are in the way of every step as long as they stand
  const perceivedSwords: Array<{ x: number; half: number; left: number }> = [];
  for (const p of state.projectiles) {
    if (!p.isStuckSword || p.ownerTeam === aiTeam) continue;
    const half = plantedSwordReach(p, ai);
    if (half <= 0) continue;
    if (tickNoise(p.id, 271) >= tune.swordRead) continue;
    const dx = (tickNoise(p.id, 277) - 0.5) * 2 * tune.misjudge;
    perceivedSwords.push({ x: p.x + dx, half, left: p.groundTimer ?? 0 });
  }
  const swordLanes = perceivedSwords.map((s) => plantedSwordLane(s.x, s.half, s.left));
  // An armed Flick casts its C on its own as the ball arrives: bat it back like a live one
  const deflecting = myReflector !== null || hasOwnFlick(state, aiTeam);
  // Enemy telegraphed canceler / unblockable strike (e.g. God's Hand): sensed directly by
  // SkillEntity `'canceler'` tag, position, and hitbox extent. Nothing blocks it (it even hits
  // through Cat Leap), so stepping out of its strike zone beats every other move. It locked onto
  // where we stood on the cast, so both sides are about as far: take the one no ball is coming
  // down (tactics.handDodgeX). Human error: weaker AIs may panic and run the other way.
  let handEscapeX: number | null = null;
  /** Its strike zone, once noticed: no dodging a ball or strolling back into it until it has landed */
  let fistLane: TimedLane | null = null;
  if (foeCanceler !== null) {
    const castTick = state.tick - Math.round(foeCanceler.age / SIMULATION_STEP_SEC);
    if (foeCanceler.age >= tune.handReactSec && tickNoise(castTick, 97) < tune.handRead) {
      const { x, edge, halfExtentX } = foeCanceler;
      const hand = { x, edge, halfExtentX, landsIn: GODS_HAND_TELEGRAPH_SEC - foeCanceler.impactAge };
      fistLane = handLane(hand, ai.radius, laneMin, laneMax);
      // (a crawl of our own is dropped to run: below)
      const runSpeed = Math.max(0.5, currentMoveSpeed(ai, aiHooks, 1));
      const balls = [...ballLanesWithin(hand.landsIn + HAND_DODGE_BALLS_SEC), ...swordLanes];
      handEscapeX = handDodgeX(ai.x, runSpeed, ai.radius, hand, balls, laneMin, laneMax, tune.burnFear);
      if (handEscapeX !== null && tickNoise(castTick, 101) < (1 - tune.handRead) * 0.5) {
        const wrongSide = -Math.sign(handEscapeX - x);
        const spots = handEscapeSpots(ai.x, x, edge, ai.radius, laneMin, laneMax, halfExtentX);
        handEscapeX = spots.find((spot) => Math.sign(spot - x) === wrongSide) ?? handEscapeX;
      }
    }
  }

  const catHealLeap =
    warriorId === 'cat' &&
    ai.ultCooldown <= 0 &&
    ai.jumpTimer <= 0 &&
    !abilityLocked &&
    !saveLeap &&
    handEscapeX === null &&
    primaryThreat !== null &&
    catLeapHealOpportunity(ai, primaryThreat, threats, leapSec) &&
    tickNoise(primaryThreat.proj.id, 67) < tune.leapAccuracy;
  // The patch is centered on the opponent when the lob leaves at the leap's apex. A target that
  // can sidestep farther than the patch half-width during its flight is a poor offensive cast;
  // when injured and a dodgeable ball is already flying in, wait a beat to catch both the +2 HP
  // dodge-heal and the offensive Tangled Yarn Patch. (Only a ball that will cross her: one landing
  // beside her heals nothing, and with a steady stream of those she never leapt at all.)
  const catHealBallComing =
    ai.hp < ai.maxHp &&
    !opponentPinned &&
    !desperate &&
    threats.some(
      (t) =>
        !t.proj.dodgedBy &&
        !t.proj.isSpecial &&
        !t.proj.isStuckSword &&
        !t.proj.burnShared &&
        Math.abs(t.arrivalX - ai.x) <= ai.radius + (t.proj.halfWidth ?? t.proj.radius) + 0.15 &&
        t.timeToArrival > 0.08 &&
        t.timeToArrival < 0.85,
    ) &&
    tickNoise(state.tick >> 5, 253) >= tune.badTiming;
  const catPatchCatchable =
    opponentPinned ||
    Math.abs(opponent.vx) * CAT_YARN_PATCH_LOB_DURATION_SEC <= CAT_YARN_PATCH_HALF_WIDTH;
  const catOffensiveLeap =
    warriorId === 'cat' &&
    ai.ultCooldown <= 0 &&
    ai.jumpTimer <= 0 &&
    !abilityLocked &&
    !saveLeap &&
    handEscapeX === null &&
    !catHealBallComing &&
    catPatchCatchable &&
    leapLandsClear(ai, threats, leapSec) &&
    skillRoll(251);
  // Skeletons are a separate threat from projectiles: leap when one is latched or about to reach
  // Cat, which both avoids the melee hit and can heal once per distinct skeleton.
  const catSkeletonThreat = skeletonReads.find((skel) => skel.latched || skel.tta <= leapSec);
  const catSkeletonLeap =
    warriorId === 'cat' &&
    ai.ultCooldown <= 0 &&
    ai.jumpTimer <= 0 &&
    !abilityLocked &&
    !saveLeap &&
    handEscapeX === null &&
    catSkeletonThreat !== undefined &&
    leapLandsClear(ai, threats, leapSec) &&
    tickNoise(catSkeletonThreat.id, 257) < tune.leapAccuracy;

  // Enemy extending / sweeping SkillEntity (e.g. Tentacle Slap): sensed by SkillEntity tag and
  // position. The thrust hits its lane at the far end, then sweeps a fixed length toward us.
  const enemySlap = foeSlap !== null && foeSlap.activeThreat;
  const slapElapsed = foeSlap ? foeSlap.elapsed : 0;
  const slapLaneX = foeSlap ? foeSlap.laneX : opponent.x;
  const slapHalfWidth = foeSlap ? foeSlap.halfWidth : TENTACLE_SLAP_HALF_WIDTH;
  const slapResolved = foeSlap ? foeSlap.thrustResolved : false;
  // Our own Winions and Bone Walls standing in his lane soak the thrust for us: it takes two
  // guards (one only halves it)
  const winionSoaksSlap = enemySlap && slapSoakedBy(state, aiTeam, foeSlap);
  const inSlapLane = enemySlap && Math.abs(ai.x - slapLaneX) <= slapHalfWidth + ai.radius;
  // Seconds until the thrust lands on us while we stand in its lane (Infinity = no thrust coming)
  const slapApexIn =
    enemySlap && !winionSoaksSlap && !slapResolved && inSlapLane
      ? TENTACLE_WHIP_APEX_SEC - slapElapsed
      : Infinity;
  let slapEscapeX: number | null = null;
  // A raised Aegis blocks the thrust and knocks it back; dodge the sweep anyway only if the
  // geometry says it still reaches us (sweepReachesBehindDefense)
  const blockerStopsSlap = myBlocker !== null && !sweepReachesBehindDefense(myBlocker.entity, ai.radius);
  /** Its sweep, once under way and long enough to reach our line */
  const slapSweep = enemySlap && !winionSoaksSlap ? foeSlap.sweep : null;
  if (
    enemySlap &&
    !winionSoaksSlap &&
    !blockerStopsSlap &&
    !deflecting &&
    (foeSlap.thrusting || slapSweep !== null) &&
    tickNoise(state.tick >> 6, 41) < tune.leapAccuracy
  ) {
    slapEscapeX = slapEscapeSpot(ai, foeSlap, tune.dodgeMargin, laneMin, laneMax, aiSpeed);
  }
  const slapIncoming = slapEscapeX !== null;
  /** Tentacle Slap E aim: thrust straight at them (a dodge toward center runs into the sweep coming back) */
  const hentopiusSlapX = opponent.x;

  /** What casting God's Hand right now would do (null: not our kit) */
  const gkPlan =
    aiLoadout.E === 'gods_hand'
      ? godsHandPlan(state, aiTeam, tickNoise(state.tick >> 8, 259) < tune.clockSense)
      : null;
  // Sacred Sword, then God's Hand: the sword goes where they will step out from under the fist (tactics.swordHerdX)
  const herdX =
    gkPlan !== null &&
    aiLoadout.Q === 'sacred_sword' &&
    !myCastLock &&
    !myHandPending &&
    opponent.statuses.stunned <= 0
      ? swordHerdX(ai, gkPlan, state.gameplayMode === 'classic' ? ai.qCooldown : ai.attackTimer)
      : null;
  const gkPlantX = herdX === null ? null : Math.max(laneMin + 0.2, Math.min(laneMax - 0.2, herdX));
  // Witch holds her circle while healthy enough to pay its drain; once no healthier than her floor, or for a
  // tick that would buy her too little (tune.ritualSense), she stays just outside, still aiming her shots.
  const readsRitual = tickNoise(state.tick >> 8, 263) < tune.ritualSense;
  const witchHoldsCircle = witchShouldHoldCircle(
    ai,
    opponent.hp,
    desperate,
    opponent.speedOfSoundTimer > 0,
    enemyRaging && coverWinion === null,
    opponent.sunrayTimer > 0 && !aegisCoversRay,
    readsRitual,
    aiSpeed,
  );

  let moveX = 0;
  let useUlt = false;

  // A planted Sacred Sword on our baseline is a ground hazard: step off it without crossing through it
  const swordExitDir = plantedSwordExitDir(ai.x, perceivedSwords, laneMin, laneMax);

  // Enemy Sunray: the beam lane is a threat too - get out of it (or leap it)
  // Out of range (far edges) = safe, so the AI only dodges a beam that can actually reach it
  const inBeam =
    opponent.sunrayTimer > 0 &&
    sunrayHitsBody(
      fighterSunrayBeam(
        myBlocker !== null && !aegisCoversRay && opponent.sunrayAegisDistance != null
          ? { ...opponent, sunrayAegisDistance: undefined }
          : opponent,
        beamGulper(state, opponent),
        wallHalf,
        court,
      ),
      ai.x,
      ai.z,
      ai.radius,
      tune.dodgeMargin * 0.6,
    );
  // Demzo with Soul Siphon ready grabs a Sunray at any HP (Standard's auto-cast reaches less far)
  const demzoCanGulpRay = siphonReady && opponent.sunrayTimer > 0;
  const rayInReach =
    demzoCanGulpRay &&
    findSunrayGulpTarget(ai, opponent, siphonRangeFor(state.gameplayMode === 'classic'), wallHalf, court) !== null;
  /** The dodge below can't get clear of the ball about to hit in time (Demzo: eat it instead) */
  let dodgeFails = false;
  /**
   * Using a self-cast crawl (Speed of Sound or Requiem) with a ball coming we can't
   * crawl out of but could run out of: drop the crawl now - just in time, so it runs as long
   * as it can
   */
  let dropCrawl = false;
  /** Starting our crawl skill now would leave a ball coming at us that a crawl can't clear */
  let crawlTrap = false;

  // Homing Ball retired (archived in skillBank.ts) (its run kept commented, not deleted, so it can be restored):
  // // Enemy Homing Ball about to surge (or surging) at us: it bends after a sidestep, so keep
  // // running the way that leaves it furthest off (tactics.homingRun) when that clears it. A
  // // raised Aegis or armed Flick bats it back instead; a run that can't clear it is left to the
  // // dodge below (or the leap)
  // const homing =
  //   myBlocker !== null || deflecting
  //     ? null
  //     : homingRun(
  //         state,
  //         ai,
  //         Math.max(0.5, aiSpeed),
  //         PLAYER_MIN_X,
  //         PLAYER_MAX_X,
  //         (p) => p.age >= tune.noticeDelay && tickNoise(p.id, 71) >= tune.blindChance,
  //       );
  // const homingRunDir = homing !== null && homing.missBy > 0 ? homing.dir : null;

  // Active enemy Sunray on our baseline (when not covered by our Aegis or Demzo gulp): a burning lane
  // so ball-dodging never stops inside the beam
  const activeRayMisread = (tickNoise(state.tick >> 4, 247) - 0.5) * 2 * tune.misjudge;
  const perceivedRayX = opponent.sunrayX + activeRayMisread;
  const sunrayDodgeLane =
    !aegisCoversRay && !demzoCanGulpRay ? enemySunrayLane(state, aiTeam, perceivedRayX) : null;

  // Enemy skeletons with no ball to dodge: run from one latched on us, or step out of the lane
  // of one about to latch (to a spot clear of the balls on their way too).
  // God's Knight with Divine Aegis raised instead steps into approaching unlatched skeletons,
  // banishing them straight to heaven at zero shield hit cost and zero Skull Markers.
  const aegisBanishSkel =
    myBlocker !== null &&
    primaryThreat === null &&
    !inBeam &&
    handEscapeX === null &&
    tune.trackSkill >= 0.75
      ? skeletonReads.find((r) => !r.latched && r.tta < 0.7 && Math.abs(r.x - ai.x) < 1.8) ?? null
      : null;
  const airborneBounces =
    tune.trackSkill >= 0.5
      ? enemyAirborneSkeletons(state, ai).filter((r) => tickNoise(r.id, 211) >= tune.blindChance)
      : [];
  let skeletonEscape: number | null = null;
  if (aegisBanishSkel !== null) {
    skeletonEscape = Math.max(laneMin + 0.25, Math.min(laneMax - 0.25, aegisBanishSkel.x));
  } else if (skeletonReads.length > 0 || airborneBounces.length > 0) {
    const ballLanes: TimedLane[] = [
      ...threats
        .filter((t) => t.timeToArrival < 1.2)
        .map((t) => {
          const [[a, b]] = blockedLanes([t], tune.dodgeMargin, Infinity);
          return timedLane(a, b, t.timeToArrival, laneStaySec(t.proj), projectileHitCost(t.proj) + ai.inkStacks);
        }),
      ...swordLanes,
    ];
    const canSnipe =
      tune.trackSkill >= 0.75 &&
      primaryThreat === null &&
      !inBeam &&
      handEscapeX === null &&
      !skellyHandsBusy(ai) &&
      ai.sunrayTimer <= 0 &&
      !ai.sosChanneling &&
      !(witchHoldsCircle && readsRitual);
    const moveSpd = Math.max(0.5, aiSpeed);
    const attackReadyIn = state.gameplayMode === 'classic' ? ai.qCooldown : ai.attackTimer;
    const snipe =
      canSnipe && skeletonReads.length > 0
        ? hunterSnipeX(
            skeletonReads,
            ai.x,
            moveSpd,
            ballLanes,
            attackReadyIn,
            laneMin + 0.25,
            laneMax - 0.25,
          )
        : null;
    const groundEscape =
      snipe ??
      (skeletonReads.length > 0
        ? skeletonEscapeX(
            skeletonReads,
            ai.x,
            ai.vx,
            moveSpd,
            ballLanes,
            laneMin + 0.25,
            laneMax - 0.25,
          )
        : null);
    const airSnipe =
      groundEscape === null && canSnipe && airborneBounces.length > 0
        ? airborneBounceSnipeX(
            airborneBounces,
            ai,
            moveSpd,
            ballLanes,
            attackReadyIn,
            laneMin + 0.25,
            laneMax - 0.25,
            state,
          )
        : null;
    skeletonEscape =
      groundEscape ??
      airSnipe ??
      (airborneBounces.length > 0
        ? airborneBounceEscapeX(
            airborneBounces,
            ai.x,
            moveSpd,
            ballLanes,
            laneMin + 0.25,
            laneMax - 0.25,
          )
        : null);
  }

  // Enemy Sun's counter-orbs currently spinning up on his ring (<= 0.15s before firing straight ahead
  // down his predictable release-shoulder lane at 1.25x speed).
  const peelingOrb = enemyPeelingCounterOrbs(state, aiTeam, tune.noticeDelay * 0.5, ai.id);
  const peelingOrbReact =
    peelingOrb.count > 0 && tickNoise(peelingOrb.soonestId, 263) < tune.barrageRun;
  const slingshotLane =
    peelingOrbReact ? enemySlingshotOrbLane(ai, peelingOrb, tune.dodgeMargin * 0.25 + 0.12) : null;
  const popWall = tune.trackSkill >= 0.75 ? bestEnemyBoneWallToPop(state, ai, opponent) : null;

  if (handEscapeX !== null) {
    const deltaX = handEscapeX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.sign(deltaX) : 0;
  // } else if (homingRunDir !== null) { (Homing Ball retired (archived in skillBank.ts))
  //   moveX = homingRunDir;
  } else if (inBeam && !primaryThreat && !aegisCoversRay && !demzoCanGulpRay) {
    if (opponent.warriorId === 'sun' && tune.trackSkill >= 0.5) {
      const weaveX = sunrayWeaveTargetX(state, ai, opponent, court, perceivedRayX);
      const dWeave = weaveX - ai.x;
      moveX = Math.abs(dWeave) > 0.08 ? Math.sign(dWeave) : 0;
    } else {
      moveX = hazardStepSide(ai.x, perceivedRayX, laneMin, laneMax, ai.vx, aiSpeed);
    }
  } else if (swordExitDir !== 0 && !primaryThreat) {
    moveX = swordExitDir;
  } else if (
    primaryThreat &&
    aegisHoldsFor(primaryThreat.timeToArrival) &&
    gkParrySpotX !== null &&
    primaryThreat.proj.rageMud === true &&
    !primaryThreat.proj.unblockableByShield
  ) {
    // Aegis up vs a raging Boar's boulder: it was aimed at where we stand - hold the parry spot
    const safeParryX = clampTargetAroundSwords(ai.x, gkParrySpotX, perceivedSwords, laneMin, laneMax);
    const deltaX = safeParryX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.max(-1, Math.min(1, deltaX * 3)) : 0;
  } else if (
    primaryThreat &&
    ((aegisHoldsFor(primaryThreat.timeToArrival) && !primaryThreat.proj.unblockableByShield && !gkSavesAegis) ||
      deflecting)
  ) {
    // Divine Aegis / Tentacle Deflect is up: step into the ball to bat it back (God's Knight vs
    // a Boar not raging: dodge it instead, keeping the Aegis up for his Rage)
    const safeInterceptX = clampTargetAroundSwords(ai.x, primaryThreat.proj.x, perceivedSwords, laneMin, laneMax);
    const deltaX = safeInterceptX - ai.x;
    moveX = Math.abs(deltaX) > 0.12 ? Math.max(-1, Math.min(1, deltaX * 3)) : 0;
  } else if (slapEscapeX !== null && !primaryThreat) {
    const deltaX = slapEscapeX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.sign(deltaX) : 0;
  } else if (shrapnelPrimaryThreat && !primaryThreat && !inBeam && !deflecting && !(aegisHoldsFor(shrapnelPrimaryThreat.timeToArrival) && !gkSavesAegis)) {
    // Low-priority free sidestep for small Burnt Solar Orb and Fused Orb shrapnel chunks when no beam/ball/fist threatens
    const speed = Math.max(0.5, aiSpeed);
    const lo = laneMin + 0.25;
    const hi = laneMax - 0.25;
    const horizon = Math.max(0, shrapnelPrimaryThreat.timeToArrival) + 0.5;
    const timed = ballLanesWithin(horizon);
    // Keep shrapnel lanes soft so spot.safe guarantees 0 real-ball/fist/sword hits while softCost steers clear of the splash cone
    if (fistLane !== null) timed.push(fistLane);
    if (slingshotLane !== null) timed.push(slingshotLane);
    for (const lane of swordLanes) timed.push(lane);
    const edges = timed.flatMap((l) => [l.a - 0.02, l.b + 0.02]);
    const spot = pickDodgeSpot(ai.x, speed, timed, edges, lo, hi, tune.burnFear);
    const beamAtSpot =
      spot !== null &&
      opponent.sunrayTimer > 0 &&
      sunrayHitsBody(fighterSunrayBeam(opponent, beamGulper(state, opponent), wallHalf, court), spot.x, ai.z, ai.radius, 0.2);
    if (spot !== null && spot.safe && !beamAtSpot && Math.abs(spot.x - ai.x) <= 2.6) {
      // A soft lane can still contain the closest safe spot. Keep sidestepping
      // until the active fan clears instead of turning back toward the chunk.
      const inSplash = timed.some((lane) =>
        lane.soft && lane.from === 0 && lane.to > 0 &&
        ai.x > lane.a && ai.x < lane.b && spot.x > lane.a && spot.x < lane.b,
      );
      if (!inSplash && Math.abs(spot.x - ai.x) > 0.06) {
        moveX = Math.max(-1, Math.min(1, (spot.x - ai.x) * 4));
      } else {
        // Already inside an arriving chunk's window: still step out of its centerline if clear of real hazards, and not
        // through more chunks than standing still costs (in a corner, the rest of a Fused Orb's fan)
        const escapeSide = hazardStepSide(ai.x, shrapnelPrimaryThreat.arrivalX, lo, hi, ai.vx, speed);
        const probeX = Math.max(lo, Math.min(hi, ai.x + escapeSide * 0.9));
        const probeBeam =
          opponent.sunrayTimer > 0 &&
          sunrayHitsBody(fighterSunrayBeam(opponent, beamGulper(state, opponent), wallHalf, court), probeX, ai.z, ai.radius, 0.2);
        if (
          !probeBeam &&
          !wayCrossesLanes(ai.x, probeX, speed, timed) &&
          softWayCost(ai.x, probeX, speed, timed) <= softWayCost(ai.x, ai.x, speed, timed)
        ) {
          moveX = escapeSide;
        }
      }
    }
  } else if (primaryThreat) {
    const { proj, timeToArrival, arrivalX } = primaryThreat;
    const lateralGap = Math.abs(arrivalX - ai.x);
    // (A homing ball bent in after us, so a step aside did not clear it: `+ (proj.homingPhase === 'homing'
    // ? 0.8 : 0)`. Homing Ball retired (archived in skillBank.ts))
    const hitDangerWidth = ai.radius + proj.radius + 0.16;

    // Reactive leap (Ult) over very close / unavoidable shots or multi-ball traps
    const multiBallPinch =
      threats.length >= 2 &&
      Math.abs(threats[0].arrivalX - threats[1].arrivalX) > 0.65 &&
      timeToArrival < 0.36;

    const wantsLeap =
      (timeToArrival > 0 && timeToArrival < tune.leapWindow && lateralGap < hitDangerWidth) ||
      multiBallPinch;
    // Decide once per projectile so chill AI doesn't re-roll every tick
    // (human error: below sweaty, a fair share of these are fumbled)
    const takesLeap = tickNoise(proj.id, 3) < tune.leapAccuracy ** 2;
    // Saving the leap for the big hit: only that hit (a big shot, or a ball of the barrage
    // while Speed of Sound runs) is worth it, or a plain one we can't walk out of that would
    // leave us low
    const lowCap = Math.max(25, ai.maxHp * 0.3);
    // A deep, slow column (Hellfire) takes longer to pass than the leap lasts: we would land
    // back in it. Walk to a gap instead (the leap only cuts the burn short when we can't).
    const outlastsLeap =
      proj.isSpecial === true && (2 * proj.radius) / Math.max(0.1, Math.abs(proj.vz)) > leapSec;
    const leapWorthIt = (dodgeWillFail: boolean) =>
      outlastsLeap
        ? dodgeWillFail
        : !saveLeap ||
          isBigShot(proj) ||
          opponent.speedOfSoundTimer > 0 ||
          (dodgeWillFail && ai.hp - inkAmplified(proj.damage, ai.inkStacks) <= lowCap);

    // Dodge to the nearest SAFE spot, not just "away": step only as far as clears every ball
    // landing around the same time, and prefer a spot that leaves room to dodge the next one.
    // (Always running away from every ball walked the AI into a wall, where an aimed shot can
    // no longer be dodged.) Gaps between Hellfire columns count as safe spots too.
    const speed = Math.max(0.5, aiSpeed);
    const lo = laneMin + 0.25;
    const hi = laneMax - 0.25;
    // (from now, not from a Hellfire column that is already passing: its arrival is in the past,
    // and the Ember coming down our gap would fall out of the plan every other tick)
    const horizon = Math.max(0, timeToArrival) + 0.7;
    const isIn = (lanes: Array<[number, number]>, x: number) => lanes.some(([a, b]) => x > a && x < b);
    // The best spot whose way there never crosses a ball's lane while it passes (pickDodgeSpot)
    const pickSpot = (lanes: Array<[number, number]>, berth = 0, spd = speed): { x: number; inTime: boolean } | null => {
      const timed = ballLanesWithin(horizon, berth);
      const edges = lanes.flatMap(([a, b]) => [a - 0.02, b + 0.02]);
      // An enemy fist coming down beside us: never dodge a ball by stepping under it
      if (fistLane !== null) {
        timed.push(fistLane);
        edges.push(fistLane.a - 0.02, fistLane.b + 0.02);
      }
      // Active enemy Sunray beam: never park inside a burning beam while dodging a ball
      if (sunrayDodgeLane !== null) {
        timed.push(sunrayDodgeLane);
        edges.push(sunrayDodgeLane.a - 0.02, sunrayDodgeLane.b + 0.02);
      }
      // An enemy Sun slingshot counter-orb spinning up to fire straight down its predictable shoulder lane
      if (slingshotLane !== null) {
        timed.push(slingshotLane);
        edges.push(slingshotLane.a - 0.02, slingshotLane.b + 0.02);
      }
      // Nor through a sword planted beside us, where another way is open
      for (const lane of swordLanes) {
        timed.push(lane);
        edges.push(lane.a - 0.02, lane.b + 0.02);
      }
      // Nor into an active enemy Tentacle Slap thrust while dodging a ball (e.g. Ink)
      if (enemySlap && !winionSoaksSlap && !blockerStopsSlap && !deflecting && foeSlap !== null && foeSlap.thrusting) {
        const slapLane = enemySlapLane(ai, foeSlap);
        if (slapLane !== null) {
          timed.push(slapLane);
          edges.push(slapLane.a - 0.02, slapLane.b + 0.02);
        }
      }
      // Skeleton reach: among the spots that clear the balls, keep out of it where we can
      for (const r of laneReads) {
        const lane = skeletonLane(r, true);
        timed.push(lane);
        edges.push(lane.a - 0.02, lane.b + 0.02);
      }
      // ...and out of an enemy Yarn Patch / Mud Puddle
      if (yarnPatch !== null) {
        const lane = yarnPatchLane(yarnPatch);
        timed.push(lane);
        edges.push(lane.a - 0.02, lane.b + 0.02);
      }
      if (mudPuddle !== null) {
        const lane = mudPuddleLane(mudPuddle);
        timed.push(lane);
        edges.push(lane.a - 0.02, lane.b + 0.02);
      }
      if (witchHoldsCircle && readsRitual) {
        const ritualRadius = witchRitualRadius();
        const dz = ai.z - ai.witchRitualZ;
        const halfWidth = Math.sqrt(Math.max(0, ritualRadius * ritualRadius - dz * dz)) - 0.08;
        if (halfWidth > 0) {
          const circleLo = Math.max(lo, ai.witchRitualX - halfWidth);
          const circleHi = Math.min(hi, ai.witchRitualX + halfWidth);
          if (circleLo <= circleHi) {
            const circleSpot = pickDodgeSpot(ai.x, spd, timed, edges, circleLo, circleHi, tune.burnFear);
            const inSlowHazard =
              circleSpot !== null &&
              ((yarnPatch !== null && circleSpot.x > yarnPatch.a && circleSpot.x < yarnPatch.b) ||
                (mudPuddle !== null && circleSpot.x > mudPuddle.a && circleSpot.x < mudPuddle.b));
            if (circleSpot?.safe && !inSlowHazard) return { x: circleSpot.x, inTime: circleSpot.safe };
          }
        }
      }
      const spot = pickDodgeSpot(ai.x, spd, timed, edges, lo, hi, tune.burnFear);
      return spot === null ? null : { x: spot.x, inTime: spot.safe };
    };
    const blocked = blockedLanes(threats, tune.dodgeMargin, horizon);
    // Saving Soul Siphon (Standard): first try to pass every ball out of its automatic reach;
    // if that spot can't be made in time, settle for a plain dodge (the Siphon eats it then)
    const wide = siphonBerth > 0 ? blockedLanes(threats, tune.dodgeMargin, horizon, siphonBerth) : null;
    const wideSpot = wide !== null ? pickSpot(wide, siphonBerth) : null;
    if (wideSpot !== null && wideSpot.inTime) {
      moveX = Math.max(-1, Math.min(1, (wideSpot.x - ai.x) * 4));
    } else if (!isIn(blocked, ai.x) && lateralGap >= ai.radius + proj.radius + (proj.halfWidth ?? 0)) {
      // In the Siphon's reach but clear of the ball itself: hold (never drift on toward the wall), unless a
      // skeleton is hacking at us or we are standing inside a slow/burn patch with a clear way out
      const skeletonRunX = skeletonEscape !== null && laneReads.some((r) => r.latched) ? skeletonEscape : null;
      const inYarn = yarnPatch !== null && ai.x > yarnPatch.a && ai.x < yarnPatch.b;
      const inMud = mudPuddle !== null && ai.x > mudPuddle.a && ai.x < mudPuddle.b;
      let patchOutX: number | null = null;
      if (skeletonRunX === null && (inYarn || inMud)) {
        const nearLanes: Array<[number, number]> = [
          ...blockedLanes(threats, tune.dodgeMargin, 0.85),
          ...swordLanes.map((l): [number, number] => [l.a, l.b]),
        ];
        if (inYarn && yarnPatch !== null) {
          const out = yarnPatchExitX(yarnPatch, ai.x, ai.x, lo, hi, nearLanes);
          if (Math.abs(out - ai.x) > 0.15 && !laneInTheWay(nearLanes, ai.x, out)) patchOutX = out;
        } else if (inMud && mudPuddle !== null) {
          const out = mudPuddleExitX(mudPuddle, ai.x, ai.x, lo, hi, nearLanes);
          if (Math.abs(out - ai.x) > 0.12 && !laneInTheWay(nearLanes, ai.x, out)) patchOutX = out;
        }
      }
      const exitX = skeletonRunX ?? patchOutX;
      moveX = exitX !== null ? Math.max(-1, Math.min(1, (exitX - ai.x) * 4)) : 0;
    } else {
      const spot = pickSpot(blocked);
      dodgeFails = spot === null || !spot.inTime;
      moveX = spot === null ? 0 : Math.max(-1, Math.min(1, (spot.x - ai.x) * 4));
      const quickStepCovers =
        ai.quickStepArmed &&
        !proj.unblockableByShield &&
        !proj.burnShared &&
        threats.filter((t) => t.timeToArrival < 0.7).length <= 1;
      if (dodgeFails && selfCastSpeedMult(ai) < 1 && !(ai.sosChanneling && quickStepCovers)) {
        const full = Math.max(0.5, currentMoveSpeed(ai, aiHooks, 1));
        const run = pickSpot(blocked, 0, full);
        dropCrawl =
          run !== null && run.inTime && timeToArrival <= Math.abs(run.x - ai.x) / full + CRAWL_DROP_SLACK_SEC;
      }
    }
    const ownCrawl = crawlSpeedMultOf(ai);
    if (ownCrawl < 1 && selfCastSpeedMult(ai) >= 1 && isIn(blocked, ai.x)) {
      const crawl = pickSpot(blocked, 0, Math.max(0.5, currentMoveSpeed(ai, aiHooks, ownCrawl)));
      crawlTrap = crawl === null || !crawl.inTime;
    }
    if (ai.ultCooldown <= 0 && ai.jumpTimer <= 0 && wantsLeap && takesLeap && leapWorthIt(dodgeFails)) {
      useUlt = true;
    }
  } else if (skeletonEscape !== null) {
    const deltaX = skeletonEscape - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.max(-1, Math.min(1, deltaX * 4)) : 0;
  } else {
    // Smooth natural strafing toward the opponent's X with organic imperfection
    const organicOffset = strollOffset(state.tick, ai.id);
    // A slow side-to-side patrol across the whole court (period ~9s), so the AI never just
    // mirrors the opponent into one side / corner and keeps crossing the middle
    // (its phase is keyed to the fighter slot: the team in a 1v1, and 2v2 teammates never patrol in step)
    const patrol = Math.sin(state.tick * 0.011 + ai.id * 2.3) * courtLandmarkX(2.4, court);
    let desiredX = opponent.x * 0.3 + patrol * 0.95 + organicOffset * 0.6;
    /** Waiting beside a patch for it to go (Classic) */
    let besidePatch = false;
    const punishesRootedSun =
      opponent.sunrayTimer > 0 &&
      // (not God's Hand: it locks onto him from wherever we hide; Hentopius only steps onto Sun's lane once
      // Flick covers him / the beam is pushed, or Sun has steered the beam well off Sun's lane on the far side of us)
      aiLoadout.E === 'tentacle_slap' &&
      ai.ultCooldown <= 0 &&
      mySlap === null &&
      (myReflector !== null ||
        opponent.sunrayPushTimer > 0 ||
        (Math.abs(perceivedRayX - opponent.x) > SUNRAY_HALF_WIDTH + ai.radius + 0.65 &&
          (ai.x - perceivedRayX) * (opponent.x - perceivedRayX) > 0));
    if (opponent.sunrayTimer > 0 && opponent.warriorId === 'sun' && !punishesRootedSun && !aegisCoversRay) {
      // Demzo with Soul Siphon ready steps into reach of the Sunray and grabs it from there
      // (no need to stand in it); Sweaty/Perfect weave laterally across SUNRAY_STEER_SPEED = 5.0
      // instead of stalling against a reachable wall, while lower difficulties hide at the wall on our side.
      const safeWall =
        Math.abs(ai.x - opponent.sunrayX) < 0.15
          ? opponent.x >= 0
            ? laneMin
            : laneMax
          : ai.x > opponent.sunrayX
            ? laneMax
            : laneMin;
      desiredX = demzoCanGulpRay
        ? rayInReach
          ? ai.x
          : opponent.sunrayX
        : tune.trackSkill >= 0.5
          ? sunrayWeaveTargetX(state, ai, opponent, court, perceivedRayX)
          : safeWall;
    } else if (warriorId === 'fastboy' && ai.speedOfSoundTimer > 0) {
      // Supersonic: sweep the whole baseline to flood every lane with Dash Balls (a raging
      // Boar: sweep across his huge body instead, to melt his shield)
      desiredX = meltsRage
        ? opponent.x + Math.sin(state.tick * 0.085 + ai.id) * opponent.radius * 0.7
        : Math.sin(state.tick * 0.085 + ai.id) * courtLandmarkX(3.7, court);
    } else if (aiLoadout.E === 'tentacle_slap' && mySlap !== null && !mySlap.thrustResolved && mySlap.blockedAt < 0) {
      // Tentacle Slap winding out: its lane follows us, so steer it onto them
      desiredX = opponent.x + opponent.vx * 0.12;
    } else if (
      aiLoadout.Q === 'ink' &&
      (ai.inkBurstRemaining > 0 || (state.gameplayMode === 'classic' ? ai.qCooldown < 0.35 : ai.attackTimer < 0.45))
    ) {
      // Line up the 3-glob Ink burst (breaks a 2-hit Bone Wall and sends the 3rd glob through onto Skelly,
      // and hurts more with every stack). Stay on-lane while mid-burst so globs 2 and 3 finish the wall.
      if (popWall !== null && wallBlocksTentacleLane(state, ai, opponent.x, opponent.z)) {
        desiredX = popWall.x;
      } else {
        const lead = opponent.vx * 0.16;
        desiredX = opponent.x + lead + Math.sin(state.tick * 0.05) * 0.15;
      }
    } else if (
      aiLoadout.E === 'tentacle_slap' &&
      ai.ultCooldown <= 0.4 &&
      mySlap === null &&
      !tentacleWallDecision(state, ai, hentopiusSlapX, opponent.z, 1 - tune.badTiming, tune.badTiming <= 0.1).blocked
    ) {
      // Tentacle Slap coming up and lane is clear of Bone Walls (or worth smashing, or lower difficulty slips):
      // get to the lane it is cast from
      desiredX = hentopiusSlapX;
    } else if (enemyRaging && warriorId !== 'boar') {
      if (meltsRage) {
        // Melt his shield: stand where our shots land on his (huge) body, a little off his center
        const side = ai.x >= opponent.x ? 1 : -1;
        const offset = Math.max(0.5, opponent.radius * 0.8);
        const spot = opponent.x + side * offset;
        desiredX = spot < laneMin + 0.6 || spot > laneMax - 0.6 ? opponent.x - side * offset : spot;
      } else if (gkParriesRage) {
        // Aegis up or ready (and time left for it to matter): stand where his mud, parried,
        // comes down on him
        desiredX = gkParrySpotX ?? opponent.x;
      } else {
        // Raging Boar: stay off his lane - take the side away from him (not the wall)
        const away = opponent.x >= ai.x ? -1 : 1;
        const far = opponent.x + away * 2.6;
        desiredX = far < laneMin + 1 || far > laneMax - 1 ? opponent.x - away * 2.6 : far;
      }
    } else if (
      warriorId === 'skelly_belly' &&
      myWall !== null &&
      (ai.skellyRequiem || skellyAuraWorth || threats.length > 0)
    ) {
      // Bone Wall up: stand behind it when starting/channeling Requiem or under fire
      desiredX = myWall.x;
    } else if (
      aiLoadout.Q === 'skeleton_ball' &&
      (state.gameplayMode === 'classic' ? ai.qCooldown < 0.35 : ai.attackTimer < 0.45)
    ) {
      // Skeleton Ball is a straight throw: line it up on them (a miss shatters on the back wall and
      // lets out no Skeleton; a hit or a block in their lane does, knocked back 2-3 toward us; it
      // passes straight through their shots)
      desiredX = opponent.x + opponent.vx * 0.16;
    } else if (warriorId === 'witch' && ai.witchRitualActive) {
      desiredX = witchRitualRestX(ai, laneMin + 0.45, laneMax - 0.45, witchHoldsCircle, readsRitual);
    } else if (huntWitch && !(warriorId === 'witch' && coverWinion)) {
      // Go through her guard: stand right in her lane (a Winion in the way just eats one
      // ball, and the next one gets through); a crawling Witch cannot step out of it
      desiredX = opponent.x + opponent.vx * 0.2;
    } else if (warriorId === 'witch' && !ai.witchRitualActive && ai.ultCooldown <= 0) {
      // When the circle is ready, shelter behind a Winion with dodge room on both sides (or step
      // slightly inward from a side wall so the circle isn't pinned against an edge).
      const margin = Math.min(2.0, witchRitualRadius() * 0.75);
      const minCastX = laneMin + margin;
      const maxCastX = laneMax - margin;
      if (coverWinion && coverWinion.x >= minCastX && coverWinion.x <= maxCastX) {
        desiredX = coverWinion.x;
      } else if (readsRitual && (ai.x < minCastX || ai.x > maxCastX)) {
        desiredX = Math.max(minCastX, Math.min(maxCastX, ai.x));
      } else if (coverWinion) {
        desiredX = coverWinion.x;
      }
    } else if (
      warriorId === 'witch' &&
      !ai.witchRitualActive &&
      tune.trackSkill >= 0.75 &&
      (state.gameplayMode === 'classic' ? ai.qCooldown : ai.attackTimer) <= 0.35
    ) {
      // Outside Ritual, Hex Bolt flies straight: line it up on the opponent right as it fires
      desiredX = opponent.x + opponent.vx * 0.16;
    } else if (warriorId === 'witch' && !ai.witchRitualActive && tune.trackSkill >= 0.75 && coverWinion) {
      // Between straight Hex Bolts outside Ritual, shelter behind the nearest Winion
      desiredX = coverWinion.x;
    } else if (gkPlantX !== null) {
      // Go throw the sword where the fist will drive them
      desiredX = gkPlantX;
    } else if (aiLoadout.E === 'hellfire_firestorm' && ai.ultCooldown <= 0.5 && ai.demzoHellfireCastTimer <= 0) {
      // Find the nearest reachable fan center. Moving farther along the wall won't move the fan.
      const lanes = [opponent.x, opponent.x - HELLFIRE_END_SPACING, opponent.x + HELLFIRE_END_SPACING]
        .map(x => hellfireAim(x, ai.siphonStacks, wallHalf))
        .filter(aim => hellfireCovers(aim, opponent.x, opponent.radius));
      desiredX = lanes.reduce((best, { center }) =>
        Math.abs(center - ai.x) < Math.abs(best - ai.x) ? center : best, lanes[0]?.center ?? opponent.x);
    } else if (aiLoadout.E === 'sunray' && ai.ultCooldown <= 0 && !myCastLock) {
      desiredX = opponent.x;
    } else if (
      warriorId === 'sun' &&
      ai.sunOrbCount > 0 &&
      ai.sunrayTimer <= 0 &&
      tune.trackSkill >= 0.75 &&
      (state.gameplayMode !== 'classic' || ai.qCooldown > 0.12)
    ) {
      // Align Sun's predictable release shoulder with the opponent's lane while holding armed orbs
      desiredX = sunShoulderAlignX(ai, opponent.x + opponent.vx * 0.15, court);
    } else if (
      popWall !== null &&
      (((aiLoadout.E === 'tentacle_slap' || aiLoadout.E === 'sunray') && ai.ultCooldown <= 1.2) ||
        (aiLoadout.Q === 'ink' &&
          (ai.inkBurstRemaining > 0 || (state.gameplayMode === 'classic' ? ai.qCooldown : ai.attackTimer) <= 0.45)) ||
        (ai.attackInterval <= 1.25 && (state.gameplayMode === 'classic' ? ai.qCooldown : ai.attackTimer) <= 0.25))
    ) {
      // Line up to pop an active enemy Bone Wall early with Q (e.g. Ink's 3-glob burst or cheap Q)
      desiredX = popWall.x;
    } else if (opponentPinned) {
      // They can't step aside: stand in their lane, so every straight shot goes at them
      desiredX = opponent.x + opponent.vx * 0.3;
    } else if (classicNeutralTrade && !opponentAirborne && !skellyHandsBusy(ai)) {
      const throwReady =
        (ai.qCooldown <= 0 || (aiLoadout.W === 'yarnball' && ai.wCooldown <= 0)) &&
        ai.throwLockout <= 0 &&
        state.tick > BASIC_DELAY_TICKS;
      const ownHellfireActive =
        warriorId === 'demzo' &&
        state.projectiles.some((p) => p.ownerTeam === aiTeam && p.burnShared === true);
      if (throwReady || ownHellfireActive) {
        // Step into the opponent's lane before taking the next manual throw (or while pinching a Hellfire gap),
        // instead of spending pressure shots from a bad angle.
        desiredX = opponent.x + opponent.vx * 0.18;
      } else {
        // After throwing, break the lane while manual throws reload. Prefer the side with room so
        // the next ready throw naturally starts another attack-and-reposition cycle.
        desiredX = classicReloadX(ai, opponent.x, opponent.radius, state.tick, laneMin, laneMax);
      }
      for (const patch of [yarnPatch, mudPuddle]) {
        const waitX = besidePatchX(patch, ai, desiredX, state.tick, laneMin, laneMax);
        if (waitX === null) continue;
        desiredX = waitX;
        besidePatch = true;
      }
    }
    // Keep off the walls (cornered = no dodge room) unless hiding from a Sunray, or in the pocket beside a patch
    const sunrayHiding = opponent.sunrayTimer > 0 && !aegisCoversRay && !punishesRootedSun && !demzoCanGulpRay;
    const wallPad = sunrayHiding ? 0 : besidePatch ? 0.35 : 1.0;
    let targetX = Math.max(laneMin + wallPad, Math.min(laneMax - wallPad, desiredX));
    // Never stand in an enemy Yarn Patch or Mud Puddle: out by its nearer edge on the court
    if (yarnPatch !== null) targetX = yarnPatchExitX(yarnPatch, ai.x, targetX, laneMin + 0.35, laneMax - 0.35);
    if (mudPuddle !== null) targetX = mudPuddleExitX(mudPuddle, ai.x, targetX, laneMin + 0.35, laneMax - 0.35);
    // Never walk into the lane of an incoming ball (when outrunning an active Sunray, only stop short for
    // genuinely imminent balls <= 0.45s away so distant shots never freeze us in front of the advancing beam)
    // (shrapnel too, or we strolled back into a fan we had just stepped clear of; running from a beam comes first)
    const lanes = blockedLanes(threats, tune.dodgeMargin, sunrayHiding ? 0.45 : Infinity, siphonBerth, !sunrayHiding);
    // ...nor into the path of a skeleton charging in (it would latch on)
    for (const r of laneReads) {
      if (!r.latched && r.tta < 2) lanes.push([r.arrivalX - r.half - 0.15, r.arrivalX + r.half + 0.15]);
    }
    // ...nor back under an enemy fist before it has landed
    if (fistLane !== null) lanes.push([fistLane.a, fistLane.b]);
    // ...nor onto a planted Sacred Sword
    for (const lane of swordLanes) lanes.push([lane.a, lane.b]);
    // ...nor across an enemy Yarn Patch or Mud Puddle (never stop before a 2 DPS patch to eat a 20 DPS Sunray)
    const inPatch = yarnPatch !== null && ai.x > yarnPatch.a && ai.x < yarnPatch.b;
    if (!sunrayHiding && yarnPatch !== null && !inPatch) lanes.push([yarnPatch.a, yarnPatch.b]);
    const inMud = mudPuddle !== null && ai.x > mudPuddle.a && ai.x < mudPuddle.b;
    if (!sunrayHiding && mudPuddle !== null && !inMud) lanes.push([mudPuddle.a, mudPuddle.b]);
    if (
      fistLane !== null ||
      swordLanes.length > 0 ||
      laneReads.length > 0 ||
      (!sunrayHiding && yarnPatch !== null && !inPatch) ||
      (!sunrayHiding && mudPuddle !== null && !inMud)
    ) {
      lanes.sort((x, y) => x[0] - y[0]);
      let merged = 0;
      for (const lane of lanes) {
        const last = merged > 0 ? lanes[merged - 1] : null;
        if (last && lane[0] <= last[1]) last[1] = Math.max(last[1], lane[1]);
        else lanes[merged++] = lane;
      }
      lanes.length = merged;
    }
    const laneAt = (x: number) => lanes.find(([a, b]) => x > a && x < b);
    const here = laneAt(ai.x);
    if (!here) {
      for (const [a, b] of lanes) {
        if (targetX > ai.x && a > ai.x && a < targetX) targetX = Math.max(ai.x, a - 0.05);
        else if (targetX < ai.x && b < ai.x && b > targetX) targetX = Math.min(ai.x, b + 0.05);
      }
    } else if (laneAt(targetX)) {
      const edge = ai.x >= (here[0] + here[1]) / 2 ? here[1] + 0.05 : here[0] - 0.05;
      targetX = edge < laneMin + 0.35 || edge > laneMax - 0.35 ? ai.x : edge;
    }
    // Never across a column we stand just beside, in a narrow gap included: that is inside its lane's padding, so
    // for the lanes above we were already in it, and free to walk out on the far side
    for (const t of threats) {
      if (!besideFire(t)) continue;
      const berth = t.laneHalf + 0.05;
      if (ai.x < t.arrivalX) targetX = Math.min(targetX, t.arrivalX - berth);
      else targetX = Math.max(targetX, t.arrivalX + berth);
    }
    const deltaX = targetX - ai.x;
    if (sunrayHiding && Math.abs(deltaX) > 0.1) {
      moveX = Math.max(-1, Math.min(1, deltaX * 4));
    } else if (Math.abs(deltaX) > 0.16) {
      moveX = Math.max(-1, Math.min(1, deltaX * 1.75));
    }
  }
  // Enemy Speed of Sound: a barrage of fast balls, each aimed at where we stand as it is
  // thrown. Stopping in a "safe" spot is what gets hit (the next ball is aimed right at it):
  // keep running, turning before the walls, so ball after ball lands behind. (A raised Aegis /
  // armed Flick steps into them instead; a beam, slap or fist to escape comes first.) Human
  // error: weaker AIs stop to dodge each ball.
  const runsBarrage =
    opponent.speedOfSoundTimer > 0 &&
    myBlocker === null &&
    !deflecting &&
    !inBeam &&
    handEscapeX === null &&
    // homingRunDir === null && (Homing Ball retired (archived in skillBank.ts))
    slapEscapeX === null &&
    ai.demzoGulpingSunray === false &&
    tickNoise(state.tick >> 5, 201) < tune.barrageRun;
  // Counter-orb catch-up spin dodge: step cleanly out of Sun's predictable release-shoulder lane
  const strafesPeelingOrb =
    peelingOrbReact &&
    !runsBarrage &&
    primaryThreat === null &&
    myBlocker === null &&
    !deflecting &&
    !inBeam &&
    handEscapeX === null &&
    swordExitDir === 0 &&
    slapEscapeX === null &&
    ai.demzoGulpingSunray === false;
  if (runsBarrage) {
    let dir = barrageRunDir(ai.x, ai.vx, Math.max(0.5, aiSpeed), laneMin + 0.25, laneMax - 0.25);
    const hitsSword = perceivedSwords.some(
      (s) => Math.sign(s.x - ai.x) === dir && Math.abs(s.x - ai.x) < s.half + SWORD_LANE_PAD + 0.35,
    );
    if (hitsSword) {
      const roomAlt = dir > 0 ? ai.x - laneMin : laneMax - ai.x;
      if (roomAlt >= 1.0) dir = -dir;
    }
    moveX = dir;
  } else if (strafesPeelingOrb) {
    const orbBlockLanes: Array<[number, number]> = [
      ...blockedLanes(threats, tune.dodgeMargin, 0.8, siphonBerth),
      ...swordLanes.map((l): [number, number] => [l.a, l.b]),
    ];
    moveX = peelingOrbStrafeDir(
      ai.x,
      ai.vx,
      Math.max(0.5, aiSpeed),
      laneMin + 0.25,
      laneMax - 0.25,
      orbBlockLanes,
      peelingOrb.predictedArrivalX,
      sunCounterOrbRadius(peelingOrb.origin),
    );
  }
  // Leap warriors: the big hits a step can't be trusted to clear are what the leap was saved
  // for. Go up as the Tentacle Slap or Sunray lands; God's Hand is avoided only by leaving its
  // landing zone and hits through a leap.
  if (aiHud.ultLeap && !useUlt && ai.ultCooldown <= 0 && ai.jumpTimer <= 0) {
    if (enemySlap && !winionSoaksSlap && !slapResolved) {
      const apexIn = TENTACLE_WHIP_APEX_SEC - slapElapsed;
      if (slapLeapNow(Math.abs(ai.x - slapLaneX), apexIn, ai.radius) && tickNoise(state.tick >> 6, 33) < tune.leapAccuracy) {
        useUlt = true;
      }
    }
    // ...or the sweep already on its way to us
    if (
      slapSweep !== null &&
      foeSlap !== null &&
      sweepReachesIn(ai.x, ai.radius, foeSlap, slapSweep, laneMax) < SWEEP_LEAP_SEC &&
      tickNoise(state.tick >> 6, 33) < tune.leapAccuracy
    ) {
      useUlt = true;
    }
    const crossesSunray =
      opponent.sunrayTimer > 0 &&
      opponent.warriorId === 'sun' &&
      myBlocker === null &&
      !demzoCanGulpRay &&
      handEscapeX === null &&
      tune.trackSkill >= 0.5 &&
      Math.abs(perceivedRayX - ai.x) < SUNRAY_HALF_WIDTH + ai.radius + 0.85 &&
      (sunrayWeaveTargetX(state, ai, opponent, court, perceivedRayX) - ai.x) * (perceivedRayX - ai.x) > 0;
    if ((inBeam || crossesSunray) && !demzoCanGulpRay && handEscapeX === null && tickNoise(state.tick >> 4, 29) < tune.leapAccuracy) {
      useUlt = true;
    }
  }
  if (catHealLeap) {
    useUlt = true;
    moveX = 0;
  }
  if (catOffensiveLeap || catSkeletonLeap) useUlt = true;
  moveX *= tune.moveScale;

  // Out of a Yarn Patch or Mud Puddle by the side no imminent ball or planted sword blocks
  const ballsComing: Array<[number, number]> =
    yarnPatch !== null || mudPuddle !== null
      ? [
          ...blockedLanes(threats, tune.dodgeMargin, 0.9),
          ...swordLanes.map((l): [number, number] => [l.a, l.b]),
        ]
      : [];
  const patchExitX =
    yarnPatch === null
      ? null
      : yarnPatchExitX(yarnPatch, ai.x, ai.x, laneMin + 0.35, laneMax - 0.35, ballsComing);
  const patchEscapeDirection = patchExitX === null ? 0 : Math.sign(patchExitX - ai.x);
  const patchExitDistance = patchExitX === null ? 0 : Math.abs(patchExitX - ai.x);
  const patchEscapeUrgent =
    yarnPatch !== null &&
    ai.x > yarnPatch.a &&
    ai.x < yarnPatch.b &&
    patchEscapeDirection !== 0 &&
    patchExitDistance > 0.15 &&
    primaryThreat === null &&
    !laneInTheWay(ballsComing, ai.x, patchExitX ?? ai.x) &&
    !inBeam &&
    handEscapeX === null &&
    // homingRunDir === null && (Homing Ball retired (archived in skillBank.ts))
    swordExitDir === 0 &&
    slapEscapeX === null &&
    !runsBarrage &&
    !skeletonReads.some((skel) => skel.latched || skel.tta < 0.45);
  const mudExitX =
    mudPuddle === null
      ? null
      : mudPuddleExitX(mudPuddle, ai.x, ai.x, laneMin + 0.35, laneMax - 0.35, ballsComing);
  const mudEscapeDirection = mudExitX === null ? 0 : Math.sign(mudExitX - ai.x);
  const mudExitDistance = mudExitX === null ? 0 : Math.abs(mudExitX - ai.x);
  const mudEscapeUrgent =
    mudPuddle !== null &&
    ai.x > mudPuddle.a &&
    ai.x < mudPuddle.b &&
    mudEscapeDirection !== 0 &&
    mudExitDistance > 0.12 &&
    primaryThreat === null &&
    !laneInTheWay(ballsComing, ai.x, mudExitX ?? ai.x) &&
    !inBeam &&
    handEscapeX === null &&
    swordExitDir === 0 &&
    slapEscapeX === null &&
    !runsBarrage &&
    !skeletonReads.some((skel) => skel.latched || skel.tta < 0.45);
  if (patchEscapeUrgent) moveX = patchEscapeDirection;
  else if (mudEscapeUrgent) moveX = mudEscapeDirection;

  // Smooth the steering so the AI never flickers left/right ("blur"): ease from the speed it
  // is already moving at toward the wanted direction. Genuine emergencies react quickly;
  // everything else takes a few ticks, so a flip-flopping wish averages out to a calm drift.
  {
    // Running toward the lane of a ball that is on its way: brake now, not in a gentle glide
    // (gliding on is how the AI ran into balls it had already stepped away from)
    const brakeForLane = threats.some(
      (t) =>
        t.timeToArrival < 1 &&
        Math.sign(t.arrivalX - ai.x) === Math.sign(ai.vx) &&
        Math.abs(t.arrivalX - ai.x) < ai.radius + (t.proj.halfWidth ?? t.proj.radius) + 0.3 + Math.abs(ai.vx) * 0.25,
    );
    const sunrayFleeUrgent =
      opponent.sunrayTimer > 0 &&
      !aegisCoversRay &&
      !demzoCanGulpRay &&
      Math.abs(ai.x - perceivedRayX) < SUNRAY_HALF_WIDTH + ai.radius + 1.5;
    const brakeForSword = approachingPlantedSword(ai.x, ai.vx, perceivedSwords);
    const urgent =
      (primaryThreat !== null && primaryThreat.timeToArrival < 0.45) ||
      (shrapnelPrimaryThreat !== null && shrapnelPrimaryThreat.timeToArrival < 0.45) ||
      runsBarrage ||
      strafesPeelingOrb ||
      brakeForLane ||
      brakeForSword ||
      inBeam ||
      sunrayFleeUrgent ||
      slapIncoming ||
      handEscapeX !== null ||
      // homingRunDir !== null || (Homing Ball retired (archived in skillBank.ts))
      swordExitDir !== 0 ||
      patchEscapeUrgent ||
      mudEscapeUrgent ||
      (skeletonEscape !== null && laneReads.length > 0 && (laneReads[0].latched || laneReads[0].tta < 0.5));
    if (trace) trace.want = moveX;
    // (measured against the speed we can actually reach right now: slows / digesting / casts)
    moveX = easeStick(moveX, ai.vx, aiSpeed, urgent);
  }

  // Non-leap ultimates: warrior-specific triggers instead of reactive leaps
  if (!aiHud.ultLeap) {
    const ready = ai.ultCooldown <= 0 && state.tick > ULT_DELAY_TICKS;
    /** The first moments of the match: ultimates that need no aim go out at once */
    const opening = MATCH_DURATION_SEC - state.timeRemaining < OPENING_SEC;
    const imminentHit = (primaryThreat !== null && primaryThreat.timeToArrival < 0.32) || peelingOrbReact;
    switch (aiLoadout.E) {
      case 'sunray': {
        // Rooted beam: with SUNRAY_STEER_SPEED = 4.5, line up tightly on the opponent before casting
        const healthy = ai.hp / ai.maxHp >= 0.45;
        const alignedRange = Math.min(tune.aimTolerance, 1.35);
        const healthyRange = ai.sunWindArmed && ai.sunOrbCount < 2 ? 1.65 : 1.45;
        // Sunray burns through guards unless every blocker on its lane will expire before it
        // can be broken. Only Sweaty and Perfect reliably notice and wait out that short window.
        const blockerExpiring =
          tune.trackSkill >= 0.9 && sunrayBlockerWillExpireBeforeBreak(state, aiTeam, opponent.x);
        const crawling = isSlowed(opponent, foeHooks);
        // A raging Boar: beam him only once he holds the midline (immune while dashing), with
        // Solar Wind up and plenty of Rage left to melt his shield (a broken shield ends the
        // Rage). Otherwise wait it out and beam him once he is home, swollen with no shield.
        const rageWait = enemyRaging && (!boarHolding || !meltsRage);
        // Panic mode break: when Sun is the loser on HP and running out of time against a held God's Hand or Rage,
        // break the standoff once lined up inside immediate beam tick reach (as long as Sun survives the counter-fist,
        // or the clock is down to the final do-or-die seconds).
        const panicBreakPunish =
          panic &&
          clock.lead < 0 &&
          dxToOpponent < SUNRAY_HALF_WIDTH + opponent.radius + targetHalf - 0.08 &&
          (foeLoadout.E === 'gods_hand'
            ? ai.hp > GODS_HAND_DAMAGE + ai.inkStacks + 3 || timeLeft < 3.2
            : ai.sunWindArmed || ai.wCooldown > 1.0 || timeLeft < 4.0);
        // Rooted in the beam he can't step out of a punish: a Rage (aimed boulders) or God's
        // Hand (it also cuts the beam, and locks onto him from anywhere on the court, so there is
        // no being too far off for it: he beams while it is on cooldown, or too late for it to land
        // before the time is up). Human error: weaker AIs beam into it anyway.
        const punishWait =
          !enemyRaging &&
          !panicBreakPunish &&
          rootPunishIn(state, opponent) < rootPunishHorizon(ai, opponent) &&
          !crawling &&
          tickNoise(state.tick >> 6, 193) >= tune.badTiming;
        // A ready Soul Siphon drinks the beam to its end, however slow or low its Demzo is: he beams
        // once it is spent (on a ball). And Sun against Sun, never both rooted in each other's beam.
        // Human error, as above.
        const beamWait =
          (siphonReadyIn(opponent) < SIPHON_BEAM_WAIT_SEC ||
            (!desperate && sunrayDuelWait(ai, opponent, opponent.sunrayTimer, state.tick))) &&
          tickNoise(state.tick >> 6, 197) >= tune.badTiming;
        // Prefer starting Sunray once Solar Wind is off cooldown & armed (safer channel + burn-orb synergy);
        // skips cleanly when W is disabled or on fallback/urgent overrides so Sun never deadlocks.
        const windWait =
          sunShouldWaitForSolarWind(ai, aiHud, state.tick, desperate || panic, opponentPinned, opponent.hp) &&
          tickNoise(state.tick >> 6, 269) >= tune.badTiming;
        const aegisWait =
          sunShouldHoldRayForAegis(foeBlocker !== null, foeBlocker?.parryTimer ?? 0, panic, timeLeft) &&
          tickNoise(state.tick >> 6, 195) >= tune.badTiming;
        useUlt =
          ready &&
          !rageWait &&
          !punishWait &&
          !beamWait &&
          !windWait &&
          !aegisWait &&
          !imminentHit &&
          !opponentAirborne &&
          !blockerExpiring &&
          (dxToOpponent < alignedRange + targetHalf ||
            (healthy && dxToOpponent < healthyRange + targetHalf) ||
            (crawling && dxToOpponent < 2.6)) &&
          skillRoll(11);
        break;
      }
      case 'tentacle_slap': {
        // Tentacle Slap: its extending whip follows Hentopius's x for 0.85s, so cast once near
        // their predicted lane (wider on a pinned target) and steer onto them as it winds out.
        // Difficulty-scaled Bone Wall discipline (Chill 20% · Normal 60% · Sweaty 92% · Perfect 100%):
        // Perfect/Sweaty break walls with Ink instead (mostly NO on E), and only intentionally smash a
        // wall with E (thrust + sweep = 2 hits) in rare high-value spots when Ink is down (Requiem spawner
        // or 2v2 teammate's blocked Sunray/Hellfire).
        if (!ready || mySlap !== null || opponentAirborne) break;
        const slapLeadX = opponent.x + opponent.vx * 0.22;
        const slapWindow = (opponentPinned ? 0.95 : 0.72) + targetHalf;
        const wallStuns = tentacleWouldBeStunnedByWall(state, ai, ai.x, opponent.z);
        const wallDiscipline = 1 - tune.badTiming;
        const readsWallBreak = tune.badTiming <= 0.1;
        const wallBlocks =
          tentacleWallDecision(state, ai, ai.x, opponent.z, wallDiscipline, readsWallBreak).blocked ||
          tentacleWallDecision(state, ai, slapLeadX, opponent.z, wallDiscipline, readsWallBreak).blocked;
        useUlt =
          Math.abs(ai.x - slapLeadX) < slapWindow &&
          !imminentHit &&
          !wallStuns &&
          !wallBlocks &&
          foeReflector === null &&
          foeBlocker === null &&
          skillRoll(53);
        break;
      }
      case 'speed_of_sound': {
        // Speed of Sound is hold-to-charge: he crawls while charging, and the run lasts as long
        // as E was held (at least SOS_MIN_CHANNEL_SEC, or it fizzles at zero cooldown cost).
        const hitSoon = primaryThreat !== null && primaryThreat.timeToArrival < 0.6;
        const onPlantedSword = swordExitDir !== 0;
        const inYarn = yarnPatch !== null && ai.x > yarnPatch.a && ai.x < yarnPatch.b;
        const inPlantedYarn = inYarn && (yarnPatch.from <= 0 || !ai.quickStepArmed);
        const inPlantedMud = mudPuddle !== null && ai.x > mudPuddle.a && ai.x < mudPuddle.b;
        const skelLatchOrClose =
          !ai.quickStepArmed && skeletonReads.some((skel) => skel.latched || skel.tta < 0.45);
        // Danger right now: a Sunray on him, a ball about to land, a slap / God's Hand / skeleton coming
        const danger = inBeam || hitSoon || slapIncoming || handEscapeX !== null || skelLatchOrClose;
        // Low enough that death is close: a short run is all it takes to get away
        const lowCap = Math.max(25, ai.maxHp * 0.3);
        const lowHp = ai.hp <= lowCap;
        // Trouble worth cutting a >= 1.0s charge short for (launches supersonic immediately, breaking
        // skeleton latches and outrunning beams/slaps/fists/planted hazards)
        const timed = tune.timesSpeedOfSound;
        // An enemy Sunray is on (human error: seen a beat late)
        const beamOn =
          opponent.sunrayTimer > 0 && SUNRAY_DURATION_SEC - opponent.sunrayTimer >= tune.handReactSec;
        const hurts =
          (timed ? beamOn : inBeam || (opponent.sunrayTimer > 0 && !ai.quickStepArmed)) ||
          slapIncoming ||
          handEscapeX !== null ||
          skelLatchOrClose ||
          onPlantedSword ||
          inPlantedYarn ||
          (hitSoon && primaryThreat !== null && !ai.quickStepArmed && ai.hp - inkAmplified(primaryThreat.proj.damage, ai.inkStacks) <= lowCap);
        if (ai.sosChanneling) {
          // Timed: to the cap. Else each charge picks its own length (weaker AIs settle for shorter runs on average)
          const chargeStart = state.tick - Math.round(ai.sosCharge / SIMULATION_STEP_SEC);
          const roll = tickNoise(chargeStart, 113);
          let holdFor = 1.1 + roll * (0.9 + tune.leapAccuracy * 1.0);
          if (timed) holdFor = SOS_CHANNEL_MAX_SEC;
          else if (lowHp) holdFor = SOS_MIN_CHANNEL_SEC + 0.05 + roll * 0.3;
          // In trouble: go the moment the charge counts (human error: weaker AIs notice late)
          const noticed = tickNoise(state.tick >> 3, 117) < 0.35 + tune.leapAccuracy * 0.65;
          if (hurts && noticed && ai.sosCharge >= SOS_MIN_CHANNEL_SEC) holdFor = 0;
          // Before SOS_MIN_CHANNEL_SEC, releasing fizzles at zero cooldown cost: drop the 50% crawl
          // right away against God's Hand, Sunray, an un-guarded Slap, latching skeletons, damaging planted hazards, or heavy hits
          const untilMin = Math.max(0, SOS_MIN_CHANNEL_SEC - ai.sosCharge);
          const incoming =
            (inBeam ? SUNRAY_RAGE_MELT_DPS * untilMin : 0) +
            (!ai.quickStepArmed && primaryThreat !== null && primaryThreat.timeToArrival < untilMin
              ? primaryThreat.proj.damage + ai.inkStacks
              : 0);
          const freeCancelHazard =
            handEscapeX !== null ||
            inBeam ||
            onPlantedSword ||
            inPlantedYarn ||
            (slapIncoming && !ai.quickStepArmed) ||
            (!ai.quickStepArmed && skeletonReads.some((skel) => skel.latched || skel.tta < untilMin + 0.25));
          const bail = untilMin > 0 && noticed && (freeCancelHazard || incoming >= Math.min(ai.hp, 20));
          // A ball he can't crawl out of but can run out of: let go just in time (a charge that
          // counts goes supersonic, a short one fizzles at no cost) and run
          const runFor = dropCrawl && noticed;
          // Timed: a ball about to hit him that Quick Step will not take: gone just before it lands
          const goesNow =
            timed &&
            !ai.quickStepArmed &&
            ai.sosCharge >= SOS_MIN_CHANNEL_SEC &&
            primaryThreat !== null &&
            primaryThreat.timeToArrival < SOS_HIT_RELEASE_SEC &&
            Math.abs(primaryThreat.arrivalX - ai.x) <
              ai.radius + (primaryThreat.proj.halfWidth ?? primaryThreat.proj.radius) + 0.2;
          // (a run lasts as long as its charge: let go while there is still time left on the clock to actually run and fire)
          const clockChargeCap =
            timeLeft < holdFor * 2 + 0.5 ? Math.max(SOS_MIN_CHANNEL_SEC, (timeLeft - 0.4) * 0.5) : holdFor;
          useUlt = !bail && !runFor && !goesNow && ai.sosCharge < Math.min(holdFor, clockChargeCap, timeLeft);
        } else {
          // Crawling while charging: only start when nothing is about to hit or latch onto him,
          // not on a planted hazard (Quick Step ignores them), not right in front of an arriving
          // Hellfire wall, and not right before an enemy Sunray comes off cooldown
          const skelApproaching =
            !ai.quickStepArmed && skeletonReads.some((skel) => skel.latched || skel.tta < 1.3);
          const hellfireClosing = threats.some((t) => t.proj.burnShared === true && t.timeToArrival < 2.2);
          const calm =
            (primaryThreat === null || primaryThreat.timeToArrival > 1.1) &&
            !danger &&
            !onPlantedSword &&
            !inPlantedYarn &&
            !inPlantedMud &&
            !skelApproaching &&
            !hellfireClosing &&
            !crawlTrap;
          // (timed: the other way around, right before it, to be let go as it fires)
          const sunrayRisk =
            foeLoadout.E === 'sunray' &&
            (opponent.sunrayTimer > 0 ||
              (timed ? opponent.ultCooldown > SOS_SUNRAY_LEAD_SEC : opponent.ultCooldown <= 1.3 && dxToOpponent < 3.2));
          const careless = tickNoise(state.tick >> 5, 119) < tune.badTiming;
          // A raging Boar too late in his Rage to break: save the run for when he is home
          const rageWasted = enemyRaging && !meltsRage;
          useUlt =
            ready && ai.speedOfSoundTimer <= 0 && calm && (!sunrayRisk || panic || careless) && !rageWasted && skillRoll(17);
        }
        break;
      }
      case 'hellfire_firestorm': {
        // Hellfire: three slow walls - fire once a column is lined up on them (human error:
        // weaker AIs fire it whenever, lined up or not). Dynamically scales with Soul Siphon stacks.
        const laneOn = hellfireCovers(hellfireAim(ai.x, ai.siphonStacks, wallHalf), opponent.x, opponent.radius);
        const sloppy = tickNoise(state.tick >> 5, 103) < tune.badTiming * 0.6;
        // A raging Boar: only while he holds the line with time left to break his shield;
        // otherwise save it for when he is home, swollen with no shield
        const rageWasted = enemyRaging && (!boarHolding || !meltsRage);
        useUlt =
          (ready || (opening && ai.ultCooldown <= 0)) &&
          !rageWasted &&
          ai.demzoHellfireCastTimer <= 0 &&
          !opponentAirborne &&
          !imminentHit &&
          (laneOn || sloppy || desperate || opening) &&
          skillRoll(31);
        break;
      }
      case 'gods_hand': {
        // God's Hand: locks onto the closest enemy from anywhere, and never roots or locks GK (he
        // keeps moving and casting Q/W while it falls), so there is nothing to line up and no reason
        // to wait out a ball: only whether they can get out of it, or it is worth a free throw
        // (tactics.godsHandPlan). It hits airborne targets too (swatting Cat out of Cat Leap) and
        // cancels channels (Sunray, Requiem, Speed of Sound charge).
        useUlt = ready && !myCastLock && !myHandPending && gkPlan !== null && gkPlan.worthCasting && skillRoll(37);
        break;
      }
      case 'ritual': {
        const closeSkeletons = skeletonReads.filter((skel) => skel.latched || skel.tta <= 2.5);
        const skeletonSwarm =
          closeSkeletons.length >= 2 && tickNoise(state.tick >> 4, 203) >= tune.blindChance;
        // Winions over her shield her from a Hellfire only when there are enough to put it out (HELLFIRE_GUARD_ABSORB).
        // A beam on her has got past them already
        const fireSheltered =
          myWinions.filter((w) => Math.abs(ai.x - w.x) < w.radius + 0.25).length >= HELLFIRE_GUARD_ABSORB;
        const unblockable =
          (inBeam && opponent.sunrayPushTimer <= 0) ||
          (!fireSheltered &&
            (opponent.demzoHellfireCastTimer > 0 ||
              state.projectiles.some((p) => p.ownerTeam !== aiTeam && p.burnShared === true)));
        // Lane attacks that ignore the Winion: Tentacle Slap and God's Hand
        const laneSkillActive = foeSlap !== null || foeCastLock || foeHandPending || foeCanceler !== null;
        const laneSkillReady =
          (foeLoadout.E === 'tentacle_slap' || foeLoadout.E === 'gods_hand') &&
          (opponent.ultCooldown <= 1.2 || laneSkillActive);
        if (ai.witchRitualActive) {
          useUlt = false;
          break;
        }
        const lethalInbound = threats.some(
          (t) => t.timeToArrival < 0.9 && (t.proj.pierce === true || inkAmplified(t.proj.damage, ai.inkStacks) >= ai.hp),
        );
        // Place the circle as soon as it is safe (hold during an enemy Speed of Sound barrage when
        // she must sprint court-to-court anyway); its cooldown starts immediately.
        const laneSkillCasting = laneSkillReady && laneSkillActive;
        useUlt =
          ready &&
          opponent.speedOfSoundTimer <= 0 &&
          !unblockable &&
          !lethalInbound &&
          !laneSkillCasting &&
          !crawlTrap &&
          !skeletonSwarm;
        break;
      }
      case 'requiem': {
        // Requiem (toggle, no cooldown): aura farming crawls him (REQUIEM_SPEED_MULT) and ties his
        // hands (no Skeleton Ball or Bone Wall while it plays, nor for REQUIEM_QW_UNLOCK_SEC
        // after). So it only goes on when it pays, the same in Auto and Classic: right after a
        // Bone Wall of his rises in his lane (Auto raises it on its own once W is ready; Classic
        // presses W below) with a skull ready to raise (REQUIEM_WALL_MIN_SKULLS), which pops a Skeleton
        // every REQUIEM_BONE_WALL_SPAWN_INTERVAL_SEC while it plays and guards the crawl; or, with no wall, once tune.requiemArmy skulls lie on the
        // field (REQUIEM_LOW_HP_ARMY once he is low on HP) and the clock or a skull about to time out
        // calls them now. One or two skulls never do, expiring or not: he keeps dodging and throwing
        // Skeleton Balls instead. It stays on while it pays (a skull to raise, or his wall standing),
        // then straight back to Skeleton Balls: his skeletons alone never keep it on (they fight on
        // without it, only slower); skeletons persist against Rage too.
        // It drops early only for a hit he
        // can run out of at full speed but not crawl out of, or a God's Hand fist coming down on
        // him (the rest of the army is raised once he is clear, behind a wall again).
        // The call is a plan, not a reaction, so no difficulty hesitates on it (Chill too, as Sweaty
        // does): a wall guards a Requiem only through its first moments (REQUIEM_COVER_SEC), and a
        // hesitant call missed it and sat on a full army until the next wall. Weaker levels stay
        // sloppy where everyone is: seeing balls late, misjudging them, the dodge itself.
        if (ai.skellyRequiem) {
          useUlt =
            !requiemWorthKeeping(skellySkulls, myWall !== null || ai.skellyRequiemSpawner !== null) ||
            dropCrawl ||
            handEscapeX !== null;
        } else {
          useUlt =
            ready &&
            ai.jumpTimer <= 0 &&
            skellyAuraWorth &&
            !skellyWallFirst &&
            !crawlTrap &&
            !imminentHit &&
            handEscapeX === null;
        }
        // A toggle flips once per press: let go for a tick after each one (holding never flips it back)
        if (ai.ultWasDown) useUlt = false;
        break;
      }
      case 'rage': {
        // Rage: charge the midline (immune on the way in) when the boulders will get through:
        // they are pinned (a Sun rooted in his Sunray, a slowed target), or their ball stopper
        // (Solar Wind, Flick) stays down long enough (rageWindowOpen). The shared steering then
        // strafes the midline, out of the lanes of the balls coming back (parries included).
        // Not into a Hellfire that has yet to creep past the line he holds (fireOnRageLine).
        // Human error: weaker AIs rage into a stopper (or the fire) anyway.
        const careless = tickNoise(state.tick >> 6, 199) < tune.badTiming;
        const fireAhead = fireOnRageLine(state, aiTeam, ai.radius);
        useUlt =
          ready &&
          !aiHud.boarRaging &&
          !opponentAirborne &&
          (!fireAhead || careless) &&
          (rageWindowOpen(state, opponent) || (panic && opponent.speedOfSoundTimer <= 0) || careless);
        break;
      }
      default:
        // Other aimed skills: fire when roughly lined up
        useUlt = ready && dxToOpponent < tune.aimTolerance + 0.6 && opponent.jumpTimer <= 0.2;
        break;
    }
  }

  // Personality: cheeky taunt after landing a hit or leaping a shot
  const justLandedHit = opponent.hitFlashTimer > 0.17 && state.tick % 5 === 0;
  const stylishMidAirDodge =
    ai.jumpTimer > 0.18 && ai.jumpTimer < 0.32 && threats.length > 0 && state.tick % 4 === 0;
  const taunt =
    ai.tauntCooldown <= 0 && ai.tauntTimer <= 0 && (justLandedHit || stylishMidAirDodge)
      ? TAUNT_CYCLE
      : null;

  // Standard mode attacks automatically; the AI just weaves to vary shot angles.
  if (state.gameplayMode !== 'classic') {
    return { moveX, ult: useUlt && !abilityLocked, taunt, q: false, w: false };
  }

  // Classic mode: manual Q (+ W per warrior)
  // vs Witch: a Winion in our lane is worth a ball too (it breaks her guard)
  const winionInLane = enemyWinions.some((w) => Math.abs(w.x - ai.x) < w.radius + 0.35);
  // vs Skelly Belly: pop an active-lane / ult-blocking / Requiem Bone Wall promptly with cheap Q,
  // but avoid blindly popping a distant non-threatening wall only to eat 2 extra skeletons
  const popWallInLane = popWall !== null && Math.abs(popWall.x - ai.x) < popWall.halfWidth + 0.25;
  const distantWallInLane =
    tune.trackSkill >= 0.75 &&
    popWall === null &&
    state.boneWalls.some(
      (bw) =>
        bw.active &&
        bw.ownerTeam === opponentTeam &&
        Math.abs(bw.x - ai.x) < bw.halfWidth + 0.25 &&
        Math.abs(bw.x - opponent.x) > bw.halfWidth + opponent.radius + 0.45,
    );
  // A pinned opponent (rooted, crawling) can't step out of a ball thrown roughly at them
  const ownShotRadiusBonus =
    warriorId === 'demzo' ? Math.max(0, demzoEmberRadius(ai.siphonStacks) - STANDARD_ATTACK_RADIUS) : 0;
  const pinnedShot = opponentPinned && dxToOpponent < tune.aimTolerance * 0.5 + opponent.radius + targetHalf + ownShotRadiusBonus;
  const aligned =
    dxToOpponent < tune.aimTolerance + targetHalf + ownShotRadiusBonus ||
    (huntWitch && winionInLane) ||
    popWallInLane ||
    pinnedShot;
  const pressureTick = state.tick % tune.pressureEvery === 0;
  // Don't feed off-line speculative pressure shots into Sun's Solar Wind while it holds or stacks orbs
  const respectSunCounter =
    (enemySunWindFeedsOrbs(opponent) || (opponent.sunWindArmed && enemyArmedCounterOrbs(opponent))) &&
    tickNoise(state.tick >> 5, 265) >= tune.badTiming;
  const pressureShot =
    !respectSunCounter &&
    !distantWallInLane &&
    pressureTick &&
    dxToOpponent < tune.aimTolerance + targetHalf + 0.65;
  const canThrow = !opponentAirborne && ai.throwLockout <= 0 && state.tick > BASIC_DELAY_TICKS;
  // Kept from lining up for longer than a throw takes to come back (`backIn`): let it go rather than sit on it
  const throwAnyway = (backIn: number) =>
    pennedIn([yarnPatch, mudPuddle, ...ballLanesWithin(0)], ai.x, opponent.x, tune.aimTolerance + targetHalf, backIn);
  const supersonic = ai.speedOfSoundTimer > 0;
  const shieldUp = myBlocker !== null;
  // Witch's Ritual-guided Hex Bolt can hit from any lane while the circle is active.
  const ritualShot = aiLoadout.E === 'ritual' && ai.witchRitualActive;
  // Skelly Belly's Requiem keeps his hands busy (and REQUIEM_QW_UNLOCK_SEC after): pressing Q / W
  // then only gets his "can't" line
  const handsBusy = skellyHandsBusy(ai);
  // Sun entering Sunray: skip manual Q on the exact cast tick so Q stays ready to immediately charge Orb #1
  const sunSavingQForRay = aiLoadout.E === 'sunray' && useUlt;
  // A Sacred Sword thrown into a blowing Solar Wind burns up and hands Sun an orb: keep it until it gets there as the
  // wind dies down (one still waiting is set off with it, or he would sit behind it for good)
  const swordWouldBurn =
    aiLoadout.Q === 'sacred_sword' &&
    opponent.sunWindTimer > 0 &&
    windBurnsSword(swordThrownFrom(ai, ai.x), opponent) &&
    tickNoise(state.tick >> 5, 265) >= tune.badTiming;
  const useQ =
    !abilityLocked &&
    !handsBusy &&
    !sunSavingQForRay &&
    !swordWouldBurn &&
    canThrow &&
    ai.qCooldown <= 0 &&
    // (Skeleton Ball is a plain straight throw: aimed like any ball, since a miss lets out no Skeleton;
    // raging Boar's Mud Throw aims itself at the opponent from any lane)
    (aiLoadout.Q === 'sacred_sword'
      ? // Sacred Sword (2.0s cooldown): aim it where they are heading (or straight at a stunned/pinned target)
        Math.abs(opponent.x + opponent.vx * 0.35 - ai.x) < tune.aimTolerance * 0.75 ||
        pinnedShot ||
        (opponent.statuses.stunned > 0 && Math.abs(opponent.x - ai.x) < opponent.radius + GK_SWORD_RADIUS + 0.25) ||
        pressureTick ||
        // (or he is where it should leave from for the fist to follow: tactics.swordHerdX)
        (gkPlantX !== null && Math.abs(ai.x - gkPlantX) < HERD_THROW_REACH)
      : aligned || pressureShot || supersonic || ritualShot || aiHud.boarRaging || throwAnyway(aiHud.qMaxCooldown));
  const sinceQ = aiHud.qMaxCooldown - ai.qCooldown;
  const wReady = ai.wCooldown <= 0 && state.tick > BASIC_DELAY_TICKS;
  let secondaryW = canThrow && wReady && aligned;
  if (aiLoadout.W === 'yarnball') {
    // Yarnball: her second straight-line ball, aimed at the opponent just like Hairball
    secondaryW = canThrow && wReady && (aligned || pressureShot || throwAnyway(aiHud.wMaxCooldown));
  } else if (aiLoadout.W === 'solar_wind') {
    // Solar Wind: it waits for the first ball, so arm it whenever it is ready
    secondaryW = wReady && !ai.sunWindArmed;
  } else if (aiLoadout.W === 'flick') {
    // Flick: it waits armed for the first attack about to reach the C, so arm it whenever it is ready
    secondaryW = wReady && flickArmPress(state, aiTeam);
  // } else if (aiLoadout.W === 'homing_ball') { (Homing Ball, retired: src/engine/skillBank.ts)
  //   // Homing Ball finds its own way once past midcourt
  //   secondaryW = canThrow && wReady && skillRoll(23);
  } else if (aiLoadout.W === 'quick_step') {
    // Quick Step: it waits armed for the first dodgeable attack to reach him (no lockout, no time
    // limit), so arm it whenever W is off cooldown and it is not already armed
    secondaryW = wReady && quickStepArmPress(state, aiTeam);
  } else if (aiLoadout.W === 'soul_siphon') {
    // Soul Siphon (Classic; Standard's fires by itself): arm slightly ahead of an active enemy
    // Sunray or incoming meal so it triggers on contact without keeping Siphon armed on an empty court
    const sunInReach = gulpableSun(state, ai, SIPHON_CLASSIC_RAY_ARM_RANGE);
    const grabRay = sunInReach !== null && SUNRAY_DURATION_SEC - sunInReach.sunrayTimer >= tune.noticeDelay * 1.5;
    let eatBall = false;
    const siphonMeal = anticipatedSiphonMeal(state, ai);
    const meal = siphonMeal?.proj ?? null;
    const eatSkeleton =
      !reserveSiphon && siphonMeal !== null && siphonMeal !== undefined && siphonMeal.skel !== null;
    const eatYarn = !reserveSiphon && siphonMeal?.yarnCat != null;
    const mealThreat = meal === null ? undefined : threats.find((t) => t.proj === meal);
    if (meal !== null && mealThreat !== undefined) {
      const isPrimary = primaryThreat?.proj === meal;
      const greedy = isPrimary && tickNoise(meal.id, 143) < tune.badTiming * 0.5;
      eatBall = greedy || wantsSiphonProjectile(ai, {
        offset: Math.abs(mealThreat.arrivalX - ai.x),
        half: meal.halfWidth ?? meal.radius,
        primary: isPrimary,
        big: isBigShot(meal) || meal.pierce === true,
        hellfire: isHellfireProjectile(meal),
        reserve: reserveSiphon,
        grabSafe: threats.every((t) => t.proj === meal || t.proj.isBurntShrapnel || t.timeToArrival > SIPHON_GRAB_RISK_SEC),
        dodgeFails,
      });
    }
    secondaryW = wReady && siphonReady && !ai.demzoSiphonArmed && (grabRay || eatBall || eatSkeleton || eatYarn);
  } else if (aiLoadout.W === 'summon_mr_eyeball') {
    // Summon Winion: spammable (earlier ones stay) and its HP cost never kills (it stops at
    // 1 HP), so cast it whenever it is up
    secondaryW = wReady;
  } else if (aiLoadout.W === 'iron_hide') {
    // Iron Hide: put the armor on whenever it is off and W is ready
    secondaryW = wReady && ai.hideState !== 'up';
  } else if (aiLoadout.W === 'bone_wall') {
    // Bone Wall, pressed exactly when Auto casts it: whenever it is ready (Auto mode raises it the
    // moment W comes off cooldown). It is cover to hide behind while he farms skulls, it crumbles
    // into one more skeleton, and the fresh wall is what the Requiem waits for (the army call
    // starts right behind it; skellyWallFirst holds the Requiem a tick so the wall rises first).
    secondaryW = wReady;
  } else if (aiLoadout.W === 'divine_aegis') {
    // Divine Aegis: raise it just before a deflectable ball arrives (vs Boar: never for his
    // plain mud - dodge that - but as soon as he rages: it waits up for his first boulder).
    // Also reflect lethal shrapnel if needed, without wasting Aegis on chip damage: every chunk about to land on
    // us counts, as near the wall most of a Fused Orb's fan lands on one body.
    const shrapnelBurst = threats.reduce(
      (sum, t) =>
        t.proj.isBurntShrapnel && t.timeToArrival < 0.35 && Math.abs(t.arrivalX - ai.x) < t.laneHalf
          ? sum + t.proj.damage + ai.inkStacks
          : sum,
      0,
    );
    const lethalShrapnel = shrapnelPrimaryThreat !== null && shrapnelBurst >= ai.hp;
    // When God's Hand is on cooldown and an enemy Sunray is imminent, save Aegis instead of burning it on
    // a plain dodgeable Solar Orb (Sunray blocks open the full parry window at zero parry-hit cost).
    const gkSavesAegisForRay =
      foeLoadout.E === 'sunray' &&
      opponent.sunrayTimer <= 0 &&
      opponent.ultCooldown <= 2.5 &&
      ai.ultCooldown > 0.5 &&
      !desperate &&
      !dodgeFails &&
      primaryThreat !== null &&
      !primaryThreat.proj.isCounterOrb &&
      !isBigShot(primaryThreat.proj) &&
      inkAmplified(primaryThreat.proj.damage, ai.inkStacks) < ai.hp;
    secondaryW =
      wReady &&
      !shieldUp &&
      ((enemyRaging && !opponent.boarDashingHome) ||
        (primaryThreat !== null &&
          !gkSavesAegis &&
          !gkSavesAegisForRay &&
          !primaryThreat.proj.unblockableByShield &&
          primaryThreat.timeToArrival < 0.42 + (1 - tune.leapAccuracy) * 0.1) ||
        (!gkSavesAegis && lethalShrapnel) ||
        // ...or an enemy Tentacle Slap about to land in our lane
        (slapApexIn > 0.04 && slapApexIn < 0.5) ||
        // ...or an enemy Sunray sweeping onto us (Aegis absorbs the beam for the full GK_PARRY_SEC window at 0 parry-hit cost)
        (inBeam && opponent.sunrayPushTimer <= 0) ||
        // ...or a skeleton reaching us: the Aegis banishes any skeleton to heaven at 0 shield hit cost & 0 skulls
        hunterClose ||
        (!gkSavesAegis && skeletonReads.some((r) => r.latched || r.tta < 0.35)));
  }
  // A gated W (Classic: e.g. Soul Siphon with nothing in reach) is never pressed
  const wGated = aiHud.wGateReason !== null;
  const useW = aiHud.hasSecondary
    ? secondaryW && !wGated && !handsBusy
    : canThrow &&
    !useQ &&
    ai.wCooldown <= 0 &&
    sinceQ >= 0.17 &&
    sinceQ <= 0.29 &&
    // A pinned target can't dodge: always follow up
    (pinnedShot ||
      (tickNoise(state.tick >> 4, 7) < tune.comboRate && Math.abs(ai.x - opponent.x) < tune.aimTolerance + 0.5));
  return { moveX, ult: useUlt && !abilityLocked, taunt, q: useQ && !abilityLocked, w: useW && !abilityLocked };
}

export function computeBotInput(
  state: Readonly<GameState>,
  botTeam: Team,
  difficulty: AiDifficulty = 'normal',
): PlayerInput {
  return computeAiInput(state, botTeam, SIMULATION_STEP_SEC, difficulty);
}
