import { createContext } from 'react';

/**
 * Whether this fighter can be lent a teammate Fastboy's Quick Step (his Speed of Sound in a 2v2), so its rig
 * needs the electric aura: the meshes are only mounted where they can ever show.
 */
export const AllyStepAuraContext = createContext(false);
