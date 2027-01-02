import { aiCourtOf } from '../court';
import { STANDARD_ATTACK_RADIUS } from '../constants';
import { currentMoveSpeed, selfCastSpeedMult } from '../movement';
import { opponentOf, ownerSlotOf, teammateOf } from '../teams';
import type { AiDifficulty, FighterState, GameState, PlayerInput, Team } from '../types';
import { CAT_YARN_PATCH_DEPTH, CAT_YARN_PATCH_HALF_WIDTH } from '../warriors/constants/cat_skills';
import { HELLFIRE_END_SPACING } from '../warriors/constants/demzo_skills';
import { INK_GLOB_HALF_WIDTH } from '../warriors/constants/hentopius_skills';
import { SUNRAY_HALF_WIDTH } from '../warriors/constants/sun_skills';
import { sunReleaseShoulderSpot } from '../warriors/sun';
import {
  WITCH_RITUAL_DRAIN_HP,
  witchRitualContains,
  witchRitualEntryClock,
  witchRitualRadius,
} from '../warriors/constants/witch_skills';
import { fighterSunrayBeam, sunrayHitsBody } from '../warriors/sunray';
import {
  ballXAfter,
  enemyMudPuddle,
  enemyYarnPatch,
  eyeballKnown,
  hellfireAim,
  hellfireCovers,
  findActiveCancelerThreat,
  findActiveExtendingSweepEntity,
  isPinned,
  loadoutOf,
  plantedSwordLanes,
  plantedSwordReach,
  ritualStillPays,
  STEALTH_SENSE,
} from './tactics';

/**
 * 2v2 team play on top of each slot's 1v1 AI (ai/teamView.ts): who to play, and where to stand when
 * nothing is coming at us. Every rule is for every warrior alike, and a 1v1 never gets here.
 *
 * - Foe pick (teamFoeScore, threatOnSelf): an enemy whose own attack is on us right now (a Sunray
 *   beam on our body, a raging Boar's mud or a Speed of Sound barrage aimed at us, a Yarn Patch under
 *   us) is the one we play, so the 1v1 AI sees it and gets out of it. Otherwise the nearest, pulled
 *   toward the weaker one and a pinned one (focus fire), with AI_TARGET_SWITCH_MARGIN hysteresis.
 * - Calm footing only (calmFor: no enemy attack near us), a spot to walk to (teamSpotX), in order:
 *   1. a Sunray beam steered to catch both enemies at once (sunraySteerX);
 *   2. our teammate Witch's Ritual Circle: in while our cooldowns run and our HP can pay its drain,
 *      out once it can't (ritualSpotX);
 *   3. a wide shot lined up on both enemies when they bunch up: Ink, Hellfire (clusterSpotX);
 *   4. never standing inside our teammate (TEAM_SPREAD apart), but free to stay behind one who stands a
 *      step ahead (a Boar with Iron Hide on): a ball over both of us stops on them;
 *   5. alone against two, out of the second enemy's lane.
 */

/** Per-difficulty team play */
export interface TeamTuning {
  /** Focus fire, in court units of pull toward a weak or a pinned enemy (0: nearest) */
  readonly focus: number;
  /** Calm footing: the Ritual Circle in / out, spacing, 1v2 lanes */
  readonly positioning: boolean;
  /** Our teammate's Ritual Circle: not (back) in for less of it than the first ritual tick is worth (tactics.ritualStillPays) */
  readonly mindsRitualTick: boolean;
  /** A Sunray, Ink or Hellfire lined up on both enemies when they bunch up */
  readonly punishClusters: boolean;
}

/**
 * Chill plays its man and stands where its 1v1 AI puts it; Normal spaces out and uses the Ritual, whatever a step in
 * burns; Sweaty and Perfect mind that, and also focus fire and line wide shots up on two enemies at once.
 */
export const TEAM_TUNING: Readonly<Record<AiDifficulty, TeamTuning>> = {
  chill: { focus: 0, positioning: false, mindsRitualTick: false, punishClusters: false },
  normal: { focus: 0.5, positioning: true, mindsRitualTick: false, punishClusters: false },
  sweaty: { focus: 1, positioning: true, mindsRitualTick: true, punishClusters: true },
  perfect: { focus: 1, positioning: true, mindsRitualTick: true, punishClusters: true },
};

/** Focus fire pulls (court units at focus 1): a nearly KO'd enemy, a pinned one */
export const FOCUS_LOW_HP_PULL = 3.0;
export const FOCUS_PINNED_PULL = 2.0;

/**
 * Teammates keep this far apart on calm footing: side by side, not inside each other. No wider: walking
 * further off to split up costs more lined-up shots than the odd beam that catches both
 */
export const TEAM_SPREAD = 1.1;
/** A teammate at least this much nearer the center line than the other stands ahead: no need to split up */
const AHEAD_DEPTH = 0.4;
/** ...and stop walking back toward each other within this much more */
const TEAM_SPREAD_HOLD = 0.25;

/** Our teammate's Ritual Circle is worth its drain while this many seconds of our Q / W cooldowns run */
export const RITUAL_MIN_COOLDOWN_SEC = 1.5;
/** ...and our HP is at least this share of max; under RITUAL_LEAVE_HP_FRAC we step out */
export const RITUAL_MIN_HP_FRAC = 0.5;
export const RITUAL_LEAVE_HP_FRAC = 0.35;

/** Alone against two: keep this far off the second enemy's lane on calm footing */
const SECOND_LANE_CLEAR = 1.5;

/** Walking to a spot (steerTo) ends this close to it */
const STEER_REST = 0.16;

/** Nothing comes at us within this long (an enemy ball reaching our line near us) */
const CALM_HORIZON_SEC = 0.9;
/** ...nor passes closer than this beside our body */
const CALM_PAD = 1.0;

/** The Ritual Circle's radius: a skill size, the same on the wider 2v2 court */
const RITUAL_RADIUS = witchRitualRadius();


function livingEnemies(state: Readonly<GameState>, team: Team): FighterState[] {
  return state.fighters.filter((f) => f.team !== team && f.hp > 0);
}

/**
 * How urgently `enemy`'s own attack is on `self` right now (0: it isn't), for attacks the 1v1 AI
 * only reads off the enemy it plays: a Sunray beam on our body (3), a raging Boar's mud or a Speed
 * of Sound barrage aimed at us (the sim aims them at the enemy nearest the thrower: 2), a Tangled
 * Yarn Patch under us or landing on us (1).
 */
export function threatOnSelf(state: Readonly<GameState>, self: Readonly<FighterState>, enemy: Readonly<FighterState>): number {
  if (enemy.hp <= 0 || enemy.team === self.team) return 0;
  const fighters = state.fighters;
  if (enemy.sunrayTimer > 0) {
    const gulper = fighters.find((f) => f.team !== enemy.team && f.demzoGulpingSunray && f.demzoGulpSunSlot === enemy.id);
    const court = aiCourtOf(state);
    const beam = fighterSunrayBeam(enemy, gulper, court.halfWidth, court);
    if (sunrayHitsBody(beam, self.x, self.z, self.radius, 0.6)) return 3;
  }
  const aimedAtUs = opponentOf(fighters, enemy) === self;
  if (aimedAtUs && (enemy.boarRageTimer > 0 || enemy.boarDashingMid) && !enemy.boarDashingHome) return 2;
  if (aimedAtUs && enemy.speedOfSoundTimer > 0) return 2;
  if (
    state.sunOrbLaunches?.some((l) => {
      if (ownerSlotOf(l) !== enemy.id) return false;
      const shoulder = sunReleaseShoulderSpot(enemy, aiCourtOf(state), l.spinDir);
      return Math.abs(shoulder.x - self.x) < self.radius + STANDARD_ATTACK_RADIUS + CALM_PAD;
    })
  ) {
    return 2;
  }
  if (
    (enemy.yarnLobTimer > 0 || enemy.yarnPatchTimer > 0) &&
    Math.abs(self.z - enemy.yarnPatchZ) <= CAT_YARN_PATCH_DEPTH / 2 &&
    Math.abs(self.x - enemy.yarnPatchX) < CAT_YARN_PATCH_HALF_WIDTH + self.radius + 0.5
  ) {
    return 1;
  }
  return 0;
}

/**
 * How good a pick `enemy` is for `self` (lower is better): the distance to them, minus the focus
 * pulls (TEAM_TUNING.focus) toward a nearly KO'd one and a pinned one. With focus 0 it is the plain
 * distance (the nearest enemy, as the sim aims).
 */
export function teamFoeScore(
  state: Readonly<GameState>,
  self: Readonly<FighterState>,
  enemy: Readonly<FighterState>,
  difficulty: AiDifficulty,
): number {
  const dist = Math.hypot(enemy.x - self.x, enemy.z - self.z);
  const focus = TEAM_TUNING[difficulty].focus;
  if (focus <= 0) return dist;
  const pull =
    FOCUS_LOW_HP_PULL * (1 - Math.max(0, enemy.hp) / Math.max(1, enemy.maxHp)) +
    (isPinned(state, enemy) ? FOCUS_PINNED_PULL : 0);
  return dist - focus * pull;
}

/** The living enemy whose own attack is most urgently on `self` (null: none is) */
export function mostUrgentThreat(state: Readonly<GameState>, self: Readonly<FighterState>): FighterState | null {
  let best: FighterState | null = null;
  let bestLevel = 0;
  for (const enemy of livingEnemies(state, self.team)) {
    const level = threatOnSelf(state, self, enemy);
    if (level > bestLevel) {
      bestLevel = level;
      best = enemy;
    }
  }
  return best;
}

/**
 * Calm footing for `self`: no enemy ball reaches our line beside us within CALM_HORIZON_SEC, no
 * enemy beam is up, no God's Hand or Tentacle Slap is coming, no skeleton is on or near us, no Yarn
 * Patch is under us, and we are free to walk. Only then does team positioning move us (the 1v1
 * AI's dodging always comes first). `view` is our 1v1 view (its enemy skills read as the foe team's).
 * Nor while our own skill has us crawling: a walk would take most of it. A hidden eyeball only counts when we
 * kept track of it (`difficulty`).
 */
export function calmFor(
  state: Readonly<GameState>,
  view: Readonly<GameState>,
  self: Readonly<FighterState>,
  difficulty: AiDifficulty = 'normal',
): boolean {
  if (
    self.statuses.stunned > 0 ||
    self.knockbackTimer > 0 ||
    self.boarBrawlTimer > 0 ||
    self.demzoGulpingSunray ||
    self.jumpTimer > 0 ||
    self.inMudPuddle ||
    selfCastSpeedMult(self) < 1
  ) {
    return false;
  }
  const wallHalf = aiCourtOf(state).halfWidth;
  for (const p of state.projectiles) {
    if (p.ownerTeam === self.team) continue;
    if (p.isStuckSword) {
      if (difficulty !== 'chill') {
        const half = plantedSwordReach(p, self);
        if (half > 0 && Math.abs(p.x - self.x) < half + 0.85) return false;
      }
      continue;
    }
    if (p.vz === 0) continue;
    if (p.isInvisible === true && !eyeballKnown(view, self.team, p, STEALTH_SENSE[difficulty])) continue;
    const tta = (self.z - p.z) / p.vz;
    // (a Hellfire column is deep: on our line from its front edge until its back one is past us)
    const deep = p.halfWidth !== undefined ? (p.radius + self.radius) / Math.abs(p.vz) : 0;
    if (tta <= -Math.max(0.05, deep) || tta - deep > CALM_HORIZON_SEC) continue;
    if (Math.abs(ballXAfter(p, tta, 1, wallHalf) - self.x) < self.radius + (p.halfWidth ?? p.radius) + CALM_PAD) return false;
  }
  const foeTeam: Team = self.team === 0 ? 1 : 0;
  const court = aiCourtOf(state);
  if (
    state.sunOrbLaunches?.some((l) => {
      if (l.ownerTeam === self.team) return false;
      const sun = state.fighters[ownerSlotOf(l)];
      if (!sun || sun.hp <= 0) return false;
      const shoulder = sunReleaseShoulderSpot(sun, court, l.spinDir);
      return Math.abs(shoulder.x - self.x) < self.radius + STANDARD_ATTACK_RADIUS + CALM_PAD;
    })
  ) {
    return false;
  }
  if (findActiveCancelerThreat(view, foeTeam) || findActiveExtendingSweepEntity(view, foeTeam)) return false;
  for (const enemy of livingEnemies(state, self.team)) {
    if (enemy.sunrayTimer > 0 || threatOnSelf(state, self, enemy) > 0) return false;
  }
  for (const s of state.skeletons) {
    if (!s.active || s.ownerTeam === self.team) continue;
    if (Math.hypot(s.x - self.x, s.z - self.z) < 2.5) return false;
  }
  return true;
}

/** Seconds of our Q / W cooldowns a Ritual Circle would speed up (Standard: the auto-attack timer is our Q) */
function runningCooldownSec(state: Readonly<GameState>, self: Readonly<FighterState>): number {
  const q = state.gameplayMode === 'classic' ? self.qCooldown : Math.max(0, self.attackTimer);
  return Math.max(0, q) + Math.max(0, self.wCooldown);
}

/**
 * Our teammate Witch's Ritual Circle (2v2, see SHARED_TEAM_BUFFS: we pay its drain too): the spot
 * to walk to, inside it on our side of her while our cooldowns run (RITUAL_MIN_COOLDOWN_SEC) and our
 * HP can pay (RITUAL_MIN_HP_FRAC, and more than a few drains), just outside it once we are low
 * (RITUAL_LEAVE_HP_FRAC) or nothing runs, or (`mindsTick`) for a ritual tick that would buy us too little;
 * null when it has nothing to say.
 */
export function ritualSpotX(state: Readonly<GameState>, self: Readonly<FighterState>, mindsTick = true): number | null {
  if (self.warriorId === 'witch') return null;
  const witch = teammateOf(state.fighters, self);
  if (!witch || witch.warriorId !== 'witch' || witch.hp <= 0 || !witch.witchRitualActive) return null;
  const inside = witchRitualContains(self.x, self.z, witch.witchRitualX, witch.witchRitualZ);
  const dz = self.z - witch.witchRitualZ;
  const half = Math.sqrt(Math.max(0, RITUAL_RADIUS * RITUAL_RADIUS - dz * dz));
  if (half <= 0.3) return null;
  const side = self.x >= witch.x ? 1 : -1;
  const running = runningCooldownSec(state, self);
  const canPay = self.hp >= self.maxHp * RITUAL_MIN_HP_FRAC && self.hp > WITCH_RITUAL_DRAIN_HP * 4;
  const pays = !mindsTick || ritualStillPays(
    self, witch, witch.witchAllyDrainTimer ?? witchRitualEntryClock(), currentMoveSpeed(self, state.fighterHooks?.[self.id]),
  );
  if (inside && (self.hp < self.maxHp * RITUAL_LEAVE_HP_FRAC || running < RITUAL_MIN_COOLDOWN_SEC / 3 || !pays)) {
    return onCourt(state, witch.witchRitualX + side * (half + 0.35), witch.witchRitualX - side * (half + 0.35));
  }
  if (running >= RITUAL_MIN_COOLDOWN_SEC && canPay && pays) {
    return inside ? self.x : witch.witchRitualX + side * Math.max(0, half - 0.35);
  }
  return null;
}

/** `x`, or `other` when `x` is off the lane we can walk */
function onCourt(state: Readonly<GameState>, x: number, other: number): number {
  const { playerMinX, playerMaxX } = aiCourtOf(state);
  return x < playerMinX || x > playerMaxX ? other : x;
}

/** Where a shot `halfWidth` wide (each side) catches both bodies best, each by 0.2 at least; null: they are too far apart */
function coversBothAt(a: Readonly<FighterState>, b: Readonly<FighterState>, halfWidth: number): number | null {
  const reachA = halfWidth + a.radius - 0.2;
  const reachB = halfWidth + b.radius - 0.2;
  const from = Math.max(a.x - reachA, b.x - reachB);
  const to = Math.min(a.x + reachA, b.x + reachB);
  return from <= to ? (from + to) / 2 : null;
}

/**
 * A wide shot lined up on both enemies when they bunch up (calm footing, Sweaty / Perfect): the
 * spot that puts an Ink glob (Q, nearly ready) or the Hellfire fan (E, ready: its three columns
 * HELLFIRE_END_SPACING apart) over both of them, nearest first; null when they are too far apart.
 */
export function clusterSpotX(state: Readonly<GameState>, self: Readonly<FighterState>): number | null {
  const enemies = livingEnemies(state, self.team);
  if (enemies.length < 2) return null;
  const [a, b] = enemies;
  const loadout = loadoutOf(self);
  const classic = state.gameplayMode === 'classic';
  if (loadout.Q === 'ink' && (classic ? self.qCooldown < 0.35 : self.attackTimer < 0.45)) {
    const at = coversBothAt(a, b, INK_GLOB_HALF_WIDTH);
    if (at !== null) return at + ((a.vx + b.vx) / 2) * 0.16;
  }
  if (loadout.E === 'hellfire_firestorm' && self.ultCooldown <= 0.5 && self.demzoHellfireCastTimer <= 0) {
    // Lined up the way his cast rule wants it, on whichever of the two he plays, and still so STEER_REST off the
    // spot: on any other one he would stand there with it ready and never fire
    const court = aiCourtOf(state);
    let best: number | null = null;
    for (const anchor of [a.x, b.x]) {
      for (const k of [-1, 0, 1]) {
        const aim = hellfireAim(anchor - k * HELLFIRE_END_SPACING, self.siphonStacks, court.halfWidth);
        const at = aim.center;
        if (!hellfireCovers(aim, a.x, a.radius, STEER_REST) || !hellfireCovers(aim, b.x, b.radius, STEER_REST)) continue;
        if (best === null || Math.abs(at - self.x) < Math.abs(best - self.x)) best = at;
      }
    }
    if (best !== null) return best;
  }
  return null;
}

/**
 * Channeling a Sunray with both enemies close enough for one beam (Sweaty / Perfect): the baseline
 * x to steer the beam's crossing to (between them); null otherwise.
 */
export function sunraySteerX(state: Readonly<GameState>, self: Readonly<FighterState>): number | null {
  if (self.sunrayTimer <= 0) return null;
  const enemies = livingEnemies(state, self.team);
  if (enemies.length < 2) return null;
  if (enemies.some((e) => e.demzoGulpingSunray && e.demzoGulpSunSlot === self.id)) return null;
  const hasBlocker = (id: number) =>
    (state.skillEntities ?? []).some((e) => e.ownerId === id && e.state === 'active' && e.tags.includes('blocker'));
  const b0 = hasBlocker(enemies[0].id);
  const b1 = hasBlocker(enemies[1].id);
  if (b0 && b1) return null;
  if (b0 !== b1) {
    const open = b0 ? enemies[1] : enemies[0];
    const { playerMinX, playerMaxX } = aiCourtOf(state);
    return Math.max(playerMinX, Math.min(playerMaxX, open.x + open.vx * 0.15));
  }
  return coversBothAt(enemies[0], enemies[1], SUNRAY_HALF_WIDTH);
}

/**
 * The spot team play walks `self` to on calm footing (null: leave the 1v1 AI's move alone), and
 * whether it is a hold (stop walking toward our teammate) rather than a destination.
 */
export function teamSpotX(
  state: Readonly<GameState>,
  self: Readonly<FighterState>,
  foe: Readonly<FighterState>,
  baseMoveX: number,
  difficulty: AiDifficulty,
): { x: number; hold: boolean } | null {
  const tune = TEAM_TUNING[difficulty];
  if (!tune.positioning) return null;
  const ritual = ritualSpotX(state, self, tune.mindsRitualTick);
  if (ritual !== null) return { x: ritual, hold: false };
  if (tune.punishClusters) {
    const cluster = clusterSpotX(state, self);
    if (cluster !== null) return { x: cluster, hold: false };
  }
  const ally = teammateOf(state.fighters, self);
  if (ally && ally.hp > 0) {
    if (Math.abs(ally.z - self.z) >= AHEAD_DEPTH) return null;
    const gap = self.x - ally.x;
    const away = gap === 0 ? (self.id < ally.id ? -1 : 1) : Math.sign(gap);
    const court = aiCourtOf(state);
    const roomAway = away > 0 ? court.playerMaxX - self.x : self.x - court.playerMinX;
    if (Math.abs(gap) < TEAM_SPREAD && roomAway > 0.3) {
      // Aimed past STEER_REST: short of it, both stopped a hair too close and stood there, whatever they wanted
      const x = self.x + away * (TEAM_SPREAD - Math.abs(gap) + STEER_REST + 0.05);
      // (Already walking off, and faster: his own move stands)
      return baseMoveX * away > Math.abs(steerTo(self.x, x)) ? null : { x, hold: false };
    }
    // Standard auto-attacks continue from cover. In Classic, leave lane selection to the duel AI.
    if (state.gameplayMode === 'standard' && ally.warriorId === 'witch' && !ally.witchRitualActive && baseMoveX === 0) {
      let cover: number | null = null;
      let distance = 1;
      for (const guard of state.winions) {
        if (!guard.active || guard.ownerTeam !== self.team || (guard.z - self.z) * self.facingZ <= 0) continue;
        if ((guard.x - ally.x) * away < TEAM_SPREAD) continue;
        const dx = Math.abs(guard.x - self.x);
        if (dx < distance) {
          distance = dx;
          cover = guard.x;
        }
      }
      if (cover !== null) return { x: cover, hold: false };
    }
    if (Math.abs(gap) < TEAM_SPREAD + TEAM_SPREAD_HOLD && baseMoveX * away < 0) return { x: self.x, hold: true };
    return null;
  }
  // Alone against two: out of the second enemy's lane (toward the side of the one we play)
  const other = livingEnemies(state, self.team).find((e) => e !== foe);
  if (other && Math.abs(self.x - other.x) < SECOND_LANE_CLEAR) {
    const side = foe.x === other.x ? (self.x >= other.x ? 1 : -1) : Math.sign(foe.x - other.x);
    return { x: onCourt(state, other.x + side * SECOND_LANE_CLEAR, other.x - side * SECOND_LANE_CLEAR), hold: false };
  }
  return null;
}

/** Walk toward `x` (full speed when well off it, easing in), the scripted AI's own steering */
function steerTo(selfX: number, x: number): number {
  const delta = x - selfX;
  return Math.abs(delta) > STEER_REST ? Math.max(-1, Math.min(1, delta * 1.75)) : 0;
}

/**
 * The team-play pass over one slot's 1v1 AI input (2v2 only): the Sunray steered onto both enemies,
 * then calm-footing positioning (teamSpotX). Never touches Q / W / E presses: when and what to cast
 * stays the 1v1 AI's call.
 */
export function teamTacticsInput(
  state: Readonly<GameState>,
  view: Readonly<GameState>,
  self: Readonly<FighterState>,
  foe: Readonly<FighterState>,
  input: PlayerInput,
  difficulty: AiDifficulty,
): PlayerInput {
  if (state.phase !== 'playing' || state.status !== 'playing') return input;
  const tune = TEAM_TUNING[difficulty];
  if (tune.punishClusters) {
    const steer = sunraySteerX(state, self);
    if (steer !== null) return { ...input, moveX: Math.max(-1, Math.min(1, (steer - self.sunrayX) * 2.4)) };
  }
  if (self.sunrayTimer > 0 || !tune.positioning || !calmFor(state, view, self, difficulty)) return input;
  const spot = teamSpotX(state, self, foe, input.moveX, difficulty);
  if (spot === null) return input;
  // Never through an enemy Mud Puddle, Yarn Patch, or planted Sacred Sword to get there
  const onTheWay = (p: { a: number; b: number } | null) =>
    p !== null && Math.max(self.x, spot.x) > p.a && Math.min(self.x, spot.x) < p.b;
  if (!spot.hold && (onTheWay(enemyMudPuddle(view, self.team)) || onTheWay(enemyYarnPatch(view, self.team)))) return input;
  if (
    !spot.hold &&
    difficulty !== 'chill' &&
    plantedSwordLanes(view, self.team).some((lane) => onTheWay(lane))
  ) {
    return input;
  }
  const moveX = spot.hold ? 0 : steerTo(self.x, spot.x);
  return moveX === input.moveX ? input : { ...input, moveX };
}
