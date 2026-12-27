/**
 * God's Hand's tell as its SkillEntity carries it (`elapsed`, with `lead` and `pace` in its `data`), read the
 * same way by the sim (GODS_HAND_SKILL, pass1Skills.ts), the renderer (GodsHandLayer, GodsKnightRig) and the
 * AI's read of an enemy hand (tactics.findActiveCancelerThreat), so the fist is drawn, dodged and lands on
 * one clock. godsHandStrike is where it strikes, for the sim's cast and the AI weighing one.
 *
 * Unhurried, the arms rise for GODS_HAND_RAISE_SEC, then the fist falls for GODS_HAND_LAUNCH_SEC and lands
 * GODS_HAND_TELEGRAPH_SEC after the cast, where the enemy it locked onto stood on the cast. While a Skelly
 * Belly of his side has Requiem in effect (2v2), the fall alone runs REQUIEM_SKELETON_SPEED_MULT times as fast
 * (GameSimulation.requiemShotMult, read every tick: its `pace`); the raise, the linger and the cooldown (which
 * runs from the cast) never change. `lead` is the time the fall has gained: the hand is as far along as an
 * unhurried one `elapsed + lead` old (its progress age), and it still lingers GODS_HAND_LINGER_SEC once it has
 * landed. A hand nothing hurried never carries either field.
 */
import type { CourtGeometry } from '../court';
import { godsHandEdgeX, godsHandPunchX } from '../deathmatch';
import type { SkillEntityData } from '../skillEntity';
import {
  GODS_HAND_LAUNCH_SEC,
  GODS_HAND_LINGER_SEC,
  GODS_HAND_RAISE_SEC,
  GODS_HAND_TELEGRAPH_SEC,
} from '../warriors/constants/gods_knight_skills';

/**
 * Where a hand locked onto an enemy standing at `targetX` strikes, for good: right on him (`edge` 0, the slam),
 * or, if he stands in the edge zone, the punch at his edge (-1 / 1). Both the zone and the punch spot sit by the
 * side walls, scaling with the active court (2v2 wider court and 0.8x Deathmatch court alike).
 */
export function godsHandStrike(targetX: number, court: CourtGeometry): { x: number; edge: -1 | 0 | 1 } {
  if (Math.abs(targetX) < godsHandEdgeX(court)) return { x: targetX, edge: 0 };
  const edge = targetX < 0 ? -1 : 1;
  return { x: edge * godsHandPunchX(court), edge };
}

/** Seconds its fall has gained on its unhurried pace (0: never hurried; below 0 had a pace under 1 held it back) */
export function godsHandLead(data: Readonly<SkillEntityData>): number {
  const lead = data.lead;
  return typeof lead === 'number' && Number.isFinite(lead) ? lead : 0;
}

/** The pace its fall goes at, as the sim last read it (1: unhurried) */
export function godsHandPace(data: Readonly<SkillEntityData>): number {
  const pace = data.pace;
  return typeof pace === 'number' && pace > 0 ? pace : 1;
}

/**
 * How far along it is, as the age of an unhurried hand that far along: below GODS_HAND_RAISE_SEC its arms
 * rising, then its fall, GODS_HAND_TELEGRAPH_SEC its impact, the linger after. `elapsed` itself, exactly,
 * for a hand nothing hurried.
 */
export function godsHandProgressAge(elapsed: number, data: Readonly<SkillEntityData>): number {
  const lead = godsHandLead(data);
  return lead !== 0 ? elapsed + lead : elapsed;
}

/** Seconds until it lands at its fall's pace right now (0 once it has) */
export function godsHandImpactIn(elapsed: number, data: Readonly<SkillEntityData>): number {
  const age = godsHandProgressAge(elapsed, data);
  if (age >= GODS_HAND_TELEGRAPH_SEC) return 0;
  const pace = godsHandPace(data);
  if (age < GODS_HAND_RAISE_SEC) return GODS_HAND_RAISE_SEC - age + GODS_HAND_LAUNCH_SEC / pace;
  return (GODS_HAND_TELEGRAPH_SEC - age) / pace;
}

/**
 * The age of an unhurried hand landing at the same moment (GODS_HAND_TELEGRAPH_SEC less godsHandImpactIn):
 * what someone dodging it reads, as if it were any hand. Its progress age once it has landed, or whenever
 * its fall goes at the unhurried pace (`elapsed` itself, exactly, for a hand nothing hurried).
 */
export function godsHandImpactAge(elapsed: number, data: Readonly<SkillEntityData>): number {
  const age = godsHandProgressAge(elapsed, data);
  if (godsHandPace(data) === 1 || age >= GODS_HAND_TELEGRAPH_SEC) return age;
  return GODS_HAND_TELEGRAPH_SEC - godsHandImpactIn(elapsed, data);
}

/**
 * The sim's tick of a hand still in its tell (GODS_HAND_SKILL.onTick, `elapsed` already advanced by `dt`):
 * records its fall's `pace` (once it has ever been hurried) and adds what this step's share of the fall
 * gained at that pace to `lead`, never past its impact (it lands on the tick its progress age reaches
 * GODS_HAND_TELEGRAPH_SEC, no later), moving its expiry up by as much so it lingers GODS_HAND_LINGER_SEC
 * from there. A hand nothing hurries is never touched: its tell, impact tick and expiry as ever.
 */
export function advanceGodsHandFall(
  entity: { readonly elapsed: number; duration: number; data: SkillEntityData },
  dt: number,
  pace: number,
): void {
  if (pace !== 1 || entity.data.pace !== undefined) entity.data.pace = pace;
  if (pace === 1) return;
  const fallDt = entity.elapsed - Math.max(entity.elapsed - dt, GODS_HAND_RAISE_SEC);
  if (fallDt <= 0) return;
  const lead = Math.min(godsHandLead(entity.data) + fallDt * (pace - 1), GODS_HAND_TELEGRAPH_SEC - entity.elapsed);
  entity.data.lead = lead;
  entity.duration = GODS_HAND_TELEGRAPH_SEC + GODS_HAND_LINGER_SEC - lead;
}
