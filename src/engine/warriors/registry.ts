import type { WarriorDefinition } from '../types';
import { CAT_WARRIOR } from './cat';

export const DEFAULT_WARRIOR_ID = 'cat';

export const WARRIOR_REGISTRY: Readonly<Record<string, WarriorDefinition>> = {
  [CAT_WARRIOR.id]: CAT_WARRIOR,
};

export function getWarriorDefinition(warriorId: string): WarriorDefinition {
  return WARRIOR_REGISTRY[warriorId] ?? CAT_WARRIOR;
}
