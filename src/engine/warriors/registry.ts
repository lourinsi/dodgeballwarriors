import type { WarriorDefinition } from '../types';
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
  return warriorId in WARRIOR_REGISTRY;
}

export function getWarriorDefinition(warriorId: string): WarriorDefinition {
  return WARRIOR_REGISTRY[warriorId] ?? CAT_WARRIOR;
}
