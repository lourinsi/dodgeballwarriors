import { CAT_LEAP_COOLDOWN_SEC } from '../constants';
import { createStandardKitWarrior } from './standardKit';

export const CAT_WARRIOR = createStandardKitWarrior({
  id: 'cat',
  name: 'Cat',
  projectileVisual: 'cat_yarn',
  taunts: ["I'm a cute kitten!", 'Meow~', 'Too slow!', 'Blep!~'],
  doubleShot: true,
  innate: {
    name: 'Double Paw',
    description: 'Automatically launches 2 yarn balls every second.',
  },
  ultimate: {
    name: 'Cat Leap',
    shortLabel: 'LEAP',
    description: 'Leaps high into the air to dodge all incoming attacks.',
    maxCooldown: CAT_LEAP_COOLDOWN_SEC,
  },
});
