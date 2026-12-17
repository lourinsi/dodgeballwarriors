import {
  CAT_CLASSIC_Q_COOLDOWN_SEC,
  CAT_CLASSIC_W_COOLDOWN_SEC,
  CAT_LEAP_COOLDOWN_SEC,
  CAT_LEAP_DURATION_SEC,
  CAT_YARN_COOLDOWN_SEC,
} from './constants/cat_skills';
import { createStandardKitWarrior } from './standardKit';

export const CAT_WARRIOR = createStandardKitWarrior({
  id: 'cat',
  name: 'Cat',
  projectileVisual: 'cat_yarn',
  taunts: ["I'm a cute kitten!", 'Meow~', 'Too slow!', 'Blep!~'],
  doubleShot: true,
  leapAimsAttacks: true,
  leapRefreshesAttacks: true,
  leapDurationSec: CAT_LEAP_DURATION_SEC,
  attackInterval: CAT_YARN_COOLDOWN_SEC,
  classicQCooldown: CAT_CLASSIC_Q_COOLDOWN_SEC,
  classicWCooldown: CAT_CLASSIC_W_COOLDOWN_SEC,
  innate: {
    name: 'Double Paw',
    description: `Automatically launches 2 yarn balls every ${CAT_YARN_COOLDOWN_SEC}s.`,
  },
  primary: {
    name: 'Hairball',
    shortLabel: 'Hair',
    description: 'Hurls a hairball straight at your face.',
    attackType: 'projectile',
  },
  classicSecondary: {
    name: 'Yarnball',
    shortLabel: 'Yarn',
  },
  ultimate: {
    name: 'Cat Leap',
    shortLabel: 'LEAP',
    description:
      `Leaps high into the air for ${CAT_LEAP_DURATION_SEC}s, dodging all incoming attacks, and refreshes your throws: Q and W are ready again the moment you take off. Every yarn ball thrown while airborne is aimed straight at where the enemy stands. ${CAT_LEAP_COOLDOWN_SEC}s cooldown once you land.`,
    maxCooldown: CAT_LEAP_COOLDOWN_SEC,
  },
});
