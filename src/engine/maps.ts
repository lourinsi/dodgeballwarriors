/**
 * The arenas a match can be played in: ids, names, thumbnails, visual themes, and the deterministic
 * roll behind the Random pick. Pure data and functions (no React / Three.js / DOM): the simulation
 * only stores which arena is on, and `src/scene/maps/` draws it. A map never changes physics,
 * hitboxes or the match RNG.
 */

/** The five Colosseum arenas */
export type ConcreteMapId =
  | 'colosseum_classic'
  | 'colosseum_night'
  | 'colosseum_ruins'
  | 'colosseum_golden'
  | 'colosseum_infernal';

/** What a player can pick: one arena, or Random (rolled when the match starts, see resolveMapId) */
export type MapId = 'random' | ConcreteMapId;

export const DEFAULT_MAP_ID: MapId = 'random';

/** Every arena, in menu order. A Random roll indexes this list: append new arenas, never reorder them */
export const CONCRETE_MAP_IDS: readonly ConcreteMapId[] = [
  'colosseum_classic',
  'colosseum_night',
  'colosseum_ruins',
  'colosseum_golden',
  'colosseum_infernal',
];

/** Sky, fog and the three lights of an arena (colors are CSS hex) */
export interface MapLighting {
  /** Behind everything: from the zenith down to the horizon */
  readonly skyTop: string;
  readonly skyHorizon: string;
  readonly fog: { readonly color: string; readonly near: number; readonly far: number };
  /** Hemisphere light: from above, and bounced off the ground */
  readonly ambient: { readonly sky: string; readonly ground: string; readonly intensity: number };
  /** The shadow-casting light */
  readonly key: { readonly color: string; readonly intensity: number };
  /** Back light that lifts the fighters off the floor */
  readonly rim: { readonly color: string; readonly intensity: number };
}

/** The floor. The playable surface stays a mid-tone, so dark and pale telegraphs both read on it */
export interface MapCourtTheme {
  /** Playable surface, and its second tone (rake marks, flagstones, scorching) */
  readonly surface: string;
  readonly surfaceAlt: string;
  /** Arena floor outside the lines */
  readonly surround: string;
  /** Court lines, and the darker edge that sets them off from the floor */
  readonly line: string;
  readonly lineEdge: string;
  /** How much of their color the lines give off by themselves (0 = chalk, 1 = glowing embers) */
  readonly lineGlow: number;
}

/** What marks the center line at the two side walls (and what hangs between them) */
export type MapDividerStyle = 'stone_posts' | 'rope' | 'gold_rope' | 'chain';

export type MapParticlePreset = 'sun_dust' | 'embers' | 'leaves' | 'gold_sparks' | 'lava_sparks';

export type MapCrowdStyle = 'cheering' | 'torchlit' | 'scattered' | 'noble' | 'underworld';

export interface MapCrowdTheme {
  readonly style: MapCrowdStyle;
  /** Share of the seats that are taken (0..1) */
  readonly density: number;
  /** Clothes and skin, one of each per spectator */
  readonly palette: readonly string[];
  readonly skin: readonly string[];
}

export type MapEmblem = 'laurel' | 'eagle' | 'sigil';

/** Walls, stands and cloth */
export interface MapArchitectureTheme {
  readonly stone: string;
  readonly stoneLight: string;
  readonly stoneDark: string;
  /** Gold leaf, bronze, moss-worn stone or hot iron */
  readonly trim: string;
  /** Banner cloth: main and second color */
  readonly banners: readonly [string, string];
  readonly emblem: MapEmblem;
  readonly emblemColor: string;
}

export interface MapTheme {
  readonly lighting: MapLighting;
  readonly court: MapCourtTheme;
  readonly divider: MapDividerStyle;
  readonly particles: MapParticlePreset;
  readonly crowd: MapCrowdTheme;
  readonly architecture: MapArchitectureTheme;
}

/** The Map Selector's card for a pick */
export interface MapPreview {
  /** A picture of the arena, 16:9 (served from public/). Random has a slice of each */
  readonly image: string;
  readonly icon: string;
  /** Frame and glow of the card while it is the pick */
  readonly accent: string;
}

interface MapOptionBase {
  readonly name: string;
  /** One line about the place */
  readonly subtitle: string;
  /** One or two words for a small label */
  readonly tag: string;
  readonly preview: MapPreview;
}

/** One playable arena */
export interface MapDefinition extends MapOptionBase {
  readonly id: ConcreteMapId;
  readonly theme: MapTheme;
}

/** The Random pick: it has no look of its own, the match rolls one of the arenas */
export interface RandomMapOption extends MapOptionBase {
  readonly id: 'random';
  readonly theme: null;
}

export type MapOption = MapDefinition | RandomMapOption;

const RANDOM_OPTION: RandomMapOption = {
  id: 'random',
  name: 'Random Arena',
  subtitle: 'A surprise every match',
  tag: 'Surprise',
  preview: { image: '/imgs/maps/random.webp', icon: '🎲', accent: '#a78bfa' },
  theme: null,
};

const ARENAS: Readonly<Record<ConcreteMapId, MapDefinition>> = {
  colosseum_classic: {
    id: 'colosseum_classic',
    name: 'Classic Colosseum',
    subtitle: 'Packed stands, Roman sun',
    tag: 'Daylight',
    preview: { image: '/imgs/maps/colosseum_classic.webp', icon: '☀️', accent: '#6cc4f5' },
    theme: {
      lighting: {
        skyTop: '#4fa6e0',
        skyHorizon: '#dff1f5',
        fog: { color: '#e8dcc0', near: 40, far: 120 },
        ambient: { sky: '#fff4de', ground: '#9a7a52', intensity: 1.05 },
        key: { color: '#fff0cf', intensity: 2.2 },
        rim: { color: '#9cc8ff', intensity: 0.55 },
      },
      court: {
        surface: '#b89160',
        surfaceAlt: '#a17a4d',
        surround: '#dcbc8a',
        line: '#fff8e6',
        lineEdge: '#8a6034',
        lineGlow: 0.12,
      },
      divider: 'stone_posts',
      particles: 'sun_dust',
      crowd: {
        style: 'cheering',
        density: 0.94,
        palette: ['#c8453a', '#3f6fae', '#e2b04a', '#5b8f4e', '#f0e4c8', '#8a5a9e', '#d9793a', '#7a4a34', '#3f8f93'],
        skin: ['#f0c39a', '#d9a273', '#a86f48', '#7a4b30'],
      },
      architecture: {
        stone: '#d9b888',
        stoneLight: '#f3dfb8',
        stoneDark: '#8e6b43',
        trim: '#d8a23c',
        banners: ['#a81f28', '#a81f28'],
        emblem: 'laurel',
        emblemColor: '#f0bf4c',
      },
    },
  },
  colosseum_night: {
    id: 'colosseum_night',
    name: 'Night Colosseum',
    subtitle: 'Torches for the Emperor',
    tag: 'Torchlit',
    preview: { image: '/imgs/maps/colosseum_night.webp', icon: '🔥', accent: '#ff9a3c' },
    theme: {
      lighting: {
        skyTop: '#070b1a',
        skyHorizon: '#28305a',
        fog: { color: '#1a1a30', near: 36, far: 92 },
        ambient: { sky: '#a9b4e6', ground: '#7a4a2a', intensity: 0.8 },
        key: { color: '#ffd9a2', intensity: 1.95 },
        rim: { color: '#ff9440', intensity: 0.95 },
      },
      court: {
        surface: '#b99064',
        surfaceAlt: '#9c744c',
        surround: '#7d5a40',
        line: '#fff0cc',
        lineEdge: '#5a3a1f',
        lineGlow: 0.3,
      },
      divider: 'rope',
      particles: 'embers',
      crowd: {
        style: 'torchlit',
        density: 0.6,
        palette: ['#7a3230', '#34466e', '#8a6a34', '#43553c', '#8c7f6c', '#5b3c62', '#8a4f2c', '#4c3428'],
        skin: ['#d9a273', '#c08a5e', '#93603e', '#6a4029'],
      },
      architecture: {
        stone: '#7d6a62',
        stoneLight: '#a3897a',
        stoneDark: '#3b3038',
        trim: '#b98a4a',
        banners: ['#8f1d24', '#7a1a20'],
        emblem: 'eagle',
        emblemColor: '#e0a94a',
      },
    },
  },
  colosseum_ruins: {
    id: 'colosseum_ruins',
    name: 'Overgrown Ruins',
    subtitle: 'Ivy over fallen arches',
    tag: 'Ancient',
    preview: { image: '/imgs/maps/colosseum_ruins.webp', icon: '🌿', accent: '#8fce5a' },
    theme: {
      lighting: {
        skyTop: '#86c9dc',
        skyHorizon: '#eaf5e6',
        fog: { color: '#d3e3c8', near: 38, far: 108 },
        ambient: { sky: '#f2f8e6', ground: '#6f7a48', intensity: 1.05 },
        key: { color: '#fff3cf', intensity: 2.0 },
        rim: { color: '#bfe6d0', intensity: 0.6 },
      },
      court: {
        surface: '#ad8c58',
        surfaceAlt: '#8f8468',
        surround: '#8f9355',
        line: '#fffaea',
        lineEdge: '#6f5a36',
        lineGlow: 0.14,
      },
      divider: 'rope',
      particles: 'leaves',
      crowd: {
        style: 'scattered',
        density: 0.17,
        palette: ['#7d4a34', '#4f6a86', '#6c7a40', '#a08a5c', '#7a3b34', '#5a5148'],
        skin: ['#e6b88c', '#c08a5e', '#93603e'],
      },
      architecture: {
        stone: '#a59c82',
        stoneLight: '#cbc3a6',
        stoneDark: '#6a6450',
        trim: '#7f9a4c',
        banners: ['#7d3a34', '#6a5a44'],
        emblem: 'laurel',
        emblemColor: '#b9a56a',
      },
    },
  },
  colosseum_golden: {
    id: 'colosseum_golden',
    name: 'Imperial Golden',
    subtitle: 'Gilded marble and eagles',
    tag: 'Imperial',
    preview: { image: '/imgs/maps/colosseum_golden.webp', icon: '👑', accent: '#ffd54a' },
    theme: {
      lighting: {
        skyTop: '#5fb0e4',
        skyHorizon: '#ffeccb',
        fog: { color: '#f3dcb4', near: 40, far: 118 },
        ambient: { sky: '#fff2da', ground: '#a8684a', intensity: 1.05 },
        key: { color: '#ffecc2', intensity: 2.2 },
        rim: { color: '#ffd79a', intensity: 0.65 },
      },
      court: {
        surface: '#b9935c',
        surfaceAlt: '#a37c49',
        surround: '#a94f38',
        line: '#fff3cf',
        lineEdge: '#8a5a1e',
        lineGlow: 0.16,
      },
      divider: 'gold_rope',
      particles: 'gold_sparks',
      crowd: {
        style: 'noble',
        density: 0.97,
        palette: ['#f5ead2', '#7a3fa0', '#b3272d', '#e8c25a', '#3f6fae', '#f0d9b0', '#9a3f6a', '#5c8a6a'],
        skin: ['#f0c39a', '#d9a273', '#a86f48', '#7a4b30'],
      },
      architecture: {
        stone: '#ecdcbc',
        stoneLight: '#fff6e0',
        stoneDark: '#b08d5c',
        trim: '#e3a92f',
        banners: ['#7b3bb4', '#c22a3e'],
        emblem: 'eagle',
        emblemColor: '#ffd05a',
      },
    },
  },
  colosseum_infernal: {
    id: 'colosseum_infernal',
    name: 'Infernal Pit',
    subtitle: 'Lava moats, monster crowd',
    tag: 'Volcanic',
    preview: { image: '/imgs/maps/colosseum_infernal.webp', icon: '🌋', accent: '#ff5f36' },
    theme: {
      lighting: {
        skyTop: '#16080a',
        skyHorizon: '#7a2612',
        fog: { color: '#3a1512', near: 34, far: 92 },
        ambient: { sky: '#f0d2c8', ground: '#74382a', intensity: 0.92 },
        key: { color: '#ffeadb', intensity: 1.8 },
        rim: { color: '#ff6a2a', intensity: 1.15 },
      },
      court: {
        surface: '#735b5e',
        surfaceAlt: '#61494c',
        surround: '#3f2a2c',
        line: '#ffb03a',
        lineEdge: '#7a1f08',
        lineGlow: 1,
      },
      divider: 'chain',
      particles: 'lava_sparks',
      crowd: {
        style: 'underworld',
        density: 0.72,
        palette: ['#4a3038', '#5b3a2c', '#3c3a52', '#6b2a24', '#3a4a34', '#59404a'],
        skin: ['#a8352a', '#54853e', '#774799', '#7d7d8a', '#b0672a', '#386d78'],
      },
      architecture: {
        stone: '#4e444b',
        stoneLight: '#70646a',
        stoneDark: '#271d23',
        trim: '#4b4650',
        banners: ['#a32a16', '#7a1c12'],
        emblem: 'sigil',
        emblemColor: '#ff9a3a',
      },
    },
  },
};

/** Everything the Map Selector offers: Random first, then the five arenas */
export const MAP_LIST: readonly MapOption[] = [RANDOM_OPTION, ...CONCRETE_MAP_IDS.map((id) => ARENAS[id])];

export function isConcreteMapId(id: unknown): id is ConcreteMapId {
  return typeof id === 'string' && (CONCRETE_MAP_IDS as readonly string[]).includes(id);
}

export function isMapId(id: unknown): id is MapId {
  return id === 'random' || isConcreteMapId(id);
}

/** Any stored or received value as a pick: anything unknown (or missing) is the default, Random */
export function normalizeMapId(id: unknown): MapId {
  return isMapId(id) ? id : DEFAULT_MAP_ID;
}

/** An arena's definition: what the scene draws */
export function getMapDefinition(id: ConcreteMapId): MapDefinition {
  return ARENAS[id];
}

/** A pick's name, thumbnail and tag (Random included) */
export function getMapOption(id: MapId): MapOption {
  return id === 'random' ? RANDOM_OPTION : ARENAS[id];
}

/** Keeps the roll apart from the match's own draws, which start from the same RNG state */
const MAP_ROLL_SALT = 0x4d415053;

/** 32-bit finalizer (MurmurHash3 fmix32): close inputs land far apart */
function mix32(value: number): number {
  let h = value >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The arena a match is played in: the pick itself, or for Random one of the five, drawn from the
 * match's RNG state. It reads that state and never advances it: the same seed always rolls the same
 * arena, and the fight itself plays out the same on every one of them. An unknown pick counts as Random.
 *
 * `mapSeed` is mixed in on top (0 = the RNG state alone). Every live match starts from the same RNG
 * state (DEFAULT_RNG_SEED), so the session passes a fresh one per match: without it Random would
 * roll the same arena every time.
 */
export function resolveMapId(selected: MapId | undefined, rngState: number, mapSeed: number = 0): ConcreteMapId {
  if (isConcreteMapId(selected)) return selected;
  const roll = mix32(mix32(rngState ^ MAP_ROLL_SALT) + mapSeed);
  return CONCRETE_MAP_IDS[roll % CONCRETE_MAP_IDS.length];
}
