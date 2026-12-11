import { createStandardKitWarrior } from './standardKit';

/**
 * Roster warriors translated from the original 2D project art.
 * All share the standard kit (identical mechanics); only names, taunt lines,
 * and the projectile visual key differ.
 */

export const DEMON_WARRIOR = createStandardKitWarrior({
  id: 'demon',
  name: 'Demon',
  projectileVisual: 'demon_magma',
  tauntLines: ['Feel the heat!', 'Hehehe~', 'Burn, baby!'],
  skillLabels: {
    q: { name: 'Magma Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Flame', shortLabel: 'QUICK' },
    e: { name: 'Hell Hop', shortLabel: 'LEAP' },
    r: { name: 'Cackle', shortLabel: 'TAUNT' },
  },
});

export const HENTOPIUS_WARRIOR = createStandardKitWarrior({
  id: 'hentopius',
  name: 'Hentopius',
  projectileVisual: 'hentopius_ink',
  tauntLines: ['¬‿¬', 'Ink-credible!', 'Too many arms!'],
  skillLabels: {
    q: { name: 'Ink Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Squirt', shortLabel: 'QUICK' },
    e: { name: 'Tentacle Hop', shortLabel: 'LEAP' },
    r: { name: 'Smug Look', shortLabel: 'TAUNT' },
  },
});

/** Called "Bear" in the select screen; the original project art also names him Broar */
export const BROAR_WARRIOR = createStandardKitWarrior({
  id: 'broar',
  name: 'Bear',
  projectileVisual: 'broar_boulder',
  tauntLines: ['OINK-RAWR!', 'Iron hide!', 'Come at me!'],
  skillLabels: {
    q: { name: 'Boulder Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Rock', shortLabel: 'QUICK' },
    e: { name: 'Stomp Leap', shortLabel: 'LEAP' },
    r: { name: 'Roar', shortLabel: 'TAUNT' },
  },
});

export const SUN_WARRIOR = createStandardKitWarrior({
  id: 'sun',
  name: 'Sun',
  projectileVisual: 'sun_orb',
  tauntLines: ['Shine on!', 'Feeling hot?', 'Rise and shine!'],
  skillLabels: {
    q: { name: 'Sun Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Flare', shortLabel: 'QUICK' },
    e: { name: 'Solar Leap', shortLabel: 'LEAP' },
    r: { name: 'Radiate', shortLabel: 'TAUNT' },
  },
});

export const FASTBOY_WARRIOR = createStandardKitWarrior({
  id: 'fastboy',
  name: 'FastBoy',
  projectileVisual: 'fastboy_spark',
  tauntLines: ['Fast!', 'Gotta zoom!', 'Catch me!'],
  skillLabels: {
    q: { name: 'Spark Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Zap', shortLabel: 'QUICK' },
    e: { name: 'Dash Leap', shortLabel: 'LEAP' },
    r: { name: 'Show Off', shortLabel: 'TAUNT' },
  },
});

export const GODS_KNIGHT_WARRIOR = createStandardKitWarrior({
  id: 'godsknight',
  name: "God's Knight",
  projectileVisual: 'knight_light',
  tauntLines: ['For glory!', 'Blocked!', 'Kneel!'],
  skillLabels: {
    q: { name: 'Light Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Smite', shortLabel: 'QUICK' },
    e: { name: 'Holy Leap', shortLabel: 'LEAP' },
    r: { name: 'Salute', shortLabel: 'TAUNT' },
  },
});

export const WITCH_WARRIOR = createStandardKitWarrior({
  id: 'witch',
  name: 'Witch',
  projectileVisual: 'witch_eye',
  tauntLines: ['Eye see you!', 'Hehehe!', 'Hex marks the spot!'],
  skillLabels: {
    q: { name: 'Eye Toss', shortLabel: 'TOSS' },
    w: { name: 'Quick Hex', shortLabel: 'QUICK' },
    e: { name: 'Broom Hop', shortLabel: 'LEAP' },
    r: { name: 'Cackle', shortLabel: 'TAUNT' },
  },
});
