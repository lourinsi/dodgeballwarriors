import type { SimEvent } from '../engine/types';

/**
 * Floating tips & combat callout verbosity levels:
 * - 1: Minimal (HP Only) — every HP change: damage, heals (Soul Siphon, lifesteal, ...) and HP costs (Ritual).
 * - 2: Important & Fun (Default) — HP changes, broken armor, hold prompts, major mechanics, and funny callouts.
 * - 3: All Tips — every callout including skulls to heaven, routine armor chips, slowed, blocked, burned, etc.
 */
export type TipsLevel = 1 | 2 | 3;

export const DEFAULT_TIPS_LEVEL: TipsLevel = 2;

/** 'hp' = any HP gained or lost, by whatever means: shown at every level */
export type TipCategory = 'hp' | 'important' | 'funny' | 'verbose';

/** Minimum TipsLevel required to display each tip category. */
export const TIP_CATEGORY_MIN_LEVEL: Readonly<Record<TipCategory, TipsLevel>> = {
  hp: 1,
  important: 2,
  funny: 2,
  verbose: 3,
};

export interface TipsLevelOption {
  readonly level: TipsLevel;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export const TIPS_LEVEL_OPTIONS: readonly TipsLevelOption[] = [
  {
    level: 1,
    label: 'Level 1 — Minimal',
    shortLabel: 'Lv 1',
    description: 'HP changes only: damage, heals & HP costs. No other callouts.',
  },
  {
    level: 2,
    label: 'Level 2 — Important & Fun',
    shortLabel: 'Lv 2',
    description: 'HP changes, broken armor, hold prompts, key mechanics & fun lines.',
  },
  {
    level: 3,
    label: 'Level 3 — All Tips',
    shortLabel: 'Lv 3',
    description: 'Every callout: armor chips, skulls to heaven, slows, blocks & burns.',
  },
];

export function isTipsLevel(value: unknown): value is TipsLevel {
  return value === 1 || value === 2 || value === 3;
}

/**
 * Single explicit categorization map for every floating combat popup SimEvent.
 * Returns null for SimEvents that never spawn a floating combat popup.
 */
export function categorizeCombatEvent(event: SimEvent): TipCategory | null {
  switch (event.type) {
    // Level 1: every HP change. Damage and HP costs, then heals
    case 'hit':
    case 'wall_slam':
    case 'bone_wall_hit':
    case 'hp_cost':
    case 'soul_eat':
    case 'cat_leap_heal':
    case 'witch_heal':
    case 'regen':
      return 'hp';

    // Level 1 while the gulp heals; Level 3 (verbose) at full HP, where it only counts Soul stacks
    case 'sunray_gulp_tick':
      return event.hpGained > 0 ? 'hp' : 'verbose';

    // Level 2 (important) when a Fused Orb forms; Level 3 (verbose) for Solar & Burnt Orbs created
    case 'sun_orb_created':
      return event.origin === 'fused' ? 'important' : 'verbose';

    // Level 2 (important): Broken armor/shield; Level 3 (verbose): routine armor-damaged chip tick
    case 'hide_armor':
    case 'rage_shield':
      return event.remaining <= 0 ? 'important' : 'verbose';

    // Level 2 (important): Major match & mechanic callouts
    case 'ko':
    case 'fighter_down':
    case 'interrupt':
    case 'speed_of_sound':
    case 'sos_ally_quick_step':
    case 'solar_wind':
    case 'tentacle_deflect':
      return 'important';

    // Level 2 (important) for true stun; Level 3 (verbose) for routine slow
    case 'stun':
      return event.stunned ? 'important' : 'verbose';

    // Level 2 (important) for Quick Step counter-blink; Level 3 (verbose) for routine dodge
    case 'dodge':
      return event.by === 'quick_step' ? 'important' : 'verbose';

    // Level 2 (important) for projectile parry; Level 3 (verbose) for routine beam block
    case 'shield_deflect':
      return event.kind === 'sunray' ? 'verbose' : 'important';

    // Level 2 (important) when smashed by enemy; Level 3 (verbose) on routine expiry crumble
    case 'bone_wall_break':
      return event.expired ? 'verbose' : 'important';

    // Level 2 (funny): High-signal humorous/flavor mechanic callouts
    case 'sos_cramp':
    case 'boar_brawl':
    case 'sunray_gulp_start':
      return 'funny';

    // Level 2 (important) ONLY for the Requiem Sunray 2v2 synergy banner (handled in CombatPopups);
    // routine skeleton rises are Level 3 (verbose).
    case 'requiem_revive':
      return event.spawner === 'sunray' ? 'important' : 'verbose';

    // Level 3 (verbose): Repetitive micro-callouts & routine status spam
    case 'heaven_ascension':
    case 'skull_cremated':
    case 'wind_burn':
    case 'block':
    case 'ink_stack':
    case 'winion_death':
    case 'sunray_gulp_end':
      return 'verbose';

    default:
      return null;
  }
}

/**
 * Fast pre-allocation gate: returns true if the given combat SimEvent should be projected
 * and rendered as a floating popup at the active TipsLevel.
 */
export function shouldShowCombatEvent(event: SimEvent, level: TipsLevel): boolean {
  const category = categorizeCombatEvent(event);
  if (category === null) return false;
  return level >= TIP_CATEGORY_MIN_LEVEL[category];
}

/**
 * Overhead tip/callout kinds rendered above fighters (hold prompts, captions, taunt bubbles).
 */
export type OverheadTipKind =
  | 'hold_prompt'
  | 'ally_buff_helper'
  | 'skill_denied'
  | 'cramp_gag'
  | 'sunray_end'
  | 'boar_swell'
  | 'requiem_bark'
  | 'ritual_quote'
  | 'taunt_bubble';

export const OVERHEAD_TIP_CATEGORY: Readonly<Record<OverheadTipKind, TipCategory>> = {
  hold_prompt: 'important',
  ally_buff_helper: 'important',
  skill_denied: 'important',
  cramp_gag: 'funny',
  sunray_end: 'funny',
  boar_swell: 'funny',
  requiem_bark: 'funny',
  ritual_quote: 'funny',
  taunt_bubble: 'funny',
};

/**
 * Fast pre-allocation gate for overhead captions, hold prompts, and taunt bubbles.
 */
export function shouldShowOverheadTip(kind: OverheadTipKind, level: TipsLevel): boolean {
  return level >= TIP_CATEGORY_MIN_LEVEL[OVERHEAD_TIP_CATEGORY[kind]];
}
