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
  demon: { emoji: '😈', color: '#ef4444', tagline: 'Feisty magma imp' },
  hentopius: { emoji: '🐙', color: '#22c55e', tagline: 'Smug ink-slinging octopus' },
  broar: { emoji: '🐗', color: '#b45309', tagline: 'Iron-hide boar-bear' },
  sun: { emoji: '☀️', color: '#facc15', tagline: 'Radiant solar warrior' },
  fastboy: { emoji: '⚡', color: '#eab308', tagline: 'Lightning speedster' },
  godsknight: { emoji: '🛡️', color: '#94a3b8', tagline: 'Holy paladin' },
  witch: { emoji: '🧙', color: '#8b5cf6', tagline: 'Hex-slinging witch' },
};

/** Only Cat's kit is finished; the rest preview in 3D but arrive in Phase 5 */
export const UNLOCKED_WARRIORS: ReadonlySet<string> = new Set(['cat']);

export function isWarriorUnlocked(warriorId: string): boolean {
  return UNLOCKED_WARRIORS.has(warriorId);
}

export function getWarriorMeta(warriorId: string): WarriorMeta {
  return WARRIOR_META[warriorId] ?? WARRIOR_META.cat;
}
