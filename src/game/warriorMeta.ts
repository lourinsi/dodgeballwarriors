import { SIPHON_AUTO_RANGE, SIPHON_BEAM_HEAL, SIPHON_MAX_STACKS, SIPHON_RANGE } from '../engine/constants';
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
  role: WarriorRole;
  /** Short Warrior Select card text per slot (the full rules live in the kit descriptions) */
  blurbs: { q: string; w: string; e: string };
}

const ROLE_TANK: WarriorRole = { icon: '🛡️', label: 'Tank' };
const ROLE_CONTROL: WarriorRole = { icon: '🎯', label: 'Control' };
const ROLE_BRAWLER: WarriorRole = { icon: '👊', label: 'Brawler' };
const ROLE_ZONER: WarriorRole = { icon: '🔥', label: 'Zoner' };
const ROLE_SKIRMISH: WarriorRole = { icon: '💨', label: 'Skirmisher' };
const ROLE_SUMMONER: WarriorRole = { icon: '🔮', label: 'Summoner' };

export const WARRIOR_META: Readonly<Record<string, WarriorMeta>> = {
  cat: {
    emoji: '🐱',
    qIcon: '🐾',
    color: '#f59e0b',
    tagline: 'Cheeky calico brawler',
    role: ROLE_BRAWLER,
    blurbs: {
      q: 'Two yarn balls per paw-flick. Smug about it.',
      w: 'Classic: one more yarn ball. Standard: too busy grooming.',
      e: 'Leaps sky-high, untouchable. Mid-air yarn never misses its mark.',
    },
  },
  demzo: {
    emoji: '😈',
    qIcon: '🔥',
    color: '#ef4444',
    tagline: 'Soul-eating hellfire imp',
    role: ROLE_ZONER,
    blurbs: {
      q: 'Flicks a red-hot coal at your face. Rude.',
      w: `Eats enemy balls to heal & grow (up to ${SIPHON_MAX_STACKS} souls), or physically grabs an active Sunray within ${SIPHON_RANGE} units (${SIPHON_AUTO_RANGE} in Standard) and puts it in his mouth—rooting Demzo until the beam ends or he is interrupted while granting 1 Soul and ${SIPHON_BEAM_HEAL} HP per tick.`,
      e: 'Breathes out 3 levels of hell.',
    },
  },
  hentopius: {
    emoji: '🐙',
    qIcon: '🖋️',
    color: '#22c55e',
    tagline: 'Ink-stacking tentacle brawler',
    role: ROLE_CONTROL,
    blurbs: {
      q: 'Three gross ink globs. The stains never wash out.',
      w: 'Tentacle reflexes: bats your attack right back at you.',
      e: 'A giant tentacle slaps down the lane, then sweeps for seconds.',
    },
  },
  boar: {
    emoji: '🐗',
    qIcon: '🟤',
    color: '#b45309',
    tagline: 'Poop-slinging iron-hide tank',
    role: ROLE_TANK,
    blurbs: {
      q: 'Lobs a boulder of "mud". Don\'t ask what\'s in it.',
      w: 'Crusty mud armor. Heavy, smelly, surprisingly effective.',
      e: 'Snorts, charges the midline and refuses to leave.',
    },
  },
  sun: {
    emoji: '☀️',
    qIcon: '🔆',
    color: '#facc15',
    tagline: 'Wind-warded solar beam caster',
    role: ROLE_ZONER,
    blurbs: {
      q: 'Throws a tiny sun. Hot to the touch.',
      w: 'Hot air rises. So do your throws, right past him.',
      e: 'Plants his feet and lasers the court. Wiggle to steer the burn.',
    },
  },
  fastboy: {
    emoji: '⚡',
    qIcon: '💨',
    color: '#22d3ee',
    tagline: 'Supersonic homing speedster',
    role: ROLE_SKIRMISH,
    blurbs: {
      q: 'A ball thrown faster than you can blink.',
      w: 'Dawdles to midcourt, then remembers where you live.',
      e: 'Wind up, go supersonic. Leg cramps sold separately.',
    },
  },
  gods_knight: {
    emoji: '⚔️',
    qIcon: '🗡️',
    color: '#eab308',
    tagline: 'Sword, shield & the hand of god',
    role: ROLE_CONTROL,
    blurbs: {
      q: 'Hurls a holy sword that sticks in the floor. Don\'t step on it.',
      w: 'Golden shield that swats everything back across the court.',
      e: 'Calls in a favor from upstairs. A giant fist answers.',
    },
  },
  witch: {
    emoji: '🧙',
    qIcon: '🔮',
    color: '#8b5cf6',
    tagline: 'Hexes, healing & a loyal Mr. Eyeball',
    role: ROLE_SUMMONER,
    blurbs: {
      q: 'A no-nonsense arcane zap, straight down the lane.',
      w: 'Trades a sliver of life for a loyal, sneaky eyeball-spitter.',
      e: 'Sinks into a spooky trance and casts twice as fast.',
    },
  },
};

/** Attack-type chips on skill cards (see AttackType in engine/types) */
export const ATTACK_TYPE_META: Readonly<Record<AttackType, { label: string; icon: string; className: string }>> = {
  projectile: { label: 'Projectile', icon: '🎯', className: 'bg-sky-400/15 text-sky-200 border-sky-300/30' },
  melee: { label: 'Melee', icon: '👊', className: 'bg-orange-400/15 text-orange-200 border-orange-300/30' },
  breath: { label: 'Breath', icon: '🔥', className: 'bg-red-500/15 text-red-200 border-red-400/35' },
  beam: { label: 'Beam', icon: '🔆', className: 'bg-yellow-300/15 text-yellow-100 border-yellow-200/30' },
  strike: { label: 'Strike', icon: '⚡', className: 'bg-amber-400/15 text-amber-200 border-amber-300/30' },
  defense: { label: 'Defense', icon: '🛡️', className: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30' },
  summon: { label: 'Summon', icon: '✨', className: 'bg-violet-400/15 text-violet-200 border-violet-300/30' },
  buff: { label: 'Buff', icon: '💪', className: 'bg-rose-400/15 text-rose-200 border-rose-300/30' },
  mobility: { label: 'Mobility', icon: '🦘', className: 'bg-teal-400/15 text-teal-200 border-teal-300/30' },
};

/** Warriors with finished kits; the rest preview in 3D but arrive in Phase 5 */
export const UNLOCKED_WARRIORS: ReadonlySet<string> = new Set(PLAYABLE_WARRIOR_IDS);

export function isWarriorUnlocked(warriorId: string): boolean {
  return UNLOCKED_WARRIORS.has(warriorId);
}

export function getWarriorMeta(warriorId: string): WarriorMeta {
  return WARRIOR_META[warriorId] ?? WARRIOR_META.cat;
}
