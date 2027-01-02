import { computeAiInput } from '../ai';
import { aiCourtOf } from '../court';
import { opponentOf, ownerSlotOf, teamOfSlot, teammateOf } from '../teams';
import { REQUIEM_SKELETON_SPEED_MULT } from '../warriors/constants/skelly_belly_skills';
import { requiemInEffect } from '../warriors/skellyBelly';
import { loadoutOf } from './tactics';
import { mostUrgentThreat, teamFoeScore, teamTacticsInput } from './teamTactics';
import {
  createEmptyPlayerInput,
  type AiDifficulty,
  type FighterHookSummary,
  type FighterHud,
  type FighterId,
  type FighterState,
  type GameState,
  type GodsHandLock,
  type PlayerInput,
  type SkillEntitySnapshot,
  type Team,
  type Winion,
} from '../types';

/**
 * 2v2 AI: every AI-driven slot plays the 1v1 AI (trained network or scripted, exactly as in a 1v1)
 * against one enemy at a time. It reads a 1v1 view of the match (teamAiView): itself at
 * fighters[team], the enemy it is on at fighters[1 - team], every enemy attack still in sight (both
 * enemies' shots and skills are threats), its teammate's own skills and shots out of the way, and the
 * match's wider court. Team play (ai/teamTactics.ts) picks that enemy (threat first, then focus fire)
 * and moves it on calm footing. Nothing in the 1v1 AI changes: a 1v1 state goes straight through.
 */

/**
 * How much nearer (court units) the other living enemy must be before a 2v2 AI turns on them: it
 * keeps its man instead of flipping between two enemies that stand about as far away
 */
export const AI_TARGET_SWITCH_MARGIN = 1.0;

interface SlotViewMemory {
  /** The enemy slot this AI is on (null before its first look) */
  foeSlot: FighterId | null;
  /**
   * This slot's own view of the Winion pool (the same Winions): the AI keys its per-match memories
   * on the pool array, so each slot needs an array of its own that lasts the whole match
   */
  readonly winions: Winion[];
}

/** Per match (keyed by its Winion pool, which lives exactly as long as the match), per slot */
const viewMemory = new WeakMap<object, Map<FighterId, SlotViewMemory>>();

function slotMemory(state: Readonly<GameState>, slot: FighterId): SlotViewMemory {
  let bySlot = viewMemory.get(state.winions);
  if (!bySlot) {
    bySlot = new Map();
    viewMemory.set(state.winions, bySlot);
  }
  let memory = bySlot.get(slot);
  if (!memory) {
    memory = { foeSlot: null, winions: [] };
    bySlot.set(slot, memory);
  }
  return memory;
}

/**
 * The enemy a 2v2 AI slot plays. A Sunray gulp pairing always wins (opponentOf). Then an enemy whose
 * own attack is on us right now (teamTactics.threatOnSelf: a beam on us, a Rage or barrage aimed at
 * us, a Yarn Patch under us), so the 1v1 AI reads it and gets out of it. Otherwise the best
 * teamFoeScore: the nearest (the sim's own pick, and all Chill does), pulled at higher difficulties
 * toward a weak one and a pinned one; we stay on the enemy we are already on unless another scores AI_TARGET_SWITCH_MARGIN better.
 */
function pickFoe(
  state: Readonly<GameState>,
  self: Readonly<FighterState>,
  memory: SlotViewMemory,
  difficulty: AiDifficulty,
): FighterState {
  const fighters = state.fighters;
  const pick = opponentOf(fighters, self);
  const gulpPaired = self.demzoGulpingSunray || pick.demzoGulpingSunray;
  let foe = pick;
  if (!gulpPaired) {
    const threat = mostUrgentThreat(state, self);
    if (threat) {
      foe = threat;
    } else {
      let bestScore = Infinity;
      for (const enemy of fighters) {
        if (enemy.team === self.team || enemy.hp <= 0) continue;
        const score = teamFoeScore(state, self, enemy, difficulty);
        if (score < bestScore) {
          bestScore = score;
          foe = enemy;
        }
      }
      const locked = memory.foeSlot === null ? null : fighters[memory.foeSlot];
      if (locked && locked !== foe && locked.hp > 0 && locked.team !== self.team) {
        if (bestScore > teamFoeScore(state, self, locked, difficulty) - AI_TARGET_SWITCH_MARGIN) foe = locked;
      }
    }
  }
  memory.foeSlot = foe.id;
  return foe;
}

/** A SkillEntity snapshot seen from `view`: its owner (and linked warrior) renumbered to the view's teams */
function viewEntity(
  e: SkillEntitySnapshot,
  selfId: FighterId,
  team: Team,
): SkillEntitySnapshot {
  const ownerId = e.ownerId === selfId ? team : teamOfSlot(e.ownerId);
  const linked = e.links.linkedWarriorId;
  const linkedWarriorId = linked === undefined || linked === null ? linked : linked === selfId ? team : teamOfSlot(linked);
  if (ownerId === e.ownerId && linkedWarriorId === linked) return e;
  return { ...e, ownerId, links: { ...e.links, linkedWarriorId } };
}

/**
 * Fighter slot `slot`'s 1v1 view of a 2v2 match (a 1v1 state is returned as it is): fighters[team] is
 * that fighter, fighters[1 - team] the enemy it is on, and HUD / hook summaries follow them. Its own
 * SkillEntities read as its team's, every enemy one as the enemy's; its teammate's skills and shots
 * are left out (the 1v1 AI has no teammate to read them for), while every pooled summon on the court
 * stays in place. The fighters, projectiles and summons are the match's own objects (read-only). The
 * view carries the match's court (`court`), so the AI plays the whole 2v2 lane and its walls.
 */
export function teamAiView(state: Readonly<GameState>, slot: FighterId, difficulty: AiDifficulty = 'normal'): GameState {
  const fighters = state.fighters;
  if (fighters.length <= 2) return state as GameState;
  const self = fighters[slot];
  const memory = slotMemory(state, slot);
  const foe = pickFoe(state, self, memory, difficulty);
  return duelView(state, self, foe, memory.winions);
}

/**
 * What `self`'s God's Hand would do cast now: it locks onto the closest living enemy (as the sim picks him),
 * whoever this AI is on, and a Skelly Belly teammate's Requiem hurries its fall. Undefined: he has no hand.
 */
function handLockOf(state: Readonly<GameState>, self: Readonly<FighterState>): GodsHandLock | undefined {
  if (loadoutOf(self).E !== 'gods_hand') return undefined;
  const foe = opponentOf(state.fighters, self);
  const ally = teammateOf(state.fighters, self);
  return {
    foe,
    hooks: state.fighterHooks[foe.id],
    hud: state.fightersHud[foe.id],
    pace: ally !== null && ally.hp > 0 && requiemInEffect(ally) ? REQUIEM_SKELETON_SPEED_MULT : 1,
  };
}

/**
 * `self`'s 1v1 view of a 2v2 against `foe` (see teamAiView). `winions`: the array to show the Winion
 * pool in (a slot's own, which lasts the match: the AI keys its per-match memories on it).
 */
export function duelView(
  state: Readonly<GameState>,
  self: Readonly<FighterState>,
  foe: Readonly<FighterState>,
  winions: Winion[],
): GameState {
  const fighters = state.fighters;
  const team = self.team;
  const foeTeam: Team = team === 0 ? 1 : 0;
  const ally = teammateOf(fighters, self);
  const allyId = ally ? ally.id : -1;

  const viewFighters: FighterState[] = [];
  viewFighters[team] = self as FighterState;
  viewFighters[foeTeam] = foe as FighterState;
  const fightersHud: FighterHud[] = [];
  fightersHud[team] = state.fightersHud[self.id];
  fightersHud[foeTeam] = state.fightersHud[foe.id];
  const fighterHooks: FighterHookSummary[] = [];
  fighterHooks[team] = state.fighterHooks[self.id];
  fighterHooks[foeTeam] = state.fighterHooks[foe.id];

  const skillEntities: SkillEntitySnapshot[] = [];
  for (const e of state.skillEntities ?? []) {
    if (e.ownerId === allyId) continue;
    skillEntities.push(viewEntity(e, self.id, team));
  }
  const projectiles = state.projectiles.filter((p) => ownerSlotOf(p) !== allyId);
  const sunOrbLaunches = (state.sunOrbLaunches ?? []).filter((l) => ownerSlotOf(l) !== allyId);
  winions.length = 0;
  for (const w of state.winions) winions.push(w);

  return {
    ...state,
    match: fighters,
    fighters: viewFighters,
    fightersHud,
    fighterHooks,
    skillEntities,
    projectiles,
    sunOrbLaunches,
    winions,
    // Two fighters in the view, but the match's own (wider) court
    court: aiCourtOf(state),
    handLock: handLockOf(state, self),
  };
}

/** A 1v1 AI: the game's (computeAiInput) or another one with its signature (the scripted AI in the sims) */
export type DuelAiPolicy = (state: Readonly<GameState>, team: Team, dt: number, difficulty: AiDifficulty) => PlayerInput;

/**
 * The AI's input for one fighter slot. 1v1: computeAiInput for that team, unchanged. 2v2: the same
 * AI on that slot's 1v1 view (teamAiView), then team play's pass over it (teamTacticsInput: the
 * Sunray steered onto both enemies, calm-footing positioning); a knocked-out slot gets an idle input.
 */
export function computeSlotAiInput(
  state: Readonly<GameState>,
  slot: FighterId,
  dt: number,
  difficulty: AiDifficulty = 'normal',
  policy: DuelAiPolicy = computeAiInput,
): PlayerInput {
  if (state.fighters.length <= 2) return policy(state, teamOfSlot(slot), dt, difficulty);
  const self = state.fighters[slot];
  if (!self || self.hp <= 0) return createEmptyPlayerInput();
  const view = teamAiView(state, slot, difficulty);
  const input = policy(view, self.team, dt, difficulty);
  return teamTacticsInput(state, view, self, view.fighters[self.team === 0 ? 1 : 0], input, difficulty);
}
