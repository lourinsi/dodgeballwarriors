export type AudioBus = 'sfx' | 'voice' | 'bgm';

export type SoundCueId =
  | 'throw'
  | 'hit'
  | 'dodge'
  | 'jump_start'
  | 'jump_land'
  | 'ko'
  | 'victory'
  | 'defeat'
  | 'countdown_tick'
  | 'countdown_go'
  | 'ui_click'
  | 'cat_taunt'
  | 'cat_hurt'
  | 'cat_jump'
  | 'bgm_battle';

export interface SoundCueConfig {
  readonly id: SoundCueId;
  readonly bus: AudioBus;
  /** Served by Vite from public/sfx/<filename> */
  readonly clips: readonly string[];
  readonly volume: number;
  /** Random playbackRate jitter around 1.0 (e.g. 0.04 => 0.96..1.04) */
  readonly pitchJitter?: number;
  readonly loop?: boolean;
}

/**
 * Curated audio manifest mapped from public/sfx/ WAV assets.
 * Multiple clips per cue cycle randomly without immediate back-to-back repeats.
 */
export const SFX_MANIFEST: Readonly<Record<SoundCueId, SoundCueConfig>> = {
  throw: {
    id: 'throw',
    bus: 'sfx',
    clips: [
      '/sfx/RegularAttack.wav', // RegularAttack / whoosh
    ],
    volume: 0.72,
    pitchJitter: 0.04,
  },

  hit: {
    id: 'hit',
    bus: 'sfx',
    clips: [
      '/sfx/Golf Ball Hit - Gaming Sound Effect HD.wav', // Ball Hit HD smack
    ],
    volume: 0.85,
    pitchJitter: 0.04,
  },

  dodge: {
    id: 'dodge',
    bus: 'sfx',
    clips: [
      // generic: synth fallback (warrior-specific clips live in WARRIOR_CUE_CLIPS)
    ],
    volume: 0.78,
    pitchJitter: 0.03,
  },

  jump_start: {
    id: 'jump_start',
    bus: 'sfx',
    clips: [
    ],
    volume: 0.65,
    pitchJitter: 0.03,
  },

  jump_land: {
    id: 'jump_land',
    bus: 'sfx',
    clips: [
    ],
    volume: 0.55,
    pitchJitter: 0.03,
  },

  ko: {
    id: 'ko',
    bus: 'sfx',
    clips: [
      '/sfx/Gong.wav', // Match-end knockout Gong
    ],
    volume: 0.9,
  },

  // No victory/defeat stings exist in public/sfx/ -> synthesized Web Audio jingles
  victory: {
    id: 'victory',
    bus: 'sfx',
    clips: [],
    volume: 0.8,
  },

  defeat: {
    id: 'defeat',
    bus: 'sfx',
    clips: [],
    volume: 0.8,
  },

  countdown_tick: {
    id: 'countdown_tick',
    bus: 'sfx',
    clips: ['/sfx/Cooldown.wav'], // Clicks::Cooldown (short tick)
    volume: 0.75,
  },

  countdown_go: {
    id: 'countdown_go',
    bus: 'sfx',
    clips: ['/sfx/small cowbell.wav'], // Clicks::small cowbell (FIGHT! chime)
    volume: 0.85,
  },

  ui_click: {
    id: 'ui_click',
    bus: 'sfx',
    clips: [
      '/sfx/Click.wav', // UI Click
      '/sfx/finger snap.wav', // Finger snap
    ],
    volume: 0.6,
  },

  cat_taunt: {
    id: 'cat_taunt',
    bus: 'voice',
    clips: [
      '/sfx/CatVoice Intro.wav', // CatVoice Intro ("I'm a cute kitten!")
      '/sfx/Cat meow.wav', // Cat meow
    ],
    volume: 0.92,
  },

  cat_hurt: {
    id: 'cat_hurt',
    bus: 'voice',
    clips: [
      '/sfx/CatVoice Damaged.wav', // CatVoice Damaged
      '/sfx/CatVoice Damaged1.wav', // CatVoice Damaged1
      '/sfx/CatVoice Damaged2.wav', // CatVoice Damaged2
      '/sfx/CatVoice Damaged3.wav', // CatVoice Damaged3
      '/sfx/CatVoice Damaged4.wav', // CatVoice Damaged4
      '/sfx/CatVoice Damaged5.wav', // CatVoice Damaged5
      '/sfx/Cat_Damaged.wav', // Cat_Damaged meow2
    ],
    volume: 0.88,
    pitchJitter: 0.02,
  },

  cat_jump: {
    id: 'cat_jump',
    bus: 'voice',
    clips: [
      '/sfx/CatVoice Hide.wav', // CatVoice Hide
      '/sfx/CatVoice Hide1.wav', // CatVoice Hide1
    ],
    volume: 0.82,
  },

  bgm_battle: {
    id: 'bgm_battle',
    bus: 'bgm',
    clips: [
      '/sfx/Royalty_Free_Game_Music_-_8_Bit_Think_by_HeatleyBros.wav', // 8-Bit Think (HeatleyBros)
      '/sfx/Japanese_Battle_Music_-_Shuriken.wav', // Japanese Battle Music - Shuriken
      '/sfx/Medieval_Music_-_Sir_Gareth.wav', // Medieval Music - Sir Gareth
    ],
    volume: 0.34,
    loop: true,
  },
};

export const PRELOAD_COMBAT_CUE_IDS: readonly SoundCueId[] = [
  'throw',
  'hit',
  'dodge',
  'jump_start',
  'jump_land',
  'ko',
  'countdown_tick',
  'countdown_go',
  'ui_click',
  'cat_taunt',
  'cat_hurt',
  'cat_jump',
];

/**
 * Warrior-flavoured clip pools. A cue triggered by a warrior listed here uses
 * these clips instead of the neutral generic ones, so e.g. FastBoy dodge sounds
 * never play in a Cat vs Cat match.
 */
export const WARRIOR_CUE_CLIPS: Readonly<
  Record<string, Partial<Record<SoundCueId, readonly string[]>>>
> = {
  fastboy: {
    dodge: ['/sfx/FastBoy_Dodges1.wav', '/sfx/FastBoy_Dodges2.wav', '/sfx/FastBoy_Dodges3.wav'],
    jump_start: ['/sfx/FastBoy_DodgeIncrease.wav', '/sfx/FastBoy_BallBoost.wav'],
  },
  broar: {
    jump_land: ['/sfx/Boar_Flummery.wav', '/sfx/Boar_Flummery1.wav'],
  },
  godsknight: {
    throw: ['/sfx/God\'sKnight_SwordThrow.wav', '/sfx/God\'sKnight_SwordThrow2.wav'],
  },
  hentopius: {
    hit: ['/sfx/Hentopius_Flicked.wav'],
  },
  witch: {
    hit: ['/sfx/WitchSmn_Crack.wav'],
  },
};
