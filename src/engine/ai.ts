import {
  CLASSIC_ATTACK_COOLDOWN,
  FIGHTER_RADIUS,
  ARENA_HALF_WIDTH,
  P1_BASELINE_Z,
  P2_BASELINE_Z,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  ULT_WINION_ABSORB,
} from './constants';
import {
  BOAR_RAGE_DASH_SPEED,
  BOAR_RAGE_HOLD_GAP_Z,
  BOAR_RAGE_MID_Z,
  BOAR_RAGE_MUD_RADIUS,
  BOAR_RAGE_SHIELD,
} from './warriors/constants/boar_skills';
import {
  SUNRAY_CANCEL_DELAY_SEC,
  SUNRAY_TICK_SEC,
  SUNRAY_TICK_DAMAGE,
  SUNRAY_DURATION_SEC,
} from './warriors/constants/sun_skills';
import {
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WINION_ABSORB,
  TENTACLE_WHIP_APEX_SEC,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_LENGTH,
  TENTACLE_SWEEP_SEC,
} from './warriors/constants/hentopius_skills';
import { SOS_MIN_CHANNEL_SEC } from './warriors/constants/fastboy_skills';
import { DOUBLE_PAW_DELAY_SEC } from './warriors/constants/cat_skills';
import {
  DEMZO_DIGEST_SEC,
  HELLFIRE_END_HALF_WIDTH,
  HELLFIRE_END_SPACING,
  SIPHON_AUTO_RANGE,
  SIPHON_BEAM_HEAL,
  SIPHON_COOLDOWN_SEC,
  SIPHON_MAX_STACKS,
  SIPHON_STANDARD_MAX_HP,
} from './warriors/constants/demzo_skills';
import {
  GK_PARRY_BASE_DEG,
  GK_PARRY_EDGE_DEG,
  GK_PARRY_OFFSET_DEG,
  GODS_HAND_TELEGRAPH_SEC,
  GODS_HAND_EDGE_X,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_PUNCH_X,
  GODS_HAND_RADIUS,
} from './warriors/constants/gods_knight_skills';
import { WITCH_RITUAL_LOW_HP } from './warriors/constants/witch_skills';
import { currentMoveSpeed, isSlowed } from './movement';
import {
  TAUNT_CYCLE,
  createEmptyPlayerInput,
  type AiDifficulty,
  type GameState,
  type PlayerInput,
  type Projectile,
  type Team,
} from './types';
import { getWarriorDefinition } from './warriors/registry';
import { findSiphonTarget, findSunrayGulpTarget, siphonRangeFor } from './warriors/demzo';
import { STANDARD_LEAP_DURATION_SEC } from './warriors/standardKit';
import { fighterSunrayBeam, sunrayBeam, sunrayHitsBody } from './warriors/sunray';

/**
 * Warriors whose burst melts a raging Boar's shield fast (and a broken shield ends his Rage),
 * with a rough estimate of the shield damage per second they land on him: Sunray, Hellfire +
 * embers, Double Paw / aimed leap throws, Dash Ball spam, Hex Bolts. They go after him while
 * there is still time to break it; the rest keep out of his lane (God's Knight parries).
 */
const RAGE_MELT_DPS: Readonly<Record<string, number>> = {
  sun: SUNRAY_TICK_DAMAGE / SUNRAY_TICK_SEC,
  cat: 16,
  demzo: 13,
  fastboy: 12,
  witch: 12,
};
/**
 * God's Knight's parried mud, for the same "still worth it?" check (he does not chase): an
 * aimed parry carries the boulder's own damage back, enough to break the shield by itself
 */
const GK_PARRY_DPS = 16;
/** On top of the melt time: getting into position and the first shot's flight */
const RAGE_MELT_MARGIN_SEC = 0.5;
/** Sun beams a raging Boar only with this much Rage to spare past the melt (cast, aim, steering) */
const SUN_RAGE_BEAM_MARGIN_SEC = 0.8;

/**
 * Divine Aegis parry (mirrors the sim's aegisParryProjectile): where a ball struck on God's
 * Knight's shield at `hitX` (shield at depth `fromZ`) crosses depth `targetZ` - launched
 * diagonally away from the side he stands on, folded off the side walls - and the cosine of
 * its angle (for a closest-approach check)
 */
function predictAegisParryX(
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

/** Seconds until a raging Boar is hittable again: the rest of his dash in, or Rage + dash home */
function boarRageTimes(boar: {
  team: Team;
  z: number;
  boarRageTimer: number;
  boarDashingMid: boolean;
  boarDashingHome: boolean;
}): { untilHolding: number; untilHome: number } {
  const side = boar.team === 0 ? 1 : -1;
  const holdZ = side * (BOAR_RAGE_MID_Z + BOAR_RAGE_HOLD_GAP_Z);
  const homeZ = boar.team === 0 ? P1_BASELINE_Z : P2_BASELINE_Z;
  const untilHolding = boar.boarDashingMid ? Math.abs(boar.z - holdZ) / BOAR_RAGE_DASH_SPEED : 0;
  const untilHome = boar.boarDashingHome
    ? Math.abs(boar.z - homeZ) / BOAR_RAGE_DASH_SPEED
    : boar.boarRageTimer + Math.abs(holdZ - homeZ) / BOAR_RAGE_DASH_SPEED;
  return { untilHolding, untilHome };
}

/** Sun vs a gulping Demzo: souls fed (one per beam tick) before the Sunray is cancelled */
const SUN_FEED_TICKS = 2;

interface IncomingThreat {
  proj: Projectile;
  timeToArrival: number;
  /** Where on our baseline it will cross (angled shots - aimed Hex Bolts, mid-leap balls - drift) */
  arrivalX: number;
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
  /** God's Hand: chance to read the telegraph at all, and how late (s) a read reaction starts */
  handRead: number;
  handReactSec: number;
}

const AI_TUNING: Readonly<Record<AiDifficulty, AiTuning>> = {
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
  },
  sweaty: {
    reactionWindow: 1.15,
    dodgeMargin: 0.8,
    leapWindow: 0.3,
    leapAccuracy: 1,
    aimTolerance: 1.6,
    pressureEvery: 40,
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
  },
};

/**
 * Lanes (x intervals) on our baseline that incoming balls will sweep, merged where they
 * overlap, for balls landing within `horizon` seconds. Hellfire columns use their full
 * end width (they keep widening on the way).
 */
function blockedLanes(
  threats: readonly IncomingThreat[],
  bodyRadius: number,
  margin: number,
  horizon: number,
  /** Keep at least this far from every ball Soul Siphon could eat (Demzo saving his Siphon) */
  edibleBerth = 0,
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];
  for (const t of threats) {
    if (t.timeToArrival > horizon) continue;
    const hw =
      t.proj.halfWidth !== undefined ? Math.max(t.proj.halfWidth, t.proj.burnShared ? HELLFIRE_END_HALF_WIDTH : 0) : 0;
    let half = bodyRadius + t.proj.radius * (t.proj.halfWidth !== undefined ? 0 : 1) + hw + 0.12 + margin * 0.25;
    if (!t.proj.isSpecial && !t.proj.isStuckSword) half = Math.max(half, edibleBerth);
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
  const warriorId = ai.warriorId;
  const dxToOpponent = Math.abs(ai.x - opponent.x);
  const opponentAirborne = opponent.jumpTimer > 0.2;
  /** One deterministic roll per ~0.5s window, so lower difficulties hesitate with skills */
  // Late and behind: stop hesitating, use every skill as soon as it is sensible
  const desperate = state.timeRemaining < 12 && ai.hp < opponent.hp;
  const skillRoll = (salt: number) => desperate || tickNoise(state.tick >> 5, salt) < tune.abilityRate;

  // Demzo gulping Sunray: locked in place and channeling until the beam ends or is interrupted
  if (ai.demzoGulpingSunray) {
    return createEmptyPlayerInput();
  }

  // Sun channeling Sunray: rooted, so moveX steers the beam onto the target's predicted lane
  if (ai.sunrayTimer > 0) {
    // Human error: weaker AIs lag behind a moving target and wobble around it
    const lead = opponent.x + opponent.vx * (0.15 * tune.trackSkill - (1 - tune.trackSkill) * 0.25);
    const wobble =
      (1 - tune.trackSkill) * (Math.sin(state.tick * 0.13) * 1.6 + Math.sin(state.tick * 0.051 + aiTeam) * 0.9);
    const steer = Math.max(-1, Math.min(1, (lead + wobble - ai.sunrayX) * 2.4));
    // Solar Wind can be armed mid-beam (it waits for a ball, so arm it whenever it is ready)
    const armWind = ai.wCooldown <= 0 && !ai.sunWindArmed;
    // Cancelling (E again, once SUNRAY_CANCEL_DELAY_SEC in) ends the beam early and starts its
    // cooldown right away: cut a beam that can't do anything to get the next one sooner, or to
    // get out of the way of a ball (he is rooted while beaming). Human error: weaker AIs see the
    // reason late, or ride the beam out anyway.
    const canCancel = SUNRAY_DURATION_SEC - ai.sunrayTimer >= SUNRAY_CANCEL_DELAY_SEC - 1e-6 && !ai.ultWasDown;
    let cancelRay = false;
    if (canCancel && tickNoise(state.tick >> 4, 157) < tune.trackSkill) {
      if (opponent.demzoGulpingSunray) {
        // Demzo gulping it: feed him a soul or two (every soul makes him bigger, an easier
        // target) and cut it before he heals up. At full HP the souls cost nothing, so let him
        // get fat; once he is maxed out there is nothing left to feed him.
        const swallowed = Math.floor(opponent.demzoGulpTime / SUNRAY_TICK_SEC + 1e-6);
        const freeFood = opponent.hp >= opponent.maxHp - SIPHON_BEAM_HEAL;
        cancelRay = opponent.siphonStacks >= SIPHON_MAX_STACKS || (!freeFood && swallowed >= SUN_FEED_TICKS);
      } else {
        // Nothing the beam can do: out of its reach even aimed straight at them, or a raging
        // Boar it can no longer break (his shield drops by itself when the Rage runs out) and
        // that it would not outlast either, to catch him swollen at home with no shield.
        // (An Aegis, Flick or Winion only knocks the beam aside for a moment: steer it back in.)
        const reachable = sunrayHitsBody(
          sunrayBeam(ai.x, ai.z, ai.facingZ, Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, opponent.x))),
          opponent.x,
          opponent.z,
          opponent.radius,
        );
        let shielded = false;
        if (opponent.warriorId === 'boar' && state.fightersHud[opponentTeam].boarRaging) {
          const { untilHolding, untilHome } = boarRageTimes(opponent);
          const meltIn = untilHolding + opponent.boarRageShield / RAGE_MELT_DPS.sun;
          const breaksIt =
            !opponent.boarDashingHome && meltIn <= Math.min(opponent.boarRageTimer, ai.sunrayTimer) - 0.05;
          const catchesSwell = ai.sunrayTimer > untilHome + 0.4;
          shielded = !breaksIt && !catchesSwell;
        }
        // A ball about to hit him while the beam is missing anyway (or he is low): drop it and dodge
        const onTarget = sunrayHitsBody(fighterSunrayBeam(ai, opponent), opponent.x, opponent.z, opponent.radius);
        const ballIncoming = state.projectiles.some((p) => {
          if (p.ownerTeam === aiTeam || p.isStuckSword || p.vz === 0) return false;
          const tta = (ai.z - p.z) / p.vz;
          return tta > 0 && tta < 0.45 && Math.abs(p.x + p.vx * tta - ai.x) < ai.radius + (p.halfWidth ?? p.radius) + 0.1;
        });
        cancelRay = !reachable || shielded || (ballIncoming && (!onTarget || ai.hp < ai.maxHp * 0.3));
      }
    }
    return { moveX: steer * (0.55 + tune.trackSkill * 0.45), ult: cancelRay, taunt: null, q: false, w: armWind };
  }

  // Our own Winion (Witch): a stationary bodyguard that eats the first enemy shot through it
  // (an ultimate-class shot - Hellfire, a raging boulder - or a Winion-tough one - the Sacred
  // Sword, the Homing Ball - takes ULT_WINION_ABSORB of them)
  const myWinions = state.winions.filter((w) => w.active && w.ownerTeam === aiTeam);
  const winionGuards = (proj: Projectile): boolean =>
    myWinions.filter((w) => {
      // Still in front of the Winion, and its lane runs through it
      const ahead = (w.z - proj.z) * Math.sign(proj.vz) > -0.1;
      if (!ahead) return false;
      const t = (w.z - proj.z) / proj.vz;
      const xAt = proj.x + proj.vx * Math.max(0, t);
      return Math.abs(xAt - w.x) < w.radius + (proj.halfWidth ?? proj.radius) - 0.08;
    }).length >= (proj.isUltimate || proj.winionTough ? ULT_WINION_ABSORB - (proj.winionsDestroyed ?? 0) : 1);
  // Enemy Witch's Winions: 1 HP guards that each eat one basic attack. Never shy away from
  // them: they are free to pop, and the Witch behind them is a crawling target in her Ritual.
  const enemyWinions = state.winions.filter((w) => w.active && w.ownerTeam === opponentTeam);
  const huntWitch = opponent.warriorId === 'witch' && (enemyWinions.length > 0 || opponent.witchChanneling);
  // The Winion nearest our lane (cover to heal behind)
  let coverWinion: (typeof myWinions)[number] | null = null;
  for (const w of myWinions) {
    if (!coverWinion || Math.abs(w.x - ai.x) < Math.abs(coverWinion.x - ai.x)) coverWinion = w;
  }

  // Enemy Boar raging on the center line: his 2x mud arrives in half the time, so watch for
  // it earlier and keep well out of his lane
  const enemyRaging = opponent.warriorId === 'boar' && state.fightersHud[opponentTeam].boarRaging;
  /** Raging Boar on the midline (not dashing in or home: immune then) */
  const boarHolding = enemyRaging && !opponent.boarDashingMid && !opponent.boarDashingHome;
  // A raging Boar is huge and his Rage ends when its shield breaks: melters go after it instead
  // of running, as long as there is time left to break it (late in the Rage the shield drops by
  // itself anyway: back off and punish him once he is home, swollen with no shield). Human
  // error: weaker AIs misjudge the time left, and still panic and back off now and then.
  const rageTimes = enemyRaging ? boarRageTimes(opponent) : { untilHolding: 0, untilHome: 0 };
  const rageLeft =
    opponent.boarDashingHome ? 0 : opponent.boarRageTimer + (tickNoise(state.tick >> 6, 163) - 0.5) * 3 * tune.misjudge;
  /** Is there still time to melt the rest of the shield at this rate? */
  const rageMeltable = (dps: number, margin: number) =>
    enemyRaging &&
    !opponent.boarDashingHome &&
    rageLeft >= rageTimes.untilHolding + opponent.boarRageShield / dps + margin;
  // Sun: only with Solar Wind up to cover him while he stands rooted (it slows, bends and
  // shrinks the mud), and with plenty of Rage left; otherwise he waits the Rage out
  const sunWindCovers =
    ai.sunWindArmed && (ai.sunWindTimer <= 0 || ai.sunWindTimer >= opponent.boarRageShield / RAGE_MELT_DPS.sun);
  const sunBeamsRage =
    warriorId === 'sun' &&
    (ai.sunrayTimer > 0 ||
      (ai.ultCooldown <= 0 && sunWindCovers && rageMeltable(RAGE_MELT_DPS.sun, SUN_RAGE_BEAM_MARGIN_SEC)));
  const meltDps = RAGE_MELT_DPS[warriorId];
  const meltsRage =
    enemyRaging &&
    meltDps !== undefined &&
    (warriorId === 'sun' ? sunBeamsRage : rageMeltable(meltDps, RAGE_MELT_MARGIN_SEC)) &&
    tickNoise(state.tick >> 6, 161) >= tune.badTiming * 0.5;
  // God's Knight vs Boar: the Aegis is saved for the Rage (parrying the big raging mud back
  // into him); his plain mud is dodged, not parried. A parry already running (its first hit
  // taken) is fair game: it only lasts its window anyway.
  const gkSavesAegis =
    warriorId === 'gods_knight' && opponent.warriorId === 'boar' && !enemyRaging && ai.gkParryTimer <= 0;
  // God's Knight vs a raging Boar: a parried boulder carries its damage back (enough to break
  // his Rage shield). Stand where the parry comes down on his huge body: the boulder is aimed
  // at us, so it strikes the shield dead center and the angle is down to where we stand. Human error:
  // weaker AIs misjudge the spot.
  let gkParrySpotX: number | null = null;
  if (
    warriorId === 'gods_knight' &&
    enemyRaging &&
    !opponent.boarDashingHome &&
    (ai.gkShieldUp || ai.wCooldown <= 0)
  ) {
    const boarZ = (opponent.team === 0 ? 1 : -1) * (BOAR_RAGE_MID_Z + BOAR_RAGE_HOLD_GAP_Z);
    const shieldZ = ai.z + Math.sign(boarZ - ai.z) * (ai.radius + BOAR_RAGE_MUD_RADIUS);
    const boarX = opponent.x + opponent.vx * 0.35;
    const reach = opponent.radius + BOAR_RAGE_MUD_RADIUS - 0.25;
    let bestScore = Infinity;
    for (let x = PLAYER_MIN_X + 0.2; x <= PLAYER_MAX_X - 0.2 + 1e-6; x += 0.1) {
      // Right in the middle the launch side depends on where it strikes: not reliable
      if (Math.abs(x) <= 0.7) continue;
      const parry = predictAegisParryX(x, x, shieldZ, boarZ, BOAR_RAGE_MUD_RADIUS);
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
        PLAYER_MIN_X + 0.2,
        Math.min(PLAYER_MAX_X - 0.2, gkParrySpotX + (tickNoise(state.tick >> 6, 167) - 0.5) * 3 * tune.misjudge),
      );
    }
  }
  /** God's Knight: parrying his mud back is still worth standing in his lane for */
  const gkParriesRage =
    warriorId === 'gods_knight' && rageMeltable(GK_PARRY_DPS, RAGE_MELT_MARGIN_SEC) && (ai.gkShieldUp || ai.wCooldown <= 0);
  /** How much wider than a normal fighter the target is (a raging Boar, a fat Demzo): easier to aim at */
  const targetHalf = Math.max(0, opponent.radius - FIGHTER_RADIUS);

  // 1. Scan incoming opponent projectiles heading toward aiTeam's baseline
  //    (a stealthed eyeball cannot be seen; one our Winion will eat is no threat)
  const threats: IncomingThreat[] = [];
  for (const proj of state.projectiles) {
    if (proj.ownerTeam === aiTeam || proj.vz === 0 || proj.isInvisible) continue;
    if (winionGuards(proj)) continue;
    // Human error: a ball is only reacted to once it has been in view for a moment (a stealth
    // eyeball from when it pops back into view), and some are missed outright - sneaky
    // eyeballs more often. Wide Hellfire walls are never missed.
    const seenFor =
      proj.revealedAt !== undefined && proj.flightElapsed !== undefined ? proj.flightElapsed - proj.revealedAt : proj.age;
    if (seenFor < tune.noticeDelay) continue;
    const sneaky = proj.visualType === 'winion_eyeball';
    if (proj.halfWidth === undefined && tickNoise(proj.id, 71) < tune.blindChance * (sneaky ? 2.5 : 1)) continue;
    // Deep Hellfire columns arrive when their front edge does
    const tta =
      (ai.z - proj.z) / proj.vz - (proj.halfWidth !== undefined ? proj.radius / Math.abs(proj.vz) : 0);
    // A Hellfire column keeps burning until its back edge has passed, not just its front
    const passedBy = proj.halfWidth !== undefined ? -(2 * proj.radius) / Math.abs(proj.vz) : -0.05;
    if (tta > passedBy && tta < tune.reactionWindow + (enemyRaging ? 0.3 : 0)) {
      // ...and where it lands is misjudged a little (fixed per ball)
      const misjudge = (tickNoise(proj.id, 89) - 0.5) * 2 * tune.misjudge;
      const arrivalX = (proj.homingPhase ? proj.x : proj.x + proj.vx * Math.max(0, tta) * tune.angleRead) + misjudge;
      threats.push({ proj, timeToArrival: tta, arrivalX });
    }
  }
  threats.sort((a, b) => a.timeToArrival - b.timeToArrival);

  // Demzo vs Sun: Soul Siphon is the answer to Sunray (it gulps the whole beam: no damage,
  // +HP, +souls), so while the next Sunray would come before Siphon is back he saves it and
  // dodges solar orbs instead of eating them. Human error: weaker AIs forget and eat anyway.
  const siphonReady =
    warriorId === 'demzo' && ai.wCooldown <= 0 && ai.demzoDigestTimer <= 0 && !ai.demzoGulpingSunray;
  const reserveSiphon =
    siphonReady &&
    opponent.warriorId === 'sun' &&
    opponent.sunrayTimer <= 0 &&
    opponent.ultCooldown < DEMZO_DIGEST_SEC + SIPHON_COOLDOWN_SEC + 1 &&
    tickNoise(state.tick >> 6, 141) >= tune.badTiming;
  // Standard: Siphon fires by itself on any ball within SIPHON_AUTO_RANGE (at 95 HP or less),
  // so saving it means passing balls with a wider berth than a plain dodge would
  const siphonBerth =
    reserveSiphon && state.gameplayMode !== 'classic' && ai.hp <= SIPHON_STANDARD_MAX_HP ? SIPHON_AUTO_RANGE + 0.15 : 0;

  const dodgeCorridor = ai.radius + 0.45 + tune.dodgeMargin;
  // Wide Hellfire walls count their half-width too
  const primaryThreat =
    threats.find(
      (t) =>
        Math.abs(t.arrivalX - ai.x) <
        Math.max(dodgeCorridor + (t.proj.halfWidth ?? 0), t.proj.isSpecial || t.proj.isStuckSword ? 0 : siphonBerth),
    ) ?? null;
  const deflecting = ai.tentacleFlickArmed;

  // Enemy Hentopius Tentacle Slap (E): the thrust hits its lane at the far end, then the
  // tentacle sweeps a fixed length toward wherever we stand at that moment. Safe spots are
  // out of its reach on either side of the lane; if neither can be reached in time, at least
  // step out of the lane (a sweep is half a thrust).
  const enemySlap =
    opponent.warriorId === 'hentopius' &&
    opponent.tentacleWhipTimer > 0 &&
    opponent.tentacleWhipBlockedAt < 0 &&
    !opponent.tentacleSweepHit;
  const slapElapsed = opponent.tentacleWhipDuration - opponent.tentacleWhipTimer;
  const slapLaneHalf = TENTACLE_SLAP_HALF_WIDTH + ai.radius + 0.25 + tune.dodgeMargin * 0.3;
  // Our own Winions standing in his lane soak the thrust for us: it takes two (one only halves it)
  const winionSoaksSlap =
    enemySlap &&
    myWinions.filter((w) => Math.abs(w.x - opponent.tentacleLaneX) <= TENTACLE_SLAP_HALF_WIDTH + w.radius).length +
      opponent.tentacleWinionsKilled >=
      TENTACLE_WINION_ABSORB;
  const inSlapLane = enemySlap && Math.abs(ai.x - opponent.tentacleLaneX) <= TENTACLE_SLAP_HALF_WIDTH + ai.radius;
  // Seconds until the thrust lands on us while we stand in its lane (Infinity = no thrust coming)
  const slapApexIn =
    enemySlap && !winionSoaksSlap && !opponent.tentacleWhipResolved && inSlapLane
      ? TENTACLE_WHIP_APEX_SEC - slapElapsed
      : Infinity;
  let slapEscapeX: number | null = null;
  if (
    enemySlap &&
    !winionSoaksSlap &&
    !ai.gkShieldUp &&
    !deflecting &&
    slapElapsed < TENTACLE_WHIP_APEX_SEC &&
    tickNoise(state.tick >> 6, 41) < tune.leapAccuracy
  ) {
    const lane = opponent.tentacleLaneX;
    const sweepReach = TENTACLE_SWEEP_HALF_WIDTH + ai.radius + 0.2;
    const inLane = Math.abs(ai.x - lane) < slapLaneHalf;
    // The sweep will come our way: it reaches TENTACLE_SWEEP_LENGTH either side of the lane
    const inSweep = Math.abs(ai.x - lane) < TENTACLE_SWEEP_LENGTH + sweepReach;
    const inCourt = (x: number) => x >= PLAYER_MIN_X + 0.2 && x <= PLAYER_MAX_X - 0.2;
    const speed = Math.max(0.5, ai.moveSpeed);
    // Time until the sweep gets to us (it starts at the apex and slides at a steady pace)
    const timeLeft =
      TENTACLE_WHIP_APEX_SEC - slapElapsed + (TENTACLE_SWEEP_SEC * Math.min(Math.abs(ai.x - lane), TENTACLE_SWEEP_LENGTH)) / TENTACLE_SWEEP_LENGTH;
    const options: number[] = [];
    for (const side of [-1, 1]) {
      const x = lane + side * (TENTACLE_SWEEP_LENGTH + sweepReach + 0.1);
      // Never cross the lane to get there (the thrust is coming down it)
      const crossesLane = (ai.x - lane) * side < 0;
      if (inCourt(x) && !crossesLane && timeLeft > Math.abs(x - ai.x) / speed + 0.1) options.push(x);
    }
    if ((inLane || inSweep) && options.length > 0) {
      slapEscapeX = options.reduce((best, x) => (Math.abs(x - ai.x) < Math.abs(best - ai.x) ? x : best));
    } else if (inLane) {
      slapEscapeX = ai.x >= lane ? lane + slapLaneHalf + 0.1 : lane - slapLaneHalf - 0.1;
    }
  }
  const slapIncoming = slapEscapeX !== null;
  /** Hentopius E aim: thrust straight at them (a dodge toward center runs into the sweep coming back) */
  const hentopiusSlapX = opponent.x;

  // Enemy God's Hand: the fist is telegraphed (arms raised, then launched) before it lands
  // on our baseline at gkHandX - step out of it. Human error (heavy below sweaty): the tell is
  // often missed outright, a read comes late in the 0.75s telegraph, and a panicked dodge
  // can go the long way.
  let handEscapeX: number | null = null;
  if (opponent.warriorId === 'gods_knight' && opponent.gkHandActive && !opponent.gkHandResolved) {
    const castTick = state.tick - Math.round(opponent.gkHandAge * 60);
    const noticed = opponent.gkHandAge >= tune.handReactSec && tickNoise(castTick, 97) < tune.handRead;
    const half =
      (opponent.gkHandEdge === 0 ? GODS_HAND_RADIUS : GODS_HAND_PUNCH_HALF_WIDTH) + ai.radius + 0.15 + tune.dodgeMargin * 0.2;
    if (noticed && Math.abs(ai.x - opponent.gkHandX) < half) {
      const options = [opponent.gkHandX - half - 0.05, opponent.gkHandX + half + 0.05].filter(
        (x) => x >= PLAYER_MIN_X + 0.2 && x <= PLAYER_MAX_X - 0.2,
      );
      if (options.length > 0) {
        const nearest = options.reduce((best, x) => (Math.abs(x - ai.x) < Math.abs(best - ai.x) ? x : best));
        const panicked = options.length > 1 && tickNoise(castTick, 101) < (1 - tune.handRead) * 0.5;
        handEscapeX = panicked ? options.find((x) => x !== nearest) ?? nearest : nearest;
      }
    }
  }

  // God's Knight trap: plant a sword at one wall, then punch the OTHER edge with God's Hand -
  // the punch hurls them into the far wall, right onto the planted sword (10 + 5 wall slam,
  // slowed on a 5 dps sword). The sword also herds them toward the punch side.
  let gkPlantX: number | null = null;
  let gkPunchX: number | null = null;
  if (warriorId === 'gods_knight' && ai.ultCooldown <= 1.2 && ai.gkCastTimer <= 0) {
    let swordX: number | null = null;
    for (const p of state.projectiles) {
      if (p.ownerTeam === aiTeam && p.isSword && Math.abs(p.x) >= 1.8) swordX = p.x;
    }
    if (swordX !== null) {
      const side = swordX < 0 ? 1 : -1;
      // Only worth it while they are on the punch side (the sword keeps them there)
      if (opponent.x * side > 0.4) gkPunchX = side * 3.1;
    } else {
      const swordSoon =
        state.gameplayMode === 'classic' ? ai.qCooldown <= 2.0 : ai.attackTimer <= 2.0;
      // Only from the wall he is already near (no sprinting across the court for it)
      const plant = (opponent.x >= 0 ? -1 : 1) * 3.0;
      if (swordSoon && Math.abs(ai.x - plant) < 1.8 && Math.abs(opponent.x) > 0.6) gkPlantX = plant;
    }
  }

  let moveX = 0;
  let useUlt = false;

  // A planted Sacred Sword on our baseline is a ground hazard: step off it
  let swordHazardX: number | null = null;
  for (const proj of state.projectiles) {
    if (!proj.isStuckSword || proj.ownerTeam === aiTeam) continue;
    if (Math.abs(proj.z - ai.z) < 1.4 && Math.abs(proj.x - ai.x) < proj.radius + ai.radius + 0.35) {
      swordHazardX = proj.x;
    }
  }

  // Enemy Sunray: the beam lane is a threat too - get out of it (or leap it)
  // Out of range (far edges) = safe, so the AI only dodges a beam that can actually reach it
  const inBeam =
    opponent.sunrayTimer > 0 &&
    sunrayHitsBody(
      fighterSunrayBeam(opponent, ai),
      ai.x,
      ai.z,
      ai.radius,
      tune.dodgeMargin * 0.6,
    );
  // Demzo with Soul Siphon ready grabs a Sunray at any HP (Standard's auto-cast reaches less far)
  const demzoCanGulpRay = siphonReady && opponent.sunrayTimer > 0;
  const rayInReach =
    demzoCanGulpRay && findSunrayGulpTarget(ai, opponent, siphonRangeFor(state.gameplayMode === 'classic')) !== null;
  /** The dodge below can't get clear of the ball about to hit in time (Demzo: eat it instead) */
  let dodgeFails = false;

  if (swordHazardX !== null && !primaryThreat) {
    const away = ai.x >= swordHazardX ? 1 : -1;
    moveX = away === 1 ? (PLAYER_MAX_X - ai.x < 0.9 ? -1 : 1) : ai.x - PLAYER_MIN_X < 0.9 ? 1 : -1;
  } else if (inBeam && !primaryThreat && !ai.gkShieldUp && !demzoCanGulpRay) {
    const roomLeft = ai.x - PLAYER_MIN_X;
    const roomRight = PLAYER_MAX_X - ai.x;
    const away = ai.x >= opponent.sunrayX ? 1 : -1;
    moveX = away === 1 ? (roomRight < 0.9 ? -1 : 1) : roomLeft < 0.9 ? 1 : -1;
    if (state.fightersHud[aiTeam].ultLeap && ai.ultCooldown <= 0 && ai.jumpTimer <= 0 && tickNoise(state.tick >> 4, 29) < tune.leapAccuracy * 0.6) {
      useUlt = true;
    }
  } else if (
    primaryThreat &&
    ai.gkShieldUp &&
    gkParrySpotX !== null &&
    primaryThreat.proj.rageMud === true &&
    !primaryThreat.proj.unblockableByShield
  ) {
    // Aegis up vs a raging Boar's boulder: it was aimed at where we stand - hold the parry spot
    const deltaX = gkParrySpotX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.max(-1, Math.min(1, deltaX * 3)) : 0;
  } else if (
    primaryThreat &&
    ((ai.gkShieldUp && !primaryThreat.proj.unblockableByShield && !gkSavesAegis) || deflecting)
  ) {
    // Divine Aegis / Tentacle Deflect is up: step into the ball to bat it back (God's Knight vs
    // a Boar not raging: dodge it instead, keeping the Aegis up for his Rage)
    const deltaX = primaryThreat.proj.x - ai.x;
    moveX = Math.abs(deltaX) > 0.12 ? Math.max(-1, Math.min(1, deltaX * 3)) : 0;
  } else if (handEscapeX !== null && !ai.gkShieldUp) {
    const deltaX = handEscapeX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.sign(deltaX) : 0;
  } else if (slapEscapeX !== null && !primaryThreat) {
    const deltaX = slapEscapeX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.sign(deltaX) : 0;
  } else if (primaryThreat) {
    const { proj, timeToArrival, arrivalX } = primaryThreat;
    const lateralGap = Math.abs(arrivalX - ai.x);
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

    if (ai.ultCooldown <= 0 && ai.jumpTimer <= 0 && wantsLeap && takesLeap) {
      useUlt = true;
    }

    // Dodge to the nearest SAFE spot, not just "away": step only as far as clears every ball
    // landing around the same time, and prefer a spot that leaves room to dodge the next one.
    // (Always running away from every ball walked the AI into a wall, where an aimed shot can
    // no longer be dodged.) Gaps between Hellfire columns count as safe spots too.
    const speed = Math.max(0.5, currentMoveSpeed(ai));
    const lo = PLAYER_MIN_X + 0.25;
    const hi = PLAYER_MAX_X - 0.25;
    const horizon = timeToArrival + 0.7;
    const isIn = (lanes: Array<[number, number]>, x: number) => lanes.some(([a, b]) => x > a && x < b);
    const pickSpot = (lanes: Array<[number, number]>): { x: number; inTime: boolean } | null => {
      let best: { x: number; inTime: boolean } | null = null;
      let bestScore = -Infinity;
      for (const [a, b] of lanes) {
        for (const x of [a - 0.02, b + 0.02]) {
          if (x < lo || x > hi || isIn(lanes, x)) continue;
          const dist = Math.abs(x - ai.x);
          const inTime = dist / speed < Math.max(0, timeToArrival) + 0.05;
          // Room left on that side to dodge the next ball (a wall right behind it is a trap)
          const roomAfter = Math.min(2.2, x >= ai.x ? hi - x : x - lo);
          const score = (inTime ? 10 : 0) - dist * 2.2 + roomAfter * 1.4;
          if (score > bestScore) {
            bestScore = score;
            best = { x, inTime };
          }
        }
      }
      return best;
    };
    const blocked = blockedLanes(threats, ai.radius, tune.dodgeMargin, horizon);
    // Saving Soul Siphon (Standard): first try to pass every ball out of its automatic reach;
    // if that spot can't be made in time, settle for a plain dodge (the Siphon eats it then)
    const wide = siphonBerth > 0 ? blockedLanes(threats, ai.radius, tune.dodgeMargin, horizon, siphonBerth) : null;
    const wideSpot = wide !== null && isIn(wide, ai.x) ? pickSpot(wide) : null;
    if (wide !== null && !isIn(wide, ai.x)) {
      moveX = 0;
    } else if (wideSpot !== null && wideSpot.inTime) {
      moveX = Math.max(-1, Math.min(1, (wideSpot.x - ai.x) * 4));
    } else if (!isIn(blocked, ai.x) && lateralGap >= ai.radius + proj.radius + (proj.halfWidth ?? 0)) {
      // Already clear of it: hold (never drift on toward the wall)
      moveX = 0;
    } else {
      const spot = pickSpot(blocked);
      dodgeFails = spot === null || !spot.inTime;
      moveX = spot === null ? 0 : Math.max(-1, Math.min(1, (spot.x - ai.x) * 4));
    }
  } else {
    // Smooth natural strafing toward the opponent's X with organic imperfection
    const organicOffset =
      Math.sin(state.tick * 0.041 + aiTeam * 1.9) * 1.08 +
      Math.cos(state.tick * 0.019) * 0.42;
    // A slow side-to-side patrol across the whole court (period ~9s), so the AI never just
    // mirrors the opponent into one side / corner and keeps crossing the middle
    const patrol = Math.sin(state.tick * 0.011 + aiTeam * 2.3) * 2.4;
    let desiredX = opponent.x * 0.3 + patrol * 0.95 + organicOffset * 0.6;
    if (opponent.sunrayTimer > 0 && opponent.warriorId === 'sun') {
      // Demzo with Soul Siphon ready steps into reach of the Sunray and grabs it from there
      // (no need to stand in it); otherwise hide on the far edge
      desiredX = demzoCanGulpRay
        ? rayInReach
          ? ai.x
          : opponent.sunrayX
        : opponent.x >= 0
          ? PLAYER_MIN_X
          : PLAYER_MAX_X;
    } else if (warriorId === 'fastboy' && ai.speedOfSoundTimer > 0) {
      // Supersonic: sweep the whole baseline to flood every lane with Dash Balls (a raging
      // Boar: sweep across his huge body instead, to melt his shield)
      desiredX = meltsRage
        ? opponent.x + Math.sin(state.tick * 0.085 + aiTeam) * opponent.radius * 0.7
        : Math.sin(state.tick * 0.085 + aiTeam) * 3.7;
    } else if (warriorId === 'hentopius' && ai.tentacleWhipTimer > 0 && !ai.tentacleWhipResolved && ai.tentacleWhipBlockedAt < 0) {
      // Tentacle Slap winding out: its lane follows us, so steer it onto them
      desiredX = opponent.x + opponent.vx * 0.12;
    } else if (warriorId === 'hentopius' && ai.ultCooldown <= 0.4 && ai.tentacleWhipTimer <= 0) {
      // Tentacle Slap coming up: get to the lane it is cast from
      desiredX = hentopiusSlapX;
    } else if (
      warriorId === 'hentopius' &&
      (state.gameplayMode === 'classic' ? ai.qCooldown < 0.35 : ai.attackTimer < 0.45)
    ) {
      // Line up the 3-glob Ink burst (it hurts more with every stack)
      const lead = opponent.vx * 0.16;
      desiredX = opponent.x + lead + Math.sin(state.tick * 0.05) * 0.15;
    } else if (enemyRaging && warriorId !== 'boar') {
      if (meltsRage) {
        // Melt his shield: stand where our shots land on his (huge) body, a little off his center
        const side = ai.x >= opponent.x ? 1 : -1;
        const offset = Math.max(0.5, opponent.radius * 0.8);
        const spot = opponent.x + side * offset;
        desiredX = spot < PLAYER_MIN_X + 0.6 || spot > PLAYER_MAX_X - 0.6 ? opponent.x - side * offset : spot;
      } else if (gkParriesRage) {
        // Aegis up or ready (and time left for it to matter): stand where his mud, parried,
        // comes down on him
        desiredX = gkParrySpotX ?? opponent.x;
      } else {
        // Raging Boar: stay off his lane - take the side away from him (not the wall)
        const away = opponent.x >= ai.x ? -1 : 1;
        const far = opponent.x + away * 2.6;
        desiredX = far < PLAYER_MIN_X + 1 || far > PLAYER_MAX_X - 1 ? opponent.x - away * 2.6 : far;
      }
    } else if (huntWitch && !(warriorId === 'witch' && coverWinion)) {
      // Go through her guard: stand right in her lane (a Winion in the way just eats one
      // ball, and the next one gets through); a crawling Witch cannot step out of it
      desiredX = opponent.x + opponent.vx * 0.2;
    } else if (warriorId === 'witch' && coverWinion && (ai.ultCooldown <= 0 || ai.witchChanneling)) {
      // Ritual up or running (she crawls in it): sit behind the nearest Winion's lane (it tanks the next shot)
      desiredX = coverWinion.x;
    } else if (gkPunchX !== null) {
      // Trap set: wait at the punch edge for them
      desiredX = gkPunchX;
    } else if (gkPlantX !== null) {
      // Trap: go plant the sword at the wall away from them
      desiredX = gkPlantX;
    } else if (warriorId === 'demzo' && ai.ultCooldown <= 0.5 && ai.demzoHellfireCastTimer <= 0) {
      // Hellfire fans out into three lanes ~HELLFIRE_END_SPACING apart (center one on his x):
      // line a column up on them, so they have to run for a gap
      const lanes = [opponent.x, opponent.x - HELLFIRE_END_SPACING, opponent.x + HELLFIRE_END_SPACING].filter(
        (x) => x > PLAYER_MIN_X + 1 && x < PLAYER_MAX_X - 1,
      );
      desiredX = lanes.reduce((best, x) => (Math.abs(x - ai.x) < Math.abs(best - ai.x) ? x : best), opponent.x);
    } else if ((warriorId === 'sun' || warriorId === 'gods_knight') && ai.ultCooldown <= 0 && ai.gkCastTimer <= 0) {
      // Line up the Sunray / God's Hand (lining up near an edge turns it into the wall punch);
      // the fist lands late, so God's Knight leads them
      desiredX = warriorId === 'gods_knight' ? opponent.x + opponent.vx * GODS_HAND_TELEGRAPH_SEC * 0.7 : opponent.x;
    }
    // Keep off the walls (cornered = no dodge room) unless hiding from a Sunray on purpose
    const wallPad = opponent.sunrayTimer > 0 ? 0.35 : 1.0;
    let targetX = Math.max(PLAYER_MIN_X + wallPad, Math.min(PLAYER_MAX_X - wallPad, desiredX));
    // Never wander back into the lane of a ball we just sidestepped (that is what made the
    // AI jitter): if the spot we want is in an incoming lane, hold where we are while that is
    // clear (a Hellfire gap included), else park just outside the lane on our side
    const lanes = blockedLanes(threats, ai.radius, tune.dodgeMargin, Infinity);
    const laneAt = (x: number) => lanes.find(([a, b]) => x > a && x < b);
    const wanted = laneAt(targetX);
    if (wanted) {
      const here = laneAt(ai.x);
      if (!here) {
        // Crossing a lane to get there: wait on this side of it
        const between = lanes.some(([a, b]) => Math.min(ai.x, targetX) < b && Math.max(ai.x, targetX) > a);
        if (between) targetX = ai.x;
      } else {
        const edge = ai.x >= (here[0] + here[1]) / 2 ? here[1] + 0.05 : here[0] - 0.05;
        targetX = edge < PLAYER_MIN_X + 0.35 || edge > PLAYER_MAX_X - 0.35 ? ai.x : edge;
      }
    }
    const deltaX = targetX - ai.x;
    if (Math.abs(deltaX) > 0.16) {
      moveX = Math.max(-1, Math.min(1, deltaX * 1.75));
    }
  }
  moveX *= tune.moveScale;

  // Smooth the steering so the AI never flickers left/right ("blur"): ease from the speed it
  // is already moving at toward the wanted direction. Genuine emergencies react quickly;
  // everything else takes a few ticks, so a flip-flopping wish averages out to a calm drift.
  {
    // Measure against the speed she can actually reach right now (slows / digesting / casts)
    const reachable = Math.max(0.01, currentMoveSpeed(ai));
    const current = Math.max(-1, Math.min(1, ai.vx / reachable));
    const urgent =
      (primaryThreat !== null && primaryThreat.timeToArrival < 0.45) ||
      inBeam ||
      slapIncoming ||
      handEscapeX !== null ||
      swordHazardX !== null;
    moveX = current + (moveX - current) * (urgent ? 0.55 : 0.12);
    if (Math.abs(moveX) < 0.05) moveX = 0;
  }

  const aiHud = state.fightersHud[aiTeam];
  // Non-leap ultimates: warrior-specific triggers instead of reactive leaps
  if (!aiHud.ultLeap) {
    const ready = ai.ultCooldown <= 0 && state.tick > 40;
    const imminentHit = primaryThreat !== null && primaryThreat.timeToArrival < 0.32;
    switch (warriorId) {
      case 'sun': {
        // Rooted beam: avoid casting into an incoming ball; aligned, or healthy enough to trade
        const healthy = ai.hp / ai.maxHp >= 0.45;
        // An enemy Winion standing in their lane parries the beam outright: don't waste it
        const winionParry = state.winions.some(
          (w) => w.active && w.ownerTeam === opponentTeam && Math.abs(w.x - opponent.x) < 0.9,
        );
        const crawling = isSlowed(opponent);
        // A raging Boar: beam him only once he holds the midline (immune while dashing), with
        // Solar Wind up and plenty of Rage left to melt his shield (a broken shield ends the
        // Rage). Otherwise wait it out and beam him once he is home, swollen with no shield.
        const rageWait = enemyRaging && (!boarHolding || !meltsRage);
        // A ready Soul Siphon is no reason to wait: the beam is bait. Demzo gulps it, Sun cancels
        // after a soul or two (see the Sunray channel above) and Demzo walks off bigger, with
        // his Siphon spent.
        useUlt =
          ready &&
          !rageWait &&
          !imminentHit &&
          !opponentAirborne &&
          !winionParry &&
          (dxToOpponent < tune.aimTolerance + targetHalf ||
            (healthy && dxToOpponent < 2.6 + targetHalf) ||
            (crawling && dxToOpponent < 3.2)) &&
          skillRoll(11);
        break;
      }
      case 'hentopius': {
        // Tentacle Slap: cast from the slap lane (on them, or just off center on their side
        // so the sweep covers that whole half), never into an airborne target
        if (!ready || ai.tentacleWhipTimer > 0 || opponentAirborne) break;
        useUlt = Math.abs(ai.x - hentopiusSlapX) < 0.3 && !imminentHit && skillRoll(53);
        break;
      }
      case 'fastboy': {
        // Speed of Sound is hold-to-charge: he crawls while charging, and the run lasts as long
        // as E was held (at least SOS_MIN_CHANNEL_SEC, or it fizzles). The cramp after it is
        // the same either way, so a short run is only worth it to get out of trouble.
        const hitSoon = primaryThreat !== null && primaryThreat.timeToArrival < 0.6;
        // Danger right now: a Sunray on him, a ball about to land, a slap / God's Hand coming
        const danger = inBeam || hitSoon || slapIncoming || handEscapeX !== null;
        // Low enough that death is close: a short run is all it takes to get away
        const lowCap = Math.max(25, ai.maxHp * 0.3);
        const lowHp = ai.hp <= lowCap;
        // Trouble worth cutting the charge short for: the big hits, or a ball that would put
        // him in (or deeper into) the danger zone. A plain ball at healthy HP is tanked.
        const hurts =
          inBeam ||
          slapIncoming ||
          handEscapeX !== null ||
          (hitSoon && primaryThreat !== null && ai.hp - primaryThreat.proj.damage <= lowCap);
        if (ai.sosChanneling) {
          // Each charge picks its own length (weaker AIs settle for shorter runs on average)
          const chargeStart = state.tick - Math.round(ai.sosCharge * 60);
          const roll = tickNoise(chargeStart, 113);
          let holdFor = 1.1 + roll * (0.9 + tune.leapAccuracy * 1.0);
          if (lowHp) holdFor = SOS_MIN_CHANNEL_SEC + 0.05 + roll * 0.3;
          // In trouble: go the moment the charge counts (human error: weaker AIs notice late)
          const noticed = tickNoise(state.tick >> 3, 117) < 0.35 + tune.leapAccuracy * 0.65;
          if (hurts && noticed && ai.sosCharge >= SOS_MIN_CHANNEL_SEC) holdFor = 0;
          // About to die before the charge even counts: drop it (it fizzles, no cooldown) and
          // dodge on foot instead
          const untilMin = Math.max(0, SOS_MIN_CHANNEL_SEC - ai.sosCharge);
          const incoming =
            (inBeam ? (SUNRAY_TICK_DAMAGE / SUNRAY_TICK_SEC) * untilMin : 0) +
            (primaryThreat !== null && primaryThreat.timeToArrival < untilMin ? primaryThreat.proj.damage : 0);
          const bail = untilMin > 0 && incoming >= ai.hp && noticed;
          useUlt = !bail && ai.sosCharge < holdFor;
        } else {
          // Crawling while charging: only start when nothing is about to hit him, and not in
          // reach of a Sunray that is up (human error: weaker AIs start anyway)
          const calm =
            (primaryThreat === null || primaryThreat.timeToArrival > 1.1) && !danger;
          const sunrayRisk =
            opponent.warriorId === 'sun' &&
            (opponent.sunrayTimer > 0 || (opponent.ultCooldown <= 0.5 && dxToOpponent < 2.8));
          const careless = tickNoise(state.tick >> 5, 119) < tune.badTiming;
          // A raging Boar too late in his Rage to break: save the run for when he is home
          const rageWasted = enemyRaging && !meltsRage;
          useUlt =
            ready && ai.speedOfSoundTimer <= 0 && calm && (!sunrayRisk || careless) && !rageWasted && skillRoll(17);
        }
        break;
      }
      case 'demzo': {
        // Hellfire: three slow walls - fire once a column is lined up on them (human error:
        // weaker AIs fire it whenever, lined up or not)
        const laneOn = [0, -1, 1].some(
          (k) => Math.abs(ai.x + k * HELLFIRE_END_SPACING - opponent.x) < HELLFIRE_END_HALF_WIDTH + opponent.radius * 0.5,
        );
        const sloppy = tickNoise(state.tick >> 5, 103) < tune.badTiming * 0.6;
        // A raging Boar: only while he holds the line with time left to break his shield;
        // otherwise save it for when he is home, swollen with no shield
        const rageWasted = enemyRaging && (!boarHolding || !meltsRage);
        useUlt =
          ready &&
          !rageWasted &&
          ai.demzoHellfireCastTimer <= 0 &&
          !opponentAirborne &&
          !imminentHit &&
          (laneOn || sloppy || desperate) &&
          skillRoll(31);
        break;
      }
      case 'gods_knight': {
        // God's Hand: aligned for the slam, or at an edge while they hug that edge (2-unit punch)
        // The fist lands GODS_HAND_TELEGRAPH_SEC after the cast: line it up on where they are heading
        const slamAt = opponent.x + opponent.vx * GODS_HAND_TELEGRAPH_SEC * 0.7;
        const slamLined = Math.abs(ai.x) < GODS_HAND_EDGE_X && Math.abs(ai.x - slamAt) < GODS_HAND_RADIUS + opponent.radius * 0.3;
        const punchX = ai.x < 0 ? -GODS_HAND_PUNCH_X : GODS_HAND_PUNCH_X;
        const predictedX = opponent.x + opponent.vx * 0.3;
        const edgePunch =
          Math.abs(ai.x) >= GODS_HAND_EDGE_X &&
          Math.abs(opponent.x - punchX) <= GODS_HAND_PUNCH_HALF_WIDTH + opponent.radius * 0.6 &&
          Math.abs(predictedX - punchX) <= GODS_HAND_PUNCH_HALF_WIDTH + opponent.radius * 0.6;
        // A slowed target cannot sidestep the fist: slam a bit more loosely
        const crawling = isSlowed(opponent) && Math.abs(ai.x) < GODS_HAND_EDGE_X && dxToOpponent < GODS_HAND_RADIUS + opponent.radius;
        // Trap set (sword planted at the far wall): punch once they are in the edge zone
        const trapPunch =
          gkPunchX !== null &&
          Math.abs(ai.x) >= GODS_HAND_EDGE_X &&
          Math.abs(predictedX - punchX) <= GODS_HAND_PUNCH_HALF_WIDTH + opponent.radius * 0.8;
        // A raging Boar: the hand barely dents his Rage shield - parry his mud back into him
        // instead, and only follow up with the hand once a parried ball has cracked the shield,
        // while he holds the line and the fist still lands before the Rage runs out (after that
        // he dashes home immune: save it for him swollen at home)
        const rageHold =
          enemyRaging &&
          (opponent.boarRageShield >= BOAR_RAGE_SHIELD - 1e-6 ||
            !boarHolding ||
            rageLeft < GODS_HAND_TELEGRAPH_SEC + 0.15);
        useUlt =
          ready &&
          !rageHold &&
          ai.gkCastTimer <= 0 &&
          // Casting roots him for ~1s: not with a ball on the way (human error: sometimes anyway)
          (threats.length === 0 || tickNoise(state.tick >> 5, 79) < tune.badTiming * 0.5) &&
          // Setting the trap: save the hand for the edge punch (a slowed target is still fair game)
          (gkPlantX !== null || gkPunchX !== null ? trapPunch || crawling : slamLined || edgePunch || crawling) &&
          !imminentHit &&
          !opponentAirborne &&
          skillRoll(37);
        break;
      }
      case 'witch': {
        // Ritual (toggle, edge-triggered): while on she moves at 40% speed, every Q / W she
        // casts gets half its cooldown (no HP drain or end heal any more).
        // She abuses it: on the moment
        // it is ready, and kept on for as long as it lasts, only dropped to escape an attack she
        // cannot crawl out of.
        const sheltered = myWinions.some((w) => Math.abs(ai.x - w.x) < w.radius + 0.25);
        const unblockable =
          !sheltered &&
          ((opponent.sunrayTimer > 0 && opponent.sunrayPushTimer <= 0) ||
            opponent.demzoHellfireCastTimer > 0 ||
            state.projectiles.some((p) => p.ownerTeam !== aiTeam && p.burnShared === true));
        // Lane attacks that ignore the Winion and punish a crawling target: Tentacle Slap, God's Hand
        const laneSkillReady =
          (opponent.warriorId === 'hentopius' || opponent.warriorId === 'gods_knight') &&
          (opponent.ultCooldown <= 1.2 || opponent.tentacleWhipTimer > 0 || opponent.gkCastTimer > 0);
        if (ai.witchChanneling) {
          // Turn it off only for an area attack she cannot crawl out of: Sunray / Hellfire, or a
          // Tentacle Slap / God's Hand cast in her lane
          const laneX = opponent.tentacleWhipTimer > 0 ? opponent.tentacleLaneX : opponent.x;
          const inLane = Math.abs(ai.x - laneX) < 1.4;
          const laneAoE =
            inLane && ((opponent.tentacleWhipTimer > 0 && !opponent.tentacleWhipResolved) || opponent.gkCastTimer > 0);
          useUlt = unblockable || laneAoE;
          break;
        }
        const lethalInbound = threats.some(
          (t) => t.timeToArrival < 0.9 && (t.proj.pierce === true || t.proj.damage >= ai.hp),
        );
        // On whenever it is ready, unless she would be caught crawling: an area attack, a
        // lethal ball about to land, or a lane skill cast at her right now
        const laneSkillCasting = laneSkillReady && (opponent.tentacleWhipTimer > 0 || opponent.gkCastTimer > 0);
        // Start it from behind a Winion covering her lane (she crawls once it is on), or to heal
        // when low; once on, she keeps it on
        const covered = myWinions.some((w) => Math.abs(w.x - ai.x) < w.radius + 0.35);
        useUlt = ready && !unblockable && !lethalInbound && !laneSkillCasting && (covered || ai.hp < WITCH_RITUAL_LOW_HP);
        break;
      }
      case 'boar':
        // Rage: charge the midline as soon as it is up (immune on the way in); the
        // shared steering then strafes it to line up the 2x mud and dodge shots
        useUlt = ready && !aiHud.boarRaging && state.tick > 30 && !opponentAirborne;
        break;
      default:
        // Other aimed skills: fire when roughly lined up
        useUlt = ready && dxToOpponent < tune.aimTolerance + 0.6 && opponent.jumpTimer <= 0.2;
        break;
    }
  }

  // Aimed-leap warriors (Cat): every throw made mid-leap is aimed at the enemy, so leap on
  // offense too, not just to dodge: whenever the leap is up, timed so the next throw (both
  // Double Paw balls) leaves while airborne. Held back only when a ball in our lane would
  // arrive right as we land.
  const leapAims = aiHud.ultLeap && getWarriorDefinition(warriorId).leapAimsAttacks === true;
  const airAimed = leapAims && ai.jumpTimer > 0;
  if (leapAims && !useUlt && ai.ultCooldown <= 0 && ai.jumpTimer <= 0 && state.tick > 40 && !opponentAirborne) {
    const throwSoon =
      state.gameplayMode === 'classic'
        ? ai.qCooldown <= 0.25 && ai.throwLockout <= 0.25
        : ai.attackTimer > 0.04 && ai.attackTimer <= STANDARD_LEAP_DURATION_SEC - DOUBLE_PAW_DELAY_SEC - 0.15;
    const landsIntoBall =
      primaryThreat !== null &&
      primaryThreat.timeToArrival > STANDARD_LEAP_DURATION_SEC - 0.1 &&
      primaryThreat.timeToArrival < STANDARD_LEAP_DURATION_SEC + 0.35;
    // Human error: weaker AIs miss many of these offensive leap windows
    useUlt = throwSoon && !landsIntoBall && (desperate || tickNoise(state.tick >> 6, 59) < tune.leapAccuracy ** 3);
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
    return { moveX, ult: useUlt, taunt, q: false, w: false };
  }

  // Classic mode: manual Q (+ W per warrior)
  // vs Witch: a Winion in our lane is worth a ball too (it breaks her guard)
  const winionInLane = enemyWinions.some((w) => Math.abs(w.x - ai.x) < w.radius + 0.35);
  const aligned = dxToOpponent < tune.aimTolerance + targetHalf || (huntWitch && winionInLane);
  const pressureTick = state.tick % tune.pressureEvery === 0;
  const canThrow = !opponentAirborne && ai.throwLockout <= 0 && state.tick > 24;
  const supersonic = ai.speedOfSoundTimer > 0;
  const shieldUp = ai.gkShieldUp;
  // In her Ritual the Witch's Hex Bolts fly at the enemy's spot (no need to line up), but each
  // costs blood: only spend it on a target that cannot just sidestep (slowed or pinned on a wall)
  const pinned = opponent.x < PLAYER_MIN_X + 0.6 || opponent.x > PLAYER_MAX_X - 0.6;
  const ritualShot = ai.witchChanneling && (isSlowed(opponent) || pinned);
  const useQ =
    canThrow &&
    ai.qCooldown <= 0 &&
    (warriorId === 'gods_knight'
      ? // Sacred Sword (3.5s cooldown): aim it where they are heading, not just anywhere
        Math.abs(opponent.x + opponent.vx * 0.35 - ai.x) < tune.aimTolerance * 0.75 || pressureTick || gkPlantX !== null
      : aligned || pressureTick || supersonic || airAimed || ritualShot) &&
    // God's Knight trap: hold the sword until he is at the plant spot
    (gkPlantX === null || Math.abs(ai.x - gkPlantX) < 0.45);
  const sinceQ = CLASSIC_ATTACK_COOLDOWN - ai.qCooldown;
  const wReady = ai.wCooldown <= 0 && state.tick > 24;
  let secondaryW = canThrow && wReady && aligned;
  if (warriorId === 'sun') {
    // Solar Wind: it waits for the first ball, so arm it whenever it is ready
    secondaryW = wReady && !ai.sunWindArmed;
  } else if (warriorId === 'hentopius') {
    // Flick (toggle): arm it as a projectile closes in, a Tentacle Slap thrust nears our lane
    // or a Sunray sweeps onto us. Never pressed while armed (that would switch it off).
    secondaryW =
      wReady &&
      !deflecting &&
      ((primaryThreat !== null &&
        !primaryThreat.proj.isStuckSword &&
        primaryThreat.timeToArrival < 0.7 &&
        tickNoise(primaryThreat.proj.id, 43) < tune.leapAccuracy) ||
        (slapApexIn > 0.04 && slapApexIn < 0.5) ||
        (inBeam && opponent.sunrayPushTimer <= 0));
  } else if (warriorId === 'fastboy') {
    // Homing Ball finds its own way once past midcourt
    secondaryW = canThrow && wReady && skillRoll(23);
  } else if (warriorId === 'demzo') {
    // Soul Siphon (Classic; Standard's fires by itself): grab an active enemy Sunray in reach
    // at any HP, once he has reacted to it
    const rayAge = SUNRAY_DURATION_SEC - opponent.sunrayTimer;
    const grabRay = findSunrayGulpTarget(ai, opponent) !== null && rayAge >= tune.noticeDelay * 1.5;
    // A ball only when eating it is the best option (every soul also makes him bigger, an
    // easier target): it is about to hit and he can't step out of it in time, or he is low.
    // While saving Siphon for a Sunray it takes both. Human error: weaker AIs eat greedily.
    let eatBall = false;
    if (primaryThreat !== null && findSiphonTarget(ai, state.projectiles) === primaryThreat.proj) {
      const wouldHit = Math.abs(primaryThreat.arrivalX - ai.x) < ai.radius + primaryThreat.proj.radius + 0.15;
      const low = ai.hp < ai.maxHp * 0.35;
      const greedy = tickNoise(primaryThreat.proj.id, 143) < tune.badTiming * 0.5;
      eatBall = (wouldHit && (reserveSiphon ? dodgeFails && low : dodgeFails || low)) || greedy;
    }
    secondaryW = wReady && siphonReady && (grabRay || eatBall);
  } else if (warriorId === 'witch') {
    // Summon Winion: spammable (earlier ones stay) and its HP cost never kills (it stops at
    // 1 HP), so cast it whenever it is up
    secondaryW = wReady;
  } else if (warriorId === 'boar') {
    // Iron Hide: put the armor on whenever it is off and W is ready
    secondaryW = wReady && ai.hideState !== 'up';
  } else if (warriorId === 'gods_knight') {
    // Divine Aegis: raise it just before a deflectable ball arrives (vs Boar: never for his
    // plain mud - dodge that - but as soon as he rages: it waits up for his first boulder)
    secondaryW =
      wReady &&
      !shieldUp &&
      ((enemyRaging && !opponent.boarDashingHome) ||
        (primaryThreat !== null &&
          !gkSavesAegis &&
          !primaryThreat.proj.unblockableByShield &&
          primaryThreat.timeToArrival < 0.42 + (1 - tune.leapAccuracy) * 0.1) ||
        // ...or an enemy Tentacle Slap about to land in our lane
        (slapApexIn > 0.04 && slapApexIn < 0.5) ||
        // ...or an enemy Sunray sweeping onto us (the Aegis knocks it just off us)
        (inBeam && opponent.sunrayPushTimer <= 0));
  }
  // A gated W (Classic: e.g. Soul Siphon with nothing in reach) is never pressed
  const wGated = aiHud.wGateReason !== null;
  const useW = aiHud.hasSecondary
    ? secondaryW && !wGated
    : canThrow &&
    !useQ &&
    ai.wCooldown <= 0 &&
    sinceQ >= 0.17 &&
    sinceQ <= 0.29 &&
    // Mid-leap throws aim themselves: always follow up
    (airAimed ||
      (tickNoise(state.tick >> 4, 7) < tune.comboRate && Math.abs(ai.x - opponent.x) < tune.aimTolerance + 0.5));
  return { moveX, ult: useUlt, taunt, q: useQ, w: useW };
}

export function computeBotInput(
  state: Readonly<GameState>,
  botTeam: Team,
  difficulty: AiDifficulty = 'normal',
): PlayerInput {
  return computeAiInput(state, botTeam, 1 / 60, difficulty);
}
