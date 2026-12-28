import type { FighterId, FighterState, MatchFormat, PlayerInput, Skeleton, SlotController, Team } from './types';
import { SKELETON_ENGAGE_RANGE } from './warriors/constants/skelly_belly_skills';
import { SOLAR_WIND_RADIUS } from './warriors/constants/sun_skills';

/**
 * Team play helpers: fighter slots, lineups, controller routing and enemy picks.
 *
 * Slots (FighterId) index `GameStateSnapshot.fighters`. A 1v1 has slots 0 (Team 0) and 1 (Team 1),
 * so every slot equals its team and every 1v1 code path reads exactly as before. A 2v2 adds slot 2
 * (Team 0's second warrior) and slot 3 (Team 1's): team = slot % 2.
 */

/** A slot's team */
export function teamOfSlot(slot: FighterId): Team {
  return (slot % 2) as Team;
}

/** Team A's / Team B's slots in a 2v2, first warrior first */
export const TEAM_SLOTS: readonly [readonly [FighterId, FighterId], readonly [FighterId, FighterId]] = [
  [0, 2],
  [1, 3],
];

/** The fighter slot that owns a projectile or a summon (2v2 tags it; in 1v1 it is fighters[ownerTeam]) */
export function ownerSlotOf(entity: { readonly ownerTeam: Team; readonly ownerSlot?: FighterId }): FighterId {
  return entity.ownerSlot ?? entity.ownerTeam;
}

/** True for a 2v2 match state (4 fighters) */
export function isTeamMatch(state: { readonly fighters: readonly unknown[] }): boolean {
  return state.fighters.length > 2;
}

export function matchFormatOf(state: { readonly fighters: readonly unknown[] }): MatchFormat {
  return isTeamMatch(state) ? '2v2' : '1v1';
}

/** Two warriors a side, first warrior first (Team A = Team 0 = Blue, Team B = Team 1 = Red) */
export interface TeamLineup {
  readonly teamA: readonly [string, string];
  readonly teamB: readonly [string, string];
}

/** A 2v2 lineup in slot order [A0, B0, A1, B1] (what GameSimulation takes) */
export function lineupToSlots(lineup: TeamLineup): [string, string, string, string] {
  return [lineup.teamA[0], lineup.teamB[0], lineup.teamA[1], lineup.teamB[1]];
}

/** Slot-ordered warrior ids [A0, B0, A1, B1] back to a lineup */
export function slotsToLineup(ids: readonly string[]): TeamLineup {
  return { teamA: [ids[0], ids[2]], teamB: [ids[1], ids[3]] };
}

/** A 2v2 slot's teammate slot (slot order [A0, B0, A1, B1]: 0 and 2 are Team A, 1 and 3 Team B) */
export function teammateSlotOf(slot: FighterId): FighterId {
  return slot ^ 2;
}

const TEAM_NAMES = ['A', 'B'] as const;

/**
 * Problems with a 2v2 lineup in slot order [A0, B0, A1, B1] (empty when valid; a 1v1 pair has none):
 * a team's two warriors must differ. One warrior on both teams is fine, and so is the same duo on
 * both sides (a mirror: isDuoMirror) where it is asked for. GameSimulation refuses any other lineup.
 */
export function validateTeamLineup(ids: readonly string[]): string[] {
  if (ids.length !== 4) return [];
  const problems: string[] = [];
  TEAM_SLOTS.forEach(([first, second], team) => {
    if (ids[first] === ids[second]) problems.push(`Team ${TEAM_NAMES[team]} has ${ids[first]} twice (a team's two warriors must differ)`);
  });
  return problems;
}

/**
 * The fighter slot of `team`'s lead local player, whose card, skill buttons and touch controls a 2v2 shows:
 * P1's, or P2's once P1 is down while P2 beside them fights on (and where P1 is not on the team). Null when
 * no local player is.
 */
export function leadSlotOf(
  controllers: readonly SlotController[],
  team: Team,
  isDown: (slot: FighterId) => boolean,
): FighterId | null {
  const slotOf = (player: SlotController): FighterId | null => TEAM_SLOTS[team].find((slot) => controllers[slot] === player) ?? null;
  const p1 = slotOf('p1');
  const p2 = slotOf('p2');
  if (p1 === null || p2 === null) return p1 ?? p2;
  return isDown(p1) && !isDown(p2) ? p2 : p1;
}

/** True when both teams of a 2v2 (slot order) field the same two warriors, in any order: {A, B} vs {A, B} */
export function isDuoMirror(ids: readonly string[]): boolean {
  if (ids.length !== 4) return false;
  const duo = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`);
  return duo(ids[0], ids[2]) === duo(ids[1], ids[3]);
}

/**
 * A warrior for 2v2 slot `slot` (lineup `ids` in slot order) drawn from `pool` with `random`: never
 * its teammate's, never one that makes the lineup a duo mirror while another pick avoids it, and,
 * with `avoidCurrent`, other than the slot's warrior now while another pick allows it.
 */
export function rollTeamSlotWarrior(
  ids: readonly string[],
  slot: FighterId,
  pool: readonly string[],
  random: () => number,
  avoidCurrent = false,
): string {
  const current = ids[slot];
  const allowed = pool.filter((id) => id !== ids[teammateSlotOf(slot)]);
  if (allowed.length === 0) return current;
  const mirrors = (id: string) => isDuoMirror(ids.map((other, s) => (s === slot ? id : other)));
  const fresh = (id: string) => !avoidCurrent || id !== current;
  const tiers = [
    allowed.filter((id) => fresh(id) && !mirrors(id)),
    allowed.filter((id) => !mirrors(id)),
    allowed.filter(fresh),
    allowed,
  ];
  const picks = tiers.find((tier) => tier.length > 0) ?? allowed;
  return picks[Math.min(picks.length - 1, Math.floor(random() * picks.length))];
}

/**
 * `ids` (slot order) with each same-team duplicate fixed: that team's second warrior becomes the
 * first `pool` warrior its teammate is not, a duo mirror avoided when the pool allows. A valid
 * lineup comes back as it was (a 1v1 pair too).
 */
export function repairTeamLineup(ids: readonly string[], pool: readonly string[]): string[] {
  const fixed = ids.slice();
  if (fixed.length !== 4) return fixed;
  for (const [first, second] of TEAM_SLOTS) {
    if (fixed[first] !== fixed[second]) continue;
    const options = pool.filter((id) => id !== fixed[first]);
    const pick = options.find((id) => !isDuoMirror(fixed.map((other, s) => (s === second ? id : other)))) ?? options[0];
    if (pick !== undefined) fixed[second] = pick;
  }
  return fixed;
}

/** Who drives each 2v2 slot, by team */
export interface TeamControllers {
  readonly teamA: readonly [SlotController, SlotController];
  readonly teamB: readonly [SlotController, SlotController];
}

/** Controllers in slot order [A0, B0, A1, B1] */
export function controllersToSlots(controllers: TeamControllers): [SlotController, SlotController, SlotController, SlotController] {
  return [controllers.teamA[0], controllers.teamB[0], controllers.teamA[1], controllers.teamB[1]];
}

export function slotsToControllers(slots: readonly SlotController[]): TeamControllers {
  return { teamA: [slots[0], slots[2]], teamB: [slots[1], slots[3]] };
}

/** Quick setups for the 2v2 controller grid */
export const TEAM_CONTROLLER_PRESETS = {
  /** You and an AI partner against two AIs */
  vsAi: { teamA: ['p1', 'ai'], teamB: ['ai', 'ai'] },
  /** Local co-op: both players on Team A against two AIs */
  coop: { teamA: ['p1', 'p2'], teamB: ['ai', 'ai'] },
  /** Local versus: each player leads a team with an AI partner */
  versus: { teamA: ['p1', 'ai'], teamB: ['p2', 'ai'] },
  /** Spectate four AIs */
  allAi: { teamA: ['ai', 'ai'], teamB: ['ai', 'ai'] },
} as const satisfies Record<string, TeamControllers>;

export type TeamControllerPreset = keyof typeof TEAM_CONTROLLER_PRESETS;

/**
 * Places `controller` into `slot` (slot order [A0, B0, A1, B1]). AI may fill any number of slots, but
 * P1 and P2 each drive exactly one fighter: a player put where the other player already is swaps the
 * two, and a player moved to a new slot leaves their old slot to the AI. Returns a new array.
 */
export function assignSlotController(
  slots: readonly SlotController[],
  slot: FighterId,
  controller: SlotController,
): SlotController[] {
  const next = slots.slice();
  if (slot < 0 || slot >= next.length) return next;
  const previous = next[slot];
  if (controller !== 'ai') {
    const elsewhere = next.findIndex((c, i) => c === controller && i !== slot);
    // P1 / P2 is already driving another fighter: that fighter takes over whoever was here
    if (elsewhere >= 0) next[elsewhere] = previous === controller ? 'ai' : previous;
  }
  next[slot] = controller;
  return normalizeSlotControllers(next);
}

/** Clears duplicate P1 / P2 assignments (the first one stays; later ones fall back to the AI) */
export function normalizeSlotControllers(slots: readonly SlotController[]): SlotController[] {
  const seen = new Set<SlotController>();
  return slots.map((c) => {
    if (c === 'ai') return c;
    if (seen.has(c)) return 'ai';
    seen.add(c);
    return c;
  });
}

/** Problems with a controller grid (empty when valid): each of P1 / P2 may drive one fighter at most */
export function validateSlotControllers(slots: readonly SlotController[]): string[] {
  const problems: string[] = [];
  for (const player of ['p1', 'p2'] as const) {
    const count = slots.filter((c) => c === player).length;
    if (count > 1) problems.push(`${player.toUpperCase()} is assigned to ${count} slots`);
  }
  return problems;
}

/**
 * The team every local player (P1 / P2) is on, or null when nobody plays (four AIs) or the two
 * players are on opposite teams: whose victory or defeat a 2v2 is
 */
export function localPlayersTeamOf(controllers: readonly SlotController[]): Team | null {
  let team: Team | null = null;
  for (let slot = 0; slot < controllers.length; slot++) {
    if (controllers[slot] === 'ai') continue;
    const t = teamOfSlot(slot);
    if (team !== null && team !== t) return null;
    team = t;
  }
  return team;
}

/**
 * One input per slot from each slot's controller: P1's input for P1's slot, P2's for P2's, and the AI
 * (asked only for its own slots, in slot order) for the rest.
 */
export function routeSlotInputs(
  controllers: readonly SlotController[],
  humans: { readonly p1: PlayerInput; readonly p2: PlayerInput },
  ai: (slot: FighterId) => PlayerInput,
): PlayerInput[] {
  return controllers.map((c, slot) => (c === 'p1' ? humans.p1 : c === 'p2' ? humans.p2 : ai(slot)));
}

/**
 * The living enemy fighter nearest to (x, z) for `team` (ties: the lower slot), or null when every
 * enemy is down. 1v1 always has exactly one enemy, so callers there never need this.
 */
export function nearestLivingEnemy<F extends FighterState>(
  fighters: readonly F[],
  team: Team,
  x: number,
  z: number,
): F | null {
  let best: F | null = null;
  let bestD2 = Infinity;
  for (const f of fighters) {
    if (f.team === team || f.hp <= 0) continue;
    const d2 = (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = f;
    }
  }
  return best;
}

/** A fighter's teammate in a 2v2 (null in 1v1) */
export function teammateOf(fighters: readonly FighterState[], fighter: Readonly<FighterState>): FighterState | null {
  for (const f of fighters) if (f.team === fighter.team && f.id !== fighter.id) return f;
  return null;
}

/** True while some warrior of `team` still stands */
export function teamAlive(fighters: readonly FighterState[], team: Team): boolean {
  for (const f of fighters) if (f.team === team && f.hp > 0) return true;
  return false;
}

/**
 * A shot's straight line reaches `body` (its hitbox crosses the body's circle on its way): where it
 * will be when it gets to the body's z line, or right now for a shot that is not moving along z (a
 * planted hazard). A shot flying away from the body never reaches it.
 */
export function shotReachesBody(
  shot: { readonly x: number; readonly z: number; readonly vx: number; readonly vz: number; readonly radius: number; readonly halfWidth?: number },
  body: { readonly x: number; readonly z: number; readonly radius: number },
): boolean {
  const reachX = body.radius + (shot.halfWidth ?? shot.radius);
  const reachZ = body.radius + shot.radius;
  const dz = body.z - shot.z;
  if (Math.abs(shot.vz) < 1e-6) return Math.abs(dz) <= reachZ && Math.abs(shot.x - body.x) <= reachX;
  const t = dz / shot.vz;
  // Already level with (or past) the body: it reaches it only if it overlaps it now
  if (t < 0) return Math.abs(dz) <= reachZ && Math.abs(shot.x - body.x) <= reachX;
  return Math.abs(shot.x + shot.vx * t - body.x) <= reachX;
}

/**
 * 2v2 reactive W scoping: an enemy shot flying strictly at `caster`'s teammate (its line reaches the
 * teammate's body and not the caster's) never sets off the caster's armed W. False in 1v1.
 */
export function shotStrictlyAtTeammate(
  shot: Parameters<typeof shotReachesBody>[0] & { readonly ownerTeam: Team },
  caster: Readonly<FighterState>,
  fighters: readonly FighterState[],
): boolean {
  if (fighters.length <= 2 || shot.ownerTeam === caster.team) return false;
  const ally = teammateOf(fighters, caster);
  if (!ally || ally.hp <= 0) return false;
  return shotReachesBody(shot, ally) && !shotReachesBody(shot, caster);
}

/**
 * The armed Sun whose Solar Wind acts on an enemy skeleton: its `target`, once it is in his field. 2v2: or
 * the target's teammate, whose field it is in while the way it walks reaches him too. One strictly after
 * the teammate neither sets his wind off nor is caught by it, as with shots (shotStrictlyAtTeammate).
 */
export function skeletonWindSun(
  skel: Readonly<Skeleton>,
  target: Readonly<FighterState>,
  fighters: readonly FighterState[],
): FighterState | null {
  const inField = (sun: Readonly<FighterState>) => {
    const dx = skel.x - sun.x;
    const dz = skel.z - sun.z;
    return sun.sunWindArmed && sun.hp > 0 && dx * dx + dz * dz <= SOLAR_WIND_RADIUS * SOLAR_WIND_RADIUS;
  };
  if (inField(target)) return target as FighterState;
  if (fighters.length <= 2 || skel.latched) return null;
  const ally = teammateOf(fighters, target);
  if (!ally || !inField(ally)) return null;
  const walk = { x: skel.x, z: skel.z, vx: skel.dirX, vz: skel.dirZ, radius: skel.radius + SKELETON_ENGAGE_RANGE };
  return shotReachesBody(walk, ally) ? ally : null;
}

/** `demzo` is gulping `sun`'s beam (1v1: any gulp, the only Sun he can face is the one enemy) */
export function gulpsSunrayOf(demzo: Readonly<FighterState>, sun: Readonly<FighterState>): boolean {
  return demzo.demzoGulpingSunray && (demzo.demzoGulpSunSlot ?? sun.id) === sun.id;
}

/**
 * The enemy a fighter faces for HUD reads and single-target aims: in 1v1 the only other fighter; in a
 * 2v2 the living enemy nearest to it (ties: the lower slot), or an enemy that is down once both are.
 * A Sunray gulp pairs a Demzo with the Sun whose beam he is drinking: they face each other.
 */
export function opponentOf<F extends FighterState>(fighters: readonly F[], fighter: Readonly<FighterState>): F {
  if (fighters.length <= 2) return fighters[fighter.team === 0 ? 1 : 0];
  if (fighter.demzoGulpingSunray && fighter.demzoGulpSunSlot !== undefined) return fighters[fighter.demzoGulpSunSlot];
  if (fighter.sunrayTimer > 0) {
    for (const f of fighters) if (f.team !== fighter.team && gulpsSunrayOf(f, fighter)) return f;
  }
  return nearestLivingEnemy(fighters, fighter.team, fighter.x, fighter.z) ?? fighters[fighter.team === 0 ? 1 : 0];
}
