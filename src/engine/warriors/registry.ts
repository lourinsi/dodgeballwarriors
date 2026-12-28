import { CLASSIC_ATTACK_COOLDOWN } from '../constants';
import type { SkillEntityTag } from '../skillEntity';
import type { FighterLoadout, GameplayMode, WarriorDefinition, WarriorLoadout } from '../types';
import { BOAR_WARRIOR } from './boar';
import { CAT_WARRIOR } from './cat';
import { FASTBOY_WARRIOR } from './fastboy';
import { HENTOPIUS_WARRIOR } from './hentopius';
import { DEMZO_WARRIOR } from './demzo';
import { GODS_KNIGHT_WARRIOR } from './godsKnight';
import { WITCH_WARRIOR } from './witch';
import { SUN_WARRIOR } from './sun';
import { SKELLY_BELLY_WARRIOR } from './skellyBelly';

export const DEFAULT_WARRIOR_ID = 'cat';

const PASS1_MIGRATED_SKILL_IDS: ReadonlySet<string> = new Set([
  'divine_aegis',
  'flick',
  'tentacle_slap',
  'gods_hand',
]);

const PASS1_SKILL_TAGS: Readonly<Record<string, readonly SkillEntityTag[]>> = {
  divine_aegis: ['blocker'],
  flick: ['reflector'],
  tentacle_slap: ['extending', 'sweep'],
  gods_hand: ['canceler', 'unblockable', 'undodgeable'],
};

/** Normalizes a human-readable skill display name into a canonical snake_case `skillId`. */
export function toCanonicalSkillId(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function buildWarriorLoadout(def: WarriorDefinition): WarriorLoadout {
  const qName = def.primary?.name ?? 'Throw';
  const qSkillId = toCanonicalSkillId(qName);
  const eName = def.ultimate.name;
  const eSkillId = toCanonicalSkillId(eName);
  const wEntry = def.secondary
    ? (() => {
        const wSkillId = toCanonicalSkillId(def.secondary.name);
        return {
          skillId: wSkillId,
          name: def.secondary.name,
          slot: 'W' as const,
          attackType: def.secondary.attackType,
          maxCooldown: def.secondary.maxCooldown,
          tags: PASS1_SKILL_TAGS[wSkillId] ?? [],
          usesSkillEntity: PASS1_MIGRATED_SKILL_IDS.has(wSkillId),
        };
      })()
    : null;

  return {
    Q: {
      skillId: qSkillId,
      name: qName,
      slot: 'Q',
      attackType: def.primary?.attackType ?? 'projectile',
      maxCooldown: def.secondary ? def.attackInterval : (def.classicQCooldown ?? CLASSIC_ATTACK_COOLDOWN),
      tags: PASS1_SKILL_TAGS[qSkillId] ?? ['projectile'],
      usesSkillEntity: PASS1_MIGRATED_SKILL_IDS.has(qSkillId),
    },
    W: wEntry,
    E: {
      skillId: eSkillId,
      name: eName,
      slot: 'E',
      attackType: def.ultimate.attackType,
      maxCooldown: def.ultimate.maxCooldown,
      tags: PASS1_SKILL_TAGS[eSkillId] ?? [],
      usesSkillEntity: PASS1_MIGRATED_SKILL_IDS.has(eSkillId),
    },
  };
}

/** Display order for warrior pickers */
export const WARRIOR_ROSTER: readonly WarriorDefinition[] = [
  CAT_WARRIOR,
  SUN_WARRIOR,
  HENTOPIUS_WARRIOR,
  FASTBOY_WARRIOR,
  BOAR_WARRIOR,
  DEMZO_WARRIOR,
  GODS_KNIGHT_WARRIOR,
  WITCH_WARRIOR,
  SKELLY_BELLY_WARRIOR,
];

for (const def of WARRIOR_ROSTER) {
  def.loadout = buildWarriorLoadout(def);
}

/** Warriors with finished kits: selectable, and the pool for a Random AI opponent */
export const PLAYABLE_WARRIOR_IDS: readonly string[] = [
  'cat',
  'sun',
  'hentopius',
  'fastboy',
  'boar',
  'demzo',
  'gods_knight',
  'witch',
  'skelly_belly',
];

export const WARRIOR_REGISTRY: Readonly<Record<string, WarriorDefinition>> =
  Object.fromEntries(WARRIOR_ROSTER.map((w) => [w.id, w]));

export function isWarriorId(warriorId: string): boolean {
  return Object.hasOwn(WARRIOR_REGISTRY, warriorId);
}

export function getWarriorDefinition(warriorId: string): WarriorDefinition {
  return WARRIOR_REGISTRY[warriorId] ?? CAT_WARRIOR;
}

export function getWarriorLoadout(warriorId: string): WarriorLoadout {
  const def = getWarriorDefinition(warriorId);
  if (!def.loadout) def.loadout = buildWarriorLoadout(def);
  return def.loadout;
}

export function createFighterLoadout(warriorId: string, mode: GameplayMode): FighterLoadout {
  const def = getWarriorDefinition(warriorId);
  const loadout = getWarriorLoadout(warriorId);
  const wId = loadout.W
    ? loadout.W.skillId
    : mode === 'classic'
      ? toCanonicalSkillId(def.classicSecondary?.name ?? 'Throw')
      : null;
  return {
    Q: loadout.Q.skillId,
    W: wId,
    E: loadout.E.skillId,
  };
}
