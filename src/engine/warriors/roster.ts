import { createStandardKitWarrior } from './standardKit';

/**
 * Roster warriors still on the shared preview kit (no dedicated skills yet).
 * All share the standard kit (identical mechanics); only names and the
 * projectile visual key differ.
 */

export const WITCH_WARRIOR = createStandardKitWarrior({
  id: 'witch',
  name: 'Witch',
  projectileVisual: 'witch_eye',
  taunts: ['Eye see you!', 'Hehehe!', 'Hex marks the spot!'],
  ultimate: { name: 'Broom Hop', shortLabel: 'LEAP' },
});
