import { WITCH_RITUAL_COOLDOWN_MULT } from './warriors/constants/witch_skills';

/**
 * 2v2 shared buffs and debuffs follow one rule: shared benefit = shared cost.
 *
 * Every engine effect that reaches a teammate goes through `teammateOf` (or a scoped modifier) and
 * is one of two kinds:
 * - scoping: it only decides who a skill may act on, and no benefit changes hands;
 * - a shared buff: registered below with what each side pays. A teammate who benefits pays a share
 *   of the source's own trade, sized by how much of the benefit they get. That cost can knock its
 *   payer out only if the source's own 1v1 cost can.
 *
 * `npm test` holds the engine to this (the "2v2 shared buffs" suite):
 * - every `teammateOf(` / `addModifier(` call site in src/engine carries a `team-aware:` tag;
 * - each `team-aware: shared-buff:<id>` tag names an entry below, and each entry is tagged somewhere;
 * - each entry's 2v2 suite checks that both sides pay.
 * Physical cover (Winions, Bone Walls, Mr. Eyeball shots) is not a buff: a teammate behind it gets
 * the same block anyone standing there would, and its owner pays only a cooldown. Nor is a debuff on
 * the enemy: Ink (GameSimulation.inkedHitDamage) makes an inked enemy take +1 per stack from every
 * enemy hit, Hentopius's teammate's included, but his Ink costs him only a cooldown, so there is no
 * trade to share. It never amplifies HP a fighter pays itself (the Ritual drain).
 */
export interface SharedTeamBuff {
  /** The tag id: `team-aware: shared-buff:<id>` marks each engine site that applies it */
  readonly id: string;
  readonly warriorId: string;
  readonly skill: string;
  /** What the teammate gets */
  readonly benefit: string;
  /** What the source pays for it (the 1v1 rule, unchanged) */
  readonly sourceCost: string;
  /** What the teammate pays: their share of the source's trade */
  readonly allyCost: string;
}

export const SHARED_TEAM_BUFFS: readonly SharedTeamBuff[] = [
  {
    id: 'witch_ritual',
    warriorId: 'witch',
    skill: 'E Cursed Ritual Circle',
    benefit: 'Q / W / auto-attack cooldowns tick at 1 / WITCH_RITUAL_COOLDOWN_MULT while standing in her circle',
    sourceCost: 'WITCH_RITUAL_DRAIN_HP a WITCH_RITUAL_FIRST_TICK_SEC after each step in, then every WITCH_RITUAL_DRAIN_SEC inside, never below 1 HP',
    allyCost:
      'the same drain, on its own clock, with its cadence scaled by ritualAllyCostShare ' +
      '(1 while both get WITCH_RITUAL_COOLDOWN_MULT); never below 1 HP',
  },
];

/** Cooldown seconds a Ritual multiplier wins per second inside: cooldowns tick at 1 / mult (0.5: +1 s a second) */
export function ritualCooldownGainPerSec(mult: number): number {
  return 1 / mult - 1;
}

/**
 * The share of the Witch's HP trade her teammate pays while her circle buffs them: the speed-up they
 * get (`allyMult`) over the one she pays for (WITCH_RITUAL_COOLDOWN_MULT). Their drain clock runs at
 * this rate, so the HP per drain stays WITCH_RITUAL_DRAIN_HP. Both get WITCH_RITUAL_COOLDOWN_MULT,
 * so today the share is exactly 1, the same drain at the same pace.
 */
export function ritualAllyCostShare(allyMult: number): number {
  const witchGain = ritualCooldownGainPerSec(WITCH_RITUAL_COOLDOWN_MULT);
  return witchGain > 0 ? Math.max(0, ritualCooldownGainPerSec(allyMult)) / witchGain : 0;
}
