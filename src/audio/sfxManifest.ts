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
      '/sfx/4df4b9ce0a24a314b8a9d36dff2a87e0.wav', // RegularAttack / whoosh
      '/sfx/0e515e63f5c40c513a2affaa56bd40a5.wav', // Fast throw swipe 1
      '/sfx/12f184e9cc8713ab8f4eb90069d48073.wav', // Fast throw swipe 2
    ],
    volume: 0.72,
    pitchJitter: 0.04,
  },

  hit: {
    id: 'hit',
    bus: 'sfx',
    clips: [
      '/sfx/8110e13eb4275e728ce2aa89b8dd3f8b.wav', // Ball Hit HD smack
      '/sfx/3c801e8b143ba2597b751587a22983f9.wav', // Crisp impact slap
      '/sfx/df32b15363bb5dd8fa066bfbf51b801a.wav', // Impact crack
    ],
    volume: 0.85,
    pitchJitter: 0.04,
  },

  dodge: {
    id: 'dodge',
    bus: 'sfx',
    clips: [
      '/sfx/ff4c253376f3270cc71d7fcfff7b5dc8.wav', // FastBoy_Dodges1
      '/sfx/0b08e8ffb287bb21a3701dd1b618c195.wav', // FastBoy_Dodges2
      '/sfx/3b4ee65ea2ab3360c36c7c6053b9d6f7.wav', // FastBoy_Dodges3
    ],
    volume: 0.78,
    pitchJitter: 0.03,
  },

  jump_start: {
    id: 'jump_start',
    bus: 'sfx',
    clips: [
      '/sfx/12c42c76ea6a7aa703d5a77157e965e7.wav', // Springy upward dodge boost
      '/sfx/d1845300a1e9083850f2183a482bb1cf.wav', // BallBoost leap whoosh
    ],
    volume: 0.65,
    pitchJitter: 0.03,
  },

  jump_land: {
    id: 'jump_land',
    bus: 'sfx',
    clips: [
      '/sfx/c794d55993617d70d03816d5e5463dbd.wav', // Boar_Flummery (soft thump)
      '/sfx/7362e7eaa15a62b78c521ea6af4c8e4a.wav', // Boar_Flummery1 (soft thump)
    ],
    volume: 0.55,
    pitchJitter: 0.03,
  },

  ko: {
    id: 'ko',
    bus: 'sfx',
    clips: [
      '/sfx/9d30c38443691e9626d510546d98327c.wav', // Match-end knockout Gong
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

  ui_click: {
    id: 'ui_click',
    bus: 'sfx',
    clips: [
      '/sfx/4ffaa1db1cb0f718bfc8c4899e98c617.wav', // UI Click
      '/sfx/99d02ffb3212d86b3e5b173b6f33f835.wav', // Finger snap
    ],
    volume: 0.6,
  },

  cat_taunt: {
    id: 'cat_taunt',
    bus: 'voice',
    clips: [
      '/sfx/cfb20735c705c4fad780c0a2ff7446c8.wav', // CatVoice Intro ("I'm a cute kitten!")
      '/sfx/83c36d806dc92327b9e7049a565c6bff.wav', // Cat meow
    ],
    volume: 0.92,
  },

  cat_hurt: {
    id: 'cat_hurt',
    bus: 'voice',
    clips: [
      '/sfx/34ad9eab3d1e28450326983b38b31e6f.wav', // CatVoice Damaged
      '/sfx/0bdbc822dbd9439bd0660f885d592c05.wav', // CatVoice Damaged1
      '/sfx/8bdec2495cf2dc828b70d12c294f2083.wav', // CatVoice Damaged2
      '/sfx/f342c1d4e5b27ad2b2551ebfbf94bc35.wav', // CatVoice Damaged3
      '/sfx/725946f4e3c447072f3a9494e6709e2a.wav', // CatVoice Damaged4
      '/sfx/4b831d14711b9b376156e1c7d1fb6c5c.wav', // CatVoice Damaged5
      '/sfx/cf51a0c4088942d95bcc20af13202710.wav', // Cat_Damaged meow2
    ],
    volume: 0.88,
    pitchJitter: 0.02,
  },

  cat_jump: {
    id: 'cat_jump',
    bus: 'voice',
    clips: [
      '/sfx/e064d0e2be4aa3f408ef671d1c9eea15.wav', // CatVoice Hide
      '/sfx/20358a883df6cfc6577338555a43b9e8.wav', // CatVoice Hide1
    ],
    volume: 0.82,
  },

  bgm_battle: {
    id: 'bgm_battle',
    bus: 'bgm',
    clips: [
      '/sfx/79dded19f83d69d597d9c50b7785bdd2.wav', // 8-Bit Think (HeatleyBros)
      '/sfx/c842e24f2163b0cadd07aeb21f04349e.wav', // Japanese Battle Music - Shuriken
      '/sfx/b7ddc874db9cdc7272c76f0f4f4cc033.wav', // Medieval Music - Sir Gareth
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
  'ui_click',
  'cat_taunt',
  'cat_hurt',
  'cat_jump',
];
