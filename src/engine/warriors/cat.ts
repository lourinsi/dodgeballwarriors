import {
  CAT_HAIRBALL_COOLDOWN_SEC,
  CAT_LEAP_COOLDOWN_SEC,
  CAT_LEAP_DODGE_HEAL,
  CAT_LEAP_DURATION_SEC,
  CAT_YARNBALL_COOLDOWN_SEC,
  CAT_YARN_PATCH_DPS,
  CAT_YARN_PATCH_DURATION_SEC,
  CAT_YARN_PATCH_HALF_WIDTH,
  CAT_YARN_PATCH_SLOW_MULT,
} from './constants/cat_skills';
import { STANDARD_ATTACK_DAMAGE } from '../constants';
import type { FighterState } from '../types';
import { createStandardKitWarrior } from './standardKit';

/**
 * Cat is in the air on her Cat Leap: no slow has any hold on her until she lands (or a God's Hand knocks
 * her down). The temporary ones ended as she leapt; the permanent ones (Ink, Poop) slow her again from there.
 */
export function isCatLeaping(fighter: Readonly<FighterState>): boolean {
  return fighter.warriorId === 'cat' && fighter.jumpTimer > 0;
}

export const CAT_WARRIOR = createStandardKitWarrior({
  id: 'cat',
  name: 'Cat',
  projectileVisual: 'cat_hairball',
  extraProjectileVisuals: ['cat_yarn'],
  taunts: ["I'm a cute kitten!", 'Meow~', 'Too slow!', 'Blep!~'],
  leapDurationSec: CAT_LEAP_DURATION_SEC,
  attackInterval: CAT_HAIRBALL_COOLDOWN_SEC,
  innate: {
    name: 'Hairball',
    description: `Automatically launches a Hairball straight down her lane every ${CAT_HAIRBALL_COOLDOWN_SEC}s.`,
  },
  primary: {
    name: 'Hairball',
    shortLabel: 'Hair',
    description: `Hurls a Hairball straight down her lane every ${CAT_HAIRBALL_COOLDOWN_SEC}s.`,
    attackType: 'projectile',
  },
  secondary: {
    name: 'Yarnball',
    shortLabel: 'Yarn',
    icon: '🧶',
    description: `Throws a Yarnball (${STANDARD_ATTACK_DAMAGE} dmg) straight down her lane, a beat after each Hairball. ${CAT_YARNBALL_COOLDOWN_SEC}s cooldown.`,
    attackType: 'projectile',
    maxCooldown: CAT_YARNBALL_COOLDOWN_SEC,
    onUse: (fighter, sim) => {
      sim.spawnProjectile(fighter, { offsetX: 0, visualType: 'cat_yarn', skillSlot: 'w' });
      return true;
    },
  },
  ultimate: {
    name: 'Cat Leap',
    shortLabel: 'LEAP',
    description: `Leaps for ${CAT_LEAP_DURATION_SEC}s, dodging attacks; each unique attack dodged heals ${CAT_LEAP_DODGE_HEAL} HP (a Tentacle Slap thrust + sweep counts once). Leaping ends every temporary slow on her and holds off the permanent ones (Ink, Poop) until she lands. God's Hand still hits her and knocks her down if it lands. At the top of the leap she lobs a Yarnball over court props at the enemy; it unravels into a Tangled Yarn Patch for ${CAT_YARN_PATCH_DURATION_SEC}s (${Math.round(2 * CAT_YARN_PATCH_HALF_WIDTH * 100) / 100} units wide on every court) that slows the enemy inside by ${Math.round((1 - CAT_YARN_PATCH_SLOW_MULT) * 100)}% and deals ${CAT_YARN_PATCH_DPS} dmg/s. Divine Aegis, Flick or a charging Boar's Rage sends the lob back as a Yarnball (${STANDARD_ATTACK_DAMAGE} dmg) at its landing; a grounded patch cannot be blocked. Soul Siphon can eat the lob before it lands, but not the patch. ${CAT_LEAP_COOLDOWN_SEC}s cooldown after landing.`,
    maxCooldown: CAT_LEAP_COOLDOWN_SEC,
  },
});
