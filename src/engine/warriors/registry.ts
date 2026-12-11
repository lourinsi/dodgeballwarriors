import type { WarriorDefinition } from '../types';
import { CAT_WARRIOR } from './cat';
import {
  BROAR_WARRIOR,
  DEMON_WARRIOR,
  FASTBOY_WARRIOR,
  GODS_KNIGHT_WARRIOR,
  HENTOPIUS_WARRIOR,
  SUN_WARRIOR,
  WITCH_WARRIOR,
} from './roster';

export const DEFAULT_WARRIOR_ID = 'cat';

/** Display order for warrior pickers */
export const WARRIOR_ROSTER: readonly WarriorDefinition[] = [
  CAT_WARRIOR,
  DEMON_WARRIOR,
  HENTOPIUS_WARRIOR,
  BROAR_WARRIOR,
  SUN_WARRIOR,
  FASTBOY_WARRIOR,
  GODS_KNIGHT_WARRIOR,
  WITCH_WARRIOR,
];

export const WARRIOR_REGISTRY: Readonly<Record<string, WarriorDefinition>> =
  Object.fromEntries(WARRIOR_ROSTER.map((w) => [w.id, w]));

export function isWarriorId(warriorId: string): boolean {
  return warriorId in WARRIOR_REGISTRY;
}

export function getWarriorDefinition(warriorId: string): WarriorDefinition {
  return WARRIOR_REGISTRY[warriorId] ?? CAT_WARRIOR;
}
