import type { AttackType } from '../engine/types';
import { PLAYABLE_WARRIOR_IDS } from '../engine/warriors/registry';

/** One-line role chip on Warrior Select */
export interface WarriorRole {
  icon: string;
  label: string;
}

/**
 * Presentation-only roster metadata for menus (portrait glyph, identity color,
 * tagline, role, short skill-card blurbs) and which warriors are playable in this build.
 */
export interface WarriorMeta {
  emoji: string;
  /** Glyph for the Q skill badge in the combat HUD */
  qIcon: string;
  color: string;
  tagline: string;
  /**
   * How mobile the warrior plays, from the kit: leaps and speed bursts push it up; self-slows,
   * roots and growing bigger push it down. Not the base speed: every warrior runs at
   * FIGHTER_MOVE_SPEED.
   */
  speedLabel: 'Very Slow' | 'Slow' | 'Medium' | 'Fast' | 'Very Fast';
  role: WarriorRole;
  /** Optional second role chip (Skelly Belly is a Summoner and a Defender) */
  secondaryRole?: WarriorRole;
  /** Short Warrior Select card text per slot (the full rules live in the kit descriptions) */
  blurbs: { q: string; w: string; e: string };
}

const ROLE_TANK: WarriorRole = { icon: '🛡️', label: 'Tank' };
const ROLE_CONTROL: WarriorRole = { icon: '🎯', label: 'Control' };
const ROLE_BRAWLER: WarriorRole = { icon: '👊', label: 'Brawler' };
const ROLE_ZONER: WarriorRole = { icon: '🔥', label: 'Zoner' };
const ROLE_SKIRMISH: WarriorRole = { icon: '💨', label: 'Skirmisher' };
const ROLE_SUMMONER: WarriorRole = { icon: '🔮', label: 'Summoner' };
const ROLE_BONE_SUMMONER: WarriorRole = { icon: '💀', label: 'Summoner' };
const ROLE_DEFENDER: WarriorRole = { icon: '🛡️', label: 'Defender' };

/** Speed chip glyph on Warrior Select (the very slow get a turtle) */
export function speedIcon(label: WarriorMeta['speedLabel']): string {
  return label === 'Very Slow' ? '🐢' : '⚡';
}

export const WARRIOR_META: Readonly<Record<string, WarriorMeta>> = {
  cat: {
    emoji: '🐱',
    qIcon: '🐾',
    color: '#f59e0b',
    tagline: 'Cheeky calico brawler',
    speedLabel: 'Fast',
    role: ROLE_BRAWLER,
    blurbs: {
      q: 'Hairball straight down her lane. Gross, but honest.',
      w: 'Yarnball right behind the Hairball. One-two, meow-meow.',
      e: 'Leaps over everything, +2 HP per attack dodged, and lobs a Yarnball that tangles your feet.',
    },
  },
  demzo: {
    emoji: '😈',
    qIcon: '🔥',
    color: '#ef4444',
    tagline: 'Soul-eating hellfire imp',
    speedLabel: 'Slow',
    role: ROLE_ZONER,
    blurbs: {
      q: 'Flicks a red-hot coal at your face. Rude.',
      w: 'Eats your balls to heal & grow. Slurps lasers too.',
      e: 'Breathes 3 levels of hell.',
    },
  },
  hentopius: {
    emoji: '🐙',
    qIcon: '🖋️',
    color: '#22c55e',
    tagline: 'Ink-stacking tentacle brawler',
    speedLabel: 'Medium',
    role: ROLE_CONTROL,
    blurbs: {
      q: 'Three big U-shaped ink splashes. Every stain: +1 dmg to every hit, and 10% slower legs.',
      w: 'Flicks the next hit back bigger & faster.',
      e: 'Giant tentacle slaps, then sweeps for seconds.',
    },
  },
  boar: {
    emoji: '🐗',
    qIcon: '🟤',
    color: '#b45309',
    tagline: 'Poop-slinging iron-hide tank',
    speedLabel: 'Slow',
    role: ROLE_TANK,
    blurbs: {
      q: 'Lobs a "mud" boulder. Don\'t ask.',
      w: 'Crusty mud armor soaks hits. Heavy, smelly, slow.',
      e: 'Swells 3x, camps mid with a shield. Every boulder aimed at your face.',
    },
  },
  sun: {
    emoji: '☀️',
    qIcon: '🔆',
    color: '#facc15',
    tagline: 'Wind-warded solar beam caster',
    speedLabel: 'Slow',
    role: ROLE_ZONER,
    blurbs: {
      q: 'Throws a tiny sun. Hot to the touch.',
      w: 'Hot air slows, bends & shrinks your throws. Some just melt.',
      e: 'Lasers the whole court. Wiggle to steer.',
    },
  },
  fastboy: {
    emoji: '⚡',
    qIcon: '💨',
    color: '#22d3ee',
    tagline: 'Supersonic, untouchable speedster',
    speedLabel: 'Very Fast',
    role: ROLE_SKIRMISH,
    blurbs: {
      q: 'Thrown faster than you can blink.',
      w: 'Arms and waits. The instant a hit reaches him, he blinks aside in a flash of lightning and fires back.',
      e: 'Hold to wind up, go supersonic, spam balls. Leg cramps included.',
    },
  },
  gods_knight: {
    emoji: '⚔️',
    qIcon: '🗡️',
    color: '#eab308',
    tagline: 'Sword, shield & the hand of god',
    speedLabel: 'Medium',
    role: ROLE_CONTROL,
    blurbs: {
      q: 'Throws a holy sword that sticks around. Don\'t step on it.',
      w: 'Golden shield swats up to 2 hits right back. Rude.',
      e: 'Calls upstairs. A giant fist answers and you get sloooow.',
    },
  },
  witch: {
    emoji: '🧙',
    qIcon: '🔮',
    color: '#8b5cf6',
    tagline: 'Hexes, lifesteal & a loyal Mr. Eyeball',
    speedLabel: 'Medium',
    role: ROLE_SUMMONER,
    blurbs: {
      q: 'Straight-up arcane zap. Zero nonsense.',
      w: 'Free Mr. Eyeballs; their hits heal her for 5 HP.',
      e: '5s circle: 2x cooldowns and 1 HP drain every 0.5s inside.',
    },
  },
  skelly_belly: {
    emoji: '💀',
    qIcon: '☠️',
    color: '#e7dcc0',
    tagline: 'Bone-bellied pirate summoner',
    speedLabel: 'Medium',
    role: ROLE_BONE_SUMMONER,
    secondaryRole: ROLE_DEFENDER,
    blurbs: {
      q: 'Lobs bones sky-high. A tiny swordsman pops out, swings twice at your ankles, then falls apart.',
      w: 'A fence of femurs. Eats a ball, halves the big stuff. Three hits and it becomes one more guy.',
      e: 'Aura farming at full speed. Skulls get up once more and hunt you down, twice as fast. Hands busy: no Q or W.',
    },
  },
};

/** Attack-type chips on skill cards (see AttackType in engine/types) */
export const ATTACK_TYPE_META: Readonly<Record<AttackType, { label: string; icon: string; className: string }>> = {
  projectile: { label: 'Throw', icon: '🎯', className: 'bg-sky-400/15 text-sky-200 border-sky-300/30' },
  strike: { label: 'Strike', icon: '⚡', className: 'bg-amber-400/15 text-amber-200 border-amber-300/30' },
  defense: { label: 'Defense', icon: '🛡️', className: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30' },
  summon: { label: 'Summon', icon: '✨', className: 'bg-violet-400/15 text-violet-200 border-violet-300/30' },
  buff: { label: 'Buff', icon: '💪', className: 'bg-rose-400/15 text-rose-200 border-rose-300/30' },
  mobility: { label: 'Move', icon: '💨', className: 'bg-teal-400/15 text-teal-200 border-teal-300/30' },
  channeling: { label: 'Channel', icon: '⏳', className: 'bg-indigo-400/15 text-indigo-200 border-indigo-300/30' },
  regen: { label: 'Regen', icon: '💚', className: 'bg-lime-400/15 text-lime-200 border-lime-300/30' },
  dps: { label: 'DPS', icon: '🔥', className: 'bg-orange-500/15 text-orange-200 border-orange-400/35' },
};

/** Warriors with finished kits; the rest preview in 3D but arrive in Phase 5 */
export const UNLOCKED_WARRIORS: ReadonlySet<string> = new Set(PLAYABLE_WARRIOR_IDS);

export function isWarriorUnlocked(warriorId: string): boolean {
  return UNLOCKED_WARRIORS.has(warriorId);
}

export function getWarriorMeta(warriorId: string): WarriorMeta {
  return WARRIOR_META[warriorId] ?? WARRIOR_META.cat;
}
