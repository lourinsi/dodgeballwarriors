import { createStandardKitWarrior } from './standardKit';

export const CAT_WARRIOR = createStandardKitWarrior({
  id: 'cat',
  name: 'Cat',
  projectileVisual: 'cat_yarn',
  tauntLines: ["I'm a cute kitten!", 'Meow~', 'Too slow!', 'Blep!~'],
  skillLabels: {
    q: { name: 'Paw Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Paw', shortLabel: 'QUICK' },
    e: { name: 'Cat Leap', shortLabel: 'LEAP' },
    r: { name: 'Blep Taunt', shortLabel: 'BLEP' },
  },
});
