/**
 * What the trained AI sees (src/engine/ai/policyNet.ts). Pure TypeScript, no DOM / Node.
 *
 * The observation has two halves, read differently:
 *
 * - **Self**: the AI's own fighter (position, cooldowns, kit state) and the match clock,
 *   read straight from the live state every tick. A player always knows what they are doing.
 * - **World**: the opponent, the balls flying at the AI, Winions and hazards (Sunray, Tentacle
 *   Slap, God's Hand, planted swords). `captureWorld` records one frame of it per AI tick.
 *   The difficulty's human model may then hand the network an older frame (reaction time)
 *   and misread positions in it. That model is the same for every warrior: no warrior or
 *   skill gets its own handicap.
 *
 * World frames keep absolute court x (both teams share the x axis; z is mirrored per team,
 * so every fighter sees the same court), and `buildObservation` turns them into offsets
 * from where the fighter stands *now*. Every value is scaled to roughly [-1, 1].
 */
import {
  FIGHTER_MOVE_SPEED,
  FIGHTER_RADIUS,
  MATCH_DURATION_SEC,
  PLAYER_MAX_X,
  STANDARD_ATTACK_RADIUS,
  STANDARD_ATTACK_SPEED,
} from '../constants';
import { aiCourtOf, courtLandmarkX } from '../court';
import { inkAmplified } from '../combatHooks';
import { currentMoveSpeed, isSlowed, selfCastSpeedMult } from '../movement';
import { ironHideArmorOf, isBoarRageDashing, rageArmorOf } from '../warriors/boar';
import type { FighterState, GameState, Projectile, SunOrbOrigin, Team, Winion } from '../types';
import {
  GK_SWORD_RADIUS,
  GODS_HAND_DAMAGE,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_RADIUS,
  GODS_HAND_STUN_SEC,
  GODS_HAND_TELEGRAPH_SEC,
} from '../warriors/constants/gods_knight_skills';
import {
  BOAR_RAGE_DURATION_SEC,
} from '../warriors/constants/boar_skills';
import {
  DEMZO_DIGEST_SEC,
  HELLFIRE_GUARD_ABSORB,
  HELLFIRE_SPEED,
  HELLFIRE_TICK_SEC,
  SIPHON_MAX_STACKS,
} from '../warriors/constants/demzo_skills';
import { SOS_CHANNEL_MAX_SEC, SOS_CRAMP_SEC } from '../warriors/constants/fastboy_skills';
import { INK_MAX_STACKS, TENTACLE_SWEEP_HALF_WIDTH, TENTACLE_SWEEP_LENGTH, TENTACLE_WHIP_APEX_SEC } from '../warriors/constants/hentopius_skills';
import {
  SOLAR_WIND_DURATION_SEC,
  SUN_BURNT_SHRAPNEL_COUNT,
  SUN_BURNT_SHRAPNEL_RANGE,
  SUN_COUNTER_ORB_CURVE_DURATION_SEC,
  SUN_COUNTER_ORB_MAX,
  SUN_FUSED_SHRAPNEL_COUNT,
  SUN_COUNTER_ORB_PEEL_SEC,
  SUNRAY_DURATION_SEC,
  SUNRAY_HALF_WIDTH,
} from '../warriors/constants/sun_skills';
import {
  WINION_EYEBALL_COOLDOWN_SEC,
  WINION_RADIUS,
  WITCH_RITUAL_DURATION_SEC,
  witchRitualContains,
  witchRitualRadius,
} from '../warriors/constants/witch_skills';
import {
  BONE_WALL_HALF_WIDTH,
  REQUIEM_QW_UNLOCK_SEC,
  SKULL_MAX_PER_TEAM,
} from '../warriors/constants/skelly_belly_skills';
import {
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_LOB_DURATION_SEC,
} from '../warriors/constants/cat_skills';
import {
  demzoEmberRadius,
  demzoHellfireDimensions,
  siphonRangeFor,
} from '../warriors/demzo';
import { PLAYABLE_WARRIOR_IDS } from '../warriors/registry';
import { sunCounterOrbRadius } from '../warriors/sun';
import { canCancelSunray, closestPointOnSunray, fighterSunrayBeam, sunrayHitsBody } from '../warriors/sunray';
import { sweepReachesBehindDefense } from '../skills/pass1Skills';
import {
  CRAWL_DROP_SLACK_SEC,
  BASIC_DELAY_TICKS,
  OPENING_SEC,
  TEACHER_AIM_TOLERANCE,
  TEACHER_PRESSURE_TICKS,
  ULT_DELAY_TICKS,
  RAGE_WINDOW_SEC,
  rageWindowRead,
  SUN_COUNTER_ORB_CURVE_RATE_MAX,
  boarRageTimes,
  rageBreakSec,
  RAGE_MELT_MARGIN_SEC,
  ROOT_PUNISH_SCALE_SEC,
  SUN_RAGE_BEAM_MARGIN_SEC,
  airborneBounceEscapeX,
  airborneBounceSnipeX,
  approachingPlantedSword,
  ballArrivalSec,
  ballStopperDownFor,
  barrageRunDir,
  beamGulper,
  besidePatchX,
  bestEnemyBoneWallToPop,
  bigHitIn,
  blockerCoversSunray,
  blockerHoldsFor,
  boneWallReads,
  sunrayShieldedByAegis,
  sunShouldHoldRayForAegis,
  classicReloadX,
  clockRead,
  coveringBoneWall,
  crawlSpeedMultOf,
  enemyAirborneSkeletons,
  enemyArmedCounterOrbs,
  enemyMudPuddle,
  enemyPeelingCounterOrbs,
  enemySkeletons,
  enemySlapLane,
  enemySlingshotOrbLane,
  enemySunrayLane,
  enemySunShoulderX,
  enemySunWindFeedsOrbs,
  enemyYarnPatch,
  eyeballBeatSec,
  fighterCastLockRemaining,
  findActiveBlockerEntity,
  findActiveCancelerThreat,
  findActiveExtendingSweepEntity,
  findActiveReflectorEntity,
  fireOnRageLine,
  godsHandPlan,
  gulpableSun,
  isBigShot,
  HAND_DODGE_BALLS_SEC,
  handDodgeX,
  handLane,
  hasInitiative,
  hasOwnFlick,
  hazardStepSide,
  leapClearsUltOf,
  // homingRun, (Homing Ball retired (archived in skillBank.ts))
  hunterAtUs,
  hunterSnipeX,
  huntersOut,
  isPinned,
  isSupersonicBolt,
  laneInTheWay,
  laneStaySec,
  leapDurationOf,
  loadoutOf,
  matchFighters,
  mudPuddleExitX,
  mudPuddleLane,
  mustSaveEscape,
  nextSpitIn,
  passedAt,
  pendingGodsHandRemaining,
  pickDodgeSpot,
  plantedSwordExitDir,
  plantedSwordLane,
  plantedSwordReach,
  HERD_THROW_REACH,
  swordHerdX,
  shotPastGuards,
  swordThrownFrom,
  playTimeLeft,
  predictedBurntOrbSplash,
  predictedParries,
  ownBoneWall,
  peelingOrbStrafeDir,
  pennedIn,
  projectileHitCost,
  REQUIEM_ARMY_SKULLS,
  requiemArmyAt,
  requiemArmyReady,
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
  SKELETON_HORIZON_SEC,
  skellyHandsBusy,
  skeletonEscapeX,
  skeletonLane,
  skeletonsOnTheirWay,
  soonestSkullExpiry,
  slapEscapeSpot,
  slapLeapNow,
  softWayCost,
  slapSoakedBy,
  stealthInView,
  sunrayBlockerWillExpireBeforeBreak,
  sunrayEffectiveSteerSpeed,
  sunrayWeaveTargetX,
  sunShouldDodgeHit,
  sunShouldWaitForSolarWind,
  sunShoulderAlignX,
  sweptLane,
  sunrayDuelWait,
  tentacleWallDecision,
  tentacleWouldBeStunnedByWall,
  timedLane,
  wallCoversRequiem,
  windBurnedSwords,
  windBurnsSword,
  winionGuarded,
  winsSunrayRace,
  witchRitualRestX,
  witchShouldHoldCircle,
  yarnPatchExitX,
  yarnPatchLane,
  type MudPuddleRead,
  type SkeletonRead,
  sweepReachesIn,
  SWEEP_LEAP_SEC,
  type SlapSweepRead,
  type StealthSense,
  type TimedLane,
  type YarnPatchRead,
} from './tactics';

/** Balls tracked per frame (the ones arriving first) */
export const THREAT_SLOTS = 5;
/**
 * More slots behind those, for shrapnel only: room for all the chunks of two shattering counter-orbs. The dodge
 * reading keeps out of them too (a Fused Orb and its fan alone overflow THREAT_SLOTS, and the edge of the fan was
 * left out); the networks' own inputs stay the first THREAT_SLOTS.
 */
const DODGE_SLOTS = THREAT_SLOTS + 2 * Math.max(SUN_BURNT_SHRAPNEL_COUNT, SUN_FUSED_SHRAPNEL_COUNT);
/** Winions tracked per side (the ones nearest the AI) */
const WINION_SLOTS = 3;
/** Balls further out than this (seconds) are not tracked yet */
export const THREAT_HORIZON_SEC = 1.5;
/** "No such thing" for an absolute x (outside the court, far from anything) */
const NONE_X = 99;

const XS = PLAYER_MAX_X;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
// A disabled skill can have a zero cap, including on fighters without that skill.
const fraction = (value: number, cap: number) => (cap > 0 ? value / cap : 0);
const flag = (b: boolean) => (b ? 1 : 0);
/** The scripted AI's (the teacher's) dodge margin at its best (ai.ts) */
const DODGE_MARGIN = 0.8;

// =====================================================================================
// World frame (absolute; captured per AI tick, possibly shown late and misread)
// =====================================================================================

/** Opponent fields */
const W_EX = 0;
const W_EVX = 1;
const W_EHP = 2;
const W_EMAXHP = 3;
const W_ERAD = 4;
const W_EJUMP = 5;
const W_EINV = 6;
const W_ESLOW = 7;
const W_EULTCD = 8;
const W_EWCD = 9;
const W_EQCD = 10;
const W_ERAGE = 11;
const W_EDASHMID = 12;
const W_EDASHHOME = 13;
const W_ERAGET = 14;
const W_ERAGESH = 15;
const W_ERAY = 16;
/** Where the opponent's Sunray crosses our baseline */
const W_ERAYX = 17;
/** Gap between our body and the opponent's beam (<= 0: in it), at capture time */
const W_ERAYCLR = 18;
const W_ERAYPUSH = 19;
const W_EWIND = 20;
const W_ESHIELD = 21;
const W_EGKCAST = 22;
const W_EHAND = 23;
const W_EHANDX = 24;
const W_EHANDAGE = 25;
const W_EHANDEDGE = 26;
const W_EFLICK = 27;
const W_ESLAP = 28;
const W_ESLAPLANE = 29;
const W_ESLAPEL = 30;
const W_ESLAPRES = 31;
const W_ESLAPTIP = 32;
const W_ESLAPSOAK = 33;
const W_EGULP = 34;
const W_EGULPT = 35;
const W_EHELL = 36;
const W_EDIGEST = 37;
const W_ESTACKS = 38;
const W_ERITUAL = 39;
const W_ERITUALLEFT = 40;
const W_ESOSCH = 41;
const W_ESOS = 42;
/** Any of the opponent's Hellfire on the court */
const W_EBURN = 43;
/** An opponent's sword planted on our baseline near us */
const W_ESWORDX = 44;
/** Soul Siphon (Demzo): a ball it would eat right now, and a Sunray it would gulp */
const W_SIPHONX = 45;
const W_GULPRAY = 46;
/** Seconds until the opponent's big hit can come (tactics.bigHitIn; capped), and whether they are pinned */
const W_EBIG = 47;
const W_EPINNED = 48;
/**
 * Seconds their ball stopper (Solar Wind, Flick) stays down, and until their root punish
 * (Rage, God's Hand) can come (tactics.ballStopperDownFor / rootPunishIn; capped)
 */
const W_ESTOP = 49;
const W_EPUNISH = 50;
/** An enemy Hellfire column has yet to pass the line we would hold raging (tactics.fireOnRageLine) */
const W_FIRERAGE = 51;
/**
 * Two reads for the way out of a hazard (hazardEscapeDir). They took the slots of the retired Homing Ball
 * (W_HOMRISK / W_HOMDIR, archived in skillBank.ts), so nothing after them moved:
 * - we stand in the opponent's Sunray, by the teacher's own test (W_ERAYCLR alone also counts a beam that
 *   a Bone Wall or Winion stops right in front of us), at capture time
 * - half the width of the opponent's Tentacle Slap thrust (a Solar Wind shrinks it)
 */
const W_EINRAY = 52;
const W_ESLAPHALF = 53;
const W_THREATS = 54;
/**
 * Per ball: arrival x, time to arrival, half width, wide, damage, homing, raging boulder,
 * unblockable, special, pierce, edible, seconds it stays in its lane, burns (Hellfire), what a
 * hit costs (tactics.projectileHitCost), big shot (tactics.isBigShot), counter-orb origin
 * (orbOriginCode), normalized speed, normalized lateral velocity,
 * curveball angular bend rate, remaining curve window, launch-locked curve target X,
 * Burnt Solar Orb / Fused Orb shrapnel flag, and shrapnel remaining travel range
 */
const THREAT_FIELDS = 23;
const T_BURNS = 12;
const T_COST = 13;
const T_BIG = 14;
const T_ORB_ORIGIN = 15;
const T_SPEED = 16;
const T_VX = 17;
const T_CURVE_RATE = 18;
const T_CURVE_REM = 19;
const T_CURVE_TARGET = 20;
const T_SHRAPNEL = 21;
const T_SHRAPNEL_REM = 22;
/**
 * Per side's Winions: how many, then the nearest ones' x, then seconds until each spits its
 * next Mr. Eyeball (tactics.nextSpitIn), then that side's eyeball beat (tactics.eyeballBeatSec:
 * the average firing rate across guards, including those boosted by Ritual)
 */
const WIN_BLOCK = 2 + WINION_SLOTS * 2;
const WIN_X = 1;
const WIN_SPIT = 1 + WINION_SLOTS;
const WIN_BEAT = 1 + WINION_SLOTS * 2;
const W_MYWIN = W_THREATS + DODGE_SLOTS * THREAT_FIELDS;
const W_ENWIN = W_MYWIN + WIN_BLOCK;
/** Skelly Belly: the opponent's Requiem, and their Bone Wall nearest them (x, hits left) */
const W_EREQ = W_ENWIN + WIN_BLOCK;
const W_EWALLX = W_EREQ + 1;
const W_EWALL_HEALTH = W_EREQ + 2;
/**
 * Enemy skeletons coming at us (tactics.enemySkeletons), soonest first: x now, where it crosses
 * our line, when, latched, its latch reach, how long it takes to pass, how far to run to shake it,
 * and whether it is a hunter (raised by Requiem: it follows us anywhere)
 */
const SKEL_SLOTS = 3;
const SKEL_FIELDS = 8;
const W_SKELS = W_EREQ + 3;
/**
 * An enemy Cat's Tangled Yarn Patch on our line (tactics.enemyYarnPatch): there, its x interval
 * (left, right), and when it is live (from: its lob still in the air; to: it unravels)
 */
const W_EYARN = W_SKELS + SKEL_SLOTS * SKEL_FIELDS;
/** Enemy Boar's Mud Puddle on our line (tactics.enemyMudPuddle): present, left, right, seconds left */
const W_EMUD = W_EYARN + 5;
/** Demzo Soul Siphon non-projectile meal (skeleton or airborne Cat Yarnball) within Classic pre-arm range */
const W_SIPHON_NONBALL = W_EMUD + 4;
/**
 * Our own God's Hand, cast in this frame (tactics.godsHandPlan): worth it or not, and the seconds to spare the
 * enemy it would lock onto (2v2: the closest one) would have to get out of it
 */
const W_HANDWORTH = W_SIPHON_NONBALL + 1;
const W_HANDSLACK = W_HANDWORTH + 1;
/** Enemy remaining true stun duration (seconds) */
const W_ESTUN = W_HANDSLACK + 1;
/** Seconds until their Soul Siphon can grab a Sunray (tactics.siphonReadyIn; capped) */
const W_ESIPHON = W_ESTUN + 1;
/**
 * Their Tentacle Slap's sweep once it is under way (tactics.SlapSweepRead): when it began on the slap's own
 * clock (-1: still thrusting, or none), and which way it slides (0: it falls short of our line)
 */
const W_ESWEEPAT = W_ESIPHON + 1;
const W_ESWEEPDIR = W_ESWEEPAT + 1;
/** The sword at W_ESWORDX as a lane in our way: how near its middle we touch it, and the seconds it still stands */
const W_ESWORDHALF = W_ESWEEPDIR + 1;
const W_ESWORDLEFT = W_ESWORDHALF + 1;
/** Where our next Sacred Sword should leave from for our fist to follow it (tactics.swordHerdX; NONE_X: anywhere) */
const W_HERDX = W_ESWORDLEFT + 1;
/** Enemy Sun counter-orb & slingshot state: orb count, release shoulder X, active launch count/rem/predictedX/tta/curveRate/curveDur/origin, Sunray angle & steer speed, Solar Wind blowing, enemy Skelly bounce */
const W_ESUN_ORBS = W_HERDX + 1;
const W_ESUN_SHOULDER_X = W_ESUN_ORBS + 1;
const W_ESUN_LAUNCH_COUNT = W_ESUN_SHOULDER_X + 1;
const W_ESUN_LAUNCH_REM = W_ESUN_LAUNCH_COUNT + 1;
const W_ESUN_LAUNCH_X = W_ESUN_LAUNCH_REM + 1;
const W_ESUN_LAUNCH_TTA = W_ESUN_LAUNCH_X + 1;
const W_ESUN_LAUNCH_CURVE_RATE = W_ESUN_LAUNCH_TTA + 1;
const W_ESUN_LAUNCH_CURVE_DUR = W_ESUN_LAUNCH_CURVE_RATE + 1;
const W_ESUN_LAUNCH_ORIGIN = W_ESUN_LAUNCH_CURVE_DUR + 1;
const W_ERAY_ANGLE = W_ESUN_LAUNCH_ORIGIN + 1;
const W_ERAY_STEER = W_ERAY_ANGLE + 1;
const W_EWIND_LEFT = W_ERAY_STEER + 1;
const W_ESKELLY_BOUNCE_X = W_EWIND_LEFT + 1;
const W_ESKELLY_BOUNCE_TTA = W_ESKELLY_BOUNCE_X + 1;
const W_ESKELLY_BOUNCE_HUNTER = W_ESKELLY_BOUNCE_TTA + 1;
/** Hitbox radius of the sword at W_ESWORDX (a guard or a Solar Wind may have shrunk it) */
const W_ESWORDRAD = W_ESKELLY_BOUNCE_HUNTER + 1;
/** Our own Ritual Circle's drain clock is minded just now (Perception.readsRitual) */
const W_RITUALREAD = W_ESWORDRAD + 1;
/** High-skill clock & anti-hunter snipe awareness (Perception.playsClock: 0 on Chill/Normal, Sweaty/Perfect only) */
const W_PLAYSCLOCK = W_RITUALREAD + 1;
// Snapshot these alongside Rage. Rebuilding the estimates from live armor and position
// would give a delayed policy advance notice of a broken shield or completed dash.
const W_ERAGE_BREAK = W_PLAYSCLOCK + 1;
const W_ERAGE_HOLD = W_ERAGE_BREAK + 1;
const W_ERAGE_HOME = W_ERAGE_HOLD + 1;
const W_EINK = W_ERAGE_HOME + 1;
export const WORLD_SIZE = W_EINK + 1;
/** A Sun counter-orb's kind as a world number: -1 sunray_q, +1 solar_wind_w, +2 fused, 0 none (not a counter-orb) */
function orbOriginCode(origin: SunOrbOrigin | null | undefined): number {
  if (origin === 'fused') return 2;
  return origin === 'solar_wind_w' ? 1 : origin === 'sunray_q' ? -1 : 0;
}
/** ...read back */
function orbOriginOf(code: number): SunOrbOrigin | null {
  if (code > 1) return 'fused';
  return code > 0 ? 'solar_wind_w' : code < 0 ? 'sunray_q' : null;
}
/**
 * ...and as the net's input: a Fused Orb reads as a Burnt one ("it shatters"), as the trained nets have only
 * ever seen -1, 0 and +1 here
 */
const orbOriginInput = (code: number): number => Math.min(1, code);
/** Normalization denominator for cast-timer observation slots */
const CAST_OBS_SCALE = 1.5;

/**
 * Human misreads applied while a frame is captured (the human model in policyNet.ts):
 * `aimError` shifts where the opponent and its lane attacks seem to be, `landError(id)` where a
 * ball seems to land, `missed(proj)` hides a ball the AI never noticed, without
 * `barrageRead` an enemy Speed of Sound is not seen as a barrage to keep running from, and
 * without `beatRead` the enemy Mr. Eyeballs' rhythm is not followed (when the next spits).
 */
export interface Perception {
  aimError: number;
  landError: (projId: number) => number;
  /** `followed`: a stealth eyeball kept track of while hidden (no surprise, so not missed more often) */
  missed: (proj: Readonly<Projectile>, followed?: boolean) => boolean;
  /** Enemy stealth eyeballs: how hidden ones are followed and how late a surprise one is seen */
  stealth: StealthSense;
  /** This hidden eyeball is followed (fixed per eyeball; fewer while many attacks fly at us) */
  followsEyeball: (proj: Readonly<Projectile>) => boolean;
  barrageRead: boolean;
  beatRead: boolean;
  /** Plays the clock just now: ahead, a ready God's Hand is sat on to keep a Sun out of his Sunray (godsHandPlan) */
  playsClock: boolean;
  /**
   * Minds her Cursed Ritual Circle's drain clock (every step in burns: tactics.ritualStillPays) and dodges inside the
   * circle where she can. Unread, she dodges out of it and walks straight back in, burned each time
   */
  readsRitual: boolean;
  /**
   * The enemy God's Hand tell (arms up, then the fist) has been noticed by this frame: unseen,
   * the fist, its cast and the "pinned" read of a casting God's Knight stay hidden until it lands
   */
  handSeen: boolean;
  /** A Speed of Sound bolt is only seen once it has flown this long (supersonic: the eye picks it up late) */
  boltLateSec: number;
  /** This Burnt Solar Orb's or Fused Orb's on-impact shrapnel splash is anticipated before shatter (higher levels expect it; lower levels don't) */
  expectsSplash: (parentId: number) => boolean;
  /** Whether this enemy planted Sacred Sword is noticed as a ground hazard */
  seesSword: (proj: Readonly<Projectile>) => boolean;
  // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted, so it can be restored):
  // /**
  //  * An enemy Homing Ball is read as one to keep running from (fixed per ball). Unread, it is
  //  * just a ball: a sidestep, which it bends after
  //  */
  // homingRead: (proj: Readonly<Projectile>) => boolean;
}

interface ThreatSlot {
  proj: Projectile;
  tta: number;
  arrivalX: number;
  /** Half the lane it sweeps there, our body included (tactics.sweptLane) */
  laneHalf: number;
}
const scratchThreats: ThreatSlot[] = [];
const scratchWinions: Winion[] = [];
const scratchSeen: Projectile[] = [];
const scratchFollowed = new Set<Projectile>();

/** One world frame for `team` (see the file comment). `perception` = null: read perfectly. */
export function captureWorld(
  state: Readonly<GameState>,
  team: Team,
  perception: Perception | null,
  out: Float32Array = new Float32Array(WORLD_SIZE),
): Float32Array {
  out.fill(0);
  const me = state.fighters[team];
  const enemyTeam: Team = team === 0 ? 1 : 0;
  const enemy = state.fighters[enemyTeam];
  const enemyHud = state.fightersHud[enemyTeam];
  const court = aiCourtOf(state);
  const wallHalf = court.halfWidth;
  const classic = state.gameplayMode === 'classic';
  const aimError = perception?.aimError ?? 0;

  out[W_EX] = enemy.x + aimError;
  out[W_EVX] = enemy.vx;
  out[W_EHP] = enemy.hp;
  out[W_EINK] = enemy.inkStacks;
  out[W_EMAXHP] = enemy.maxHp;
  out[W_ERAD] = enemy.radius;
  out[W_EJUMP] = enemy.jumpTimer;
  out[W_EINV] = flag(enemy.statuses.invulnerable > 0 || enemy.boarDashingMid || enemy.boarDashingHome);
  out[W_ESLOW] = flag(isSlowed(enemy, state.fighterHooks?.[enemyTeam]));
  out[W_EULTCD] = enemy.ultCooldown;
  out[W_EWCD] = enemy.wCooldown;
  out[W_EQCD] = classic ? enemy.qCooldown : enemy.attackTimer;
  out[W_ERAGE] = flag(enemyHud.boarRaging);
  out[W_EDASHMID] = flag(enemy.boarDashingMid);
  out[W_EDASHHOME] = flag(enemy.boarDashingHome);
  out[W_ERAGET] = enemy.boarRageTimer;
  out[W_ERAGESH] = enemy.boarRageShield;
  if (enemyHud.boarRaging) {
    const times = boarRageTimes(enemy, court.p1BaselineZ);
    out[W_ERAGE_HOLD] = times.untilHolding;
    out[W_ERAGE_HOME] = times.untilHome;
    out[W_ERAGE_BREAK] = Math.min(MATCH_DURATION_SEC, rageBreakSec(me, enemy));
  }
  out[W_ERAY] = enemy.sunrayTimer;
  out[W_ERAYX] = enemy.sunrayTimer > 0 ? enemy.sunrayX + aimError : NONE_X;
  const ownBlockerForRay =
    enemy.sunrayTimer > 0 && enemy.sunrayAegisDistance != null
      ? findActiveBlockerEntity(state, team)
      : null;
  const raySource =
    ownBlockerForRay !== null && !blockerCoversSunray(ownBlockerForRay, enemy.sunrayTimer)
      ? { ...enemy, sunrayAegisDistance: undefined }
      : enemy;
  const ray = enemy.sunrayTimer > 0 ? fighterSunrayBeam(raySource, beamGulper(state, enemy), wallHalf, court) : null;
  out[W_ERAYCLR] = ray ? closestPointOnSunray(ray, me.x, me.z).distance - me.radius : 9;
  out[W_EINRAY] = flag(ray !== null && sunrayHitsBody(ray, me.x, me.z, me.radius, DODGE_MARGIN * 0.6));
  out[W_ERAYPUSH] = enemy.sunrayPushTimer;
  out[W_EWIND] = flag(enemy.sunWindArmed);
  out[W_EWIND_LEFT] = enemy.sunWindArmed ? enemy.sunWindTimer : 0;
  out[W_ESUN_ORBS] = enemy.sunOrbCount;
  out[W_ESUN_SHOULDER_X] = enemy.warriorId === 'sun' ? enemySunShoulderX(state, enemy) + aimError : NONE_X;
  const peelRead = enemyPeelingCounterOrbs(state, team, 0, me.id);
  out[W_ESUN_LAUNCH_COUNT] = peelRead.count;
  out[W_ESUN_LAUNCH_REM] = peelRead.count > 0 ? peelRead.minSnapIn : 0;
  out[W_ESUN_LAUNCH_X] = peelRead.count > 0 ? peelRead.predictedArrivalX + aimError : NONE_X;
  out[W_ESUN_LAUNCH_TTA] = peelRead.count > 0 ? peelRead.arrivalIn : THREAT_HORIZON_SEC;
  out[W_ESUN_LAUNCH_CURVE_RATE] = peelRead.count > 0 ? peelRead.curveRate : 0;
  out[W_ESUN_LAUNCH_CURVE_DUR] = peelRead.count > 0 ? peelRead.curveDuration : 0;
  out[W_ESUN_LAUNCH_ORIGIN] = orbOriginCode(peelRead.origin);
  out[W_ERAY_ANGLE] = ray ? Math.atan2(ray.dirX, Math.max(0.05, Math.abs(ray.dirZ))) : 0;
  out[W_ERAY_STEER] = enemy.sunrayTimer > 0 ? sunrayEffectiveSteerSpeed(state, enemy) : 0;
  // Soonest airborne enemy skeleton launch (Bone Wall forward popout, Q bounce, or Requiem hop)
  // landing in front of us (off-lane X, post-landing steered TTA including Requiem speed, & hunter flag)
  const airborneBounces = enemyAirborneSkeletons(state, me);
  const soonestBounce = airborneBounces[0] ?? null;
  out[W_ESKELLY_BOUNCE_X] = soonestBounce ? soonestBounce.landX + aimError : NONE_X;
  out[W_ESKELLY_BOUNCE_TTA] = soonestBounce ? soonestBounce.tta : SKELETON_HORIZON_SEC;
  out[W_ESKELLY_BOUNCE_HUNTER] = flag(soonestBounce !== null && soonestBounce.hunter);
  const enemyBlocker = findActiveBlockerEntity(state, enemyTeam);
  const enemyReflector = findActiveReflectorEntity(state, enemyTeam);
  const enemyCancelerAny = findActiveCancelerThreat(state, enemyTeam, true);
  const enemyCancelerLive = enemyCancelerAny && !enemyCancelerAny.resolved ? enemyCancelerAny : null;
  const enemyHandResolved = Boolean(enemyCancelerAny?.resolved);
  const enemySlap = findActiveExtendingSweepEntity(state, enemyTeam);

  out[W_ESHIELD] = flag(enemyBlocker !== null);
  // The God's Hand tell, when noticed (a fist that has landed is seen by everyone)
  const castSeen = perception === null || perception.handSeen || enemyHandResolved;
  const enemyHandRem = enemyCancelerLive ? Math.max(0, GODS_HAND_TELEGRAPH_SEC - enemyCancelerLive.impactAge) : 0;
  out[W_EGKCAST] = castSeen ? Math.max(fighterCastLockRemaining(state, enemyTeam), enemyHandRem) : 0;
  const handUp = enemyCancelerLive !== null && castSeen;
  out[W_EHAND] = flag(handUp);
  out[W_EHANDX] = handUp && enemyCancelerLive ? enemyCancelerLive.x + aimError : NONE_X;
  // (as an unhurried hand's age: GODS_HAND_TELEGRAPH_SEC less it is when it lands, even when a Skelly Belly
  // teammate's Requiem hurries its fall)
  out[W_EHANDAGE] = handUp && enemyCancelerLive ? enemyCancelerLive.impactAge : 0;
  out[W_EHANDEDGE] = handUp && enemyCancelerLive ? enemyCancelerLive.edge : 0;
  out[W_EFLICK] = flag(enemyReflector !== null);
  const slap = enemySlap !== null && enemySlap.activeThreat;
  out[W_ESLAP] = flag(slap);
  out[W_ESLAPLANE] = slap && enemySlap ? enemySlap.laneX + aimError : NONE_X;
  out[W_ESLAPEL] = slap && enemySlap ? enemySlap.elapsed : 0;
  out[W_ESLAPHALF] = slap && enemySlap ? enemySlap.halfWidth : 0;
  out[W_ESLAPRES] = flag(enemySlap ? enemySlap.thrustResolved : true);
  out[W_ESLAPTIP] = slap && enemySlap ? enemySlap.tipX + aimError : NONE_X;
  if (slap) out[W_ESLAPSOAK] = flag(slapSoakedBy(state, team, enemySlap));
  out[W_ESWEEPAT] =
    slap && enemySlap && enemySlap.entity.state === 'sweeping'
      ? Number(enemySlap.entity.data.sweepStartAt ?? TENTACLE_WHIP_APEX_SEC)
      : -1;
  out[W_ESWEEPDIR] = enemySlap?.sweep ? enemySlap.sweep.dir : 0;
  out[W_EGULP] = flag(enemy.demzoGulpingSunray);
  out[W_EGULPT] = enemy.demzoGulpTime;
  out[W_EHELL] = enemy.demzoHellfireCastTimer;
  out[W_EDIGEST] = enemy.demzoDigestTimer;
  out[W_ESTACKS] = enemy.siphonStacks;
  out[W_ERITUAL] = flag(enemy.witchRitualActive);
  out[W_ERITUALLEFT] = fraction(enemy.witchRitualTime, WITCH_RITUAL_DURATION_SEC);
  out[W_ESOSCH] = flag(enemy.sosChanneling);
  // Their Speed of Sound, when read as a barrage (weaker players see the balls, not the pattern)
  out[W_ESOS] = perception === null || perception.barrageRead ? enemy.speedOfSoundTimer : 0;
  out[W_EBIG] = Math.min(9, bigHitIn(state, enemy));
  out[W_EPINNED] = flag(isPinned(state, enemy, !castSeen));
  out[W_ESTOP] = Math.min(9, ballStopperDownFor(enemy, state));
  out[W_EPUNISH] = Math.min(9, rootPunishIn(state, enemy));
  out[W_FIRERAGE] = flag(fireOnRageLine(state, team, me.radius));

  // Balls: everything of the opponent's heading our way, as the scripted AI tracks them: a
  // ball our own Winions will eat first is no threat (each Winion eats one), a ball of ours a
  // raised Aegis will send back is seen coming as it leaves the hand, and a flicked / parried
  // ball lands where its wall bounces take it. A hidden eyeball is there only when followed
  // (perfect perception follows them all), and one that was not is a surprise when it pops back.
  let burn = false;
  let swordX = NONE_X;
  scratchSeen.length = 0;
  scratchFollowed.clear();
  for (const proj of state.projectiles) {
    if (proj.ownerTeam === team) continue;
    if (proj.burnShared) burn = true;
    if (proj.isStuckSword) {
      const swordHalf = plantedSwordReach(proj, me);
      if (swordHalf <= 0) continue;
      if (perception !== null && !perception.seesSword(proj)) continue;
      const misread = perception ? perception.landError(proj.id) : 0;
      const seenSwordX = proj.x + misread;
      if (Math.abs(seenSwordX - me.x) < Math.abs(swordX - me.x)) {
        swordX = seenSwordX;
        out[W_ESWORDRAD] = proj.radius;
        out[W_ESWORDHALF] = swordHalf;
        out[W_ESWORDLEFT] = proj.groundTimer ?? 0;
      }
      continue;
    }
    // (a Skeleton Ball is a plain 15-dmg straight shot like any other; its skeleton is tracked below)
    if (proj.vz === 0) continue;
    // Skip shrapnel chunks we are immune to or that will crumble in mid-air before reaching our line
    if (proj.isBurntShrapnel) {
      if (proj.shrapnelImmuneSlot === me.id || !shrapnelCanReachLine(proj, me.z, me.radius)) continue;
    }
    if (proj.isStealthEyeball === true && (perception === null || perception.followsEyeball(proj))) {
      scratchFollowed.add(proj);
    }
    if (perception && !stealthInView(proj, scratchFollowed.has(proj), perception.stealth)) continue;
    if (perception && isSupersonicBolt(proj) && proj.age < perception.boltLateSec) continue;
    scratchSeen.push(proj);
  }
  scratchSeen.sort((a, b) => (me.z - a.z) / a.vz - (me.z - b.z) / b.vz);
  const guarded = winionGuarded(state, team, scratchSeen);
  const wallReads = boneWallReads(state, team, scratchSeen);
  for (const p of wallReads.guarded) guarded.add(p);
  for (const p of windBurnedSwords(state, team, scratchSeen)) guarded.add(p);
  for (const parried of predictedParries(state, team)) scratchSeen.push(parried.proj);
  const predictedSplashIds = new Set<number>();
  for (const splash of predictedBurntOrbSplash(state, team)) {
    if (perception !== null && !perception.expectsSplash(splash.parentId)) continue;
    predictedSplashIds.add(splash.proj.id);
    scratchSeen.push(splash.proj);
  }
  scratchThreats.length = 0;
  for (const proj of scratchSeen) {
    if (guarded.has(proj)) continue;
    if (perception && proj.halfWidth === undefined && perception.missed(proj, scratchFollowed.has(proj))) continue;
    // (a Sacred Sword or raging boulder as our guards in its way leave it: smaller)
    const shot = shotPastGuards(state, team, proj, wallReads.broken);
    if (shot === null) continue;
    const tta = ballArrivalSec(shot, me.z) - (proj.halfWidth !== undefined ? proj.radius / Math.abs(proj.vz) : 0);
    if (tta <= passedAt(proj, me.radius) || tta >= THREAT_HORIZON_SEC) continue;
    // (Homing Ball, now retired, read where it is: `proj.homingPhase ? proj.x : ballXAfter(proj, tta)`)
    const lane = sweptLane(shot, tta, me.radius, 1, wallHalf);
    // (a hidden eyeball's landing spot is a guess from where it was last seen)
    const misread = perception
      ? perception.landError(proj.id) * (proj.isInvisible === true ? perception.stealth.hiddenMisjudge : 1)
      : 0;
    scratchThreats.push({ proj, tta, arrivalX: lane.x + misread, laneHalf: lane.half });
  }
  // Priority order: real projectiles (0) -> live shrapnel chunks (1) -> predicted future splash chunks (2), then soonest TTA
  const threatTier = (p: Readonly<Projectile>) =>
    p.isBurntShrapnel !== true ? 0 : predictedSplashIds.has(p.id) ? 2 : 1;
  scratchThreats.sort((a, b) => threatTier(a.proj) - threatTier(b.proj) || a.tta - b.tta);
  out[W_EBURN] = flag(burn);
  out[W_ESWORDX] = swordX;
  // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted). Its two slots now hold W_EINRAY /
  // W_ESLAPHALF, so bringing it back takes two new slots, two new inputs and a retrain:
  // const homing = homingRun(
  //   state,
  //   me,
  //   Math.max(0.5, currentMoveSpeed(me)),
  //   PLAYER_MIN_X,
  //   PLAYER_MAX_X,
  //   (p) => perception === null || (!perception.missed(p) && perception.homingRead(p)),
  // );
  // out[W_HOMRISK] = flag(homing !== null);
  // out[W_HOMDIR] = homing !== null && homing.missBy > 0 ? homing.dir : 0;

  // Soul Siphon's view (Demzo): what it would eat (a ball, skeleton, or Cat Yarnball) / gulp right now
  let siphonTarget: Projectile | null = null;
  if (loadoutOf(me).W === 'soul_siphon') {
    const rayRange = classic ? SIPHON_CLASSIC_RAY_ARM_RANGE : siphonRangeFor(false);
    const meal = anticipatedSiphonMeal(state, me);
    siphonTarget = meal ? meal.proj : null;
    out[W_SIPHONX] = meal ? meal.x : NONE_X;
    out[W_GULPRAY] = flag(gulpableSun(state, me, rayRange) !== null);
    out[W_SIPHON_NONBALL] = flag(meal !== null && (meal.skel !== null || meal.yarnCat !== null));
  } else {
    out[W_SIPHONX] = NONE_X;
  }

  for (let s = 0; s < DODGE_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const t = scratchThreats[s];
    // (real balls sort first: those past THREAT_SLOTS stay untracked, as ever)
    if (!t || (s >= THREAT_SLOTS && t.proj.isBurntShrapnel !== true)) {
      out[base] = NONE_X;
      out[base + 1] = THREAT_HORIZON_SEC;
      continue;
    }
    const p = t.proj;
    out[base] = t.arrivalX;
    out[base + 1] = t.tta;
    // (on top of our body)
    out[base + 2] = t.laneHalf - me.radius;
    out[base + 3] = flag(p.halfWidth !== undefined);
    out[base + 4] = p.damage;
    // (homing: Homing Ball, now retired, was `flag(p.homingPhase !== undefined)`)
    out[base + 5] = 0;
    out[base + 6] = flag(p.rageMud === true);
    out[base + 7] = flag(p.unblockableByShield === true);
    out[base + 8] = flag(p.isSpecial === true);
    out[base + 9] = flag(p.pierce === true);
    out[base + 10] = flag(p === siphonTarget);
    out[base + 11] = laneStaySec(p);
    out[base + T_BURNS] = flag(p.burnShared === true);
    out[base + T_COST] = projectileHitCost(p);
    out[base + T_BIG] = flag(isBigShot(p));
    out[base + T_ORB_ORIGIN] = orbOriginCode(p.counterOrbOrigin);
    out[base + T_SPEED] = Math.hypot(p.vx, p.vz) / STANDARD_ATTACK_SPEED;
    out[base + T_VX] = p.vx / STANDARD_ATTACK_SPEED;
    out[base + T_CURVE_RATE] = p.curveRate ?? 0;
    out[base + T_CURVE_REM] = p.curveRemaining ?? 0;
    out[base + T_CURVE_TARGET] = p.curveTargetX !== undefined ? p.curveTargetX + aimError : NONE_X;
    out[base + T_SHRAPNEL] = flag(p.isBurntShrapnel === true);
    out[base + T_SHRAPNEL_REM] = p.isBurntShrapnel ? Math.max(0, p.shrapnelRemainingRange ?? 0) : 0;
  }

  // Winions: ours (cover) and the opponent's (her guard), nearest to us first, with their
  out[W_RITUALREAD] = flag(perception === null || perception.readsRitual);
  out[W_PLAYSCLOCK] = flag(perception === null || perception.playsClock);
  // Mr. Eyeball rhythm (ours always known; theirs only when the beat is read)
  fillWinions(state, team, me.x, out, W_MYWIN, true);
  fillWinions(state, enemyTeam, me.x, out, W_ENWIN, perception === null || perception.beatRead);

  // Skelly Belly: their Requiem, the Bone Wall in front of them, and the skeletons coming at us
  out[W_EREQ] = flag(enemy.skellyRequiem);
  let wallX = NONE_X;
  let wallHealth = 0;
  for (const bw of state.boneWalls) {
    if (!bw.active || bw.ownerTeam !== enemyTeam) continue;
    if (wallX === NONE_X || Math.abs(bw.x - enemy.x) < Math.abs(wallX - aimError - enemy.x)) {
      wallX = bw.x + aimError;
      wallHealth = fraction(bw.hitsLeft, bw.maxHits);
    }
  }
  out[W_EWALLX] = wallX;
  out[W_EWALL_HEALTH] = wallHealth;
  const skels = enemySkeletons(state, me);
  for (let k = 0; k < SKEL_SLOTS; k++) {
    const base = W_SKELS + k * SKEL_FIELDS;
    const r = skels[k];
    if (!r) {
      out[base] = NONE_X;
      out[base + 1] = NONE_X;
      out[base + 2] = SKELETON_HORIZON_SEC;
      continue;
    }
    out[base] = r.x + aimError;
    out[base + 1] = r.arrivalX + aimError;
    out[base + 2] = r.tta;
    out[base + 3] = flag(r.latched);
    out[base + 4] = r.half;
    out[base + 5] = r.stay;
    out[base + 6] = r.escapeHalf;
    out[base + 7] = flag(r.hunter);
  }
  // An enemy Cat's Tangled Yarn Patch on our line (its lob is seen flying to where it lands)
  const patch = enemyYarnPatch(state, team);
  if (patch !== null) {
    out[W_EYARN] = 1;
    out[W_EYARN + 1] = patch.a + aimError;
    out[W_EYARN + 2] = patch.b + aimError;
    out[W_EYARN + 3] = patch.from;
    out[W_EYARN + 4] = patch.to;
  }
  const puddle = enemyMudPuddle(state, team);
  if (puddle !== null) {
    out[W_EMUD] = 1;
    out[W_EMUD + 1] = puddle.a + aimError;
    out[W_EMUD + 2] = puddle.b + aimError;
    out[W_EMUD + 3] = puddle.to;
  }
  if (loadoutOf(me).E === 'gods_hand') {
    const plan = godsHandPlan(state, team, perception === null || perception.playsClock);
    out[W_HANDWORTH] = flag(plan.worthCasting);
    out[W_HANDSLACK] = plan.slack;
    const herdX =
      loadoutOf(me).Q === 'sacred_sword'
        ? swordHerdX(me, plan, classic ? me.qCooldown : me.attackTimer)
        : null;
    out[W_HERDX] = herdX === null ? NONE_X : clamp(herdX, court.playerMinX + 0.2, court.playerMaxX - 0.2);
  } else {
    out[W_HERDX] = NONE_X;
  }
  out[W_ESTUN] = enemy.statuses.stunned;
  out[W_ESIPHON] = Math.min(9, siphonReadyIn(enemy));
  return out;
}

/**
 * The world frame's enemy Yarn Patch as the teacher reads it, or null: none, or one it ignores
 * (a Boar on his Rage dashes or an airborne fighter shrugs off its slow)
 */
function worldYarnPatch(state: Readonly<GameState>, team: Team, world: Float32Array): YarnPatchRead | null {
  const me = state.fighters[team];
  if (world[W_EYARN] <= 0 || isBoarRageDashing(me) || me.jumpTimer > 0) return null;
  return { a: world[W_EYARN + 1], b: world[W_EYARN + 2], from: world[W_EYARN + 3], to: world[W_EYARN + 4] };
}

/** The world frame's enemy Mud Puddle as the teacher reads it, or null */
function worldMudPuddle(state: Readonly<GameState>, team: Team, world: Float32Array): MudPuddleRead | null {
  const me = state.fighters[team];
  if (world[W_EMUD] <= 0 || isBoarRageDashing(me) || me.jumpTimer > 0) return null;
  return { a: world[W_EMUD + 1], b: world[W_EMUD + 2], to: world[W_EMUD + 3] };
}

/** The world frame's skeleton slots as tactics reads (soonest first) */
function worldSkeletons(world: Float32Array): SkeletonRead[] {
  const reads: SkeletonRead[] = [];
  for (let k = 0; k < SKEL_SLOTS; k++) {
    const base = W_SKELS + k * SKEL_FIELDS;
    if (world[base] === NONE_X) continue;
    reads.push({
      id: k,
      x: world[base],
      arrivalX: world[base + 1],
      tta: world[base + 2],
      latched: world[base + 3] > 0,
      half: world[base + 4],
      stay: world[base + 5],
      escapeHalf: world[base + 6],
      hunter: world[base + 7] > 0,
    });
  }
  return reads;
}

function fillWinions(
  state: Readonly<GameState>,
  owner: Team,
  nearX: number,
  out: Float32Array,
  base: number,
  readBeat: boolean,
): void {
  const fighters = matchFighters(state);
  scratchWinions.length = 0;
  for (const w of state.winions) if (w.active && w.ownerTeam === owner) scratchWinions.push(w);
  scratchWinions.sort((a, b) => Math.abs(a.x - nearX) - Math.abs(b.x - nearX));
  // One shared observation slot represents the combined firing rate, even for a mixed row.
  let rate = 0;
  for (const w of scratchWinions) rate += 1 / eyeballBeatSec(fighters, w);
  const beat = rate > 0 ? scratchWinions.length / rate : WINION_EYEBALL_COOLDOWN_SEC;
  out[base] = scratchWinions.length;
  for (let i = 0; i < WINION_SLOTS; i++) {
    const w = i < scratchWinions.length ? scratchWinions[i] : null;
    out[base + WIN_X + i] = w ? w.x : NONE_X;
    // Unread (or no Winion): a full beat away, nothing to expect yet
    out[base + WIN_SPIT + i] = !w ? WINION_EYEBALL_COOLDOWN_SEC
      : readBeat ? nextSpitIn(w, fighters) : eyeballBeatSec(fighters, w);
  }
  out[base + WIN_BEAT] = beat;
}

// =====================================================================================
// Observation (self now + a world frame)
// =====================================================================================

const SELF_SIZE = 69;
const CLOCK_SIZE = 7;
const HEADER_SIZE = 1 + PLAYABLE_WARRIOR_IDS.length;
const ENEMY_SIZE = 85;
/** Observation indices for self & opponent stun state and normalized remaining duration */
export const OBS_SUNRAY_CANCELABLE = HEADER_SIZE + 28;
export const OBS_HIDE_ARMOR = HEADER_SIZE + 37;
export const OBS_RAGE_SHIELD = HEADER_SIZE + 40;
export const OBS_RAGE_WINDOW = HEADER_SIZE + SELF_SIZE + CLOCK_SIZE + 60;
export const OBS_SELF_STUNNED = HEADER_SIZE + 22;
export const OBS_SELF_STUN_REM = HEADER_SIZE + 23;
export const OBS_ENEMY_STUNNED = HEADER_SIZE + SELF_SIZE + CLOCK_SIZE + 13;
export const OBS_ENEMY_STUN_REM = HEADER_SIZE + SELF_SIZE + CLOCK_SIZE + 14;
const THREAT_OBS_FIELDS = 24;
const SIPHON_SIZE = 2;
/**
 * Dodge reading, the same for every warrior. Its geometry is the scripted AI's (the teacher's)
 * at its best: a ball counts as "the one to dodge" when it lands within DODGE_CORRIDOR of our
 * body, and a ball's lane is its width plus our body plus LANE_PAD.
 */
const DODGE_CORRIDOR = 0.45 + DODGE_MARGIN;
const LANE_PAD = 0.12 + DODGE_MARGIN * 0.25;
const DODGE_SIZE = 30;
const WINION_OBS_SIZE = 3 + WINION_SLOTS * 3 + 3 + WINION_SLOTS * 4;
/**
 * Skelly Belly: own Requiem (the teacher's army call) / skulls / skeletons / wall, their Requiem /
 * wall, skeletons coming at us (hunters marked), the escape read, whether a hunter is on us,
 * and airborne Skeleton Ball bounce read (off-lane X, TTA, direct-hit hunter flag)
 */
const SKELLY_OBS_SIZE = 18 + 5 + SKEL_SLOTS * 6 + 8;
/** An enemy Yarn Patch on our line: there, its edges, lob and time left, standing in it, the way out */
const YARN_OBS_SIZE = 7;
/** An enemy Boar's Mud Puddle on our line: there, its edges, standing in it, the way out */
const MUD_OBS_SIZE = 5;
/** Shared teacher tactical reads (Cat Leap, God's Hand, Hellfire, Tentacle Slap, Sunray, Witch Ritual, Soul Siphon, Classic Q/trade, dodge stick, Sunray weave, Bone Wall pop) */
const TACTICS_OBS_SIZE = 19;
/** Network input size */
export const OBS_SIZE =
  HEADER_SIZE +
  SELF_SIZE +
  CLOCK_SIZE +
  ENEMY_SIZE +
  SIPHON_SIZE +
  THREAT_SLOTS * THREAT_OBS_FIELDS +
  DODGE_SIZE +
  WINION_OBS_SIZE +
  SKELLY_OBS_SIZE +
  YARN_OBS_SIZE +
  MUD_OBS_SIZE +
  TACTICS_OBS_SIZE;
export const OBS_SIPHON_WANT = OBS_SIZE - TACTICS_OBS_SIZE + 6;

/** Scratch lanes for the dodge reading: [from, to] */
const scratchLanes: Array<[number, number]> = [];
/** How far past us the networks see the edge of a patch they are to step away from (waitBeside) */
const PATCH_STEP = 0.3;
/** Scratch timed lanes and lane edges for the teacher's dodge spot */
const scratchTimed: TimedLane[] = [];
const scratchEdges: number[] = [];

/**
 * A tracked ball the dodge reading counts: not an empty slot, and not a small ball a Boar
 * trading on his Iron Hide lets the armor soak (`trade`: armor left after Ink, or < 0: no trade).
 * One that costs more than its damage (it stuns, or leaves an Ink stack) is never soaked: that part stays.
 */
function counted(world: Float32Array, base: number, trade: number): boolean {
  if (world[base] === NONE_X) return false;
  const damage = world[base + 4];
  return !(trade >= 0 && world[base + T_BIG] === 0 && damage <= trade && world[base + T_COST] <= damage);
}

/**
 * Lanes (x intervals) the world frame's balls landing within `horizon` seconds will sweep,
 * merged where they overlap, into scratchLanes; returns how many
 */
function mergedLanes(
  world: Float32Array,
  bodyRadius: number,
  horizon: number,
  trade: number,
  includeShrapnel = false,
): number {
  scratchLanes.length = 0;
  for (let s = 0; s < DODGE_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const arrivalX = world[base];
    if (!counted(world, base, trade) || world[base + 1] > horizon) continue;
    if (!includeShrapnel && world[base + T_SHRAPNEL] > 0) continue;
    const half = bodyRadius + world[base + 2] + LANE_PAD;
    scratchLanes.push([arrivalX - half, arrivalX + half]);
  }
  scratchLanes.sort((a, b) => a[0] - b[0]);
  let merged = 0;
  for (const lane of scratchLanes) {
    const last = merged > 0 ? scratchLanes[merged - 1] : null;
    if (last && lane[0] <= last[1]) last[1] = Math.max(last[1], lane[1]);
    else scratchLanes[merged++] = lane;
  }
  return merged;
}

/**
 * The world frame's balls landing within `horizon` seconds as timed lanes (a burning column always: dodge into
 * where its gap will be), as the teacher picks its way between them (tactics.pickDodgeSpot)
 */
function timedBallLanes(
  world: Float32Array,
  me: Readonly<FighterState>,
  horizon: number,
  trade: number,
  out: TimedLane[] = [],
): TimedLane[] {
  out.length = 0;
  for (let s = 0; s < DODGE_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const burns = world[base + T_BURNS] > 0;
    if (!counted(world, base, trade) || (world[base + 1] > horizon && !burns)) continue;
    const isShrapnel = world[base + T_SHRAPNEL] > 0;
    const half = me.radius + world[base + 2] + (isShrapnel ? 0.12 + 0.15 * 0.25 : LANE_PAD);
    // A rectangular column's box burns from when its front edge reaches our front; circular shots touch laterally at tta
    const zPad = burns ? me.radius / HELLFIRE_SPEED : 0;
    const lane = timedLane(
      world[base] - half,
      world[base] + half,
      world[base + 1] - zPad,
      world[base + 11] + 2 * zPad,
      (burns ? world[base + 4] : isShrapnel ? shrapnelDodgeCost(world[base + 4]) : world[base + T_COST]) + me.inkStacks,
      burns ? HELLFIRE_TICK_SEC : 0,
    );
    // Burnt Solar Orb and Fused Orb shrapnel chunks are soft dodge lanes: strongly avoided when a 0-hit spot exists,
    // never causing a dodge into Sunray or 15-dmg projectiles
    if (isShrapnel) lane.soft = true;
    out.push(lane);
  }
  return out;
}

/** The merged lane (of the first `count`) we stand in, or null */
function laneAt(x: number, count: number): [number, number] | null {
  for (let k = 0; k < count; k++) if (x > scratchLanes[k][0] && x < scratchLanes[k][1]) return scratchLanes[k];
  return null;
}

/** An absolute x as an offset from `fromX` (0 = right there; "none" reads as far away) */
const rel = (x: number, fromX: number) => (x === NONE_X ? 1.5 : clamp((x - fromX) / XS, -1.5, 1.5));
/**
 * The same offset at aiming resolution: +-0.6 court units fill the range. Lining a skill up
 * (a beam, a slap lane, a fist) is decided within a few tenths of a unit, which the court-wide
 * scale above squeezes into a sliver of its range.
 */
const AIM_SCALE = 0.6;
const fine = (dx: number) => clamp(dx / AIM_SCALE, -1.5, 1.5);

/** How far ahead (s) the teacher leads a moving opponent when it lines up a slow shot (Sacred Sword) */
const AIM_LEAD_SEC = 0.35;

/** The world frame's Tentacle Slap sweep under way and reaching our line, or null */
function worldSweep(world: Float32Array): SlapSweepRead | null {
  return world[W_ESLAP] > 0 && world[W_ESWEEPDIR] !== 0 ? { dir: world[W_ESWEEPDIR], startAt: world[W_ESWEEPAT] } : null;
}

/**
 * Which way the teacher steps out of a hazard while no ball needs dodging, in its order (ai.ts): off an
 * enemy sword planted on our line, out of an enemy Sunray, then clear of an enemy Tentacle Slap.
 * -1 left, +1 right; 0: no hazard, or one that our Aegis, Flick, guards or Soul Siphon deals with.
 */
function hazardEscapeDir(state: Readonly<GameState>, team: Team, world: Float32Array, speed: number): -1 | 0 | 1 {
  const me = state.fighters[team];
  // Rooted: in our own Sunray (the stick steers the beam), or gulping theirs
  if (me.sunrayTimer > 0 || me.demzoGulpingSunray) return 0;
  const { playerMinX: lo, playerMaxX: hi } = aiCourtOf(state);
  const blocker = findActiveBlockerEntity(state, team);
  const aegisCoversRay = blockerCoversSunray(blocker, world[W_ERAY]);
  const myReflector = findActiveReflectorEntity(state, team);
  const gulpsRay =
    me.warriorId === 'demzo' && me.wCooldown <= 0 && me.demzoDigestTimer <= 0;
  if (world[W_ERAY] > 0 && !aegisCoversRay && !gulpsRay) {
    const enemy = state.fighters[team === 0 ? 1 : 0];
    const rayX = world[W_ERAYX] !== NONE_X ? world[W_ERAYX] : enemy.sunrayX;
    const mySlap = findActiveExtendingSweepEntity(state, team);
    const punishesRootedSun =
      loadoutOf(me).E === 'tentacle_slap' &&
      me.ultCooldown <= 0 &&
      mySlap === null &&
      (myReflector !== null ||
        world[W_ERAYPUSH] > 0 ||
        (Math.abs(rayX - world[W_EX]) > SUNRAY_HALF_WIDTH + me.radius + 0.65 &&
          (me.x - rayX) * (world[W_EX] - rayX) > 0));
    if (!punishesRootedSun && enemy.warriorId === 'sun' && enemy.sunrayTimer > 0) {
      const weaveX = sunrayWeaveTargetX(state, me, enemy, aiCourtOf(state), rayX);
      return Math.abs(weaveX - me.x) > 0.08 ? (weaveX > me.x ? 1 : -1) : 0;
    } else if (world[W_EINRAY] > 0 && !punishesRootedSun) {
      return hazardStepSide(me.x, rayX, lo, hi, me.vx, speed);
    }
  }
  const swordX = world[W_ESWORDX];
  if (swordX !== NONE_X && world[W_ESWORDHALF] > 0 && world[W_ESWORDLEFT] > 0) {
    const exitDir = plantedSwordExitDir(me.x, [{ x: swordX, half: world[W_ESWORDHALF] }], lo, hi);
    if (exitDir !== 0) return exitDir;
  }
  const sweep = worldSweep(world);
  if (
    world[W_ESLAP] <= 0 ||
    world[W_ESLAPSOAK] > 0 ||
    (sweep === null && (world[W_ESWEEPAT] >= 0 || world[W_ESLAPEL] >= TENTACLE_WHIP_APEX_SEC)) ||
    (blocker !== null && !sweepReachesBehindDefense(blocker.entity, me.radius)) ||
    findActiveReflectorEntity(state, team) !== null ||
    hasOwnFlick(state, team)
  ) {
    return 0;
  }
  const slap = { laneX: world[W_ESLAPLANE], halfWidth: world[W_ESLAPHALF], elapsed: world[W_ESLAPEL], sweep };
  const spot = slapEscapeSpot(me, slap, DODGE_MARGIN, lo, hi, speed);
  if (spot === null || Math.abs(spot - me.x) <= 0.08) return 0;
  return spot > me.x ? 1 : -1;
}

/**
 * The network input for `team`: its own fighter read from `state` now, everything else from
 * `world` (a `captureWorld` frame, possibly late and misread).
 */
/** What buildObservation worked out on the way, for the trained AI's planned presses (policyNet.ts) */
export interface ObservationReads {
  /**
   * A crawl (Requiem) should drop early, as a reaction: a hit only full speed outruns, or a God's
   * Hand fist coming down on us (both seen through `world`, the human model's late look)
   */
  requiemDrop: boolean;
  /** Defensive release of an active Sunray, independent of E cooldown. */
  sunrayCancel: boolean;
  /**
   * Something to get out of the way of right now: the stick reacts quickly instead of drifting (the
   * teacher's own reading of it, seen through `world`; tactics.easeStick)
   */
  urgent: boolean;
  /** Exact God's Hand escape direction for Perfect AI (null: not under a fist) */
  handWant: number | null;
  /** Exact Sunray weave direction for Perfect AI when beam is up and no ball/fist overrides */
  sunrayWeaveWant: number | null;
  /** Perfect AI leap over an active Sunray beam */
  sunrayLeap: boolean;
  /** Exit direction off a planted Sacred Sword when no fist/beam/ball overrides */
  swordExit: -1 | 0 | 1;
}

export function buildObservation(
  state: Readonly<GameState>,
  team: Team,
  world: Float32Array,
  out: Float32Array = new Float32Array(OBS_SIZE),
  reads?: ObservationReads,
  wallDiscipline = 1,
  readsWallBreak = true,
): Float32Array {
  const me = state.fighters[team];
  const myHud = state.fightersHud[team];
  const classic = state.gameplayMode === 'classic';
  // The court's lane (the 1v1 constants, or a 2v2 view's wider one); x stays normalized by the 1v1 lane (XS)
  const court = aiCourtOf(state);
  let i = 0;
  const put = (v: number) => {
    out[i++] = v;
  };

  // Header: mode, opponent's warrior
  put(flag(classic));
  const enemy = state.fighters[team === 0 ? 1 : 0];
  const enemyId = enemy.warriorId;
  for (const id of PLAYABLE_WARRIOR_IDS) put(flag(id === enemyId));

  // Self (58)
  const myHooks = state.fighterHooks?.[team];
  const myBlocker = findActiveBlockerEntity(state, team);
  const aegisCoversRay = blockerCoversSunray(myBlocker, world[W_ERAY]);
  const myReflector = findActiveReflectorEntity(state, team);
  const mySlap = findActiveExtendingSweepEntity(state, team);
  const elapsed = MATCH_DURATION_SEC - state.timeRemaining;
  const qTimer = classic ? me.qCooldown : me.attackTimer;
  const mySpeed = currentMoveSpeed(me, myHooks);
  put(me.x / XS);
  put(me.vx / FIGHTER_MOVE_SPEED);
  put(mySpeed / FIGHTER_MOVE_SPEED);
  // How hard we are moving, against the speed we can reach right now (steering eases from it)
  put(clamp(me.vx / Math.max(0.01, mySpeed), -1, 1));
  put(me.hp / 100);
  put(me.hp / Math.max(1, me.maxHp));
  put(me.maxHp / 100);
  put(me.radius - FIGHTER_RADIUS);
  // Generic cooldown inputs use fixed seconds scales learned by every policy.
  // Skill-specific progress below uses the actual duration or capacity.
  put(Math.min(1, me.ultCooldown / 10));
  put(Math.min(1, me.ultCooldown));
  put(flag(me.ultCooldown <= 0));
  const myLoadout = loadoutOf(me);
  put(Math.min(1, me.wCooldown / 6));
  put(Math.min(1, me.wCooldown));
  put(flag(me.wCooldown <= 0 && !(myLoadout.W === 'quick_step' && me.sosCrampTimer > 0)));
  put(Math.min(1, qTimer / 4));
  put(Math.min(1, qTimer));
  put(flag(qTimer <= 0));
  put(Math.min(1, me.throwLockout / 0.3));
  put(Math.min(1, me.jumpTimer / 0.6));
  put(flag(me.ultWasDown));
  put(flag(me.wWasDown));
  put(flag(isSlowed(me, myHooks)));
  put(flag(me.statuses.stunned > 0));
  put(Math.min(1, fraction(me.statuses.stunned, GODS_HAND_STUN_SEC)));
  const clock = clockRead(state, team);
  const desperate = clock.lastPush;
  const panic = clock.panic;
  put(Math.min(1, elapsed / OPENING_SEC));
  put(state.timeRemaining / MATCH_DURATION_SEC);
  put(flag(panic));
  // Kit state (each warrior's network only ever sees its own kit's slots move)
  put(fraction(me.sunrayTimer, SUNRAY_DURATION_SEC));
  const canCancelBeam = canCancelSunray(me, matchFighters(state), myHooks?.cancelLock);
  put(flag(canCancelBeam));
  put(flag(me.sunWindArmed));
  put(fraction(me.sunWindTimer, SOLAR_WIND_DURATION_SEC));
  put(flag(me.sosChanneling));
  put(fraction(me.sosCharge, SOS_CHANNEL_MAX_SEC));
  put(Math.min(1, fraction(me.speedOfSoundTimer, SOS_CHANNEL_MAX_SEC)));
  put(Math.min(1, fraction(me.sosCrampTimer, SOS_CRAMP_SEC)));
  put(flag(me.hideState === 'up'));
  put(flag(me.hideState === 'broken'));
  put(fraction(me.hideArmor, ironHideArmorOf(me)));
  put(flag(myHud.boarRaging));
  put(fraction(me.boarRageTimer, BOAR_RAGE_DURATION_SEC));
  put(fraction(me.boarRageShield, rageArmorOf(me)));
  put(flag(me.boarDashingMid || me.boarDashingHome));
  put(Math.min(1, me.boarSwellTimer / 3));
  put(flag(myBlocker !== null));
  put(Math.min(1, (myBlocker ? myBlocker.parryTimer : 0) / 2));
  const ownCastRem = Math.max(fighterCastLockRemaining(state, team), pendingGodsHandRemaining(state, team));
  put(Math.min(1, ownCastRem / CAST_OBS_SCALE));
  let mySwordX = NONE_X;
  if (myLoadout.Q === 'sacred_sword') {
    for (const p of state.projectiles) {
      if (p.ownerTeam === team && p.isSword && p.isStuckSword && Math.abs(p.x) >= courtLandmarkX(1.8, court)) {
        mySwordX = p.x;
      }
    }
  }
  put(flag(mySwordX !== NONE_X));
  put(mySwordX === NONE_X ? 0 : mySwordX / XS);
  put(flag(myReflector !== null));
  put(flag(mySlap !== null));
  put(flag(mySlap ? mySlap.thrustResolved : true));
  put(flag(mySlap ? mySlap.blockedAt >= 0 : false));
  put(Math.min(1, fraction(me.demzoDigestTimer, DEMZO_DIGEST_SEC)));
  put(flag(me.demzoHellfireCastTimer > 0));
  put(fraction(me.siphonStacks, SIPHON_MAX_STACKS));
  put(flag(me.witchRitualActive));
  put(flag(
    me.witchRitualActive &&
      witchRitualContains(me.x, me.z, me.witchRitualX, me.witchRitualZ),
  ));
  put(flag(me.burstShotsRemaining > 0));
  put(fraction(me.inkStacks, INK_MAX_STACKS));
  put(myHud.winionCount / 4);
  // Armed secondary states & Witch Ritual self-drain pause
  put(flag(hasOwnFlick(state, team)));
  put(flag(me.quickStepArmed));
  put(flag(me.demzoSiphonArmed));
  const witchHoldsCircle = witchShouldHoldCircle(
    me,
    world[W_EHP],
    desperate,
    world[W_ESOS] > 0,
    world[W_ERAGE] > 0 && myHud.winionCount === 0,
    world[W_ERAY] > 0 && !aegisCoversRay,
    world[W_RITUALREAD] > 0,
    mySpeed,
  );
  const witchRestX = witchRitualRestX(
    me,
    court.playerMinX + 0.45,
    court.playerMaxX - 0.45,
    witchHoldsCircle,
    world[W_RITUALREAD] > 0,
  );
  put(flag(witchHoldsCircle));
  put(me.witchRitualActive ? rel(witchRestX, me.x) : 0);
  // Sun: own orbiting counter-orbs & shoulder alignment offset toward opponent
  put(fraction(me.sunOrbCount, SUN_COUNTER_ORB_MAX));
  put(
    me.warriorId === 'sun' && me.sunOrbCount > 0 && me.sunrayTimer <= 0
      ? rel(sunShoulderAlignX(me, world[W_EX], court), me.x)
      : 0,
  );
  // Demzo: own Soul Siphon scaled attack sizes (Ember Toss radius ratio & Hellfire end half-width)
  put(me.warriorId === 'demzo' ? demzoEmberRadius(me.siphonStacks) / STANDARD_ATTACK_RADIUS : 1);
  put(me.warriorId === 'demzo' ? demzoHellfireDimensions(me.siphonStacks).endHalfWidth : 0);

  // Clock: the scripted teacher's strafing rhythm runs on these, so the network can follow it. Every
  // fighter has its own (ai.ts goes by its id: in 2v2 two teammates share a team, not a rhythm)
  const t = state.tick;
  put(Math.sin(t * 0.011 + me.id * 2.3));
  put(Math.sin(t * 0.041 + me.id * 1.9));
  put(Math.cos(t * 0.019));
  put(Math.sin(t * 0.085 + me.id));
  put(Math.sin(t * 0.05));
  const pressurePhase = t % TEACHER_PRESSURE_TICKS;
  put(pressurePhase / TEACHER_PRESSURE_TICKS);
  put(flag(pressurePhase === 0));

  // Opponent (63), as seen in the world frame
  const ex = world[W_EX];
  const evx = world[W_EVX];
  put(rel(ex, me.x));
  put(Math.abs(ex - me.x) / XS);
  put(ex / XS);
  put(evx / FIGHTER_MOVE_SPEED);
  put(world[W_EHP] / 100);
  put(world[W_EHP] / Math.max(1, world[W_EMAXHP]));
  put((world[W_EHP] - me.hp) / 100);
  put(world[W_EMAXHP] / 100);
  put(world[W_ERAD] - FIGHTER_RADIUS);
  put(Math.min(1, world[W_EJUMP] / 0.6));
  put(flag(world[W_EJUMP] > 0.2));
  put(world[W_EINV]);
  put(world[W_ESLOW]);
  put(flag(world[W_ESTUN] > 0));
  put(Math.min(1, fraction(world[W_ESTUN], GODS_HAND_STUN_SEC)));
  put(Math.min(1, world[W_EULTCD] / 10));
  put(Math.min(1, world[W_EULTCD] / 1.5));
  put(flag(world[W_EULTCD] <= 0));
  put(Math.min(1, world[W_EWCD] / 6));
  put(Math.min(1, world[W_EQCD] / 3));
  put(world[W_ERAGE]);
  put(world[W_EDASHMID]);
  put(world[W_EDASHHOME]);
  put(fraction(world[W_ERAGET], BOAR_RAGE_DURATION_SEC));
  put(fraction(world[W_ERAGESH], rageArmorOf(enemy)));
  put(flag(world[W_ERAY] > 0));
  put(fraction(world[W_ERAY], SUNRAY_DURATION_SEC));
  put(rel(world[W_ERAYX], me.x));
  put(clamp(world[W_ERAYCLR], -1, 3) / 3);
  put(flag(world[W_ERAYPUSH] > 0));
  put(world[W_EWIND]);
  put(world[W_ESHIELD]);
  put(flag(world[W_EGKCAST] > 0));
  put(world[W_EHAND]);
  put(rel(world[W_EHANDX], me.x));
  put(fraction(world[W_EHANDAGE], GODS_HAND_TELEGRAPH_SEC));
  put(world[W_EHANDEDGE]);
  put(world[W_EFLICK]);
  put(world[W_ESLAP]);
  put(rel(world[W_ESLAPLANE], me.x));
  put(Math.min(2, fraction(world[W_ESLAPEL], TENTACLE_WHIP_APEX_SEC)));
  put(world[W_ESLAPRES]);
  put(rel(world[W_ESLAPTIP], me.x));
  put(world[W_ESLAPSOAK]);
  put(world[W_EGULP]);
  put(Math.min(1, world[W_EGULPT] / 2));
  put(flag(world[W_EHELL] > 0));
  put(flag(world[W_EDIGEST] > 0));
  put(fraction(world[W_ESTACKS], SIPHON_MAX_STACKS));
  put(world[W_ERITUAL]);
  put(world[W_ERITUALLEFT]);
  put(world[W_ESOSCH]);
  put(flag(world[W_ESOS] > 0));
  put(world[W_EBURN]);
  put(rel(world[W_ESWORDX], me.x));
  // Their big hit (an escape is saved for it) and whether they are pinned (punish it)
  put(Math.min(1, world[W_EBIG] / 6));
  put(flag(world[W_EBIG] <= 0));
  put(world[W_EPINNED]);
  // Rage / punish timing (tactics): how long their ball stopper stays down (and whether a Rage
  // window is open), how soon their root punish can come (too soon to root ourselves in a Sunray:
  // rootPunishHorizon), and a Hellfire on the line a Rage would hold
  const stopDown = world[W_ESTOP];
  put(Math.min(1, stopDown / 4));
  put(flag(stopDown >= RAGE_WINDOW_SEC));
  // Other policies learned the generic opening. Only Rage cares about outrunning mud.
  const pinned = world[W_EPINNED] > 0;
  put(flag(myLoadout.E === 'rage'
    ? rageWindowRead(pinned, stopDown, world[W_ESOS], world[W_EWIND] > 0, world[W_EWIND_LEFT])
    : pinned || stopDown >= RAGE_WINDOW_SEC));
  put(Math.min(1, world[W_EPUNISH] / ROOT_PUNISH_SCALE_SEC));
  put(flag(world[W_EPUNISH] < rootPunishHorizon(me, enemy)));
  put(world[W_FIRERAGE]);
  // Where they are heading (the scripted aim leads them by AIM_LEAD_SEC), and where they would be as a
  // God's Hand cast now lands
  put(rel(ex + evx * AIM_LEAD_SEC, me.x));
  put(rel(ex + evx * GODS_HAND_TELEGRAPH_SEC, me.x));
  // Our Sunray against them (how far off target it is)
  put(me.sunrayTimer > 0 ? rel(me.sunrayX, ex) : 0);
  // Aim, at aiming resolution (every warrior): them now, them a moment ahead, where a slow
  // shot should land, and our beam against where they are heading
  put(fine(ex - me.x));
  put(fine(ex + evx * 0.15 - me.x));
  put(fine(ex + evx * AIM_LEAD_SEC - me.x));
  put(me.sunrayTimer > 0 ? fine(me.sunrayX - (ex + evx * 0.15)) : 0);
  // Enemy Sun counter-orbs, predictable release shoulder, active curveball spin-up, Sunray angle & steer speed
  put(fraction(world[W_ESUN_ORBS], SUN_COUNTER_ORB_MAX));
  put(flag(world[W_ESUN_ORBS] > 0 && world[W_ERAY] <= 0));
  put(rel(world[W_ESUN_SHOULDER_X], me.x));
  put(flag(world[W_ESUN_LAUNCH_COUNT] > 0));
  put(Math.min(1, fraction(world[W_ESUN_LAUNCH_REM], SUN_COUNTER_ORB_PEEL_SEC)));
  put(rel(world[W_ESUN_LAUNCH_X], me.x));
  put(Math.min(1, world[W_ESUN_LAUNCH_TTA] / THREAT_HORIZON_SEC));
  put(clamp(world[W_ERAY_ANGLE] / (Math.PI / 3), -1, 1));
  put(world[W_ERAY_STEER] / FIGHTER_MOVE_SPEED);
  put(clamp(fraction(world[W_ESUN_LAUNCH_CURVE_RATE], SUN_COUNTER_ORB_CURVE_RATE_MAX), -1, 1));
  put(Math.min(1, fraction(world[W_ESUN_LAUNCH_CURVE_DUR], SUN_COUNTER_ORB_CURVE_DURATION_SEC)));
  put(orbOriginInput(world[W_ESUN_LAUNCH_ORIGIN]));
  // Enemy Demzo Soul Siphon scaled attack sizes (Ember Toss radius ratio & Hellfire end half-width)
  put(enemyId === 'demzo' ? demzoEmberRadius(world[W_ESTACKS]) / STANDARD_ATTACK_RADIUS : 1);
  put(enemyId === 'demzo' ? demzoHellfireDimensions(world[W_ESTACKS]).endHalfWidth : 0);

  // Soul Siphon's view (Demzo): a ball it would eat, a Sunray it would gulp
  put(rel(world[W_SIPHONX], me.x));
  put(world[W_GULPRAY]);

  // Balls (5 x 13)
  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const arrivalX = world[base];
    const present = arrivalX !== NONE_X;
    const half = world[base + 2];
    put(flag(present));
    put(rel(arrivalX, me.x));
    put(present ? clamp(Math.abs(arrivalX - me.x) - me.radius - half, -1, 3) / 2 : 1.5);
    put(world[base + 1] / THREAT_HORIZON_SEC);
    put(half);
    put(world[base + 3]);
    put(world[base + 4] / 20);
    put(world[base + 5]);
    put(world[base + 6]);
    put(world[base + 7]);
    put(world[base + 8]);
    put(world[base + 9]);
    put(world[base + 10]);
    put(world[base + T_BURNS]);
    put(Math.min(2, world[base + T_COST] / 30));
    put(world[base + T_BIG]);
    put(orbOriginInput(world[base + T_ORB_ORIGIN]));
    put(clamp(world[base + T_SPEED] / 2, 0, 1.5));
    put(clamp(world[base + T_VX], -1.5, 1.5));
    put(clamp(fraction(world[base + T_CURVE_RATE], SUN_COUNTER_ORB_CURVE_RATE_MAX), -1, 1));
    put(Math.min(1, fraction(world[base + T_CURVE_REM], SUN_COUNTER_ORB_CURVE_DURATION_SEC)));
    put(world[base + T_CURVE_TARGET] !== NONE_X ? rel(world[base + T_CURVE_TARGET], me.x) : 0);
    put(world[base + T_SHRAPNEL]);
    put(Math.min(1, fraction(world[base + T_SHRAPNEL_REM], SUN_BURNT_SHRAPNEL_RANGE)));
  }

  // Dodge reading (see DODGE_CORRIDOR), from the (possibly late, misread) world frame: the
  // first ball landing near us, the lanes the balls landing around then will sweep, and the
  // nearest free spot on each side of us: reachable in time, and with room left behind it
  const speed = Math.max(0.5, mySpeed);
  const lo = court.playerMinX + 0.25;
  const hi = court.playerMaxX - 0.25;
  // A Boar on his Iron Hide while they are pinned trades small balls (the armor soaks them)
  const armorTrade =
    me.warriorId === 'boar' && me.hideState === 'up' && me.hideArmor > 0 && world[W_EPINNED] > 0 && !myHud.boarRaging;
  const trade = armorTrade ? me.hideArmor - me.inkStacks : -1;
  let primary = -1;
  let shrapnelPrimary = -1;
  for (let s = 0; s < DODGE_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    if (!counted(world, base, trade)) continue;
    const off = Math.abs(world[base] - me.x);
    // A Hellfire column we already stand clear of is a wall to keep out of, not the ball to dodge
    if (world[base + T_BURNS] > 0 && off >= world[base + 2] + me.radius + 0.05) continue;
    // Nor is a ball whose lane we already stand clear of: it only ever said "hold", and two fighters whose shots
    // kept landing just beside each other froze
    if (off >= me.radius + world[base + 2] + LANE_PAD) continue;
    const corridor = me.radius + DODGE_CORRIDOR + (world[base + 3] > 0 ? world[base + 2] : 0);
    if (off < corridor) {
      if (world[base + T_SHRAPNEL] > 0) {
        if (shrapnelPrimary < 0 || world[base + 1] < world[shrapnelPrimary + 1]) shrapnelPrimary = base;
      } else if (primary < 0 || world[base + 1] < world[primary + 1]) {
        primary = base;
      }
    }
  }
  // Low dodge priority for small shrapnel chunks: only sidestep them when no real threat or beam/hand is active
  if (primary < 0 && shrapnelPrimary >= 0 && world[W_EINRAY] <= 0 && world[W_EHAND] <= 0) {
    primary = shrapnelPrimary;
  }
  const primaryTta = primary >= 0 ? world[primary + 1] : THREAT_HORIZON_SEC;
  put(flag(primary >= 0));
  put(primary >= 0 ? rel(world[primary], me.x) : 1.5);
  put(primaryTta / THREAT_HORIZON_SEC);
  put(primary >= 0 ? clamp(Math.abs(world[primary] - me.x) - me.radius - world[primary + 2], -1, 2) / 2 : 1);
  // (from now: a passing column's arrival is already in the past)
  const horizon = Math.max(0, primaryTta) + 0.7;
  const primaryIsShrapnel = primary >= 0 && world[primary + T_SHRAPNEL] > 0;
  const soon = mergedLanes(world, me.radius, horizon, trade, primaryIsShrapnel);
  const lane = laneAt(me.x, soon);
  const leftX = lane ? lane[0] - 0.02 : me.x;
  const rightX = lane ? lane[1] + 0.02 : me.x;
  const reach = (x: number) => Math.abs(x - me.x) / speed < Math.max(0, primaryTta) + 0.05;
  put(flag(lane !== null));
  put(leftX >= lo ? rel(leftX, me.x) : -1.5);
  put(rightX <= hi ? rel(rightX, me.x) : 1.5);
  put(flag(leftX >= lo && reach(leftX)));
  put(flag(rightX <= hi && reach(rightX)));
  put(clamp(leftX - lo, 0, 2.2) / 2.2);
  put(clamp(hi - rightX, 0, 2.2) / 2.2);
  // The teacher's own pick: the best spot whose way there never crosses a ball's lane while
  // that ball is passing, else the cheapest way (a quick step through one burn tick over an
  // Ember) (tactics.pickDodgeSpot), whether it is safe, and what it costs
  timedBallLanes(world, me, horizon, trade, scratchTimed);
  scratchEdges.length = 0;
  for (let k = 0; k < soon; k++) scratchEdges.push(scratchLanes[k][0] - 0.02, scratchLanes[k][1] + 0.02);
  // The enemy's God's Hand on its way down: never dodge a ball by stepping under it
  const hand =
    world[W_EHAND] > 0
      ? { x: world[W_EHANDX], edge: world[W_EHANDEDGE], landsIn: Math.max(0, GODS_HAND_TELEGRAPH_SEC - world[W_EHANDAGE]) }
      : null;
  if (hand !== null) {
    const fist = handLane(hand, me.radius, court.playerMinX, court.playerMaxX);
    scratchTimed.push(fist);
    scratchEdges.push(fist.a - 0.02, fist.b + 0.02);
  }
  // Active enemy Sunray beam: never park inside a burning beam while dodging a ball
  const demzoCanGulpRay = me.warriorId === 'demzo' && me.wCooldown <= 0 && me.demzoDigestTimer <= 0 && !me.demzoGulpingSunray;
  if (world[W_ERAY] > 0 && !aegisCoversRay && !demzoCanGulpRay) {
    const rayLane = enemySunrayLane(
      state,
      team,
      world[W_ERAYX] !== NONE_X ? world[W_ERAYX] : undefined,
    );
    if (rayLane !== null) {
      scratchTimed.push(rayLane);
      scratchEdges.push(rayLane.a - 0.02, rayLane.b + 0.02);
    }
  }
  // ...nor through a sword planted beside us, where another way is open
  const swordLane =
    world[W_ESWORDLEFT] > 0 && world[W_ESWORDHALF] > 0
      ? [plantedSwordLane(world[W_ESWORDX], world[W_ESWORDHALF], world[W_ESWORDLEFT])]
      : [];
  for (const lane of swordLane) {
    scratchTimed.push(lane);
    scratchEdges.push(lane.a - 0.02, lane.b + 0.02);
  }
  // ...nor into an active enemy Tentacle Slap thrust while dodging a ball (e.g. Ink)
  const deflectingNow = myReflector !== null || hasOwnFlick(state, team);
  if (
    world[W_ESLAP] > 0 &&
    world[W_ESLAPSOAK] === 0 &&
    world[W_ESLAPRES] === 0 &&
    world[W_ESWEEPAT] < 0 &&
    !deflectingNow &&
    !(myBlocker !== null && !sweepReachesBehindDefense(myBlocker.entity, me.radius))
  ) {
    const slapLane = enemySlapLane(me, {
      laneX: world[W_ESLAPLANE],
      halfWidth: world[W_ESLAPHALF],
      elapsed: world[W_ESLAPEL],
    });
    if (slapLane !== null) {
      scratchTimed.push(slapLane);
      scratchEdges.push(slapLane.a - 0.02, slapLane.b + 0.02);
    }
  }
  // Enemy slingshot counter-orb spinning up onto its fixed curveball arc
  if (world[W_ESUN_LAUNCH_COUNT] > 0 && world[W_ESUN_LAUNCH_X] !== NONE_X) {
    const slingLane = enemySlingshotOrbLane(
      me,
      {
        count: world[W_ESUN_LAUNCH_COUNT],
        minSnapIn: world[W_ESUN_LAUNCH_REM],
        soonestId: 0,
        shoulderX: world[W_ESUN_SHOULDER_X],
        predictedArrivalX: world[W_ESUN_LAUNCH_X],
        curveRate: world[W_ESUN_LAUNCH_CURVE_RATE],
        curveDuration: world[W_ESUN_LAUNCH_CURVE_DUR],
        origin: orbOriginOf(world[W_ESUN_LAUNCH_ORIGIN]),
        arrivalIn: world[W_ESUN_LAUNCH_TTA],
      },
      LANE_PAD,
    );
    scratchTimed.push(slingLane);
    scratchEdges.push(slingLane.a - 0.02, slingLane.b + 0.02);
  }
  // Skeleton reach (soft: it never makes a ball dodge unsafe): kept out of where we can, including while Boar rages on midline
  const skeletons = worldSkeletons(world);
  const ballTimed = scratchTimed.length;
  for (const r of skeletons) {
    if (r.hunter) continue;
    const lane = skeletonLane(r, true);
    scratchTimed.push(lane);
    scratchEdges.push(lane.a - 0.02, lane.b + 0.02);
  }
  // ...and out of an enemy Yarn Patch / Mud Puddle (soft too: never makes a ball dodge unsafe)
  const yarnPatch = worldYarnPatch(state, team, world);
  if (yarnPatch !== null) {
    const lane = yarnPatchLane(yarnPatch);
    scratchTimed.push(lane);
    scratchEdges.push(lane.a - 0.02, lane.b + 0.02);
  }
  const mudPuddle = worldMudPuddle(state, team, world);
  if (mudPuddle !== null) {
    const lane = mudPuddleLane(mudPuddle);
    scratchTimed.push(lane);
    scratchEdges.push(lane.a - 0.02, lane.b + 0.02);
  }
  let spot: { x: number; safe: boolean; cost: number } | null = null;
  if (primary >= 0) {
    if (witchHoldsCircle && world[W_RITUALREAD] > 0) {
      const ritualRadius = witchRitualRadius();
      const dz = me.z - me.witchRitualZ;
      const halfWidth = Math.sqrt(Math.max(0, ritualRadius * ritualRadius - dz * dz)) - 0.08;
      if (halfWidth > 0) {
        const circleLo = Math.max(lo, me.witchRitualX - halfWidth);
        const circleHi = Math.min(hi, me.witchRitualX + halfWidth);
        if (circleLo <= circleHi) {
          const circleSpot = pickDodgeSpot(me.x, speed, scratchTimed, scratchEdges, circleLo, circleHi);
          const inSlowHazard =
            circleSpot !== null &&
            ((yarnPatch !== null && circleSpot.x > yarnPatch.a && circleSpot.x < yarnPatch.b) ||
              (mudPuddle !== null && circleSpot.x > mudPuddle.a && circleSpot.x < mudPuddle.b));
          if (circleSpot?.safe && !inSlowHazard) spot = circleSpot;
        }
      }
    }
    spot ??= pickDodgeSpot(me.x, speed, scratchTimed, scratchEdges, lo, hi);
  }
  scratchTimed.length = ballTimed;
  put(spot ? rel(spot.x, me.x) : 0);
  put(flag(spot !== null && spot.safe));
  put(spot ? Math.min(2, spot.cost / 30) : 0);
  // Crawls (Speed of Sound charge, Requiem): drop it now when only full speed makes a safe spot
  // in time; don't start one standing in a lane the crawl could not leave in time
  let dropCrawl = false;
  let crawlTrap = false;
  if (primary >= 0 && lane !== null) {
    let soonCount = 0;
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const b = W_THREATS + s * THREAT_FIELDS;
      if (counted(world, b, trade) && world[b + 1] < 0.7) soonCount += 1;
    }
    const qsCovers =
      me.quickStepArmed && world[primary + 7] === 0 && world[primary + T_BURNS] === 0 && soonCount <= 1;
    if (selfCastSpeedMult(me) < 1 && (spot === null || !spot.safe) && !(me.sosChanneling && qsCovers)) {
      const full = Math.max(0.5, currentMoveSpeed(me, myHooks, 1));
      const run = pickDodgeSpot(me.x, full, scratchTimed, scratchEdges, lo, hi);
      dropCrawl = run !== null && run.safe && primaryTta <= Math.abs(run.x - me.x) / full + CRAWL_DROP_SLACK_SEC;
    }
    const ownCrawl = crawlSpeedMultOf(me);
    if (ownCrawl < 1 && selfCastSpeedMult(me) >= 1) {
      const crawl = pickDodgeSpot(me.x, Math.max(0.5, currentMoveSpeed(me, myHooks, ownCrawl)), scratchTimed, scratchEdges, lo, hi);
      crawlTrap = crawl === null || !crawl.safe;
    }
  }
  put(flag(dropCrawl));
  put(flag(crawlTrap));
  put(flag(armorTrade));
  // Their Speed of Sound barrage (when read as one): keep running, this way (tactics.barrageRunDir)
  const barrage = world[W_ESOS] > 0;
  put(flag(barrage));
  put(barrage ? barrageRunDir(me.x, me.vx, speed, lo, hi) : 0);
  // The God's Hand fist coming down on us: step out this way, the side no ball is coming down, up to a
  // wall that clears it (tactics.handDodgeX, as the teacher does)
  const handX =
    hand !== null
      ? handDodgeX(
          me.x,
          Math.max(0.5, currentMoveSpeed(me, myHooks, 1)),
          me.radius,
          hand,
          [...timedBallLanes(world, me, hand.landsIn + HAND_DODGE_BALLS_SEC, trade), ...swordLane],
          court.playerMinX,
          court.playerMaxX,
        )
      : null;
  const underHand = handX !== null;
  // These two inputs were the retired Homing Ball's (risk, run direction; archived in skillBank.ts):
  // 1. The way out of a sword, a Sunray or a Tentacle Slap: -1 / +1 when that is the teacher's step now,
  //    0 otherwise (a fist or a ball to dodge comes first, as in ai.ts, and has its own inputs)
  put(underHand || primary >= 0 ? 0 : hazardEscapeDir(state, team, world, mySpeed));
  // 2. Aegis timing: our raised Aegis still parries or soaks the ball to dodge when it lands (0 without one)
  put(flag(blockerHoldsFor(myBlocker, primaryTta)));
  put(flag(underHand));
  put(handX !== null ? Math.sign(handX - me.x) : 0);
  // The teacher's leap reads (tactics.ts), the same for every warrior: our leap used now would
  // still be coming back when their big hit can come; a leap now clears the Tentacle Slap
  // coming at us; the next throw would leave mid-leap (aimed-leap kits) without landing into a ball.
  const leapSec = leapDurationOf(me.warriorId);
  const foeForLeap = state.fighters[team === 0 ? 1 : 0];
  const sunrayEndingSoon =
    loadoutOf(foeForLeap).E === 'sunray' &&
    world[W_ERAY] > CAT_YARN_PATCH_LOB_DURATION_SEC &&
    world[W_ERAY] <= leapSec + 0.45;
  const saveLeap =
    !panic &&
    !sunrayEndingSoon &&
    leapClearsUltOf(foeForLeap) &&
    mustSaveEscape(world[W_EBIG], leapSec + me.ultMaxCooldown);
  put(flag(saveLeap));
  const slapComing = world[W_ESLAP] > 0 && world[W_ESLAPSOAK] === 0 && world[W_ESLAPRES] === 0;
  const sweep = world[W_ESLAPSOAK] === 0 ? worldSweep(world) : null;
  /** Seconds until a sweep under way reaches us (Infinity: none does) */
  const sweepIn = sweep
    ? sweepReachesIn(
        me.x,
        me.radius,
        { laneX: world[W_ESLAPLANE], elapsed: world[W_ESLAPEL] },
        sweep,
        court.playerMaxX,
      )
    : Infinity;
  put(
    flag(
      (slapComing &&
        slapLeapNow(Math.abs(me.x - world[W_ESLAPLANE]), TENTACLE_WHIP_APEX_SEC - world[W_ESLAPEL], me.radius)) ||
        sweepIn < SWEEP_LEAP_SEC,
    ),
  );
  // Cat's teacher leap reads (from world): dodge-heal opportunity and offensive Yarn Patch window
  const worldLandsClear = (() => {
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const b = W_THREATS + s * THREAT_FIELDS;
      if (!counted(world, b, trade)) continue;
      if (world[b + 1] >= leapSec - 0.1 && world[b + 1] < leapSec + 0.2) {
        if (Math.abs(world[b] - me.x) <= me.radius + world[b + 2] + 0.15) return false;
      }
    }
    return true;
  })();
  const catCanLeap =
    me.warriorId === 'cat' && me.ultCooldown <= 0 && me.jumpTimer <= 0 && !saveLeap && !underHand;
  const catHealRead =
    catCanLeap &&
    me.hp < me.maxHp &&
    primary >= 0 &&
    world[primary + 8] === 0 &&
    world[primary + T_BURNS] === 0 &&
    primaryTta > 0.08 &&
    primaryTta < leapSec - 0.1 &&
    Math.abs(world[primary] - me.x) <= me.radius + world[primary + 2] + 0.15 &&
    worldLandsClear;
  let catHealBallComing = false;
  if (me.hp < me.maxHp && world[W_EPINNED] <= 0 && !desperate) {
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const b = W_THREATS + s * THREAT_FIELDS;
      if (!counted(world, b, trade)) continue;
      // (one landing beside her heals nothing)
      if (Math.abs(world[b] - me.x) > me.radius + world[b + 2] + 0.15) continue;
      if (world[b + 8] === 0 && world[b + T_BURNS] === 0 && world[b + 1] > 0.08 && world[b + 1] < 0.85) {
        catHealBallComing = true;
        break;
      }
    }
  }
  const catOffensiveRead =
    catCanLeap &&
    !catHealBallComing &&
    (world[W_EPINNED] > 0 || Math.abs(evx) * CAT_YARN_PATCH_LOB_DURATION_SEC <= CAT_YARN_PATCH_HALF_WIDTH) &&
    worldLandsClear;
  put(flag(catHealRead));
  put(flag(catOffensiveRead));
  // Every lane in view (where not to wander back into)
  const all = mergedLanes(world, me.radius, Infinity, trade);
  const anyLane = laneAt(me.x, all);
  put(flag(anyLane !== null));
  put(anyLane ? rel(anyLane[0], me.x) : 0);
  put(anyLane ? rel(anyLane[1], me.x) : 0);

  // Winions: ours (offset from us), the opponent's (offset from us and from the opponent),
  // each with seconds until its next Mr. Eyeball (share of the normal cooldown), and per side
  // the eyeball fire rate (Winions x beats per normal cooldown: the circle doubles it)
  // and whether the circle's double-speed beat is on
  const fullBeat = Math.max(0.1, WINION_EYEBALL_COOLDOWN_SEC);
  const winionSide = (base: number, fromEnemy: boolean) => {
    const count = world[base];
    const beat = Math.max(0.05, world[base + WIN_BEAT]);
    put(count / 4);
    put(Math.min(3, (count * fullBeat) / beat / 4));
    put(flag(beat < fullBeat - 1e-6));
    for (let k = 0; k < WINION_SLOTS; k++) {
      const x = world[base + WIN_X + k];
      put(flag(x !== NONE_X));
      put(rel(x, me.x));
      if (fromEnemy) put(rel(x, ex));
      put(Math.min(1, world[base + WIN_SPIT + k] / fullBeat));
    }
  };
  winionSide(W_MYWIN, false);
  winionSide(W_ENWIN, true);

  // Skelly Belly (18 + 5 + 18 + 4). Our own kit, read as the teacher reads it (tactics.ts): the
  // Requiem (on; whether the teacher wants it on now; whether it would press E now to switch it
  // on or off; the army of skulls ready, counting his HP and the clock; the Bone Wall to raise
  // first; a fresh wall standing to call the army behind; how long Q / W stay locked after it),
  // skulls to raise (out of the most the field holds), skeletons on the court (one latched on
  // them, hunters raised by Requiem, how many still on their way for its speed-up to rush), our
  // Bone Wall (standing in front of us, and how long it lasts), and whether an area attack
  // (beam, fist, slap, fire, a Rage) is on
  const skelly = me.warriorId === 'skelly_belly';
  const skulls = myHud.skullCount;
  const myWall = skelly ? ownBoneWall(state, team, me.x) : null;
  const myWallX = myWall ? myWall.x : NONE_X;
  const myWallHits = myWall ? myWall.hitsLeft : 0;
  const myWallLife = myWall ? myWall.maxDuration - myWall.age : 0;
  let latchedOn = false;
  if (skelly) {
    for (const sk of state.skeletons) {
      if (sk.active && sk.ownerTeam === team && sk.latched && sk.latchTargetId === 0) latchedOn = true;
    }
  }
  const hunters = skelly && huntersOut(state, team);
  const cover = skelly ? coveringBoneWall(state, me) : null;
  const onTheirWay = skelly ? skeletonsOnTheirWay(state, team) : 0;
  const army = requiemArmyAt(me.hp, REQUIEM_ARMY_SKULLS);
  const expiry = skelly ? soonestSkullExpiry(state, team) : Infinity;
  const revivable = skelly ? revivableSkulls(state, team) : 0;
  const timeLeft = playTimeLeft(state);
  const armyReady = skelly && requiemArmyReady(skulls, hunters, timeLeft, army, expiry, revivable);
  const wallFirst =
    skelly &&
    !me.skellyRequiem &&
    requiemWallFirst(skulls, hunters, timeLeft, myWall, me.wCooldown, army, expiry, me.x, revivable, myHud.wDisabled);
  const startWorth =
    skelly &&
    !me.skellyRequiem &&
    requiemWorthStarting(skulls, hunters, timeLeft, myWall, army, expiry, me.x, revivable);
  const keep =
    me.skellyRequiem && requiemWorthKeeping(skulls, myWall !== null || me.skellyRequiemSpawner !== null);
  if (reads) reads.requiemDrop = dropCrawl || underHand;
  // The teacher's E press (ai.ts): off once nothing is left for it (no skull, no wall of his: his
  // skeletons alone never keep it on), or early to run out of a hit or a fist; on once it pays (his
  // wall up, or the army), ready, and not into a raging Boar, a ball about to land, a crawl it could
  // not leave in time or a fist coming down
  const toggleNow = me.skellyRequiem
    ? !keep || dropCrawl || underHand
    : startWorth &&
      !wallFirst &&
      me.ultCooldown <= 0 &&
      me.jumpTimer <= 0 &&
      world[W_ERAGE] === 0 &&
      !crawlTrap &&
      !(primary >= 0 && primaryTta < 0.32) &&
      !underHand;
  put(flag(me.skellyRequiem));
  put(flag(me.skellyRequiem ? keep : startWorth));
  put(flag(toggleNow));
  put(flag(armyReady));
  put(flag(wallFirst));
  put(flag(skelly && wallCoversRequiem(myWall)));
  put(fraction(me.skellyHandsLockTimer, REQUIEM_QW_UNLOCK_SEC));
  put(fraction(skulls, SKULL_MAX_PER_TEAM));
  put(Math.min(2, myHud.skeletonCount / 4));
  put(flag(latchedOn));
  put(flag(hunters));
  put(flag(cover !== null && cover.hitsLeft > 0 && cover.maxDuration - cover.age > 1));
  put(rel(myWallX, me.x));
  put(fraction(myWallHits, myWall?.maxHits ?? 0));
  put(fraction(myWallLife, myWall?.maxDuration ?? 0));
  put(Math.min(1, onTheirWay / 4));
  put(
    flag(
      world[W_ERAY] > 0 ||
        world[W_EHAND] > 0 ||
        world[W_EGKCAST] > 0 ||
        world[W_ESLAP] > 0 ||
        world[W_EHELL] > 0 ||
        world[W_EBURN] > 0 ||
        world[W_ERAGE] > 0,
    ),
  );
  let anyBall = false;
  for (let s = 0; s < THREAT_SLOTS; s++) if (counted(world, W_THREATS + s * THREAT_FIELDS, trade)) anyBall = true;
  put(flag(anyBall));
  // Theirs: a Requiem (their skeletons run twice as fast), and the Bone Wall in front of them (a beam into it is knocked off)
  const eWallX = world[W_EWALLX];
  put(world[W_EREQ]);
  put(rel(eWallX, me.x));
  put(rel(eWallX, ex));
  put(flag(eWallX !== NONE_X && Math.abs(eWallX - ex) < BONE_WALL_HALF_WIDTH + 0.3));
  put(world[W_EWALL_HEALTH]);
  // Enemy skeletons coming at us (soonest first): where they cross our line, when, latched, in our
  // lane, and hunters (raised by Requiem: they come wherever we go)
  for (let k = 0; k < SKEL_SLOTS; k++) {
    const r = k < skeletons.length ? skeletons[k] : null;
    put(flag(r !== null));
    put(r ? rel(r.arrivalX, me.x) : 1.5);
    put(r ? Math.min(1, r.tta / SKELETON_HORIZON_SEC) : 1);
    put(flag(r !== null && r.latched));
    put(flag(r !== null && Math.abs(r.arrivalX - me.x) < r.half + 0.15));
    put(flag(r !== null && r.hunter));
  }
  // The teacher's skeleton escape (tactics.skeletonEscapeX): run from a latched one, step out of the lane of one about to latch
  const ballLanes: TimedLane[] = [...swordLane];
  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    if (!counted(world, base, trade) || world[base + 1] >= 1.2) continue;
    const half = me.radius + world[base + 2] + LANE_PAD;
    ballLanes.push(timedLane(world[base] - half, world[base] + half, world[base + 1], world[base + 11], world[base + T_COST] + me.inkStacks));
  }
  const aegisBanishSkel =
    myBlocker !== null &&
    primary < 0 &&
    world[W_EINRAY] <= 0 &&
    !underHand
      ? skeletons.find((r) => !r.latched && r.tta < 0.7 && Math.abs(r.x - me.x) < 1.8) ?? null
      : null;
  const airborneBounces = enemyAirborneSkeletons(state, me);
  const canSnipeSkeletons =
    aegisBanishSkel === null &&
    world[W_PLAYSCLOCK] > 0 &&
    primary < 0 &&
    world[W_EINRAY] <= 0 &&
    !underHand &&
    !skellyHandsBusy(me) &&
    me.sunrayTimer <= 0 &&
    !me.sosChanneling &&
    !(witchHoldsCircle && world[W_RITUALREAD] > 0);
  const hunterSnipe = canSnipeSkeletons
    ? hunterSnipeX(
        skeletons,
        me.x,
        speed,
        ballLanes,
        classic ? me.qCooldown : me.attackTimer,
        lo,
        hi,
      )
    : null;
  const groundEscapeX =
    aegisBanishSkel !== null
      ? clamp(aegisBanishSkel.x, lo, hi)
      : hunterSnipe !== null
        ? hunterSnipe
        : skeletons.length > 0
          ? skeletonEscapeX(skeletons, me.x, me.vx, speed, ballLanes, lo, hi)
          : null;
  const airborneSnipe =
    groundEscapeX === null && canSnipeSkeletons
      ? airborneBounceSnipeX(
          airborneBounces,
          me,
          speed,
          ballLanes,
          classic ? me.qCooldown : me.attackTimer,
          lo,
          hi,
          state,
        )
      : null;
  const escapeX =
    groundEscapeX ??
    airborneSnipe ??
    (airborneBounces.length > 0 ? airborneBounceEscapeX(airborneBounces, me.x, speed, ballLanes, lo, hi) : null);
  put(flag(escapeX !== null));
  put(escapeX !== null ? rel(escapeX, me.x) : 0);
  put(escapeX !== null ? Math.sign(escapeX - me.x) : 0);
  // A hunter on us, or about to be: only a ball stopper (Flick, Aegis, Soul Siphon) or a ball gets rid of it
  put(flag(hunterAtUs(skeletons)));
  // Airborne enemy Skeleton Ball bounce about to land 2-3u in front of us (off-lane X + hunter flag)
  const hasBounce = world[W_ESKELLY_BOUNCE_X] !== NONE_X;
  put(flag(hasBounce));
  put(hasBounce ? rel(world[W_ESKELLY_BOUNCE_X], me.x) : 0);
  put(Math.min(1, world[W_ESKELLY_BOUNCE_TTA] / SKELETON_HORIZON_SEC));
  put(world[W_ESKELLY_BOUNCE_HUNTER]);

  // Nothing else going on. In Classic: into their lane with a throw ready, off it while reloading
  const neutral =
    myLoadout.E !== 'requiem' &&
    !me.sosChanneling &&
    me.speedOfSoundTimer <= 0 &&
    me.sunrayTimer <= 0 &&
    me.boarRageTimer <= 0 &&
    !me.witchRitualActive &&
    mySlap === null &&
    !me.demzoGulpingSunray &&
    !skellyHandsBusy(me) &&
    world[W_EJUMP] <= 0.2;
  const classicNeutral = classic && neutral;
  const ownHellfireActive =
    me.warriorId === 'demzo' &&
    state.projectiles.some((p) => p.ownerTeam === team && p.burnShared === true);
  let classicStepIn =
    classicNeutral &&
    (((me.qCooldown <= 0 || (myLoadout.W === 'yarnball' && me.wCooldown <= 0)) && me.throwLockout <= 0) || ownHellfireActive) &&
    state.tick > BASIC_DELAY_TICKS;
  let classicSpotX = classicStepIn
    ? ex
    : classicReloadX(me, ex, world[W_ERAD], state.tick, court.playerMinX, court.playerMaxX);
  // God's Knight with the fist next: to where his sword should leave from instead (in Auto too). Not while one of
  // his fists is coming down (ownCastRem)
  const herdX = ownCastRem <= 0 && world[W_ESTUN] <= 0 && world[W_HERDX] !== NONE_X ? world[W_HERDX] : null;
  const goesToThrow = herdX !== null && neutral;
  if (goesToThrow) {
    classicStepIn = false;
    classicSpotX = herdX;
  }
  // The balls on their way, for the way out of a patch and the wait beside one
  scratchLanes.length = yarnPatch !== null || mudPuddle !== null ? mergedLanes(world, me.radius, 0.9, trade) : 0;
  for (const sl of swordLane) scratchLanes.push([sl.a, sl.b]);
  // A patch in between: wait beside it, as the teacher does. The networks only step away from a patch they see
  // themselves in, so to have them stroll there, each step away from it moves its edge past us (-1 / 1: that way)
  const waitBeside = (patch: Readonly<{ a: number; b: number }> | null): number => {
    const waitX = classicNeutral
      ? besidePatchX(patch, me, classicSpotX, state.tick, court.playerMinX, court.playerMaxX)
      : null;
    if (patch === null || waitX === null) return 0;
    classicSpotX = waitX;
    classicStepIn = false;
    const away = me.x >= patch.b ? 1 : -1;
    return (waitX - me.x) * away > 0.15 && !laneInTheWay(scratchLanes, me.x, waitX) ? away : 0;
  };
  const yarnStep = waitBeside(yarnPatch);
  const mudStep = waitBeside(mudPuddle);

  // An enemy Yarn Patch on our line (7): the teacher keeps out of it and never walks across it
  // (the way out: its nearer edge that stays on the court)
  put(flag(yarnPatch !== null));
  put(yarnPatch ? rel(yarnStep < 0 ? me.x - PATCH_STEP : yarnPatch.a, me.x) : 0);
  put(yarnPatch ? rel(yarnStep > 0 ? me.x + PATCH_STEP : yarnPatch.b, me.x) : 0);
  put(yarnPatch ? Math.min(1, yarnPatch.from / CAT_YARN_PATCH_LOB_DURATION_SEC) : 0);
  put(yarnPatch ? Math.min(1, yarnPatch.to / CAT_YARN_PATCH_DURATION_SEC) : 0);
  const inPatch = yarnPatch !== null && me.x > yarnPatch.a && me.x < yarnPatch.b;
  put(flag(inPatch || yarnStep !== 0));
  put(
    inPatch && yarnPatch
      ? Math.sign(
          yarnPatchExitX(yarnPatch, me.x, me.x, court.playerMinX + 0.35, court.playerMaxX - 0.35, scratchLanes) - me.x,
        )
      : yarnStep,
  );

  // Enemy Boar's Mud Puddle on our line (5)
  put(flag(mudPuddle !== null));
  put(mudPuddle ? rel(mudStep < 0 ? me.x - PATCH_STEP : mudPuddle.a, me.x) : 0);
  put(mudPuddle ? rel(mudStep > 0 ? me.x + PATCH_STEP : mudPuddle.b, me.x) : 0);
  const inMud = mudPuddle !== null && me.x > mudPuddle.a && me.x < mudPuddle.b;
  put(flag(inMud || mudStep !== 0));
  put(
    inMud && mudPuddle
      ? Math.sign(
          mudPuddleExitX(mudPuddle, me.x, me.x, court.playerMinX + 0.35, court.playerMaxX - 0.35, scratchLanes) - me.x,
        )
      : mudStep,
  );

  // Shared teacher tactical reads (9): exact kit decision windows seen through `world`
  const catSkelRead =
    catCanLeap && worldLandsClear && skeletons.some((skel) => skel.latched || skel.tta <= leapSec);
  put(flag(catSkelRead));

  // Our God's Hand, cast now: worth it (the teacher casts on this), and the time to spare they would have
  put(world[W_HANDWORTH]);
  put(clamp(fraction(world[W_HANDSLACK], GODS_HAND_TELEGRAPH_SEC), -1, 1));

  const hellfireLaneOn =
    myLoadout.E === 'hellfire_firestorm' &&
    hellfireCovers(hellfireAim(me.x, me.siphonStacks, court.halfWidth), ex, world[W_ERAD]);
  put(flag(hellfireLaneOn));

  const targetHalf = Math.max(0, world[W_ERAD] - FIGHTER_RADIUS);
  const popWall = bestEnemyBoneWallToPop(state, me, enemy);
  const slapBlockedByWall =
    myLoadout.E === 'tentacle_slap' &&
    (tentacleWallDecision(state, me, me.x, enemy.z, wallDiscipline, readsWallBreak).blocked ||
      tentacleWallDecision(state, me, ex + evx * 0.22, enemy.z, wallDiscipline, readsWallBreak).blocked);
  const slapInWindow =
    myLoadout.E === 'tentacle_slap' &&
    mySlap === null &&
    world[W_EJUMP] <= 0.2 &&
    world[W_EFLICK] === 0 &&
    world[W_ESHIELD] === 0 &&
    Math.abs(me.x - (ex + evx * 0.22)) < (world[W_EPINNED] > 0 ? 0.95 : 0.72) + targetHalf &&
    !tentacleWouldBeStunnedByWall(state, me, me.x, enemy.z) &&
    !slapBlockedByWall;
  put(flag(slapInWindow));

  const sunrayBlockerExpiring =
    myLoadout.E === 'sunray' && sunrayBlockerWillExpireBeforeBreak(state, team, ex);
  put(flag(sunrayBlockerExpiring));

  let siphonWantW = false;
  if (
    classic &&
    myLoadout.W === 'soul_siphon' &&
    me.wCooldown <= 0 &&
    me.demzoDigestTimer <= 0 &&
    !me.demzoGulpingSunray &&
    !me.demzoSiphonArmed &&
    state.tick > BASIC_DELAY_TICKS
  ) {
    const reserve =
      loadoutOf(enemy).E === 'sunray' &&
      world[W_ERAY] <= 0 &&
      world[W_EULTCD] < SIPHON_RESERVE_SEC &&
      !desperate &&
      !(clock.lead <= 0 && hasInitiative(state.tick, team));
    const grabRay = world[W_GULPRAY] > 0;
    const eatNonBall = !reserve && world[W_SIPHON_NONBALL] > 0 && me.hp < me.maxHp;
    let meal = -1;
    let grabSafe = true;
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const b = W_THREATS + s * THREAT_FIELDS;
      if (world[b] === NONE_X || world[b + T_SHRAPNEL] > 0) continue;
      if (world[b + 10] > 0) meal = b;
      else if (world[b + 1] <= SIPHON_GRAB_RISK_SEC) grabSafe = false;
    }
    siphonWantW = grabRay || eatNonBall || (meal >= 0 && wantsSiphonProjectile(me, {
      offset: Math.abs(world[meal] - me.x),
      half: world[meal + 2],
      primary: meal === primary,
      big: world[meal + T_BIG] > 0 || world[meal + 9] > 0,
      hellfire: world[meal + T_BURNS] > 0,
      reserve,
      grabSafe,
      dodgeFails: spot === null || !spot.safe,
    }));
  }
  put(flag(siphonWantW));

  put(flag(classicStepIn));
  put((classicNeutral && !classicStepIn) || goesToThrow ? rel(classicSpotX, me.x) : 0);

  // Additional teacher kit-decision reads seen through `world`: Sunray cancel/cast, Hellfire cast,
  // Witch Ritual cast, reactive leap, and Classic Q trigger.
  const peelingOrb = enemyPeelingCounterOrbs(state, team, 0, me.id);
  const imminentHit = (primary >= 0 && primaryTta < 0.32) || peelingOrb.count > 0;
  const dxEx = Math.abs(ex - me.x);
  const breakSec = world[W_ERAGE_BREAK];
  const boarUntilHolding = world[W_ERAGE_HOLD];
  const enemyBlocker = findActiveBlockerEntity(state, enemy.team);

  let sunrayCancelRead = false;
  if (myLoadout.E === 'sunray' && canCancelBeam && !me.ultWasDown) {
    let shielded = false;
    if (world[W_ERAGE] > 0) {
      const untilHome = world[W_ERAGE_HOME];
      const meltIn = boarUntilHolding + breakSec;
      const breaksIt = world[W_EDASHHOME] === 0 && meltIn <= Math.min(world[W_ERAGET], me.sunrayTimer) - 0.05;
      const catchesSwell = me.sunrayTimer > untilHome + 0.4;
      shielded = !breaksIt && !catchesSwell;
    }
    if (sunrayShieldedByAegis(world[W_ESHIELD] > 0, enemyBlocker?.parryTimer ?? 0, me.sunrayTimer)) {
      shielded = true;
    }
    const onTarget = sunrayHitsBody(
      fighterSunrayBeam(me, beamGulper(state, me), court.halfWidth, court),
      ex,
      enemy.z,
      world[W_ERAD],
    );
    let dodgeHit = false;
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const b = W_THREATS + s * THREAT_FIELDS;
      if (world[b] === NONE_X || world[b + T_SHRAPNEL] > 0) continue;
      const tta = world[b + 1];
      // (a wide Hellfire column burns on until its back edge has passed)
      const gone = world[b + 3] > 0 ? -world[b + 11] : 0;
      const off = Math.abs(world[b] - me.x);
      if (tta > gone && tta < 0.6 && off < me.radius + world[b + 2] + 0.1) {
        if (me.sunWindArmed && world[b + 3] === 0 && off > 0.38) continue;
        dodgeHit = sunShouldDodgeHit(
          me, classic, onTarget && !shielded, world[W_EHP], world[W_EINK], world[b + 4], world[b + T_BURNS] > 0,
        );
        if (dodgeHit) break;
      }
    }
    const handHalfExtent = world[W_EHANDEDGE] === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH;
    const handOnRootedSun =
      world[W_EHAND] > 0 && Math.abs(me.x - world[W_EHANDX]) < handHalfExtent + me.radius + 0.15;
    // A Soul Siphon about to be back would grab the beam for good; and burning in theirs too, ours must finish first
    const siphonBack = world[W_ESIPHON] < SIPHON_BEAM_DROP_SEC;
    const losingRace = world[W_ERAY] > 0 && world[W_ERAYCLR] <= 0 && !winsSunrayRace(me, enemy, world[W_ERAY]);
    sunrayCancelRead = siphonBack || losingRace || handOnRootedSun || dodgeHit;
  }
  if (reads) reads.sunrayCancel = sunrayCancelRead;
  put(flag(sunrayCancelRead));

  let sunrayCastRead = false;
  if (myLoadout.E === 'sunray' && me.sunrayTimer <= 0 && me.ultCooldown <= 0 && state.tick > ULT_DELAY_TICKS) {
    const healthy = me.hp / me.maxHp >= 0.45;
    const healthyRange = me.sunWindArmed && me.sunOrbCount < 2 ? 1.65 : 1.45;
    const crawling = world[W_ESLOW] > 0;
    const boarHolding = world[W_ERAGE] > 0 && world[W_EDASHMID] === 0 && world[W_EDASHHOME] === 0;
    const sunWindCovers =
      me.sunWindArmed && (me.sunWindTimer <= 0 || me.sunWindTimer >= breakSec);
    const sunBeamsRage =
      sunWindCovers &&
      breakSec <= SUNRAY_DURATION_SEC &&
      world[W_ERAGE] > 0 &&
      world[W_EDASHHOME] === 0 &&
      world[W_ERAGET] >= boarUntilHolding + breakSec + SUN_RAGE_BEAM_MARGIN_SEC;
    const rageWait = world[W_ERAGE] > 0 && (!boarHolding || !sunBeamsRage);
    const foeUlt = loadoutOf(enemy).E;
    const panicBreakPunish =
      panic &&
      clock.lead < 0 &&
      dxEx < SUNRAY_HALF_WIDTH + world[W_ERAD] + targetHalf - 0.08 &&
      (foeUlt === 'gods_hand'
        ? me.hp > GODS_HAND_DAMAGE + me.inkStacks + 3 || clock.left < 3.2
        : me.sunWindArmed || me.wCooldown > 1.0 || clock.left < 4.0);
    const punishWait =
      world[W_ERAGE] === 0 &&
      !panicBreakPunish &&
      world[W_EPUNISH] < rootPunishHorizon(me, enemy) &&
      !crawling;
    const beamWait =
      world[W_ESIPHON] < SIPHON_BEAM_WAIT_SEC ||
      (!desperate && sunrayDuelWait(me, enemy, world[W_ERAY], state.tick));
    const windWait = sunShouldWaitForSolarWind(
      me,
      myHud,
      state.tick,
      desperate || panic,
      world[W_EPINNED] > 0,
      world[W_EHP],
    );
    const aegisWait = sunShouldHoldRayForAegis(
      world[W_ESHIELD] > 0,
      enemyBlocker?.parryTimer ?? 0,
      panic,
      clock.left,
    );
    sunrayCastRead =
      !rageWait &&
      !punishWait &&
      !beamWait &&
      !windWait &&
      !aegisWait &&
      !imminentHit &&
      world[W_EJUMP] <= 0.2 &&
      !sunrayBlockerExpiring &&
      (dxEx < 1.35 + targetHalf || (healthy && dxEx < healthyRange + targetHalf) || (crawling && dxEx < 2.6));
  }
  put(flag(sunrayCastRead));

  let hellfireCastRead = false;
  if (myLoadout.E === 'hellfire_firestorm' && me.ultCooldown <= 0 && me.demzoHellfireCastTimer <= 0) {
    const opening = elapsed < OPENING_SEC;
    const ready = state.tick > ULT_DELAY_TICKS;
    const boarHolding = world[W_ERAGE] > 0 && world[W_EDASHMID] === 0 && world[W_EDASHHOME] === 0;
    const demzoMeltsRage =
      world[W_ERAGE] > 0 &&
      world[W_EDASHHOME] === 0 &&
      world[W_ERAGET] >= boarUntilHolding + breakSec + RAGE_MELT_MARGIN_SEC;
    const rageWasted = world[W_ERAGE] > 0 && (!boarHolding || !demzoMeltsRage);
    hellfireCastRead =
      (ready || opening) &&
      !rageWasted &&
      world[W_EJUMP] <= 0.2 &&
      !imminentHit &&
      (hellfireLaneOn || desperate || opening);
  }
  put(flag(hellfireCastRead));

  let witchRitualRead = false;
  if (myLoadout.E === 'ritual' && !me.witchRitualActive && me.ultCooldown <= 0 && state.tick > ULT_DELAY_TICKS) {
    const closeSkels = skeletons.filter((sk) => sk.latched || sk.tta <= 2.5).length;
    const skeletonSwarm = closeSkels >= 2;
    // Winions over her shield her from a Hellfire only when there are enough to put it out (HELLFIRE_GUARD_ABSORB).
    // A beam on her has got past them already
    let guards = 0;
    for (let k = 0; k < WINION_SLOTS; k++) {
      const wx = world[W_MYWIN + WIN_X + k];
      if (wx !== NONE_X && Math.abs(me.x - wx) < WINION_RADIUS + 0.25) guards += 1;
    }
    const unblockable =
      (world[W_EINRAY] > 0 && world[W_ERAYPUSH] <= 0) ||
      (guards < HELLFIRE_GUARD_ABSORB && (world[W_EHELL] > 0 || world[W_EBURN] > 0));
    const foeLoadoutE = loadoutOf(enemy).E;
    const laneSkillActive = world[W_ESLAP] > 0 || world[W_EGKCAST] > 0 || world[W_EHAND] > 0;
    const laneSkillCasting =
      (foeLoadoutE === 'tentacle_slap' || foeLoadoutE === 'gods_hand') && laneSkillActive;
    let lethalInbound = false;
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const b = W_THREATS + s * THREAT_FIELDS;
      if (world[b] === NONE_X) continue;
      if (world[b + 1] < 0.9 && (world[b + 9] > 0 || inkAmplified(world[b + 4], me.inkStacks) >= me.hp)) {
        lethalInbound = true;
        break;
      }
    }
    witchRitualRead =
      world[W_ESOS] <= 0 &&
      !unblockable &&
      !lethalInbound &&
      !laneSkillCasting &&
      !crawlTrap &&
      !skeletonSwarm;
  }
  put(flag(witchRitualRead));

  let reactiveLeapRead = false;
  if (myHud.ultLeap && me.ultCooldown <= 0 && me.jumpTimer <= 0 && !underHand) {
    const rayXObs = world[W_ERAYX] !== NONE_X ? world[W_ERAYX] : enemy.sunrayX;
    const crossesSunrayObs =
      world[W_ERAY] > 0 &&
      enemy.warriorId === 'sun' &&
      enemy.sunrayTimer > 0 &&
      !aegisCoversRay &&
      !demzoCanGulpRay &&
      Math.abs(rayXObs - me.x) < SUNRAY_HALF_WIDTH + me.radius + 0.85 &&
      (sunrayWeaveTargetX(state, me, enemy, court, rayXObs) - me.x) * (rayXObs - me.x) > 0;
    if ((world[W_EINRAY] > 0 || crossesSunrayObs) && !demzoCanGulpRay) {
      reactiveLeapRead = true;
    } else if (
      primary >= 0 &&
      (world[primary + T_SHRAPNEL] === 0 || world[primary + 4] + me.inkStacks >= me.hp)
    ) {
      const tta = primaryTta;
      const half = world[primary + 2];
      const hitDangerWidth = me.radius + half + 0.16;
      const lateralGap = Math.abs(world[primary] - me.x);
      const secondPresent = world[W_THREATS + THREAT_FIELDS] !== NONE_X;
      const multiBallPinch =
        secondPresent &&
        Math.abs(world[W_THREATS] - world[W_THREATS + THREAT_FIELDS]) > 0.65 &&
        tta < 0.36;
      const wantsLeap = (tta > 0 && tta < 0.3 && lateralGap < hitDangerWidth) || multiBallPinch;
      const dodgeFails = lane !== null && (spot === null || !spot.safe);
      const outlastsLeap = world[primary + 8] > 0 && world[primary + 11] > leapSec;
      const lowCap = Math.max(25, me.maxHp * 0.3);
      const leapWorthIt = outlastsLeap
        ? dodgeFails
        : !saveLeap ||
          world[primary + T_BIG] > 0 ||
          world[W_ESOS] > 0 ||
          (dodgeFails && me.hp - world[primary + 4] <= lowCap);
      reactiveLeapRead = wantsLeap && leapWorthIt;
    }
  }
  put(flag(reactiveLeapRead));

  let classicQRead = false;
  if (
    classic &&
    !skellyHandsBusy(me) &&
    !(myLoadout.E === 'sunray' && sunrayCastRead) &&
    me.qCooldown <= 0 &&
    me.throwLockout <= 0 &&
    state.tick > BASIC_DELAY_TICKS &&
    world[W_EJUMP] <= 0.2
  ) {
    let winionInLane = false;
    for (let k = 0; k < WINION_SLOTS; k++) {
      const wx = world[W_ENWIN + WIN_X + k];
      if (wx !== NONE_X && Math.abs(wx - me.x) < WINION_RADIUS + 0.35) winionInLane = true;
    }
    const huntWitch = enemyId === 'witch' && (world[W_ENWIN] > 0 || world[W_ERITUAL] > 0);
    const popWallInLane = popWall !== null && Math.abs(popWall.x - me.x) < popWall.halfWidth + 0.25;
    const distantWallInLane =
      popWall === null &&
      world[W_EWALLX] !== NONE_X &&
      Math.abs(world[W_EWALLX] - me.x) < BONE_WALL_HALF_WIDTH + 0.25 &&
      Math.abs(world[W_EWALLX] - ex) > BONE_WALL_HALF_WIDTH + world[W_ERAD] + 0.45;
    const ownShotRadiusBonus =
      me.warriorId === 'demzo' ? Math.max(0, demzoEmberRadius(me.siphonStacks) - STANDARD_ATTACK_RADIUS) : 0;
    const pinnedShot = world[W_EPINNED] > 0 && dxEx < TEACHER_AIM_TOLERANCE * 0.5 + world[W_ERAD] + targetHalf + ownShotRadiusBonus;
    const aligned =
      dxEx < TEACHER_AIM_TOLERANCE + targetHalf + ownShotRadiusBonus || (huntWitch && winionInLane) || popWallInLane || pinnedShot;
    const pressureTick = pressurePhase === 0;
    const respectSunCounter =
      (world[W_EWIND] > 0 && (enemyArmedCounterOrbs(enemy) || world[W_EWIND_LEFT] > 0)) ||
      enemySunWindFeedsOrbs(enemy);
    const pressureShot = !respectSunCounter && !distantWallInLane && pressureTick && dxEx < TEACHER_AIM_TOLERANCE + targetHalf + 0.65;
    if (myLoadout.Q === 'sacred_sword') {
      // (not into a blowing Solar Wind that would burn it up)
      const swordWouldBurn = enemy.sunWindTimer > 0 && windBurnsSword(swordThrownFrom(me, me.x), enemy);
      classicQRead =
        !swordWouldBurn &&
        (Math.abs(ex + evx * 0.35 - me.x) < TEACHER_AIM_TOLERANCE * 0.75 ||
          pinnedShot ||
          (world[W_ESTUN] > 0 && dxEx < world[W_ERAD] + GK_SWORD_RADIUS + 0.25) ||
          pressureTick ||
          (herdX !== null && Math.abs(me.x - herdX) < HERD_THROW_REACH));
    } else {
      classicQRead =
        aligned ||
        pressureShot ||
        me.speedOfSoundTimer > 0 ||
        (myLoadout.E === 'ritual' && me.witchRitualActive) ||
        myHud.boarRaging ||
        // Kept from lining up for longer than it takes to come back
        pennedIn(
          [yarnPatch, mudPuddle, ...timedBallLanes(world, me, 0, trade)],
          me.x,
          ex,
          TEACHER_AIM_TOLERANCE + targetHalf,
          myHud.qMaxCooldown,
        );
    }
  }
  put(flag(classicQRead));

  const deflecting = myReflector !== null || hasOwnFlick(state, team);
  const batsBack = myBlocker !== null || deflecting;

  // Full-range [-1, 1] dodge stick (spotRel is court-scaled by XS=4.6, squeezing +-0.25u into +-0.054)
  const needsDodgeSpot =
    primary >= 0 && (lane !== null || Math.abs(world[primary] - me.x) < me.radius + world[primary + 2]);
  const peelStrafe =
    peelingOrb.count > 0 &&
    primary < 0 &&
    !batsBack &&
    !barrage &&
    !(world[W_ERAY] > 0 && world[W_ERAYCLR] <= DODGE_MARGIN * 0.6) &&
    !underHand &&
    !me.demzoGulpingSunray;
  /** Off a chunk's centerline when we are in its lane already, but never through more chunks than standing still costs */
  const chunkSidestep = (): number => {
    const side = hazardStepSide(me.x, world[primary], lo, hi, me.vx, speed);
    const probeX = clamp(me.x + side * 0.9, lo, hi);
    return softWayCost(me.x, probeX, speed, scratchTimed) <= softWayCost(me.x, me.x, speed, scratchTimed) ? side : 0;
  };
  const dodgeWant =
    needsDodgeSpot && spot !== null
      ? primaryIsShrapnel && Math.abs(spot.x - me.x) <= 0.06
        ? chunkSidestep()
        : clamp((spot.x - me.x) * 4, -1, 1)
      : peelStrafe
        ? peelingOrbStrafeDir(
            me.x,
            me.vx,
            speed,
            lo,
            hi,
            [],
            world[W_ESUN_LAUNCH_X] !== NONE_X ? world[W_ESUN_LAUNCH_X] : peelingOrb.predictedArrivalX,
            sunCounterOrbRadius(peelingOrb.origin),
          )
        : 0;
  put(dodgeWant);
  // Active enemy Sunray cross-weave direction (exploiting SUNRAY_STEER_SPEED = 4.5) + situational Bone Wall pop read
  const rayWeaveDir =
    world[W_ERAY] > 0 && enemy.warriorId === 'sun' && !aegisCoversRay && !me.demzoGulpingSunray
      ? Math.sign(
          sunrayWeaveTargetX(
            state,
            me,
            enemy,
            court,
            world[W_ERAYX] !== NONE_X ? world[W_ERAYX] : enemy.sunrayX,
          ) - me.x,
        )
      : 0;
  put(rayWeaveDir);
  put(flag(popWall !== null));
  put(popWall !== null ? rel(popWall.x, me.x) : 0);

  if (reads) {
    // Running toward the lane of a ball on its way: brake now
    let brake = false;
    for (let s = 0; s < THREAT_SLOTS; s++) {
      const base = W_THREATS + s * THREAT_FIELDS;
      if (!counted(world, base, trade) || world[base + 1] >= 1) continue;
      const off = world[base] - me.x;
      if (
        Math.sign(off) === Math.sign(me.vx) &&
        Math.abs(off) < me.radius + world[base + 2] + 0.3 + Math.abs(me.vx) * 0.25
      ) {
        brake = true;
      }
    }
    const slapNear =
      !batsBack &&
      (sweepIn !== Infinity ||
        (slapComing &&
          Math.abs(me.x - world[W_ESLAPLANE]) < TENTACLE_SWEEP_LENGTH + TENTACLE_SWEEP_HALF_WIDTH + me.radius + 0.2));
    const onSword =
      swordLane.length > 0 &&
      plantedSwordExitDir(me.x, [{ x: world[W_ESWORDX], half: world[W_ESWORDHALF] }], court.playerMinX, court.playerMaxX) !== 0;
    const brakeForSword =
      swordLane.length > 0 &&
      approachingPlantedSword(me.x, me.vx, [{ x: world[W_ESWORDX], half: world[W_ESWORDHALF] }]);
    const marching = skeletons.find((r) => !r.hunter);
    const airborneThreat =
      hasBounce &&
      world[W_ESKELLY_BOUNCE_HUNTER] === 0 &&
      world[W_ESKELLY_BOUNCE_TTA] < 0.85 &&
      Math.abs(world[W_ESKELLY_BOUNCE_X] - me.x) < me.radius + 0.85;
    const rayXForUrgent = world[W_ERAYX] !== NONE_X ? world[W_ERAYX] : enemy.sunrayX;
    const sunrayFleeUrgent =
      world[W_ERAY] > 0 &&
      !aegisCoversRay &&
      !demzoCanGulpRay &&
      Math.abs(me.x - rayXForUrgent) < SUNRAY_HALF_WIDTH + me.radius + 1.5;
    reads.urgent =
      (primary >= 0 && primaryTta < 0.45) ||
      brake ||
      brakeForSword ||
      ((barrage || peelingOrb.count > 0) && !batsBack) ||
      (world[W_ERAY] > 0 && world[W_ERAYCLR] <= DODGE_MARGIN * 0.6) ||
      sunrayFleeUrgent ||
      slapNear ||
      underHand ||
      onSword ||
      (inPatch && primary < 0) ||
      (inMud && primary < 0) ||
      (escapeX !== null && ((marching !== undefined && (marching.latched || marching.tta < 0.5)) || airborneThreat));
    reads.handWant = underHand && handX !== null ? (Math.abs(handX - me.x) > 0.08 ? Math.sign(handX - me.x) : 0) : null;
    const punishesSunRead =
      myLoadout.E === 'tentacle_slap' &&
      me.ultCooldown <= 0 &&
      mySlap === null &&
      (myReflector !== null ||
        world[W_ERAYPUSH] > 0 ||
        (Math.abs(rayXForUrgent - world[W_EX]) > SUNRAY_HALF_WIDTH + me.radius + 0.65 &&
          (me.x - rayXForUrgent) * (world[W_EX] - rayXForUrgent) > 0));
    reads.sunrayWeaveWant =
      world[W_ERAY] > 0 &&
      enemy.warriorId === 'sun' &&
      enemy.sunrayTimer > 0 &&
      !aegisCoversRay &&
      !demzoCanGulpRay &&
      !underHand &&
      primary < 0 &&
      !punishesSunRead &&
      !me.demzoGulpingSunray
        ? (() => {
            const weaveX = sunrayWeaveTargetX(state, me, enemy, court, rayXForUrgent);
            const dw = weaveX - me.x;
            return Math.abs(dw) > 0.08 ? Math.sign(dw) : 0;
          })()
        : null;
    const crossesRayRead =
      world[W_ERAY] > 0 &&
      enemy.warriorId === 'sun' &&
      enemy.sunrayTimer > 0 &&
      !aegisCoversRay &&
      !demzoCanGulpRay &&
      !underHand &&
      Math.abs(rayXForUrgent - me.x) < SUNRAY_HALF_WIDTH + me.radius + 0.85 &&
      (sunrayWeaveTargetX(state, me, enemy, court, rayXForUrgent) - me.x) * (rayXForUrgent - me.x) > 0;
    reads.sunrayLeap =
      myHud.ultLeap &&
      me.ultCooldown <= 0 &&
      me.jumpTimer <= 0 &&
      !underHand &&
      !demzoCanGulpRay &&
      !aegisCoversRay &&
      (world[W_EINRAY] > 0 || crossesRayRead);
    reads.swordExit =
      !underHand && world[W_EINRAY] <= 0 && primary < 0 && swordLane.length > 0
        ? plantedSwordExitDir(me.x, [{ x: world[W_ESWORDX], half: world[W_ESWORDHALF] }], court.playerMinX, court.playerMaxX)
        : 0;
  }

  if (i !== OBS_SIZE) throw new Error(`observation size ${i} != OBS_SIZE ${OBS_SIZE}`);
  return out;
}
