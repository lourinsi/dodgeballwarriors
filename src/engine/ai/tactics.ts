/**
 * Tactical reads shared by the scripted AI (the teacher, src/engine/ai.ts) and the trained
 * network's observation (observation.ts), so both see the game the same way: which shots are
 * the big ones, how soon the opponent's big hit can come, whether the opponent is pinned,
 * and where to dodge to.
 */
import { ARENA_HALF_WIDTH, PLAYER_MAX_X, SELF_CAST_SPEED_MULT, STANDARD_ATTACK_SPEED, ULT_WINION_ABSORB } from '../constants';
import { currentMoveSpeed, selfCastSpeedMult } from '../movement';
import type { FighterState, GameState, Projectile, Team, Winion } from '../types';
import { BOAR_RAGE_HOLD_GAP_Z, BOAR_RAGE_MID_Z, BOAR_RAGE_SIZE_MULT } from '../warriors/constants/boar_skills';
import { DOUBLE_PAW_DELAY_SEC } from '../warriors/constants/cat_skills';
import {
  HOMING_MAX_STEER_SPEED,
  HOMING_SLOW_SPEED,
  HOMING_SPEED,
  HOMING_STEER_ACCEL,
  HOMING_WINDOW_SEC,
  SOS_Q_SPEED,
} from '../warriors/constants/fastboy_skills';
import {
  GK_DEFLECT_SPEED_MULT,
  GK_PARRY_BASE_DEG,
  GK_PARRY_EDGE_DEG,
  GK_PARRY_OFFSET_DEG,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_RADIUS,
} from '../warriors/constants/gods_knight_skills';
import {
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_LENGTH,
} from '../warriors/constants/hentopius_skills';
import {
  WINION_EYEBALL_COOLDOWN_SEC,
  WITCH_RITUAL_CD_MULT,
  WITCH_RITUAL_SPEED_MULT,
} from '../warriors/constants/witch_skills';
import { getWarriorDefinition } from '../warriors/registry';
import { STANDARD_LEAP_DURATION_SEC } from '../warriors/standardKit';

/**
 * A big shot: ultimate-class (Hellfire, a raging boulder), or one that stuns (the Homing
 * Ball). A leap is saved for these (the teacher's saveLeap).
 */
export function isBigShot(p: Readonly<Projectile>): boolean {
  return (
    p.isUltimate === true ||
    p.isSpecial === true ||
    p.rageMud === true ||
    p.homingPhase !== undefined ||
    (p.stunOnHit ?? 0) > 0
  );
}

/** A Speed of Sound bolt: a Dash Ball thrown supersonic (twice a plain ball's speed) */
export function isSupersonicBolt(p: Readonly<Projectile>): boolean {
  return p.visualType === 'fastboy_bolt' && Math.hypot(p.vx, p.vz) > (STANDARD_ATTACK_SPEED + SOS_Q_SPEED) / 2;
}

/**
 * Seconds until `foe`'s big hit can come at us (0 = it is on its way or under way): its E
 * (Sunray, Speed of Sound, God's Hand, Tentacle Slap, Rage) or the Homing Ball. A Cat Leap or
 * the Witch's Ritual hits nobody, and Hellfire's slow, deep columns are walked around (they
 * outlast any escape), so none of those count.
 */
export function bigHitIn(state: Readonly<GameState>, foe: Readonly<FighterState>): number {
  if (state.projectiles.some((p) => p.ownerTeam === foe.team && isBigShot(p) && p.isSpecial !== true)) return 0;
  switch (foe.warriorId) {
    case 'sun':
      return foe.sunrayTimer > 0 ? 0 : foe.ultCooldown;
    case 'fastboy':
      return foe.sosChanneling || foe.speedOfSoundTimer > 0 ? 0 : Math.min(foe.ultCooldown, foe.wCooldown);
    case 'gods_knight':
      return foe.gkCastTimer > 0 || (foe.gkHandActive && !foe.gkHandResolved) ? 0 : foe.ultCooldown;
    case 'hentopius':
      return foe.tentacleWhipTimer > 0 ? 0 : foe.ultCooldown;
    case 'boar':
      return foe.boarRageTimer > 0 || foe.boarDashingMid || foe.boarDashingHome ? 0 : foe.ultCooldown;
    default:
      return Infinity;
  }
}

/**
 * `foe` can barely step aside right now - rooted in a beam or cast, gulping, or crawling at
 * under half speed (a channel's crawl, a slow, a cramp) - so shots lined up on them land. A
 * raging Boar is his own case (the AI melts or avoids him).
 */
export function isPinned(state: Readonly<GameState>, foe: Readonly<FighterState>): boolean {
  if (state.fightersHud[foe.team].boarRaging) return false;
  return (
    foe.sunrayTimer > 0 ||
    foe.gkCastTimer > 0 ||
    foe.demzoGulpingSunray ||
    currentMoveSpeed(foe) < getWarriorDefinition(foe.warriorId).baseMoveSpeed * 0.45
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
}

/** Seconds a ball stays in its lane once it arrives: a deep column (Hellfire) takes a while to pass */
export function laneStaySec(p: Readonly<Projectile>): number {
  return p.halfWidth !== undefined ? (2 * p.radius) / Math.max(0.1, Math.abs(p.vz)) : 0.1;
}

/** A ball's timed lane, from its lane interval, its arrival time and what a touch costs */
export function timedLane(
  a: number,
  b: number,
  timeToArrival: number,
  staySec: number,
  cost = 15,
  tick = 0,
): TimedLane {
  return { a, b, from: Math.max(0, timeToArrival - 0.06), to: timeToArrival + staySec, cost, tick };
}

/** On top of its damage, what a hit that slows (Homing Ball) or inks (a permanent stack) is worth avoiding */
const SLOW_HIT_COST = 15;
const INK_HIT_COST = 6;

/**
 * What getting hit by a ball costs, for choosing which hit to take when not every one can be
 * dodged: its damage, plus a slow's or an Ink stack's lasting harm. A Hellfire column's is
 * per burn tick (see TimedLane).
 */
export function ballHitCost(damage: number, slows: boolean, inks: boolean): number {
  return damage + (slows ? SLOW_HIT_COST : 0) + (inks ? INK_HIT_COST : 0);
}

/** ballHitCost of a live projectile */
export function projectileHitCost(p: Readonly<Projectile>): number {
  return ballHitCost(p.damage, (p.stunOnHit ?? 0) > 0, p.isInk === true);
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
/**
 * Scoring an unsafe spot (every way costs a hit): per HP it costs, and per unit of running /
 * of room after (both count far less than with safe spots: which hit to take is what matters,
 * so a 3-unit run through one 5 HP burn tick beats standing still under a 15 HP Ember)
 */
const COST_WEIGHT = 0.5;
const UNSAFE_DIST_WEIGHT = 0.6;
const UNSAFE_ROOM_WEIGHT = 0.5;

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
  const wayCost = (x: number): number => {
    let cost = 0;
    for (const lane of lanes) {
      const inside = secondsInLane(fromX, x, speed, lane);
      if (inside <= 1e-6) continue;
      // A burn ticks on the first touch, then every `tick` seconds inside
      cost += lane.tick > 0 ? lane.cost * burnFear * (1 + Math.floor(inside / lane.tick)) : lane.cost;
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
    const score = safe
      ? 10 - dist * 2.2 + roomAfter * 1.4
      : -cost * COST_WEIGHT - dist * UNSAFE_DIST_WEIGHT + roomAfter * UNSAFE_ROOM_WEIGHT;
    if (score > bestScore) {
      bestScore = score;
      best = { x, safe, cost };
    }
  };
  for (const x of edges) consider(x);
  for (let x = lo; x <= hi + 1e-6; x += 0.25) consider(x);
  return best;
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

/** A leap now is in the air as the God's Hand fist (slam: edge 0, or an edge punch) lands on us */
export function fistLeapNow(fromFist: number, fistInSec: number, edge: number, bodyRadius: number): boolean {
  const reach = (edge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH) + bodyRadius + 0.4;
  return fistInSec > 0 && fistInSec < 0.25 && fromFist < reach;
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
): number[] {
  const reach = (edge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH) + bodyRadius;
  if (Math.abs(meX - handX) >= reach + HAND_ESCAPE_PAD) return [];
  const spots: number[] = [];
  for (const side of [-1, 1]) {
    const spot = Math.max(lo, Math.min(hi, handX + side * (reach + HAND_ESCAPE_PAD + 0.05)));
    if (Math.abs(spot - handX) >= reach + 0.05) spots.push(spot);
  }
  return spots.sort((a, b) => Math.abs(a - meX) - Math.abs(b - meX));
}

/** The teacher's steering eases this share of the way to the wanted speed each tick in an emergency */
export const URGENT_STEER_EASE = 0.55;

/** A Homing Ball still drifting this close (in seconds) to the midline, or already surging, is run from */
export const HOMING_RUN_LEAD_SEC = 0.25;

/**
 * Seconds until an enemy ball reaches the line at `lineZ`. A Homing Ball drifting toward the
 * midline counts its surge too (it crosses the rest at HOMING_SPEED), not its slow drift.
 */
export function ballArrivalSec(p: Readonly<Projectile>, lineZ: number): number {
  if (p.homingPhase === 'pre_midline' && p.vz !== 0) {
    const toMidline = Math.max(0, -p.z * Math.sign(p.vz)) / Math.abs(p.vz);
    return toMidline + Math.abs(lineZ) / HOMING_SPEED;
  }
  return (lineZ - p.z) / p.vz;
}

/**
 * How far an enemy Homing Ball will pass from us (between the edges: 0 or less is a hit) if from
 * now on we run along our line at `lineZ` in `dir` (-1 left, 0 stop, 1 right) at `speed`, turning
 * as the teacher steers (URGENT_STEER_EASE a tick) and stopping at `lo` / `hi`. It flies the ball
 * the way the engine does (simulation.steerHoming): straight to the midline, then the surge that
 * bends after where we are for HOMING_WINDOW_SEC, then the slow straight drift.
 */
export function homingMissBy(
  p: Readonly<Projectile>,
  me: Readonly<FighterState>,
  lineZ: number,
  speed: number,
  dir: number,
  lo: number,
  hi: number,
): number {
  const dt = 1 / 60;
  const zDir = p.vz < 0 ? -1 : 1;
  const hitR = p.radius + me.radius;
  let { x, z, vx, vz } = p;
  let phase = p.homingPhase;
  let timer = p.homingTimer ?? 0;
  let meX = me.x;
  let meVx = me.vx;
  let closest = Infinity;
  for (let i = 0; i < 150; i++) {
    meVx += (dir * speed - meVx) * URGENT_STEER_EASE;
    meX = Math.max(lo, Math.min(hi, meX + meVx * dt));
    if (phase === 'pre_midline' && z * zDir >= 0) {
      phase = 'homing';
      timer = HOMING_WINDOW_SEC;
      vz = zDir * HOMING_SPEED;
    }
    if (phase === 'homing') {
      const ahead = (lineZ - z) * zDir;
      if (ahead > 0) {
        const reachIn = Math.max(0.08, ahead / Math.abs(vz));
        const want = Math.max(-HOMING_MAX_STEER_SPEED, Math.min(HOMING_MAX_STEER_SPEED, (meX - x) / reachIn));
        vx += Math.max(-HOMING_STEER_ACCEL * dt, Math.min(HOMING_STEER_ACCEL * dt, want - vx));
      }
      timer -= dt;
      if (timer <= 0) {
        phase = 'post_homing';
        vx = 0;
        vz = zDir * HOMING_SLOW_SPEED;
      }
    }
    x += vx * dt;
    z += vz * dt;
    closest = Math.min(closest, Math.hypot(x - meX, z - lineZ) - hitR);
    if ((z - lineZ) * zDir > hitR) break;
  }
  return closest;
}

/** Running from a Homing Ball: which way, and how far it then passes us (0 or less: it still hits) */
export interface HomingRun {
  dir: number;
  missBy: number;
}

/**
 * The enemy Homing Ball about to surge (or surging) at us that would hit us if we stopped:
 * the way to run from it, the side that leaves it furthest off (the way we already run when
 * that is about as good: no dithering). A step aside is not enough, as it bends after us: only
 * a run that keeps going clears it. null: none coming, or stopping clears it already. (A raging
 * Boar on the midline gets the ball sideways along his line instead: not covered.)
 */
export function homingRun(
  state: Readonly<GameState>,
  me: Readonly<FighterState>,
  speed: number,
  lo: number,
  hi: number,
  seen: (p: Readonly<Projectile>) => boolean = () => true,
): HomingRun | null {
  if (state.fightersHud[me.team].boarRaging) return null;
  let ball: Readonly<Projectile> | null = null;
  let soonest = Infinity;
  for (const p of state.projectiles) {
    if (p.ownerTeam === me.team || p.vz === 0 || (p.homingPhase !== 'pre_midline' && p.homingPhase !== 'homing')) continue;
    if ((me.z - p.z) * p.vz <= 0 || !seen(p)) continue;
    if (p.homingPhase === 'pre_midline' && Math.abs(p.z / p.vz) > HOMING_RUN_LEAD_SEC) continue;
    const t = ballArrivalSec(p, me.z);
    if (t < soonest) {
      soonest = t;
      ball = p;
    }
  }
  if (!ball || homingMissBy(ball, me, me.z, speed, 0, lo, hi) > 0.1) return null;
  const left = homingMissBy(ball, me, me.z, speed, -1, lo, hi);
  const right = homingMissBy(ball, me, me.z, speed, 1, lo, hi);
  let dir = right > left ? 1 : -1;
  const running = Math.abs(me.vx) > 0.5 ? Math.sign(me.vx) : 0;
  if (running !== 0 && running !== dir && (running > 0 ? right : left) > Math.max(left, right) - 0.1) dir = running;
  return { dir, missBy: dir > 0 ? right : left };
}

/**
 * Aimed-leap kits (Cat): the next throw would leave while airborne if we leapt now (both
 * Double Paw balls in Auto), and no ball in our lane would arrive right as we land
 */
export function leapThrowWindow(
  classic: boolean,
  me: Readonly<FighterState>,
  leapSec: number,
  nextBallInSec: number | null,
): boolean {
  const throwSoon = classic
    ? me.qCooldown <= 0.25 && me.throwLockout <= 0.25
    : me.attackTimer > 0.04 && me.attackTimer <= leapSec - DOUBLE_PAW_DELAY_SEC - 0.15;
  const landsIntoBall = nextBallInSec !== null && nextBallInSec > leapSec - 0.1 && nextBallInSec < leapSec + 0.35;
  return throwSoon && !landsIntoBall;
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
 * to fly off the court while it was really coming back at us.
 */
export function ballXAfter(p: Readonly<Projectile>, t: number, drift = 1): number {
  const x = p.x + p.vx * Math.max(0, t) * drift;
  if (!p.flickBounces) return x;
  return foldOffWalls(x, ARENA_HALF_WIDTH - (p.halfWidth ?? p.radius), p.flickBounces);
}

/**
 * Where a ball parried by a Divine Aegis held at `gkX` (struck at `hitX`, at `fromZ`) comes
 * down at `targetZ`, side-wall bounces included (the sim's aegisParryProjectile), and the
 * cosine of its angle off straight ahead (its speed toward us is that share of its speed)
 */
export function predictAegisParryX(
  gkX: number,
  hitX: number,
  fromZ: number,
  targetZ: number,
  ballRadius: number,
): { x: number; cos: number } {
  const edgeness = Math.min(1, Math.abs(gkX) / PLAYER_MAX_X);
  const offset = Math.max(-1, Math.min(1, hitX - gkX));
  const angle =
    ((GK_PARRY_BASE_DEG + GK_PARRY_EDGE_DEG * edgeness + Math.abs(offset) * GK_PARRY_OFFSET_DEG) * Math.PI) / 180;
  const side = gkX > 0.6 ? -1 : gkX < -0.6 ? 1 : offset >= 0 ? -1 : 1;
  const unfolded = hitX + side * Math.abs(targetZ - fromZ) * Math.tan(angle);
  const limit = ARENA_HALF_WIDTH - ballRadius;
  const span = 4 * limit;
  let y = (((unfolded + limit) % span) + span) % span;
  if (y > 2 * limit) y = span - y;
  return { x: y - limit, cos: Math.cos(angle) };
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
  const gk = state.fighters[team === 0 ? 1 : 0];
  const out: Array<{ proj: Projectile; tta: number }> = [];
  if (gk.warriorId !== 'gods_knight' || !gk.gkShieldUp) return out;
  for (const p of state.projectiles) {
    if (p.ownerTeam !== team || p.vz === 0 || p.flickedAt !== undefined || p.isStuckSword || p.isSpecial) continue;
    if (p.unblockableByShield) continue;
    const contactZ = gk.z - Math.sign(p.vz) * (gk.radius + p.radius);
    const tIn = (contactZ - p.z) / p.vz;
    if (tIn < 0) continue;
    const hitX = ballXAfter(p, tIn);
    if (Math.abs(hitX - gk.x) > gk.radius + p.radius + AEGIS_STEP_IN) continue;
    const speed = Math.hypot(p.vx, p.vz) * GK_DEFLECT_SPEED_MULT;
    const back = predictAegisParryX(gk.x, hitX, contactZ, me.z, p.radius);
    const vz = -Math.sign(p.vz) * Math.max(0.1, speed * back.cos);
    const tta = tIn + Math.abs(me.z - contactZ) / Math.abs(vz);
    out.push({
      proj: {
        ...p,
        ownerTeam: gk.team,
        x: back.x,
        z: me.z - vz * tta,
        vx: 0,
        vz,
        flickedAt: p.age,
        flickBounces: 0,
        homingPhase: undefined,
        homingTimer: undefined,
        rageMud: undefined,
      },
      tta,
    });
  }
  return out;
}

// =====================================================================================
// Our Winions as cover (Witch)
// =====================================================================================

/**
 * Which of `balls` (sorted by arrival) our own Winions eat before they reach us. Each Winion
 * stops one ball and dies; a tough or ultimate-class shot (the Sacred Sword, a raging boulder,
 * Hellfire...) takes ULT_WINION_ABSORB of them (minus any it already killed) and plows
 * through fewer, killing them. Counting one Winion as cover for every ball in its lane is
 * what let the second ball of a volley through unwatched.
 */
export function winionGuarded(state: Readonly<GameState>, team: Team, balls: readonly Projectile[]): Set<Projectile> {
  const guarded = new Set<Projectile>();
  const used = new Set<number>();
  for (const p of balls) {
    const path: Array<{ id: number; along: number }> = [];
    for (const w of state.winions) {
      if (!w.active || w.ownerTeam !== team || used.has(w.id)) continue;
      const along = (w.z - p.z) * Math.sign(p.vz);
      if (along <= -0.1) continue;
      const xAt = ballXAfter(p, (w.z - p.z) / p.vz);
      if (Math.abs(xAt - w.x) < w.radius + (p.halfWidth ?? p.radius) - 0.08) path.push({ id: w.id, along });
    }
    if (path.length === 0) continue;
    path.sort((a, b) => a.along - b.along);
    const needed = p.isUltimate || p.winionTough ? ULT_WINION_ABSORB - (p.winionsDestroyed ?? 0) : 1;
    for (const w of path.slice(0, Math.max(1, needed))) used.add(w.id);
    if (path.length >= needed) guarded.add(p);
  }
  return guarded;
}

/**
 * Mr. Eyeball beat: seconds between two spits of one of `owner`'s Winions right now. A fixed
 * rate (WINION_EYEBALL_COOLDOWN_SEC), twice as fast while her casting Ritual runs (the same
 * WITCH_RITUAL_CD_MULT cut as her Q / W; not in the healing Ritual).
 */
export function eyeballBeatSec(owner: Readonly<FighterState>): number {
  return WINION_EYEBALL_COOLDOWN_SEC * (owner.witchChanneling && !owner.witchLowBlood ? WITCH_RITUAL_CD_MULT : 1);
}

/**
 * Seconds until `w` spits its next eyeball at the current beat (its spit clock counts down
 * in cooldown seconds, run faster by the Ritual). Read off the Winion's rhythm: the eyeball
 * itself is aimed at the spot its target stands on at that moment.
 */
export function nextSpitIn(w: Readonly<Winion>, owner: Readonly<FighterState>): number {
  if (WINION_EYEBALL_COOLDOWN_SEC <= 0) return 0;
  return (Math.max(0, w.attackTimer) * eyeballBeatSec(owner)) / WINION_EYEBALL_COOLDOWN_SEC;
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
export function ballStopperDownFor(foe: Readonly<FighterState>): number {
  if (foe.warriorId === 'sun') return foe.sunWindArmed ? 0 : foe.wCooldown;
  if (foe.warriorId === 'hentopius') return foe.tentacleFlickArmed ? 0 : foe.wCooldown;
  return Infinity;
}

/** A Rage needs this long with the stopper down: the dash in plus the first boulders */
export const RAGE_WINDOW_SEC = 2.0;

/**
 * A good moment to Rage: they are pinned (a Sun rooted in his Sunray, a slowed target), or
 * their ball stopper stays down long enough for the boulders to get through
 */
export function rageWindowOpen(state: Readonly<GameState>, foe: Readonly<FighterState>): boolean {
  return isPinned(state, foe) || ballStopperDownFor(foe) >= RAGE_WINDOW_SEC;
}

/**
 * Seconds until `foe` can punish someone rooted in a channel (a Sunray) with a hit that lands
 * on a body that can't step aside: a Rage (aimed boulders) or God's Hand (it also cuts the
 * channel short). 0 = right now (a Rage already running counts too); Infinity = no such punish.
 */
export function rootPunishIn(state: Readonly<GameState>, foe: Readonly<FighterState>): number {
  if (foe.warriorId === 'boar') return state.fightersHud[foe.team].boarRaging ? 0 : foe.ultCooldown;
  if (foe.warriorId === 'gods_knight') return foe.gkCastTimer > 0 ? 0 : foe.ultCooldown;
  return Infinity;
}

/**
 * An enemy Hellfire column has yet to pass the line a raging Boar (of `team`) would hold, or
 * still overlaps it: raging now walks him into it at twice his size, where no gap fits him
 * (once it has crept past, the line behind it is the safe side)
 */
export function fireOnRageLine(state: Readonly<GameState>, team: Team, bodyRadius: number): boolean {
  const side = team === 0 ? 1 : -1;
  const reach = BOAR_RAGE_MID_Z + BOAR_RAGE_HOLD_GAP_Z + bodyRadius * BOAR_RAGE_SIZE_MULT + 0.2;
  return state.projectiles.some((p) => p.ownerTeam !== team && p.burnShared === true && p.z * side < reach + p.radius);
}

/** How fast a warrior's own crawl skill (Speed of Sound charge, Ritual) lets it move: share of full speed */
export function crawlSpeedMultOf(warriorId: string): number {
  if (warriorId === 'fastboy') return SELF_CAST_SPEED_MULT;
  if (warriorId === 'witch') return WITCH_RITUAL_SPEED_MULT;
  return 1;
}

/** Speed without our own crawl (a Speed of Sound charge, the Ritual): what dropping it gives back */
export function uncrawledSpeed(me: Readonly<FighterState>): number {
  return currentMoveSpeed(me) / selfCastSpeedMult(me);
}

/** Leave this much slack when dropping a crawl just in time to step out of a ball */
export const CRAWL_DROP_SLACK_SEC = 0.2;

/** The opening of a match: ultimates that need no aim go out at once */
export const OPENING_SEC = 1.5;
