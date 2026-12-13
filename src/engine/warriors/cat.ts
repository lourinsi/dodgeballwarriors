import {
  CAT_CLASSIC_Q_COOLDOWN_SEC,
  CAT_CLASSIC_W_COOLDOWN_SEC,
  CAT_LEAP_COOLDOWN_SEC,
  CAT_YARN_COOLDOWN_SEC,
} from '../constants';
import { createStandardKitWarrior } from './standardKit';

export const CAT_WARRIOR = createStandardKitWarrior({
  id: 'cat',
  name: 'Cat',
  projectileVisual: 'cat_yarn',
  taunts: ["I'm a cute kitten!", 'Meow~', 'Too slow!', 'Blep!~'],
  doubleShot: true,
  leapAimsAttacks: true,
  attackInterval: CAT_YARN_COOLDOWN_SEC,
  classicQCooldown: CAT_CLASSIC_Q_COOLDOWN_SEC,
  classicWCooldown: CAT_CLASSIC_W_COOLDOWN_SEC,
  innate: {
    name: 'Double Paw',
    description: `Automatically launches 2 yarn balls every ${CAT_YARN_COOLDOWN_SEC}s.`,
  },
  ultimate: {
    name: 'Cat Leap',
    shortLabel: 'LEAP',
    description:
      'Leaps high into the air to dodge all incoming attacks. Every yarn ball thrown while airborne is aimed straight at where the enemy stands.',
    maxCooldown: CAT_LEAP_COOLDOWN_SEC,
  },
});
