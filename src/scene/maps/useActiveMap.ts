import { createContext, useContext } from 'react';
import { getMapDefinition, type ConcreteMapId, type MapDefinition } from '../../engine/maps';

/** The arena on screen, for the court and the lights (ActiveMapProvider sets it) */
export const ActiveMapContext = createContext<ConcreteMapId>('colosseum_classic');

export function useActiveMap(): MapDefinition {
  return getMapDefinition(useContext(ActiveMapContext));
}
