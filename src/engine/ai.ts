import {
  CLASSIC_ATTACK_COOLDOWN,
  DOUBLE_PAW_DELAY_SEC,
  GODS_HAND_EDGE_X,
  GODS_HAND_PUNCH_HALF_WIDTH,
  GODS_HAND_PUNCH_X,
  GODS_HAND_RADIUS,
  PLAYER_MAX_X,
  PLAYER_MIN_X,
  TENTACLE_SLAP_HALF_WIDTH,
  TENTACLE_WINION_ABSORB,
  TENTACLE_WHIP_APEX_SEC,
  TENTACLE_SWEEP_HALF_WIDTH,
  TENTACLE_SWEEP_LENGTH,
  TENTACLE_SWEEP_SEC,
  ULT_WINION_ABSORB,
} from './constants';
import { currentMoveSpeed } from './movement';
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
import { STANDARD_LEAP_DURATION_SEC } from './warriors/standardKit';
import { sunrayBeam, sunrayHitsBody } from './warriors/sunray';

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
    trackSkill: 0.5,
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
    trackSkill: 0.85,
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
    trackSkill: 1,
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
  const warriorId = ai.warriorId;
  const dxToOpponent = Math.abs(ai.x - opponent.x);
  const opponentAirborne = opponent.jumpTimer > 0.2;
  /** One deterministic roll per ~0.5s window, so lower difficulties hesitate with skills */
  // Late and behind: stop hesitating, use every skill as soon as it is sensible
  const desperate = state.timeRemaining < 12 && ai.hp < opponent.hp;
  const skillRoll = (salt: number) => desperate || tickNoise(state.tick >> 5, salt) < tune.abilityRate;

  // Sun channeling Sunray: rooted, so moveX steers the beam onto the target's predicted lane
  if (ai.sunrayTimer > 0) {
    const lead = opponent.x + opponent.vx * 0.15;
    const wobble = (1 - tune.trackSkill) * Math.sin(state.tick * 0.13) * 1.6;
    const steer = Math.max(-1, Math.min(1, (lead + wobble - ai.sunrayX) * 2.4));
    return { moveX: steer * (0.55 + tune.trackSkill * 0.45), ult: false, taunt: null, q: false, w: false };
  }

  // Our own Winion (Witch): a stationary bodyguard that eats the first enemy shot through it
  // (an ultimate-class shot - Hellfire, a raging boulder - takes ULT_WINION_ABSORB of them)
  const myWinions = state.winions.filter((w) => w.active && w.ownerTeam === aiTeam);
  const winionGuards = (proj: Projectile): boolean =>
    myWinions.filter((w) => {
      // Still in front of the Winion, and its lane runs through it
      const ahead = (w.z - proj.z) * Math.sign(proj.vz) > -0.1;
      if (!ahead) return false;
      const t = (w.z - proj.z) / proj.vz;
      const xAt = proj.x + proj.vx * Math.max(0, t);
      return Math.abs(xAt - w.x) < w.radius + (proj.halfWidth ?? proj.radius) - 0.08;
    }).length >= (proj.isUltimate ? ULT_WINION_ABSORB - (proj.winionsDestroyed ?? 0) : 1);
  // The Winion nearest our lane (cover to heal behind)
  let coverWinion: (typeof myWinions)[number] | null = null;
  for (const w of myWinions) {
    if (!coverWinion || Math.abs(w.x - ai.x) < Math.abs(coverWinion.x - ai.x)) coverWinion = w;
  }

  // 1. Scan incoming opponent projectiles heading toward aiTeam's baseline
  //    (a stealthed eyeball cannot be seen; one our Winion will eat is no threat)
  const threats: IncomingThreat[] = [];
  for (const proj of state.projectiles) {
    if (proj.ownerTeam === aiTeam || proj.vz === 0 || proj.isInvisible) continue;
    if (winionGuards(proj)) continue;
    // Deep Hellfire columns arrive when their front edge does
    const tta =
      (ai.z - proj.z) / proj.vz - (proj.halfWidth !== undefined ? proj.radius / Math.abs(proj.vz) : 0);
    if (tta > -0.05 && tta < tune.reactionWindow) {
      threats.push({ proj, timeToArrival: tta });
    }
  }
  threats.sort((a, b) => a.timeToArrival - b.timeToArrival);

  const dodgeCorridor = ai.radius + 0.45 + tune.dodgeMargin;
  // Wide Hellfire walls count their half-width too
  const primaryThreat =
    threats.find((t) => Math.abs(t.proj.x - ai.x) < dodgeCorridor + (t.proj.halfWidth ?? 0)) ?? null;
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
      sunrayBeam(opponent.x, opponent.z, opponent.facingZ, opponent.sunrayX),
      ai.x,
      ai.z,
      ai.radius,
      tune.dodgeMargin * 0.6,
    );

  if (swordHazardX !== null && !primaryThreat) {
    const away = ai.x >= swordHazardX ? 1 : -1;
    moveX = away === 1 ? (PLAYER_MAX_X - ai.x < 0.9 ? -1 : 1) : ai.x - PLAYER_MIN_X < 0.9 ? 1 : -1;
  } else if (inBeam && !primaryThreat && !ai.gkShieldUp) {
    const roomLeft = ai.x - PLAYER_MIN_X;
    const roomRight = PLAYER_MAX_X - ai.x;
    const away = ai.x >= opponent.sunrayX ? 1 : -1;
    moveX = away === 1 ? (roomRight < 0.9 ? -1 : 1) : roomLeft < 0.9 ? 1 : -1;
    if (state.fightersHud[aiTeam].ultLeap && ai.ultCooldown <= 0 && ai.jumpTimer <= 0 && tickNoise(state.tick >> 4, 29) < tune.leapAccuracy * 0.6) {
      useUlt = true;
    }
  } else if (
    primaryThreat &&
    ((ai.gkShieldUp && !primaryThreat.proj.unblockableByShield) || deflecting)
  ) {
    // Divine Aegis / Tentacle Deflect is up: step into the ball to bat it back
    const deltaX = primaryThreat.proj.x - ai.x;
    moveX = Math.abs(deltaX) > 0.12 ? Math.max(-1, Math.min(1, deltaX * 3)) : 0;
  } else if (slapEscapeX !== null && !primaryThreat) {
    const deltaX = slapEscapeX - ai.x;
    moveX = Math.abs(deltaX) > 0.08 ? Math.sign(deltaX) : 0;
  } else if (primaryThreat) {
    const { proj, timeToArrival } = primaryThreat;
    const lateralGap = Math.abs(proj.x - ai.x);
    const hitDangerWidth = ai.radius + proj.radius + 0.16;

    // Reactive leap (Ult) over very close / unavoidable shots or multi-ball traps
    const multiBallPinch =
      threats.length >= 2 &&
      Math.abs(threats[0].proj.x - threats[1].proj.x) > 0.65 &&
      timeToArrival < 0.36;

    const wantsLeap =
      (timeToArrival > 0 && timeToArrival < tune.leapWindow && lateralGap < hitDangerWidth) ||
      multiBallPinch;
    // Decide once per projectile so chill AI doesn't re-roll every tick
    const takesLeap = tickNoise(proj.id, 3) < tune.leapAccuracy;

    if (ai.ultCooldown <= 0 && ai.jumpTimer <= 0 && wantsLeap && takesLeap) {
      useUlt = true;
    }

    // Steer toward the side with more court room when pinched, or away from the ball
    const roomLeft = ai.x - PLAYER_MIN_X;
    const roomRight = PLAYER_MAX_X - ai.x;

    if (Math.abs(ai.x - proj.x) > 0.22) {
      // Step away from the ball; only when the wall is right behind us (nowhere to go) do we
      // commit to slipping past it on the open side. (A "near a wall, run to the other side"
      // rule here used to flip direction every tick against a wall.)
      const away = ai.x > proj.x ? 1 : -1;
      const roomAway = away === 1 ? roomRight : roomLeft;
      // Pinned against the wall: hold still if the ball will miss, slip across only if it won't
      moveX = roomAway > 0.45 ? away : lateralGap < hitDangerWidth ? -away : 0;
    } else {
      moveX = roomRight >= roomLeft ? 1 : -1;
    }
  } else {
    // Smooth natural strafing toward the opponent's X with organic imperfection
    const organicOffset =
      Math.sin(state.tick * 0.041 + aiTeam * 1.9) * 1.08 +
      Math.cos(state.tick * 0.019) * 0.42;
    let desiredX = opponent.x * 0.82 + organicOffset;
    if (opponent.sunrayTimer > 0 && opponent.warriorId === 'sun') {
      // Enemy Sunray can't reach the far edges: hide on the side away from Sun
      desiredX = opponent.x >= 0 ? PLAYER_MIN_X : PLAYER_MAX_X;
    } else if (warriorId === 'fastboy' && ai.speedOfSoundTimer > 0) {
      // Supersonic: sweep the whole baseline to flood every lane with Dash Balls
      desiredX = Math.sin(state.tick * 0.085 + aiTeam) * 3.7;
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
    } else if (warriorId === 'witch' && coverWinion && (ai.ultCooldown <= 0 || ai.witchChanneling)) {
      // Ritual up or running (she crawls in it): sit behind the nearest Winion's lane (it tanks the next shot)
      desiredX = coverWinion.x;
    } else if ((warriorId === 'sun' || warriorId === 'gods_knight') && ai.ultCooldown <= 0) {
      // Line up the Sunray / God's Hand (lining up near an edge turns it into the wall punch)
      desiredX = opponent.x;
    }
    let targetX = Math.max(PLAYER_MIN_X + 0.35, Math.min(PLAYER_MAX_X - 0.35, desiredX));
    // Never wander back into the lane of a ball we just sidestepped (that is what made the
    // AI jitter): park just outside every incoming lane instead, on the side we are already on
    for (const t of threats) {
      const half = dodgeCorridor + (t.proj.halfWidth ?? 0) + 0.1;
      if (Math.abs(targetX - t.proj.x) < half) {
        const side = ai.x >= t.proj.x ? 1 : -1;
        const edge = t.proj.x + side * half;
        // No room on that side: stay put instead of crossing the lane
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
        const crawling = opponent.statuses.slowed > 0;
        useUlt =
          ready &&
          !imminentHit &&
          !opponentAirborne &&
          !winionParry &&
          (dxToOpponent < tune.aimTolerance || (healthy && dxToOpponent < 2.6) || (crawling && dxToOpponent < 3.2)) &&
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
        // Speed of Sound is hold-to-charge: hold E for a while (smarter AIs hold longer), then release
        if (ai.sosChanneling) {
          const holdFor = 1.2 + tune.leapAccuracy * 1.8;
          useUlt = ai.sosCharge < holdFor;
        } else {
          // Rooted while charging: only start when no ball is about to arrive
          const calm = primaryThreat === null || primaryThreat.timeToArrival > 1.1;
          // HP costs never kill (they stop at 1 HP), so low HP is no reason to hold back
          useUlt = ready && ai.speedOfSoundTimer <= 0 && calm && skillRoll(17);
        }
        break;
      }
      case 'demzo':
        // Hellfire: three slow walls - fire whenever free (not mid-digest), unless the target is airborne
        useUlt = ready && ai.demzoDigestTimer <= 0 && !opponentAirborne && !imminentHit && skillRoll(31);
        break;
      case 'gods_knight': {
        // God's Hand: aligned for the slam, or at an edge while they hug that edge (2-unit punch)
        const slamLined = Math.abs(ai.x) < GODS_HAND_EDGE_X && dxToOpponent < GODS_HAND_RADIUS + opponent.radius * 0.5;
        const punchX = ai.x < 0 ? -GODS_HAND_PUNCH_X : GODS_HAND_PUNCH_X;
        const predictedX = opponent.x + opponent.vx * 0.3;
        const edgePunch =
          Math.abs(ai.x) >= GODS_HAND_EDGE_X &&
          Math.abs(opponent.x - punchX) <= GODS_HAND_PUNCH_HALF_WIDTH + opponent.radius * 0.6 &&
          Math.abs(predictedX - punchX) <= GODS_HAND_PUNCH_HALF_WIDTH + opponent.radius * 0.6;
        // A slowed target cannot sidestep the fist: slam a bit more loosely
        const crawling = opponent.statuses.slowed > 0 && Math.abs(ai.x) < GODS_HAND_EDGE_X && dxToOpponent < GODS_HAND_RADIUS + opponent.radius;
        useUlt = ready && (slamLined || edgePunch || crawling) && !imminentHit && !opponentAirborne && skillRoll(37);
        break;
      }
      case 'witch': {
        // Ritual (toggle, edge-triggered): while on she crawls at 15% speed, every Q / W she
        // casts gets half its cooldown, and she loses 1 HP / 2s (never below 1: it ends itself
        // there); ending it heals a quarter HP per second it ran. She abuses it: on the moment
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
        useUlt = ready && !unblockable && !lethalInbound && !laneSkillCasting;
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
    useUlt = throwSoon && !landsIntoBall && (desperate || tickNoise(state.tick >> 6, 59) < 0.55 + tune.leapAccuracy * 0.45);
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
  const aligned = dxToOpponent < tune.aimTolerance;
  const pressureTick = state.tick % tune.pressureEvery === 0;
  const canThrow = !opponentAirborne && ai.throwLockout <= 0 && state.tick > 24;
  const supersonic = ai.speedOfSoundTimer > 0;
  const shieldUp = ai.gkShieldUp;
  const useQ =
    canThrow &&
    ai.qCooldown <= 0 &&
    !shieldUp &&
    !aiHud.gkSwordOut &&
    (aligned || pressureTick || supersonic || airAimed || warriorId === 'gods_knight');
  const sinceQ = CLASSIC_ATTACK_COOLDOWN - ai.qCooldown;
  const wReady = ai.wCooldown <= 0 && state.tick > 24;
  let secondaryW = canThrow && wReady && aligned;
  if (warriorId === 'sun') {
    // Sun Star: raise thorns when a ball is inbound (or occasionally to bait throws)
    secondaryW = wReady && (threats.length > 0 || (aligned && skillRoll(19)));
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
    // Soul Siphon: eat a ball that has crossed onto our half (W does nothing without one,
    // or at full HP)
    const onMyHalf = state.projectiles.some(
      (p) => p.ownerTeam !== aiTeam && !p.isStuckSword && (aiTeam === 0 ? p.z > 0 : p.z < 0),
    );
    secondaryW = wReady && ai.demzoDigestTimer <= 0 && ai.hp < ai.maxHp && onMyHalf;
  } else if (warriorId === 'witch') {
    // Summon Winion: spammable (earlier ones stay) and its HP cost never kills (it stops at
    // 1 HP), so cast it whenever it is up
    secondaryW = wReady;
  } else if (warriorId === 'boar') {
    // Iron Hide: put the armor on whenever it is off and W is ready
    secondaryW = wReady && ai.hideState !== 'up';
  } else if (warriorId === 'gods_knight') {
    // Divine Aegis: raise it just before a deflectable ball arrives
    secondaryW =
      wReady &&
      !shieldUp &&
      ((primaryThreat !== null &&
        !primaryThreat.proj.unblockableByShield &&
        primaryThreat.timeToArrival < 0.42 + (1 - tune.leapAccuracy) * 0.1) ||
        // ...or an enemy Tentacle Slap about to land in our lane
        (slapApexIn > 0.04 && slapApexIn < 0.5) ||
        // ...or an enemy Sunray sweeping onto us (the Aegis shoves it to the far edge)
        (inBeam && opponent.sunrayPushTimer <= 0));
  }
  const useW = aiHud.hasSecondary
    ? secondaryW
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
