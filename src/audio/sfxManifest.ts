export type AudioBus = 'sfx' | 'voice' | 'bgm';

export type SoundCueId =
  | 'throw'
  | 'cat_yarn'
  | 'fastboy_bolt'
  | 'witch_hex'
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
  | 'skill_denied'
  | 'cat_taunt'
  | 'cat_hurt'
  | 'cat_jump'
  | 'block'
  | 'hide_on'
  | 'hide_off'
  | 'mud_puddle'
  | 'boar_hurt'
  | 'boar_taunt'
  | 'boar_poop'
  | 'sun_hurt'
  | 'sun_taunt'
  | 'solar_wind_arm'
  | 'sun_ray'
  | 'solar_wind'
  | 'hentopius_hurt'
  | 'hentopius_taunt'
  | 'ink_spit'
  | 'ink_splat'
  | 'tentacle_launch'
  | 'tentacle_flick'
  | 'fastboy_hurt'
  | 'fastboy_taunt'
  | 'sonic_boom'
  | 'fastboy_fast'
  // | 'homing_launch' (Homing Ball retired (archived in skillBank.ts))
  | 'quick_step_arm'
  | 'quick_step'
  | 'quick_step_zap'
  | 'stun'
  | 'demzo_hurt'
  | 'demzo_taunt'
  | 'demzo_ember'
  | 'soul_eat'
  | 'hellfire'
  | 'burn_tick'
  | 'gk_hurt'
  | 'gk_taunt'
  | 'gk_sword_throw'
  | 'gk_sword_stuck'
  | 'gk_parry_voice'
  | 'shield_deflect'
  | 'gods_hand_call'
  | 'gods_hand_warning'
  | 'gods_hand_impact'
  | 'wall_slam'
  | 'witch_hurt'
  | 'witch_taunt'
  | 'winion_summon'
  | 'winion_summon_voice'
  | 'winion_eyeball'
  | 'winion_death'
  | 'winion_death_voice'
  | 'winion_expire'
  | 'witch_regen_start'
  | 'witch_regen_voice'
  | 'witch_heal_tick'
  | 'witch_regen_stop'
  | 'skelly_hurt'
  | 'skelly_taunt'
  | 'skelly_ball_throw'
  | 'skelly_ball_land'
  | 'bone_wall_up'
  | 'bone_wall_hit'
  | 'bone_wall_break'
  | 'skeleton_death'
  | 'requiem_start'
  | 'requiem_revive'
  | 'requiem_end'
  | 'requiem_empty'
  | 'heaven_ascension'
  | 'deathmatch_quake'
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
  /** Any clip may come up again right after itself (otherwise two clips would simply take turns) */
  readonly allowRepeats?: boolean;
  /**
   * Spam guard: never replays within this many seconds of its last play for the same player
   * (bursts of balls, stacks of Mr. Eyeballs and the like play one sound, not a wall of them).
   * Ignored while the cue is in IMPORTANT_SFX.
   */
  readonly minGapSec?: number;
  /**
   * Routine barks (a voice line on a skill used over and over): plays only this share of the
   * times it comes up. Voice lines also never talk over the same character's last one (see
   * VOICE_GAP_SEC in the sound manager). Ignored while the cue is in IMPORTANT_SFX.
   */
  readonly chance?: number;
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
    volume: 0.6,
    pitchJitter: 0.04,
    minGapSec: 0.3,
  },

  /** Cat's yarn comes in ~0.2s bursts: one whoosh per burst */
  cat_yarn: {
    id: 'cat_yarn',
    bus: 'sfx',
    clips: ['/sfx/RegularAttack.wav'],
    volume: 0.6,
    pitchJitter: 0.05,
    minGapSec: 0.45,
  },

  /** Fastboy's bolts come in ~0.25s bursts: one whoosh per burst */
  fastboy_bolt: {
    id: 'fastboy_bolt',
    bus: 'sfx',
    clips: ['/sfx/RegularAttack.wav'],
    volume: 0.6,
    pitchJitter: 0.05,
    minGapSec: 0.45,
  },

  /** Witch's hex flies every ~0.55s: whoosh on about every other one, a little softer */
  witch_hex: {
    id: 'witch_hex',
    bus: 'sfx',
    clips: ['/sfx/RegularAttack.wav'],
    volume: 0.45,
    pitchJitter: 0.05,
    minGapSec: 1,
  },

  hit: {
    id: 'hit',
    bus: 'sfx',
    clips: [
      '/sfx/Golf Ball Hit - Gaming Sound Effect HD.wav', // Ball Hit HD smack
    ],
    volume: 0.85,
    pitchJitter: 0.04,
    minGapSec: 0.08,
  },

  dodge: {
    id: 'dodge',
    bus: 'sfx',
    clips: [
      // generic: synth fallback (warrior-specific clips live in WARRIOR_CUE_CLIPS)
    ],
    volume: 0.78,
    pitchJitter: 0.03,
    minGapSec: 0.5,
  },

  jump_start: {
    id: 'jump_start',
    bus: 'sfx',
    clips: [
    ],
    volume: 0.65,
    pitchJitter: 0.03,
    minGapSec: 0.15,
  },

  jump_land: {
    id: 'jump_land',
    bus: 'sfx',
    clips: [
    ],
    volume: 0.55,
    pitchJitter: 0.03,
    minGapSec: 0.15,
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

  // Classic: pressed a gated skill that can't be used yet (Soul Siphon out of reach). No clip:
  // the synth plays a short low "nope" buzz
  skill_denied: {
    id: 'skill_denied',
    bus: 'sfx',
    clips: [],
    volume: 0.7,
  },

  cat_taunt: {
    id: 'cat_taunt',
    bus: 'voice',
    clips: [
      '/sfx/CatVoice Intro.wav', // CatVoice Intro ("I'm a cute kitten!")
      '/sfx/Cat meow.wav', // Cat meow
    ],
    volume: 0.75,
    minGapSec: 6,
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
    minGapSec: 0.6,
  },

  cat_jump: {
    id: 'cat_jump',
    bus: 'voice',
    clips: [
      '/sfx/CatVoice Hide.wav', // CatVoice Hide
      '/sfx/CatVoice Hide1.wav', // CatVoice Hide1
    ],
    volume: 0.82,
    chance: 0.5,
    minGapSec: 3,
  },

  block: {
    id: 'block',
    bus: 'sfx',
    clips: ['/sfx/Boar_MetalSkin.wav'], // Iron Hide / shield absorbs a hit
    volume: 0.85,
    pitchJitter: 0.04,
    minGapSec: 0.15,
  },

  /** Iron Hide armor locking on */
  hide_on: {
    id: 'hide_on',
    bus: 'sfx',
    clips: ['/sfx/Boar_MetalSkin.wav'],
    volume: 0.55,
    pitchJitter: 0.03,
    minGapSec: 0.5,
  },

  /** Iron Hide dropped: soft mud thump */
  hide_off: {
    id: 'hide_off',
    bus: 'sfx',
    clips: ['/sfx/Boar_Flummery.wav', '/sfx/Boar_Flummery1.wav'],
    volume: 0.5,
    pitchJitter: 0.04,
    minGapSec: 0.5,
  },

  /** A raging Mud Throw splashes into a Mud Puddle: one of the two squelches at random */
  mud_puddle: {
    id: 'mud_puddle',
    bus: 'sfx',
    clips: ['/sfx/Boar_Flummery.wav', '/sfx/Boar_Flummery1.wav'],
    volume: 0.85,
    pitchJitter: 0.04,
    allowRepeats: true,
  },

  boar_hurt: {
    id: 'boar_hurt',
    bus: 'voice',
    clips: [
      '/sfx/BoarVoice Damaged.wav',
      '/sfx/BoarVoice Damaged1.wav',
      '/sfx/BoarVoice Damaged2.wav',
      '/sfx/BoarVoice Damaged3.wav',
      '/sfx/BoarVoice Damaged4.wav',
    ],
    volume: 0.88,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  boar_taunt: {
    id: 'boar_taunt',
    bus: 'voice',
    clips: ['/sfx/BoarVoice Intro.wav', '/sfx/Boar_Raw.wav', '/sfx/Boar_Raw (2).wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Boar's Poop volley battle cry */
  boar_poop: {
    id: 'boar_poop',
    bus: 'voice',
    clips: ['/sfx/Boar_Raw.wav', '/sfx/Boar_Raw (2).wav'],
    volume: 0.8,
    pitchJitter: 0.04,
    chance: 0.6,
    minGapSec: 3,
  },

  sun_hurt: {
    id: 'sun_hurt',
    bus: 'voice',
    clips: [
      '/sfx/SunVoice Damaged.wav',
      '/sfx/SunVoice Damaged1.wav',
      '/sfx/SunVoice Damaged2.wav',
      '/sfx/SunVoice Damaged3.wav',
    ],
    volume: 0.88,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  sun_taunt: {
    id: 'sun_taunt',
    bus: 'voice',
    clips: ['/sfx/SunVoice Intro.wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Solar Wind armed */
  solar_wind_arm: {
    id: 'solar_wind_arm',
    bus: 'sfx',
    clips: ['/sfx/Sunmail.wav'],
    volume: 0.8,
    pitchJitter: 0.03,
    minGapSec: 1,
  },

  /** Sunray beam ignition (+ Sun's ult shout on the voice bus) */
  sun_ray: {
    id: 'sun_ray',
    bus: 'sfx',
    clips: ['/sfx/Sunray.wav'],
    volume: 0.85,
  },

  /** Solar Wind set off by an incoming ball (placeholder whoosh until a dedicated gust clip exists) */
  solar_wind: {
    id: 'solar_wind',
    bus: 'sfx',
    clips: ['/sfx/FastBoy_Dodging.wav'],
    volume: 0.65,
    pitchJitter: 0.05,
    minGapSec: 0.5,
  },

  hentopius_hurt: {
    id: 'hentopius_hurt',
    bus: 'voice',
    clips: [
      '/sfx/HentopiusVoice Damaged1.wav',
      '/sfx/HentopiusVoice Damaged3.wav',
      '/sfx/HentopiusVoice Damaged4.wav',
      '/sfx/HentopiusVoice Damaged5.wav',
    ],
    volume: 0.88,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  hentopius_taunt: {
    id: 'hentopius_taunt',
    bus: 'voice',
    clips: ['/sfx/HentopiusVoice Intro.wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Each Ink Spit glob leaving the mouth */
  ink_spit: {
    id: 'ink_spit',
    bus: 'sfx',
    clips: ['/sfx/Hentopius_Squirt.wav'],
    volume: 0.55,
    pitchJitter: 0.08,
    minGapSec: 0.12,
  },

  /** Ink glob lands (stack applied) */
  ink_splat: {
    id: 'ink_splat',
    bus: 'sfx',
    clips: ['/sfx/Hentopius_Squirt.wav'],
    volume: 0.75,
    pitchJitter: 0.06,
    minGapSec: 0.2,
  },

  tentacle_launch: {
    id: 'tentacle_launch',
    bus: 'sfx',
    clips: ['/sfx/Hentopius_TentacleLaunch.wav'],
    volume: 0.85,
  },

  /** Hentopius's Flick bats an attack away */
  tentacle_flick: {
    id: 'tentacle_flick',
    bus: 'sfx',
    clips: ['/sfx/Hentopius_Flicked.wav'],
    volume: 0.9,
    pitchJitter: 0.04,
  },

  fastboy_hurt: {
    id: 'fastboy_hurt',
    bus: 'voice',
    clips: [
      '/sfx/FastboyVoice Damaged.wav',
      '/sfx/FastboyVoice Damaged1.wav',
      '/sfx/FastboyVoice Damaged2.wav',
      '/sfx/FastboyVoice Damaged3.wav',
    ],
    volume: 0.88,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  fastboy_taunt: {
    id: 'fastboy_taunt',
    bus: 'voice',
    clips: ['/sfx/FastboyVoice Dodged1.wav', '/sfx/FastboyVoice Dodged2.wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Speed of Sound kicks in */
  sonic_boom: {
    id: 'sonic_boom',
    bus: 'sfx',
    clips: ['/sfx/FastBoy_DodgeIncrease.wav'],
    volume: 0.85,
  },

  /** ...and his shout as the charge completes */
  fastboy_fast: {
    id: 'fastboy_fast',
    bus: 'voice',
    clips: ['/sfx/FastboyVoice Fast!.wav'],
    volume: 0.9,
  },

  // Homing Ball retired (archived in skillBank.ts) (kept commented, not deleted, so it can be restored):
  // /** Homing Ball launch */
  // homing_launch: {
  //   id: 'homing_launch',
  //   bus: 'sfx',
  //   clips: ['/sfx/FastBoy_BallBoost.wav'],
  //   volume: 0.7,
  //   pitchJitter: 0.03,
  //   minGapSec: 0.5,
  // },

  /** Quick Step armed: he winds up, lightning crackling, waiting for an attack */
  quick_step_arm: {
    id: 'quick_step_arm',
    bus: 'sfx',
    clips: ['/sfx/FastBoy_DodgePreparation.wav'],
    volume: 0.6,
    pitchJitter: 0.03,
    minGapSec: 0.5,
  },

  /** Quick Step set off: the lightning blink out of the first attack's way */
  quick_step: {
    id: 'quick_step',
    bus: 'sfx',
    clips: ['/sfx/FastBoy_Dodging.wav'],
    volume: 0.8,
    pitchJitter: 0.04,
    minGapSec: 0.5,
  },

  /** Its landing shockwave fries a skeleton: a short electric snap (synthesized), one for a whole bunch */
  quick_step_zap: {
    id: 'quick_step_zap',
    bus: 'sfx',
    clips: [],
    volume: 0.7,
    minGapSec: 0.08,
  },

  /** God's Hand stun (Fastboy's retired Homing Ball used it too) */
  stun: {
    id: 'stun',
    bus: 'sfx',
    clips: ['/sfx/Hentopius_Flicked.wav'],
    volume: 0.55,
    pitchJitter: 0.08,
    minGapSec: 0.3,
  },

  demzo_hurt: {
    id: 'demzo_hurt',
    bus: 'voice',
    clips: [
      '/sfx/DemonVoice Damaged.wav',
      '/sfx/DemonVoice Damaged1.wav',
      '/sfx/DemonVoice Damaged2.wav',
      '/sfx/DemonVoice Damaged3.wav',
    ],
    volume: 0.88,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  demzo_taunt: {
    id: 'demzo_taunt',
    bus: 'voice',
    clips: ['/sfx/DemonVoice Intro.wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Ember Toss */
  demzo_ember: {
    id: 'demzo_ember',
    bus: 'sfx',
    clips: ['/sfx/Demon_Fireball.wav'],
    volume: 0.6,
    pitchJitter: 0.05,
    minGapSec: 0.3,
  },

  /** Soul Siphon gulp (+ a voiced chomp) */
  soul_eat: {
    id: 'soul_eat',
    bus: 'sfx',
    clips: ['/sfx/Demon_Eat.wav'],
    volume: 0.85,
    pitchJitter: 0.04,
    minGapSec: 0.15,
  },

  /** Hellfire Firestorm ignition */
  hellfire: {
    id: 'hellfire',
    bus: 'sfx',
    clips: ['/sfx/Demon_Firebreath.wav'],
    volume: 0.85,
  },

  /** Hellfire burn tick */
  burn_tick: {
    id: 'burn_tick',
    bus: 'sfx',
    clips: ['/sfx/Fire_Demon.wav'],
    volume: 0.4,
    pitchJitter: 0.08,
    minGapSec: 0.25,
  },

  gk_hurt: {
    id: 'gk_hurt',
    bus: 'voice',
    clips: [
      '/sfx/God\'sKnightVoice Damaged.wav',
      '/sfx/God\'sKnightVoice Damaged1.wav',
      '/sfx/God\'sKnightVoice Damaged2.wav',
      '/sfx/God\'sKnightVoice Damaged3.wav',
      '/sfx/God\'sKnightVoice Damaged4.wav',
    ],
    volume: 0.88,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  gk_taunt: {
    id: 'gk_taunt',
    bus: 'voice',
    clips: ['/sfx/God\'sKnightVoice Intro.wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  gk_sword_throw: {
    id: 'gk_sword_throw',
    bus: 'sfx',
    clips: ['/sfx/God\'sKnight_SwordThrow.wav', '/sfx/God\'sKnight_SwordThrow2.wav'],
    volume: 0.6,
    pitchJitter: 0.04,
    minGapSec: 0.3,
  },

  gk_sword_stuck: {
    id: 'gk_sword_stuck',
    bus: 'sfx',
    clips: ['/sfx/God\'sKnight_SwordStuck.wav'],
    volume: 0.55,
    pitchJitter: 0.05,
    minGapSec: 0.4,
  },

  /** Sometimes said when his Divine Aegis parries something (the parry's own sound always plays) */
  gk_parry_voice: {
    id: 'gk_parry_voice',
    bus: 'voice',
    clips: ['/sfx/God\'sKnightVoice Blocked.wav'],
    volume: 0.8,
    chance: 0.4,
    minGapSec: 5,
  },

  shield_deflect: {
    id: 'shield_deflect',
    bus: 'sfx',
    clips: [
      '/sfx/God\'sKnight_ShieldDeflects.wav',
      '/sfx/God\'sKnight_ShieldDeflects2.wav',
      '/sfx/God\'sKnight_ShieldDeflects3.wav',
    ],
    volume: 0.9,
    pitchJitter: 0.03,
    minGapSec: 0.15,
  },

  /** God's Hand: the prayer + voiced call */
  gods_hand_call: {
    id: 'gods_hand_call',
    bus: 'voice',
    clips: ['/sfx/God\'sKnight_Call.wav', '/sfx/God\'sKnightVoice Ult.wav', '/sfx/God\'sKnightVoice Ult1.wav'],
    volume: 0.9,
  },

  gods_hand_warning: {
    id: 'gods_hand_warning',
    bus: 'sfx',
    clips: ['/sfx/God\'sKnightFistWarningSFX.wav', '/sfx/God\'sKnightFistWarningSFX (2).wav'],
    volume: 0.75,
  },

  gods_hand_impact: {
    id: 'gods_hand_impact',
    bus: 'sfx',
    clips: ['/sfx/God\'sKnight_Fist.wav'],
    volume: 1,
    minGapSec: 0.15,
  },

  wall_slam: {
    id: 'wall_slam',
    bus: 'sfx',
    clips: ['/sfx/God\'sKnight_Fist.wav'],
    volume: 0.8,
    pitchJitter: 0.12,
    minGapSec: 0.15,
  },

  witch_hurt: {
    id: 'witch_hurt',
    bus: 'voice',
    clips: ['/sfx/WitchVoice Damaged.wav', '/sfx/WitchVoice Damaged1.wav', '/sfx/WitchVoice Damaged2.wav'],
    volume: 0.85,
    pitchJitter: 0.02,
    minGapSec: 0.6,
  },

  witch_taunt: {
    id: 'witch_taunt',
    bus: 'voice',
    clips: ['/sfx/WitchVoice Intro.wav', '/sfx/WitchVoice Deny.wav'],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Winion pops out of its bottle */
  winion_summon: {
    id: 'winion_summon',
    bus: 'sfx',
    clips: ['/sfx/Witch_AtkSummon.wav', '/sfx/Witch_AtkSummon2.wav'],
    volume: 0.45,
    pitchJitter: 0.04,
    minGapSec: 2,
  },

  winion_summon_voice: {
    id: 'winion_summon_voice',
    bus: 'voice',
    clips: ['/sfx/WitchVoice Summon.wav', '/sfx/WitchVoice Summon2.wav', '/sfx/WitchVoice Atk_Summon.wav'],
    volume: 0.55,
    chance: 0.3,
    minGapSec: 5,
  },

  /** Winion spits a stealth eyeball */
  winion_eyeball: {
    id: 'winion_eyeball',
    bus: 'sfx',
    clips: ['/sfx/Witch_SummonEyeBall.wav'],
    volume: 0.45,
    pitchJitter: 0.06,
    minGapSec: 0.5,
  },

  /** Winion tanks a shot for Witch and cracks apart */
  winion_death: {
    id: 'winion_death',
    bus: 'sfx',
    clips: ['/sfx/WitchSmn_Crack.wav', '/sfx/Witch_DefSummon.wav'],
    volume: 0.5,
    pitchJitter: 0.04,
    minGapSec: 0.2,
  },

  winion_death_voice: {
    id: 'winion_death_voice',
    bus: 'voice',
    clips: ['/sfx/WitchVoice Def_YouSavedMe.wav', '/sfx/WitchVoice Def_WhyMaster.wav', '/sfx/WitchVoice Def_Summon.wav'],
    volume: 0.6,
    chance: 0.4,
    minGapSec: 5,
  },

  /** A Mr. Eyeball that simply ran out its lifespan: a faint crack, no voice */
  winion_expire: {
    id: 'winion_expire',
    bus: 'sfx',
    clips: ['/sfx/WitchSmn_Crack.wav'],
    volume: 0.3,
    pitchJitter: 0.06,
    minGapSec: 0.6,
  },

  /** Witch's Ritual starts */
  witch_regen_start: {
    id: 'witch_regen_start',
    bus: 'sfx',
    clips: ['/sfx/Witch_Regen.wav'],
    volume: 0.75,
    minGapSec: 3,
  },

  witch_regen_voice: {
    id: 'witch_regen_voice',
    bus: 'voice',
    clips: ['/sfx/WitchVoice Regen.wav', '/sfx/WitchVoice Regen1.wav'],
    volume: 0.65,
    chance: 0.5,
    minGapSec: 6,
  },

  /** Soft shimmer per +1 HP tick */
  witch_heal_tick: {
    id: 'witch_heal_tick',
    bus: 'sfx',
    clips: ['/sfx/Witch_RegenContinue.wav'],
    volume: 0.35,
    pitchJitter: 0.06,
  },

  /** Pressing E again: the jutsu winds down */
  witch_regen_stop: {
    id: 'witch_regen_stop',
    bus: 'sfx',
    clips: ['/sfx/Witch_RegenStop.wav'],
    volume: 0.75,
    minGapSec: 3,
  },

  /*
   * Skelly Belly has no recorded clips yet: every cue below is synthesized procedurally by
   * the sound manager (bone clicks, femur cracks, a dark faux choir, bass pulses and a harp chime).
   * `volume` scales the synth.
   */

  /** Bony "oof" */
  skelly_hurt: {
    id: 'skelly_hurt',
    bus: 'voice',
    clips: [],
    volume: 0.9,
    minGapSec: 0.6,
  },

  /** "Nyeh-heh-heh" plus a rattle */
  skelly_taunt: {
    id: 'skelly_taunt',
    bus: 'voice',
    clips: [],
    volume: 0.9,
    minGapSec: 6,
  },

  /** Skeleton Ball lobbed: a handful of bones rattling in the air */
  skelly_ball_throw: {
    id: 'skelly_ball_throw',
    bus: 'sfx',
    clips: [],
    volume: 0.85,
    minGapSec: 0.3,
  },

  /** The ball lands past midcourt and cracks open; a mini skeleton hops out */
  skelly_ball_land: {
    id: 'skelly_ball_land',
    bus: 'sfx',
    clips: [],
    volume: 0.8,
    minGapSec: 0.3,
  },

  /** Femurs clatter up into a wall */
  bone_wall_up: {
    id: 'bone_wall_up',
    bus: 'sfx',
    clips: [],
    volume: 0.9,
    minGapSec: 0.5,
  },

  /** Crunchy bone crack when the wall soaks a hit */
  bone_wall_hit: {
    id: 'bone_wall_hit',
    bus: 'sfx',
    clips: [],
    volume: 1,
    minGapSec: 0.08,
  },

  /** The wall falls apart (a skeleton climbs out of the pile) */
  bone_wall_break: {
    id: 'bone_wall_break',
    bus: 'sfx',
    clips: [],
    volume: 1,
    minGapSec: 0.2,
  },

  /** A mini skeleton is knocked into a pile of bones */
  skeleton_death: {
    id: 'skeleton_death',
    bus: 'sfx',
    clips: [],
    volume: 0.75,
    minGapSec: 0.12,
  },

  /** Requiem on: a sub boom and a low, dramatic dark-choir aura hum swelling up */
  requiem_start: {
    id: 'requiem_start',
    bus: 'sfx',
    clips: [],
    volume: 1,
    minGapSec: 1,
  },

  /** A skull rises: a bassy pulse, bones snapping together, a short choir stab */
  requiem_revive: {
    id: 'requiem_revive',
    bus: 'sfx',
    clips: [],
    volume: 0.85,
    minGapSec: 0.3,
  },

  /** Requiem off: the choir sighs down and the aura blows out */
  requiem_end: {
    id: 'requiem_end',
    bus: 'sfx',
    clips: [],
    volume: 0.9,
    minGapSec: 0.5,
  },

  /** Requiem on with nobody to raise or command: record scratch, a deflating "pfffft", an awkward "dink" */
  requiem_empty: {
    id: 'requiem_empty',
    bus: 'sfx',
    clips: [],
    volume: 0.9,
    minGapSec: 1.5,
  },

  /** Taken to Heaven: sparkly harp chime */
  heaven_ascension: {
    id: 'heaven_ascension',
    bus: 'sfx',
    clips: [],
    volume: 0.85,
    minGapSec: 0.25,
  },

  deathmatch_quake: {
    id: 'deathmatch_quake',
    bus: 'sfx',
    clips: [],
    volume: 0.9,
    minGapSec: 2.0,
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

/**
 * Important sound effects: moments the player must always hear (skills going off, parries, blocks).
 * They play no matter how crowded it gets: no minGapSec, chance, voice gap or per-batch cap. Everything
 * not listed here (grunts, taunts, chatter, throws, heal and burn ticks) is thinned out as usual.
 * Their clips are loaded ahead of time, so even the first one of a session is heard.
 */
export const IMPORTANT_SFX: ReadonlySet<SoundCueId> = new Set<SoundCueId>([
  // Parries and blocks
  'shield_deflect', // Divine Aegis / Boar's Rage parry
  'tentacle_flick',
  'block', // Iron Hide / Rage shield soaks a hit
  'hide_on',
  'hide_off',
  'bone_wall_up',
  'bone_wall_hit',
  'bone_wall_break',
  'winion_death', // a Mr. Eyeball takes a ball for the Witch

  // God's Hand
  'gods_hand_call',
  'gods_hand_warning',
  'gods_hand_impact',
  'wall_slam',
  'stun',

  // Other skills going off
  'sun_ray',
  'solar_wind_arm',
  'solar_wind',
  'tentacle_launch',
  'mud_puddle',
  'sonic_boom',
  'fastboy_fast',
  'quick_step_arm',
  'quick_step',
  'soul_eat',
  'hellfire',
  'witch_regen_start',
  'witch_regen_stop',
  'requiem_start',
  'requiem_end',
  'requiem_empty',
  'deathmatch_quake',
]);

/**
 * Core shared cues preloaded on first user interaction, all at once. The WARRIOR_INTRO and
 * IMPORTANT_SFX clips follow one by one; the other warrior-specific voice/skill clips load lazily on first trigger, to avoid a ~100-WAV
 * fetch/decode storm.
 */
export const PRELOAD_COMBAT_CUE_IDS: readonly SoundCueId[] = [
  'throw',
  'hit',
  'dodge',
  'block',
  'ko',
  'countdown_tick',
  'countdown_go',
  'ui_click',
  'wall_slam',
  'stun',
];

/** Per-warrior voice lines (hurt grunt + taunt) */
export const WARRIOR_VOICE: Readonly<Record<string, { hurt: SoundCueId; taunt: SoundCueId }>> = {
  cat: { hurt: 'cat_hurt', taunt: 'cat_taunt' },
  boar: { hurt: 'boar_hurt', taunt: 'boar_taunt' },
  sun: { hurt: 'sun_hurt', taunt: 'sun_taunt' },
  hentopius: { hurt: 'hentopius_hurt', taunt: 'hentopius_taunt' },
  fastboy: { hurt: 'fastboy_hurt', taunt: 'fastboy_taunt' },
  demzo: { hurt: 'demzo_hurt', taunt: 'demzo_taunt' },
  gods_knight: { hurt: 'gk_hurt', taunt: 'gk_taunt' },
  witch: { hurt: 'witch_hurt', taunt: 'witch_taunt' },
  skelly_belly: { hurt: 'skelly_hurt', taunt: 'skelly_taunt' },
};

/**
 * The line a warrior introduces themselves with when clicked in the warrior pick. One without a
 * recording (Skelly Belly) gives their taunt instead.
 */
export const WARRIOR_INTRO: Readonly<Record<string, string>> = {
  cat: '/sfx/CatVoice Intro.wav',
  boar: '/sfx/BoarVoice Intro.wav',
  sun: '/sfx/SunVoice Intro.wav',
  hentopius: '/sfx/HentopiusVoice Intro.wav',
  fastboy: '/sfx/FastboyVoice Intro.wav',
  demzo: '/sfx/DemonVoice Intro.wav',
  gods_knight: '/sfx/God\'sKnightVoice Intro.wav',
  witch: '/sfx/WitchVoice Intro.wav',
};

/** Throw cue by projectile visual (skills sound different from the basic toss) */
export const THROW_CUE_BY_VISUAL: Readonly<Record<string, SoundCueId>> = {
  hentopius_ink: 'ink_spit',
  // fastboy_homing: 'homing_launch', (Homing Ball retired, archived in skillBank.ts)
  demzo_ember: 'demzo_ember',
  gk_sword: 'gk_sword_throw',
  winion_eyeball: 'winion_eyeball',
  cat_hairball: 'cat_yarn',
  cat_yarn: 'cat_yarn',
  fastboy_bolt: 'fastboy_bolt',
  fastboy_volt: 'fastboy_bolt',
  witch_hex: 'witch_hex',
  skelly_ball: 'skelly_ball_throw',
};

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
};
