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
import { FIGHTER_MOVE_SPEED, FIGHTER_RADIUS, MATCH_DURATION_SEC, PLAYER_MAX_X } from '../constants';
import { aiCourtOf, courtLandmarkX } from '../court';
import { currentMoveSpeed, isSlowed, selfCastSpeedMult } from '../movement';
import { isBoarRageDashing } from '../warriors/boar';
import type { GameState, Projectile, Team, Winion } from '../types';
import { BOAR_RAGE_DURATION_SEC, BOAR_RAGE_SHIELD, IRON_HIDE_ARMOR } from '../warriors/constants/boar_skills';
import {
  DEMZO_DIGEST_SEC,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_SPEED,
  HELLFIRE_TICK_SEC,
  SIPHON_MAX_STACKS,
} from '../warriors/constants/demzo_skills';
import { SOS_CHANNEL_MAX_SEC } from '../warriors/constants/fastboy_skills';
import {
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_RADIUS,
  GODS_HAND_TELEGRAPH_SEC,
} from '../warriors/constants/gods_knight_skills';
import { TENTACLE_WHIP_APEX_SEC } from '../warriors/constants/hentopius_skills';
import { SOLAR_WIND_DURATION_SEC, SUNRAY_CANCEL_DELAY_SEC, SUNRAY_DURATION_SEC } from '../warriors/constants/sun_skills';
import {
  WINION_EYEBALL_COOLDOWN_SEC,
  WITCH_RITUAL_DURATION_SEC,
  witchRitualContains,
} from '../warriors/constants/witch_skills';
import {
  BONE_WALL_DURATION_SEC,
  BONE_WALL_HALF_WIDTH,
  BONE_WALL_MAX_HP,
  REQUIEM_QW_UNLOCK_SEC,
  SKULL_MAX_PER_TEAM,
} from '../warriors/constants/skelly_belly_skills';
import { CAT_YARN_PATCH_DURATION_SEC, CAT_YARN_PATCH_LOB_DURATION_SEC } from '../warriors/constants/cat_skills';
import { findSiphonMeal, findSunrayGulpTarget, siphonRangeFor } from '../warriors/demzo';
import { PLAYABLE_WARRIOR_IDS } from '../warriors/registry';
import { closestPointOnSunray, fighterSunrayBeam } from '../warriors/sunray';
import {
  CRAWL_DROP_SLACK_SEC,
  RAGE_WINDOW_SEC,
  ballArrivalSec,
  ballStopperDownFor,
  ballXAfter,
  barrageRunDir,
  bigHitIn,
  boneWallGuarded,
  coveringBoneWall,
  crawlSpeedMultOf,
  enemySkeletons,
  enemyYarnPatch,
  eyeballBeatSec,
  fighterCastLockRemaining,
  findActiveBlockerEntity,
  findActiveCancelerThreat,
  findActiveExtendingSweepEntity,
  findActiveReflectorEntity,
  fireOnRageLine,
  isBigShot,
  handEscapeSpots,
  // homingRun, (Homing Ball retired (archived in skillBank.ts))
  hunterAtUs,
  huntersOut,
  isPinned,
  isSupersonicBolt,
  laneStaySec,
  leapDurationOf,
  leapThrowWindow,
  loadoutOf,
  mustSaveEscape,
  nextSpitIn,
  pickDodgeSpot,
  predictedParries,
  ownBoneWall,
  projectileHitCost,
  REQUIEM_ARMY_SKULLS,
  requiemArmyAt,
  requiemArmyReady,
  requiemWallFirst,
  requiemWorthKeeping,
  requiemWorthStarting,
  revivableSkulls,
  rootPunishIn,
  SKELETON_HORIZON_SEC,
  skeletonEscapeX,
  skeletonLane,
  skeletonsOnTheirWay,
  soonestSkullExpiry,
  slapLeapNow,
  slapSoakedBy,
  stealthInView,
  timedLane,
  uncrawledSpeed,
  wallCoversRequiem,
  winionGuarded,
  yarnPatchExitX,
  yarnPatchLane,
  type SkeletonRead,
  type StealthSense,
  type TimedLane,
  type YarnPatchRead,
} from './tactics';

/** Balls tracked per frame (the ones arriving first) */
export const THREAT_SLOTS = 5;
/** Winions tracked per side (the ones nearest the AI) */
const WINION_SLOTS = 3;
/** Balls further out than this (seconds) are not tracked yet */
export const THREAT_HORIZON_SEC = 1.5;
/** "No such thing" for an absolute x (outside the court, far from anything) */
const NONE_X = 99;

const XS = PLAYER_MAX_X;
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const flag = (b: boolean) => (b ? 1 : 0);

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
 * An enemy Homing Ball about to surge at us that stopping would not clear, and the way to run
 * from it when running does (tactics.homingRun; 0 = no run clears it). Homing Ball is retired
 * (archived in skillBank.ts): both slots stay in the vector (the trained net's input layout) and always read 0
 */
const W_HOMRISK = 52;
const W_HOMDIR = 53;
const W_THREATS = 54;
/**
 * Per ball: arrival x, time to arrival, half width, wide, damage, homing, raging boulder,
 * unblockable, special, pierce, edible, seconds it stays in its lane, burns (Hellfire), what a
 * hit costs (tactics.projectileHitCost), big shot (tactics.isBigShot)
 */
const THREAT_FIELDS = 15;
const T_BURNS = 12;
const T_COST = 13;
const T_BIG = 14;
/**
 * Per side's Winions: how many, then the nearest ones' x, then seconds until each spits its
 * next Mr. Eyeball (tactics.nextSpitIn), then that side's eyeball beat (tactics.eyeballBeatSec:
 * a fixed rate, twice as fast while the owner stands inside the Cursed Ritual Circle)
 */
const WIN_BLOCK = 2 + WINION_SLOTS * 2;
const WIN_X = 1;
const WIN_SPIT = 1 + WINION_SLOTS;
const WIN_BEAT = 1 + WINION_SLOTS * 2;
const W_MYWIN = W_THREATS + THREAT_SLOTS * THREAT_FIELDS;
const W_ENWIN = W_MYWIN + WIN_BLOCK;
/** Skelly Belly: the opponent's Requiem, and their Bone Wall nearest them (x, hits left) */
const W_EREQ = W_ENWIN + WIN_BLOCK;
const W_EWALLX = W_EREQ + 1;
const W_EWALLHITS = W_EREQ + 2;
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
export const WORLD_SIZE = W_EYARN + 5;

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
  /**
   * The enemy God's Hand tell (arms up, then the fist) has been noticed by this frame: unseen,
   * the fist, its cast and the "pinned" read of a casting God's Knight stay hidden until it lands
   */
  handSeen: boolean;
  /** A Speed of Sound bolt is only seen once it has flown this long (supersonic: the eye picks it up late) */
  boltLateSec: number;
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
  const wallHalf = aiCourtOf(state).halfWidth;
  const classic = state.gameplayMode === 'classic';
  const aimError = perception?.aimError ?? 0;

  out[W_EX] = enemy.x + aimError;
  out[W_EVX] = enemy.vx;
  out[W_EHP] = enemy.hp;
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
  out[W_ERAY] = enemy.sunrayTimer;
  out[W_ERAYX] = enemy.sunrayTimer > 0 ? enemy.sunrayX + aimError : NONE_X;
  out[W_ERAYCLR] =
    enemy.sunrayTimer > 0 ? closestPointOnSunray(fighterSunrayBeam(enemy, me, wallHalf), me.x, me.z).distance - me.radius : 9;
  out[W_ERAYPUSH] = enemy.sunrayPushTimer;
  out[W_EWIND] = flag(enemy.sunWindArmed);
  const enemyBlocker = findActiveBlockerEntity(state, enemyTeam);
  const enemyReflector = findActiveReflectorEntity(state, enemyTeam);
  const enemyCancelerAny = findActiveCancelerThreat(state, enemyTeam, true);
  const enemyCancelerLive = enemyCancelerAny && !enemyCancelerAny.resolved ? enemyCancelerAny : null;
  const enemyHandResolved = Boolean(enemyCancelerAny?.resolved);
  const enemySlap = findActiveExtendingSweepEntity(state, enemyTeam);

  out[W_ESHIELD] = flag(enemyBlocker !== null);
  // The God's Hand tell, when noticed (a fist that has landed is seen by everyone)
  const castSeen = perception === null || perception.handSeen || enemyHandResolved;
  out[W_EGKCAST] = castSeen ? fighterCastLockRemaining(state, enemyTeam) : 0;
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
  out[W_ESLAPRES] = flag(enemySlap ? enemySlap.thrustResolved : true);
  out[W_ESLAPTIP] = slap && enemySlap ? enemySlap.tipX + aimError : NONE_X;
  if (slap) out[W_ESLAPSOAK] = flag(slapSoakedBy(state, team, enemySlap));
  out[W_EGULP] = flag(enemy.demzoGulpingSunray);
  out[W_EGULPT] = enemy.demzoGulpTime;
  out[W_EHELL] = enemy.demzoHellfireCastTimer;
  out[W_EDIGEST] = enemy.demzoDigestTimer;
  out[W_ESTACKS] = enemy.siphonStacks;
  out[W_ERITUAL] = flag(enemy.witchRitualActive);
  out[W_ERITUALLEFT] = enemy.witchRitualTime / WITCH_RITUAL_DURATION_SEC;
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
      if (Math.abs(proj.z - me.z) < 1.4 && Math.abs(proj.x - me.x) < Math.abs(swordX - me.x)) swordX = proj.x;
      continue;
    }
    // (a Skeleton Ball is a plain 5-dmg straight shot like any other; its skeleton is tracked below)
    if (proj.vz === 0) continue;
    if (proj.isStealthEyeball === true && (perception === null || perception.followsEyeball(proj))) {
      scratchFollowed.add(proj);
    }
    if (perception && !stealthInView(proj, scratchFollowed.has(proj), perception.stealth)) continue;
    if (perception && isSupersonicBolt(proj) && proj.age < perception.boltLateSec) continue;
    scratchSeen.push(proj);
  }
  scratchSeen.sort((a, b) => (me.z - a.z) / a.vz - (me.z - b.z) / b.vz);
  const guarded = winionGuarded(state, team, scratchSeen);
  for (const p of boneWallGuarded(state, team, scratchSeen)) guarded.add(p);
  for (const parried of predictedParries(state, team)) scratchSeen.push(parried.proj);
  scratchThreats.length = 0;
  for (const proj of scratchSeen) {
    if (guarded.has(proj)) continue;
    if (perception && proj.halfWidth === undefined && perception.missed(proj, scratchFollowed.has(proj))) continue;
    const tta = ballArrivalSec(proj, me.z) - (proj.halfWidth !== undefined ? proj.radius / Math.abs(proj.vz) : 0);
    const passedBy = proj.halfWidth !== undefined ? -(2 * proj.radius) / Math.abs(proj.vz) : -0.05;
    if (tta <= passedBy || tta >= THREAT_HORIZON_SEC) continue;
    // (Homing Ball, now retired, read where it is: `proj.homingPhase ? proj.x : ballXAfter(proj, tta)`)
    const landX = ballXAfter(proj, tta, 1, wallHalf);
    // (a hidden eyeball's landing spot is a guess from where it was last seen)
    const misread = perception
      ? perception.landError(proj.id) * (proj.isInvisible === true ? perception.stealth.hiddenMisjudge : 1)
      : 0;
    scratchThreats.push({ proj, tta, arrivalX: landX + misread });
  }
  scratchThreats.sort((a, b) => a.tta - b.tta);
  out[W_EBURN] = flag(burn);
  out[W_ESWORDX] = swordX;
  // Homing Ball retired (archived in skillBank.ts): no ball to run from, so both slots read 0 (kept commented, not deleted):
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
  out[W_HOMRISK] = 0;
  out[W_HOMDIR] = 0;

  // Soul Siphon's view (Demzo): what it would eat (a ball or a skeleton) / gulp right now
  let siphonTarget: Projectile | null = null;
  if (me.warriorId === 'demzo') {
    const range = siphonRangeFor(classic);
    const yarnCat = enemy.warriorId === 'cat' ? enemy : undefined;
    const meal = findSiphonMeal(me, state.projectiles, state.skeletons, range, yarnCat);
    siphonTarget = meal ? meal.proj : null;
    out[W_SIPHONX] = meal ? meal.x : NONE_X;
    out[W_GULPRAY] = flag(findSunrayGulpTarget(me, enemy, range) !== null);
  } else {
    out[W_SIPHONX] = NONE_X;
  }

  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const t = scratchThreats[s];
    if (!t) {
      out[base] = NONE_X;
      out[base + 1] = THREAT_HORIZON_SEC;
      continue;
    }
    const p = t.proj;
    out[base] = t.arrivalX;
    out[base + 1] = t.tta;
    out[base + 2] = p.halfWidth !== undefined ? Math.max(p.halfWidth, p.burnShared ? HELLFIRE_END_HALF_WIDTH * (p.sizeMult ?? 1) : 0) : p.radius;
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
  }

  // Winions: ours (cover) and the opponent's (her guard), nearest to us first, with their
  // Mr. Eyeball rhythm (ours always known; theirs only when the beat is read)
  fillWinions(state, team, me.x, out, W_MYWIN, true);
  fillWinions(state, enemyTeam, me.x, out, W_ENWIN, perception === null || perception.beatRead);

  // Skelly Belly: their Requiem, the Bone Wall in front of them, and the skeletons coming at us
  out[W_EREQ] = flag(enemy.skellyRequiem);
  let wallX = NONE_X;
  let wallHp = 0;
  for (const bw of state.boneWalls) {
    if (!bw.active || bw.ownerTeam !== enemyTeam) continue;
    if (wallX === NONE_X || Math.abs(bw.x - enemy.x) < Math.abs(wallX - aimError - enemy.x)) {
      wallX = bw.x + aimError;
      wallHp = bw.hp;
    }
  }
  out[W_EWALLX] = wallX;
  out[W_EWALLHITS] = wallHp;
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
  return out;
}

/**
 * The world frame's enemy Yarn Patch as the teacher reads it, or null: none, or one it ignores
 * (a Boar on his Rage dashes shrugs off its slow; a Witch holding her Ritual Circle stays in it)
 */
function worldYarnPatch(state: Readonly<GameState>, team: Team, world: Float32Array): YarnPatchRead | null {
  const me = state.fighters[team];
  if (world[W_EYARN] <= 0 || isBoarRageDashing(me)) return null;
  if (me.warriorId === 'witch' && me.witchRitualActive) return null;
  return { a: world[W_EYARN + 1], b: world[W_EYARN + 2], from: world[W_EYARN + 3], to: world[W_EYARN + 4] };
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
  const witch = state.fighters[owner];
  const beat = eyeballBeatSec(witch);
  scratchWinions.length = 0;
  for (const w of state.winions) if (w.active && w.ownerTeam === owner) scratchWinions.push(w);
  scratchWinions.sort((a, b) => Math.abs(a.x - nearX) - Math.abs(b.x - nearX));
  out[base] = scratchWinions.length;
  for (let i = 0; i < WINION_SLOTS; i++) {
    const w = i < scratchWinions.length ? scratchWinions[i] : null;
    out[base + WIN_X + i] = w ? w.x : NONE_X;
    // Unread (or no Winion): a full beat away, nothing to expect yet
    out[base + WIN_SPIT + i] = w && readBeat ? nextSpitIn(w, witch) : beat;
  }
  out[base + WIN_BEAT] = beat;
}

// =====================================================================================
// Observation (self now + a world frame)
// =====================================================================================

const SELF_SIZE = 58;
const CLOCK_SIZE = 7;
const HEADER_SIZE = 1 + PLAYABLE_WARRIOR_IDS.length;
const ENEMY_SIZE = 69;
const THREAT_OBS_FIELDS = 16;
const SIPHON_SIZE = 2;
/**
 * Dodge reading, the same for every warrior. Its geometry is the scripted AI's (the teacher's)
 * at its best: a ball counts as "the one to dodge" when it lands within DODGE_CORRIDOR of our
 * body, and a ball's lane is its width plus our body plus LANE_PAD.
 */
const DODGE_CORRIDOR = 0.45 + 0.8;
const LANE_PAD = 0.12 + 0.8 * 0.25;
const DODGE_SIZE = 30;
const WINION_OBS_SIZE = 3 + WINION_SLOTS * 3 + 3 + WINION_SLOTS * 4;
/**
 * Skelly Belly: own Requiem (the teacher's army call) / skulls / skeletons / wall, their Requiem /
 * wall, skeletons coming at us (hunters marked), the escape read and whether a hunter is on us
 */
const SKELLY_OBS_SIZE = 18 + 5 + SKEL_SLOTS * 6 + 4;
/** An enemy Yarn Patch on our line: there, its edges, lob and time left, standing in it, the way out */
const YARN_OBS_SIZE = 7;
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
  YARN_OBS_SIZE;

/** Scratch lanes for the dodge reading: [from, to] */
const scratchLanes: Array<[number, number]> = [];
/** Scratch timed lanes and lane edges for the teacher's dodge spot */
const scratchTimed: TimedLane[] = [];
const scratchEdges: number[] = [];

/**
 * A tracked ball the dodge reading counts: not an empty slot, and not a small ball a Boar
 * trading on his Iron Hide lets the armor soak (`trade`: armor left after Ink, or < 0: no trade)
 */
function counted(world: Float32Array, base: number, trade: number): boolean {
  return world[base] !== NONE_X && !(trade >= 0 && world[base + T_BIG] === 0 && world[base + 4] <= trade);
}

/**
 * Lanes (x intervals) the world frame's balls landing within `horizon` seconds will sweep,
 * merged where they overlap, into scratchLanes; returns how many
 */
function mergedLanes(world: Float32Array, bodyRadius: number, horizon: number, trade: number): number {
  scratchLanes.length = 0;
  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const arrivalX = world[base];
    if (!counted(world, base, trade) || world[base + 1] > horizon) continue;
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
}

export function buildObservation(
  state: Readonly<GameState>,
  team: Team,
  world: Float32Array,
  out: Float32Array = new Float32Array(OBS_SIZE),
  reads?: ObservationReads,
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
  const enemyId = state.fighters[team === 0 ? 1 : 0].warriorId;
  for (const id of PLAYABLE_WARRIOR_IDS) put(flag(id === enemyId));

  // Self (58)
  const myHooks = state.fighterHooks?.[team];
  const myBlocker = findActiveBlockerEntity(state, team);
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
  put(Math.min(1, me.ultCooldown / 10));
  put(Math.min(1, me.ultCooldown));
  put(flag(me.ultCooldown <= 0));
  put(Math.min(1, me.wCooldown / 6));
  put(Math.min(1, me.wCooldown));
  put(flag(me.wCooldown <= 0));
  put(Math.min(1, qTimer / 4));
  put(Math.min(1, qTimer));
  put(flag(qTimer <= 0));
  put(Math.min(1, me.throwLockout / 0.3));
  put(Math.min(1, me.jumpTimer / 0.6));
  put(flag(me.ultWasDown));
  put(flag(me.wWasDown));
  put(flag(isSlowed(me, myHooks)));
  put(Math.min(1, elapsed / 1.5));
  put(state.timeRemaining / MATCH_DURATION_SEC);
  put(flag(state.timeRemaining < 12));
  // Kit state (each warrior's network only ever sees its own kit's slots move)
  put(me.sunrayTimer / SUNRAY_DURATION_SEC);
  put(flag(me.sunrayTimer > 0 && world[W_EGULP] <= 0 && SUNRAY_DURATION_SEC - me.sunrayTimer >= SUNRAY_CANCEL_DELAY_SEC - 1e-6));
  put(flag(me.sunWindArmed));
  put(me.sunWindTimer / SOLAR_WIND_DURATION_SEC);
  put(flag(me.sosChanneling));
  put(me.sosCharge / SOS_CHANNEL_MAX_SEC);
  put(Math.min(1, me.speedOfSoundTimer / 3));
  put(Math.min(1, me.sosCrampTimer / 3));
  put(flag(me.hideState === 'up'));
  put(flag(me.hideState === 'broken'));
  put(me.hideArmor / IRON_HIDE_ARMOR);
  put(flag(myHud.boarRaging));
  put(me.boarRageTimer / BOAR_RAGE_DURATION_SEC);
  put(me.boarRageShield / BOAR_RAGE_SHIELD);
  put(flag(me.boarDashingMid || me.boarDashingHome));
  put(Math.min(1, me.boarSwellTimer / 3));
  put(flag(myBlocker !== null));
  put(Math.min(1, (myBlocker ? myBlocker.parryTimer : 0) / 2));
  put(Math.min(1, fighterCastLockRemaining(state, team) / 1.5));
  let mySwordX = NONE_X;
  if (loadoutOf(me).Q === 'sacred_sword') {
    for (const p of state.projectiles) if (p.ownerTeam === team && p.isSword && Math.abs(p.x) >= courtLandmarkX(1.8, court)) mySwordX = p.x;
  }
  put(flag(mySwordX !== NONE_X));
  put(mySwordX === NONE_X ? 0 : mySwordX / XS);
  put(flag(myReflector !== null));
  put(flag(mySlap !== null));
  put(flag(mySlap ? mySlap.thrustResolved : true));
  put(flag(mySlap ? mySlap.blockedAt >= 0 : false));
  put(Math.min(1, me.demzoDigestTimer / DEMZO_DIGEST_SEC));
  put(flag(me.demzoHellfireCastTimer > 0));
  put(me.siphonStacks / SIPHON_MAX_STACKS);
  put(flag(me.witchRitualActive));
  put(flag(
    me.witchRitualActive &&
      witchRitualContains(me.x, me.z, me.witchRitualX, me.witchRitualZ),
  ));
  put(flag(me.burstShotsRemaining > 0));
  put(me.inkStacks / 10);
  put(myHud.winionCount / 4);

  // Clock: the scripted teacher's strafing rhythm runs on these, so the network can follow it
  const t = state.tick;
  put(Math.sin(t * 0.011 + team * 2.3));
  put(Math.sin(t * 0.041 + team * 1.9));
  put(Math.cos(t * 0.019));
  put(Math.sin(t * 0.085 + team));
  put(Math.sin(t * 0.05));
  put((t % 40) / 40);
  // The scripted AI's pressure throw (Classic: a ball every 40 ticks even when not lined up)
  put(flag(t % 40 === 0));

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
  put(Math.min(1, world[W_EULTCD] / 10));
  put(Math.min(1, world[W_EULTCD] / 1.5));
  put(flag(world[W_EULTCD] <= 0));
  put(Math.min(1, world[W_EWCD] / 6));
  put(Math.min(1, world[W_EQCD] / 3));
  put(world[W_ERAGE]);
  put(world[W_EDASHMID]);
  put(world[W_EDASHHOME]);
  put(world[W_ERAGET] / BOAR_RAGE_DURATION_SEC);
  put(world[W_ERAGESH] / BOAR_RAGE_SHIELD);
  put(flag(world[W_ERAY] > 0));
  put(world[W_ERAY] / SUNRAY_DURATION_SEC);
  put(rel(world[W_ERAYX], me.x));
  put(clamp(world[W_ERAYCLR], -1, 3) / 3);
  put(flag(world[W_ERAYPUSH] > 0));
  put(world[W_EWIND]);
  put(world[W_ESHIELD]);
  put(flag(world[W_EGKCAST] > 0));
  put(world[W_EHAND]);
  put(rel(world[W_EHANDX], me.x));
  put(world[W_EHANDAGE] / GODS_HAND_TELEGRAPH_SEC);
  put(world[W_EHANDEDGE]);
  put(world[W_EFLICK]);
  put(world[W_ESLAP]);
  put(rel(world[W_ESLAPLANE], me.x));
  put(Math.min(2, world[W_ESLAPEL] / TENTACLE_WHIP_APEX_SEC));
  put(world[W_ESLAPRES]);
  put(rel(world[W_ESLAPTIP], me.x));
  put(world[W_ESLAPSOAK]);
  put(world[W_EGULP]);
  put(Math.min(1, world[W_EGULPT] / 2));
  put(flag(world[W_EHELL] > 0));
  put(flag(world[W_EDIGEST] > 0));
  put(world[W_ESTACKS] / SIPHON_MAX_STACKS);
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
  // window is open), how soon their root punish can come (would a Sunray still be rooted
  // then), and a Hellfire on the line a Rage would hold
  const stopDown = world[W_ESTOP];
  put(Math.min(1, stopDown / 4));
  put(flag(stopDown >= RAGE_WINDOW_SEC));
  put(flag(world[W_EPINNED] > 0 || stopDown >= RAGE_WINDOW_SEC));
  put(Math.min(1, world[W_EPUNISH] / 3));
  put(flag(world[W_EPUNISH] < SUNRAY_DURATION_SEC));
  put(world[W_FIRERAGE]);
  // Where they are heading (the scripted aim leads them by these times)
  put(rel(ex + evx * 0.35, me.x));
  put(rel(ex + evx * GODS_HAND_TELEGRAPH_SEC * 0.7, me.x));
  // Our Sunray against them (how far off target it is)
  put(me.sunrayTimer > 0 ? rel(me.sunrayX, ex) : 0);
  // Aim, at aiming resolution (every warrior): them now, them a moment ahead, where a slow
  // telegraphed hit should land, and our beam against where they are heading
  put(fine(ex - me.x));
  put(fine(ex + evx * 0.15 - me.x));
  put(fine(ex + evx * GODS_HAND_TELEGRAPH_SEC * 0.7 - me.x));
  put(me.sunrayTimer > 0 ? fine(me.sunrayX - (ex + evx * 0.15)) : 0);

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
  }

  // Dodge reading (see DODGE_CORRIDOR), from the (possibly late, misread) world frame: the
  // first ball landing near us, the lanes the balls landing around then will sweep, and the
  // nearest free spot on each side of us: reachable in time, and with room left behind it
  const speed = Math.max(0.5, currentMoveSpeed(me));
  const lo = court.playerMinX + 0.25;
  const hi = court.playerMaxX - 0.25;
  // A Boar on his Iron Hide while they are pinned trades small balls (the armor soaks them)
  const armorTrade =
    me.warriorId === 'boar' && me.hideState === 'up' && me.hideArmor > 0 && world[W_EPINNED] > 0 && !myHud.boarRaging;
  const trade = armorTrade ? me.hideArmor - me.inkStacks : -1;
  let primary = -1;
  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    if (!counted(world, base, trade)) continue;
    const off = Math.abs(world[base] - me.x);
    // A Hellfire column we already stand clear of is a wall to keep out of, not the ball to dodge
    if (world[base + T_BURNS] > 0 && off >= world[base + 2] + me.radius + 0.05) continue;
    const corridor = me.radius + DODGE_CORRIDOR + (world[base + 3] > 0 ? world[base + 2] : 0);
    if (off < corridor && (primary < 0 || world[base + 1] < world[primary + 1])) primary = base;
  }
  const primaryTta = primary >= 0 ? world[primary + 1] : THREAT_HORIZON_SEC;
  put(flag(primary >= 0));
  put(primary >= 0 ? rel(world[primary], me.x) : 1.5);
  put(primaryTta / THREAT_HORIZON_SEC);
  put(primary >= 0 ? clamp(Math.abs(world[primary] - me.x) - me.radius - world[primary + 2], -1, 2) / 2 : 1);
  // (from now: a passing column's arrival is already in the past)
  const horizon = Math.max(0, primaryTta) + 0.7;
  const soon = mergedLanes(world, me.radius, horizon, trade);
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
  scratchTimed.length = 0;
  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    const burns = world[base + T_BURNS] > 0;
    if (!counted(world, base, trade) || (world[base + 1] > horizon && !burns)) continue;
    const half = me.radius + world[base + 2] + LANE_PAD;
    // A column's box burns from when its front edge reaches our front (our body has depth too)
    const zPad = burns ? me.radius / HELLFIRE_SPEED : 0;
    scratchTimed.push(
      timedLane(
        world[base] - half,
        world[base] + half,
        world[base + 1] - zPad,
        world[base + 11] + 2 * zPad,
        (burns ? world[base + 4] : world[base + T_COST]) + me.inkStacks,
        burns ? HELLFIRE_TICK_SEC : 0,
      ),
    );
  }
  scratchEdges.length = 0;
  for (let k = 0; k < soon; k++) scratchEdges.push(scratchLanes[k][0] - 0.02, scratchLanes[k][1] + 0.02);
  // Skeleton reach (soft: it never makes a ball dodge unsafe): kept out of where we can, as the teacher does
  const skeletons = myHud.boarRaging ? [] : worldSkeletons(world);
  const ballTimed = scratchTimed.length;
  for (const r of skeletons) {
    if (r.hunter) continue;
    const lane = skeletonLane(r, true);
    scratchTimed.push(lane);
    scratchEdges.push(lane.a - 0.02, lane.b + 0.02);
  }
  // ...and out of an enemy Yarn Patch (soft too: it costs per burn tick inside)
  const yarnPatch = worldYarnPatch(state, team, world);
  if (yarnPatch !== null) {
    const lane = yarnPatchLane(yarnPatch);
    scratchTimed.push(lane);
    scratchEdges.push(lane.a - 0.02, lane.b + 0.02);
  }
  const spot = primary >= 0 ? pickDodgeSpot(me.x, speed, scratchTimed, scratchEdges, lo, hi) : null;
  scratchTimed.length = ballTimed;
  put(spot ? rel(spot.x, me.x) : 0);
  put(flag(spot !== null && spot.safe));
  put(spot ? Math.min(2, spot.cost / 30) : 0);
  // Crawls (Speed of Sound charge, Requiem): drop it now when only full speed makes a safe spot
  // in time; don't start one standing in a lane the crawl could not leave in time
  let dropCrawl = false;
  let crawlTrap = false;
  if (primary >= 0 && lane !== null) {
    if (selfCastSpeedMult(me) < 1 && (spot === null || !spot.safe)) {
      const full = Math.max(0.5, uncrawledSpeed(me));
      const run = pickDodgeSpot(me.x, full, scratchTimed, scratchEdges, lo, hi);
      dropCrawl = run !== null && run.safe && primaryTta <= Math.abs(run.x - me.x) / full + CRAWL_DROP_SLACK_SEC;
    }
    const ownCrawl = crawlSpeedMultOf(me.warriorId);
    if (ownCrawl < 1 && selfCastSpeedMult(me) >= 1) {
      const crawl = pickDodgeSpot(me.x, Math.max(0.5, speed * ownCrawl), scratchTimed, scratchEdges, lo, hi);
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
  // An enemy Homing Ball about to surge at us: keep running, this way (tactics.homingRun). Always 0
  // now that it is retired (archived in skillBank.ts), kept so the net's input layout does not shift
  put(world[W_HOMRISK]);
  put(world[W_HOMDIR]);
  // The God's Hand fist coming down on us: step out this way, the nearer side or up to a wall
  // that clears it (tactics.handEscapeSpots)
  const handSpots =
    world[W_EHAND] > 0
      ? handEscapeSpots(me.x, world[W_EHANDX], world[W_EHANDEDGE], me.radius, court.playerMinX, court.playerMaxX)
      : [];
  put(flag(handSpots.length > 0));
  put(handSpots.length > 0 ? Math.sign(handSpots[0] - me.x) : 0);
  // The teacher's leap reads (tactics.ts), the same for every warrior: our leap used now would
  // still be coming back when their big hit can come; a leap now clears the Tentacle Slap
  // coming at us; the next throw would leave mid-leap (aimed-leap kits) without landing into a ball.
  const leapSec = leapDurationOf(me.warriorId);
  put(flag(mustSaveEscape(world[W_EBIG], leapSec + me.ultMaxCooldown)));
  const slapComing = world[W_ESLAP] > 0 && world[W_ESLAPSOAK] === 0 && world[W_ESLAPRES] === 0;
  put(flag(slapComing && slapLeapNow(Math.abs(me.x - world[W_ESLAPLANE]), TENTACLE_WHIP_APEX_SEC - world[W_ESLAPEL], me.radius)));
  const handIn = GODS_HAND_TELEGRAPH_SEC - world[W_EHANDAGE];
  const handReach =
    (world[W_EHANDEDGE] === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH) + me.radius + 0.4;
  put(
    flag(
      world[W_EHAND] > 0 &&
        handIn > 0 &&
        handIn < 0.25 &&
        Math.abs(me.x - world[W_EHANDX]) < handReach,
    ),
  );
  put(flag(leapThrowWindow(classic, me, leapSec, primary >= 0 ? primaryTta : null)));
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
  const myWallHp = myWall ? myWall.hp : 0;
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
  const armyReady = skelly && requiemArmyReady(skulls, hunters, state.timeRemaining, army, expiry, revivable);
  const wallFirst =
    skelly &&
    !me.skellyRequiem &&
    requiemWallFirst(skulls, hunters, state.timeRemaining, myWall, me.wCooldown, army, expiry, me.x, revivable);
  const startWorth =
    skelly &&
    !me.skellyRequiem &&
    requiemWorthStarting(skulls, hunters, state.timeRemaining, myWall, army, expiry, me.x, revivable);
  const keep = me.skellyRequiem && requiemWorthKeeping(skulls, myWall !== null);
  if (reads) reads.requiemDrop = dropCrawl || handSpots.length > 0;
  // The teacher's E press (ai.ts): off once nothing is left for it (no skull, no wall of his: his
  // skeletons alone never keep it on), or early to run out of a hit or a fist; on once it pays (his
  // wall up, or the army), ready, and not into a raging Boar, a ball about to land, a crawl it could
  // not leave in time or a fist coming down
  const toggleNow = me.skellyRequiem
    ? !keep || dropCrawl || handSpots.length > 0
    : startWorth &&
      !wallFirst &&
      me.ultCooldown <= 0 &&
      me.jumpTimer <= 0 &&
      world[W_ERAGE] === 0 &&
      !crawlTrap &&
      !(primary >= 0 && primaryTta < 0.32) &&
      handSpots.length === 0;
  put(flag(me.skellyRequiem));
  put(flag(me.skellyRequiem ? keep : startWorth));
  put(flag(toggleNow));
  put(flag(armyReady));
  put(flag(wallFirst));
  put(flag(skelly && wallCoversRequiem(myWall)));
  put(me.skellyHandsLockTimer / REQUIEM_QW_UNLOCK_SEC);
  put(skulls / SKULL_MAX_PER_TEAM);
  put(Math.min(2, myHud.skeletonCount / 4));
  put(flag(latchedOn));
  put(flag(hunters));
  put(flag(cover !== null && cover.hp > 0 && cover.maxDuration - cover.age > 1));
  put(rel(myWallX, me.x));
  put(myWallHp / BONE_WALL_MAX_HP);
  put(myWallLife / BONE_WALL_DURATION_SEC);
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
  put(world[W_EWALLHITS] / BONE_WALL_MAX_HP);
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
  const ballLanes: TimedLane[] = [];
  for (let s = 0; s < THREAT_SLOTS; s++) {
    const base = W_THREATS + s * THREAT_FIELDS;
    if (!counted(world, base, trade) || world[base + 1] >= 1.2) continue;
    const half = me.radius + world[base + 2] + LANE_PAD;
    ballLanes.push(timedLane(world[base] - half, world[base] + half, world[base + 1], world[base + 11], world[base + T_COST] + me.inkStacks));
  }
  const escapeX = skeletons.length > 0 ? skeletonEscapeX(skeletons, me.x, me.vx, speed, ballLanes, lo, hi) : null;
  put(flag(escapeX !== null));
  put(escapeX !== null ? rel(escapeX, me.x) : 0);
  put(escapeX !== null ? Math.sign(escapeX - me.x) : 0);
  // A hunter on us, or about to be: only a ball stopper (Flick, Aegis, Soul Siphon) or a ball gets rid of it
  put(flag(hunterAtUs(skeletons)));

  // An enemy Yarn Patch on our line (7): the teacher keeps out of it and never walks across it
  // (the way out: its nearer edge that stays on the court)
  put(flag(yarnPatch !== null));
  put(yarnPatch ? rel(yarnPatch.a, me.x) : 0);
  put(yarnPatch ? rel(yarnPatch.b, me.x) : 0);
  put(yarnPatch ? Math.min(1, yarnPatch.from / CAT_YARN_PATCH_LOB_DURATION_SEC) : 0);
  put(yarnPatch ? Math.min(1, yarnPatch.to / CAT_YARN_PATCH_DURATION_SEC) : 0);
  const inPatch = yarnPatch !== null && me.x > yarnPatch.a && me.x < yarnPatch.b;
  put(flag(inPatch));
  put(
    inPatch && yarnPatch
      ? Math.sign(yarnPatchExitX(yarnPatch, me.x, me.x, court.playerMinX + 0.35, court.playerMaxX - 0.35) - me.x)
      : 0,
  );

  if (i !== OBS_SIZE) throw new Error(`observation size ${i} != OBS_SIZE ${OBS_SIZE}`);
  return out;
}
