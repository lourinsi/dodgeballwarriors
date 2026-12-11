import { PLAYABLE_WARRIOR_IDS } from '../engine/warriors/registry';

/**
 * Presentation-only roster metadata for menus (portrait glyph, identity color,
 * tagline) and which warriors are playable in this build.
 */
export interface WarriorMeta {
  emoji: string;
  color: string;
  tagline: string;
}

export const WARRIOR_META: Readonly<Record<string, WarriorMeta>> = {
  cat: { emoji: '🐱', color: '#f59e0b', tagline: 'Cheeky calico brawler' },
  demzo: { emoji: '😈', color: '#ef4444', tagline: 'Soul-eating hellfire imp' },
  hentopius: { emoji: '🐙', color: '#22c55e', tagline: 'Smug ink-stacking octopus' },
  boar: { emoji: '🐗', color: '#b45309', tagline: 'Poop-slinging iron-hide tank' },
  sun: { emoji: '☀️', color: '#facc15', tagline: 'Thorned solar beam caster' },
  fastboy: { emoji: '⚡', color: '#22d3ee', tagline: 'Supersonic homing speedster' },
  gods_knight: { emoji: '⚔️', color: '#eab308', tagline: 'Sword, shield & the hand of god' },
  witch: { emoji: '🧙', color: '#8b5cf6', tagline: 'Hexes, healing & a loyal Winion' },
};

/** Warriors with finished kits; the rest preview in 3D but arrive in Phase 5 */
export const UNLOCKED_WARRIORS: ReadonlySet<string> = new Set(PLAYABLE_WARRIOR_IDS);

export function isWarriorUnlocked(warriorId: string): boolean {
  return UNLOCKED_WARRIORS.has(warriorId);
}

export function getWarriorMeta(warriorId: string): WarriorMeta {
  return WARRIOR_META[warriorId] ?? WARRIOR_META.cat;
}
