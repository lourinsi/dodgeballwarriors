import { DEATHMATCH_SHRINK_DURATION_SEC } from '../engine/deathmatch';
import type { SimEvent, Team } from '../engine/types';
import { gameSettings, type GameSettingsStore } from '../game/settings';
import {
  IMPORTANT_SFX,
  PRELOAD_COMBAT_CUE_IDS,
  SFX_MANIFEST,
  THROW_CUE_BY_VISUAL,
  WARRIOR_CUE_CLIPS,
  WARRIOR_INTRO,
  WARRIOR_VOICE,
  type AudioBus,
  type SoundCueId,
} from './sfxManifest';

const IMA_INDEX_TABLE = [
  -1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8,
] as const;

const IMA_STEP_TABLE = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
  50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230,
  253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963,
  1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327,
  3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442,
  11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794,
  32767,
] as const;

/** One-shots longer than this are tracked so screen transitions can cut them */
const LONG_ONE_SHOT_SEC = 1.5;

/** Max non-essential cues triggered from a single simulation batch (prevents audio storms) */
const MAX_CUES_PER_BATCH = 6;

/**
 * A character never starts a voice line within this long of their last one (barks, grunts
 * and summon chatter queue up behind each other instead of stacking into a wall of voices)
 */
const VOICE_GAP_SEC = 0.9;

/**
 * An IMPORTANT_SFX cue is never thinned out, but copies of it from the same team on the same instant
 * (one shield parrying two balls at once) are one sound: stacked, they would only clip
 */
const IMPORTANT_MERGE_SEC = 0.05;

/** A clip still loading when its cue comes up plays once it is in, unless that is this late */
const LATE_CLIP_MAX_SEC = 0.3;

/** Volume of the intro lines in the warrior pick */
const INTRO_VOLUME = 0.85;

/** A clip that is playing, with its own volume */
interface PlayingClip {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * Decodes 4-bit IMA ADPCM WAV files (format tag 0x0011, used by the BGM WAVs
 * in public/sfx/) into a native Web Audio AudioBuffer when decodeAudioData
 * does not support ADPCM natively.
 */
function tryDecodeImaAdpcmWav(
  ctx: AudioContext,
  raw: ArrayBuffer,
): AudioBuffer | null {
  const view = new DataView(raw);
  if (raw.byteLength < 44) return null;

  // Check 'RIFF' ... 'WAVE'
  if (
    view.getUint32(0, false) !== 0x52494646 ||
    view.getUint32(8, false) !== 0x57415645
  ) {
    return null;
  }

  let offset = 12;
  let formatTag = 0;
  let channels = 1;
  let sampleRate = 22050;
  let blockAlign = 512;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= raw.byteLength) {
    const chunkId = view.getUint32(offset, false);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;

    if (chunkId === 0x666d7420) {
      // 'fmt '
      formatTag = view.getUint16(chunkStart, true);
      channels = view.getUint16(chunkStart + 2, true);
      sampleRate = view.getUint32(chunkStart + 4, true);
      blockAlign = view.getUint16(chunkStart + 12, true);
    } else if (chunkId === 0x64617461) {
      // 'data'
      dataOffset = chunkStart;
      dataLength = Math.min(chunkSize, raw.byteLength - chunkStart);
    }

    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (formatTag !== 0x0011 || dataOffset < 0 || channels !== 1 || blockAlign < 8) {
    return null;
  }

  const numBlocks = Math.floor(dataLength / blockAlign);
  const samplesPerBlock = 1 + (blockAlign - 4) * 2;
  const totalSamples = numBlocks * samplesPerBlock;
  if (totalSamples <= 0) return null;

  const audioBuffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const out = audioBuffer.getChannelData(0);
  const bytes = new Uint8Array(raw);

  let sampleIdx = 0;
  for (let b = 0; b < numBlocks; b++) {
    const blockStart = dataOffset + b * blockAlign;
    let predictor = view.getInt16(blockStart, true);
    let stepIndex = Math.max(0, Math.min(88, bytes[blockStart + 2]));

    out[sampleIdx++] = predictor / 32768;

    const blockEnd = blockStart + blockAlign;
    for (let p = blockStart + 4; p < blockEnd; p++) {
      const byteVal = bytes[p];
      for (let nibShift = 0; nibShift <= 4; nibShift += 4) {
        const nibble = (byteVal >> nibShift) & 0x0f;
        const step = IMA_STEP_TABLE[stepIndex];

        let diff = step >> 3;
        if (nibble & 1) diff += step >> 2;
        if (nibble & 2) diff += step >> 1;
        if (nibble & 4) diff += step;

        if (nibble & 8) predictor -= diff;
        else predictor += diff;

        if (predictor > 32767) predictor = 32767;
        else if (predictor < -32768) predictor = -32768;

        stepIndex += IMA_INDEX_TABLE[nibble];
        if (stepIndex < 0) stepIndex = 0;
        else if (stepIndex > 88) stepIndex = 88;

        out[sampleIdx++] = predictor / 32768;
      }
    }
  }

  return audioBuffer;
}

/**
 * Web Audio buffer manager with separate sfx, voice, and bgm GainNode buses,
 * non-repeating variation selection, IMA ADPCM decoding, synthesized fallbacks,
 * visibility auto-suspend, and mobile haptics.
 */
export class SoundManager {
  private readonly settingsStore: GameSettingsStore;

  private ctx: AudioContext | null = null;
  /** When the Witch heal shimmer last played (performance.now ms), to thin out fast regen */
  private lastWitchHealCueAt = -Infinity;
  /** When the Deathmatch seismic quake last played (performance.now ms), to guard against rollbacks */
  private lastDeathmatchQuakeAt = -Infinity;
  /** Shared white-noise buffer for the procedural (Skelly Belly) cues */
  private noiseBuffer: AudioBuffer | null = null;
  /** Skelly Belly's Requiem aura hum still sounding, per team: ending the Requiem chokes it */
  private readonly requiemHums: ({ gain: GainNode; peak: number; endsAt: number } | null)[] = [null, null];
  private busGains: Record<AudioBus, GainNode> | null = null;

  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly inflightLoads = new Map<string, Promise<AudioBuffer | null>>();
  private readonly lastPlayedClip = new Map<string, string>();
  /** When each cue last played per player (`cueId|team`, seconds), for SoundCueConfig.minGapSec */
  private readonly lastCueAt = new Map<string, number>();
  /** When each player's last voice line started (seconds), for VOICE_GAP_SEC */
  private readonly lastVoiceAt = new Map<string, number>();

  private readonly longOneShots = new Set<PlayingClip>();
  /** The last intro line started in the warrior pick: the next one cuts it off */
  private intro: PlayingClip | null = null;
  /** Counts intro requests, so one still loading never plays over a later pick's */
  private introRequest = 0;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmLoading = false;
  private unlocked = false;
  private attached = false;

  constructor(settingsStore: GameSettingsStore = gameSettings) {
    this.settingsStore = settingsStore;
  }

  public attach(): () => void {
    if (this.attached || typeof window === 'undefined') {
      return () => {};
    }
    this.attached = true;

    const unlockHandler = () => {
      this.unlockAndStart();
    };

    window.addEventListener('pointerdown', unlockHandler, { passive: true });
    window.addEventListener('keydown', unlockHandler, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    const unsubscribeSettings = this.settingsStore.subscribe(() => {
      this.syncBusGains();
      this.ensureBgmState();
    });

    return () => {
      this.attached = false;
      window.removeEventListener('pointerdown', unlockHandler);
      window.removeEventListener('keydown', unlockHandler);
      document.removeEventListener(
        'visibilitychange',
        this.handleVisibilityChange,
      );
      unsubscribeSettings();
      this.stopLongOneShots();
      this.stopBgm();
    };
  }

  public playUiClick = (): void => {
    this.unlockAndStart();
    this.playCue('ui_click');
  };

  /**
   * A warrior was clicked in the warrior pick: they say their intro line. Every click plays it, cutting
   * off the one before, so running through the roster never stacks voices.
   */
  public playIntro = (warriorId: string): void => {
    this.stopIntro();
    const ctx = this.ctx;
    if (!ctx || !this.unlocked || document.hidden || !this.isBusEnabled('voice')) return;
    // iOS suspends the context on its own (a call, the lock screen): the tap that picked them wakes it
    if (ctx.state === 'suspended') void ctx.resume();
    const clip = WARRIOR_INTRO[warriorId];
    if (!clip) {
      const voice = WARRIOR_VOICE[warriorId];
      if (voice) this.playCue(voice.taunt, undefined, null, true);
      return;
    }
    const request = this.introRequest;
    void this.loadAudioBuffer(ctx, clip).then((buffer) => {
      if (!buffer || request !== this.introRequest || document.hidden) return;
      this.intro = this.startBufferSource(ctx, buffer, 'voice', INTRO_VOLUME);
    });
  };

  private stopIntro(): void {
    this.introRequest++;
    if (this.intro) this.fadeOut(this.intro);
    this.intro = null;
  }

  /**
   * @param perspectiveTeam The local player's team (solo / online) used to pick
   *   a victory vs defeat sting on KO, or null for shared-screen local 2P.
   */
  public handleSimEvents(
    events: readonly SimEvent[],
    perspectiveTeam: Team | null = null,
  ): void {
    let poopCried = false;
    /** Who a burn tick has already hurt in this batch: one crackle for all, one voice each */
    const burned = new Set<string>();
    let cuesInBatch = 0;
    // 2v2: the last warrior of a team going down also ends the match; its 'ko' carries the sound
    const matchEnds = events.some((e) => e.type === 'ko');
    const playLimited = (
      cueId: SoundCueId,
      warriorId?: string,
      team: Team | null = null,
      force = false,
    ) => {
      if (!force && !IMPORTANT_SFX.has(cueId)) {
        if (cuesInBatch >= MAX_CUES_PER_BATCH) return;
        cuesInBatch++;
      }
      this.playCue(cueId, warriorId, team, force);
    };
    for (const ev of events) {
      switch (ev.type) {
        case 'throw': {
          if (ev.visualType === 'demzo_hellfire') {
            // The three flame walls are voiced by the 'hellfire_start' event
          } else if (ev.visualType === 'boar_poop') {
            // Twin poop balls share one battle cry per volley
            if (!poopCried) {
              poopCried = true;
              this.playCue('boar_poop', undefined, ev.team);
            }
          } else if (THROW_CUE_BY_VISUAL[ev.visualType]) {
            this.playCue(THROW_CUE_BY_VISUAL[ev.visualType], undefined, ev.team);
          } else {
            this.playCue('throw', ev.warriorId, ev.team);
          }
          break;
        }

        case 'skill_denied': {
          // Only for the player who pressed it (not an online opponent's misses)
          if (perspectiveTeam === null || ev.team === perspectiveTeam) this.playCue('skill_denied');
          break;
        }

        case 'skill': {
          if (ev.skillId === 'solar_wind') this.playCue('solar_wind_arm', undefined, ev.team);
          else if (ev.skillId === 'boar_rage') {
            // Rage is rare and big: its roar always plays
            this.playCue('boar_taunt', undefined, ev.team, true);
            this.vibrate(25);
          }
          else if (ev.skillId === 'witch_ritual') {
            this.playCue('witch_regen_start', undefined, ev.team);
            this.playCue('witch_regen_voice', undefined, ev.team);
          } else if (ev.skillId === 'witch_ritual_end') this.playCue('witch_regen_stop', undefined, ev.team);
          else if (ev.skillId === 'skelly_requiem') this.playCue('requiem_start', undefined, ev.team);
          else if (ev.skillId === 'skelly_requiem_empty') this.playCue('requiem_empty', undefined, ev.team);
          else if (ev.skillId === 'skelly_requiem_end') this.playCue('requiem_end', undefined, ev.team);
          else if (ev.skillId === 'quick_step') this.playCue('quick_step_arm', undefined, ev.team);
          break;
        }

        case 'skelly_ball_land':
        case 'skelly_ball_shatter': {
          this.playCue('skelly_ball_land', undefined, ev.team);
          break;
        }

        case 'bone_wall_up': {
          this.playCue('bone_wall_up', undefined, ev.team);
          break;
        }

        case 'bone_wall_hit': {
          playLimited('bone_wall_hit', undefined, ev.team);
          this.vibrate(18);
          break;
        }

        case 'bone_wall_break': {
          if (matchEnds) break;
          playLimited('bone_wall_break', undefined, ev.team);
          if (!ev.expired) this.vibrate(25);
          break;
        }

        case 'skeleton_death': {
          if (matchEnds) break;
          playLimited('skeleton_death', undefined, ev.team);
          break;
        }

        case 'requiem_revive': {
          playLimited('requiem_revive', undefined, ev.team);
          break;
        }

        case 'heaven_ascension': {
          if (matchEnds) break;
          playLimited('heaven_ascension', undefined, ev.team);
          break;
        }

        case 'skull_cremated': {
          if (matchEnds) break;
          playLimited('burn_tick', undefined, ev.team);
          break;
        }

        case 'winion_summon': {
          playLimited('winion_summon', undefined, ev.team);
          playLimited('winion_summon_voice', undefined, ev.team);
          break;
        }

        case 'winion_death': {
          // Every Mr. Eyeball times out on its own: that gets a faint crack, not the full
          // death sound and voice line (those are for one that took a ball for the Witch)
          if (ev.expired) {
            if (!matchEnds) playLimited('winion_expire', undefined, ev.team);
            break;
          }
          playLimited('winion_death', undefined, ev.team);
          playLimited('winion_death_voice', undefined, ev.team);
          this.vibrate(20);
          break;
        }

        case 'witch_heal': {
          // Throttle overlapping Winion lifesteal cues so a swarm does not drown out other sounds.
          const now = performance.now();
          if (now - this.lastWitchHealCueAt >= 450) {
            this.lastWitchHealCueAt = now;
            this.playCue('witch_heal_tick');
          }
          break;
        }

        case 'soul_eat':
        case 'sunray_gulp_start': {
          this.playCue('soul_eat', undefined, ev.team);
          this.vibrate(15);
          break;
        }

        case 'sunray_gulp_tick': {
          const now = performance.now();
          if (now - this.lastWitchHealCueAt >= 220) {
            this.lastWitchHealCueAt = now;
            this.playCue('witch_heal_tick');
          }
          this.vibrate(8);
          break;
        }

        case 'hellfire_start': {
          this.playCue('hellfire', undefined, ev.team);
          this.vibrate(25);
          break;
        }

        case 'shield_deflect': {
          this.playCue('shield_deflect', undefined, ev.team);
          // (a raging Boar parries too: that is not God's Knight talking)
          if (ev.by !== 'boar_rage') this.playCue('gk_parry_voice', undefined, ev.team);
          this.vibrate(30);
          break;
        }

        case 'tentacle_deflect': {
          this.playCue('tentacle_flick', undefined, ev.team);
          this.vibrate(30);
          break;
        }

        case 'tentacle_whip': {
          this.playCue('tentacle_launch', undefined, ev.team);
          break;
        }

        case 'sword_stuck': {
          this.playCue('gk_sword_stuck', undefined, ev.team);
          break;
        }

        case 'gods_hand_start': {
          this.playCue('gods_hand_call', undefined, ev.team);
          this.playCue('gods_hand_warning', undefined, ev.team);
          break;
        }

        case 'gods_hand_impact': {
          this.playCue('gods_hand_impact', undefined, ev.team);
          this.vibrate(ev.hit ? 50 : 25);
          break;
        }

        case 'wall_slam': {
          this.playCue('wall_slam', undefined, ev.team);
          this.vibrate(45);
          break;
        }

        case 'stun': {
          this.playCue('stun', undefined, ev.team);
          break;
        }

        case 'sunray_start': {
          this.playCue('sun_ray', undefined, ev.team);
          this.vibrate(20);
          break;
        }

        case 'solar_wind': {
          this.playCue('solar_wind', undefined, ev.team);
          this.vibrate(12);
          break;
        }

        case 'quick_step': {
          this.playCue('quick_step', undefined, ev.team);
          this.vibrate(18);
          break;
        }

        case 'quick_step_zap': {
          playLimited('quick_step_zap', undefined, ev.team);
          break;
        }

        case 'wind_burn': {
          // Something shrank to nothing in the Solar Wind and burned up
          this.playCue('burn_tick', undefined, ev.team);
          this.vibrate(10);
          break;
        }

        case 'ink_stack': {
          this.playCue('ink_splat', undefined, ev.target);
          break;
        }

        case 'speed_of_sound': {
          this.playCue('sonic_boom', undefined, ev.team);
          this.playCue('fastboy_fast', undefined, ev.team);
          this.vibrate(15);
          break;
        }

        case 'hide': {
          this.playCue(ev.on ? 'hide_on' : 'hide_off', undefined, ev.team);
          break;
        }

        case 'hide_armor':
        case 'rage_shield': {
          this.playCue('block', undefined, ev.team);
          break;
        }

        case 'boar_brawl': {
          this.playCue('boar_taunt', undefined, null, true);
          this.playCue('wall_slam');
          this.vibrate(40);
          break;
        }

        case 'block': {
          this.playCue('block', undefined, ev.team);
          this.vibrate(30);
          break;
        }

        case 'hit': {
          // Sunray ticks (every 0.25s) stay quiet; the beam ignition carries the sound
          if (ev.damageType === 'lingering') {
            this.vibrate(8);
            break;
          }
          // Hellfire burn ticks: one crackle per step + each burning warrior's hurt voice
          if (ev.damageType === 'burn') {
            if (burned.size === 0) this.playCue('burn_tick', undefined, ev.target);
            const who = `${ev.target}|${ev.targetWarriorId}`;
            if (!burned.has(who)) {
              burned.add(who);
              const burnVoice = WARRIOR_VOICE[ev.targetWarriorId];
              if (burnVoice) this.playCue(burnVoice.hurt, undefined, ev.target);
            }
            this.vibrate(15);
            break;
          }
          this.playCue('hit', ev.targetWarriorId, ev.target);
          const voice = WARRIOR_VOICE[ev.targetWarriorId];
          if (voice) this.playCue(voice.hurt, undefined, ev.target);
          this.vibrate(25);
          break;
        }

        case 'dodge': {
          this.playCue('dodge', ev.warriorId, ev.team);
          this.vibrate(12);
          break;
        }

        case 'jump_start': {
          this.playCue('jump_start', ev.warriorId, ev.team);
          if (ev.warriorId === 'cat') {
            this.playCue('cat_jump', undefined, ev.team);
          }
          break;
        }

        case 'jump_land': {
          this.playCue('jump_land', ev.warriorId, ev.team);
          break;
        }

        case 'yarn_lob': {
          // Cat's E shares its whoosh with her basic yarn: a burst just thrown never swallows it
          this.playCue('cat_yarn', undefined, ev.team, true);
          break;
        }

        case 'mud_puddle': {
          this.playCue('mud_puddle', undefined, ev.team);
          break;
        }

        case 'yarn_patch': {
          this.playCue('jump_land', 'cat', ev.team);
          break;
        }

        case 'taunt': {
          const voice = WARRIOR_VOICE[ev.warriorId];
          // The local player's own taunt always plays; the AI (which taunts after every
          // good hit or dodge) and online opponents go through the spam guard
          const own = perspectiveTeam === null || ev.team === perspectiveTeam;
          if (voice) this.playCue(voice.taunt, undefined, ev.team, own);
          break;
        }

        case 'countdown': {
          if (ev.count > 0) {
            this.playCue('countdown_tick');
          } else {
            this.playCue('countdown_go');
            this.vibrate(20);
          }
          break;
        }

        case 'deathmatch_start': {
          this.playCue('countdown_go');
          const nowMs = performance.now();
          if (nowMs - this.lastDeathmatchQuakeAt >= 2000) {
            this.lastDeathmatchQuakeAt = nowMs;
            this.playCue('deathmatch_quake', undefined, null, true);
          }
          this.vibrate(45);
          break;
        }

        case 'fighter_down': {
          if (!matchEnds) {
            this.playCue('ko');
            this.vibrate(30);
          }
          break;
        }

        case 'ko': {
          this.playCue('ko');
          if (ev.winner !== 'draw') {
            const localWon = perspectiveTeam === null || ev.winner === perspectiveTeam;
            this.playCue(localWon ? 'victory' : 'defeat');
          }
          this.vibrate(60);
          break;
        }
      }
    }
  }

  /**
   * @param team Whose sound this is, so spam guards (SoundCueConfig.minGapSec / chance and
   *   VOICE_GAP_SEC) thin out each player's sounds without swallowing the opponent's
   * @param force Skip the spam guards (taunts and other one-off moments)
   */
  public playCue(
    cueId: SoundCueId,
    warriorId?: string,
    team: Team | null = null,
    force = false,
  ): void {
    // Never create/schedule on a locked context: sources queued at
    // currentTime 0 on a suspended context would all fire at once on unlock.
    if (!this.unlocked || document.hidden) return;

    const cue = SFX_MANIFEST[cueId];
    if (!this.isBusEnabled(cue.bus)) return;

    const ctx = this.ctx;
    if (!ctx || !this.busGains || ctx.state === 'closed') return;
    if (!this.passesSpamGuard(cueId, team, force)) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const override = warriorId ? WARRIOR_CUE_CLIPS[warriorId]?.[cueId] : undefined;
    const clips = override ?? cue.clips;
    const clipUrl = cue.allowRepeats
      ? clips[Math.floor(Math.random() * clips.length)]
      : this.pickNonRepeatingClip(override ? `${cueId}:${warriorId}` : cueId, clips);
    if (!clipUrl) {
      this.playSynthFallback(ctx, cueId, cue.bus, team);
      return;
    }

    const cached = this.buffers.get(clipUrl);
    if (cached) {
      this.startBufferSource(ctx, cached, cue.bus, cue.volume, cue.pitchJitter, cue.loop);
      return;
    }

    // First use of a clip: a lightweight synth stands in for it right away while it loads. A cue
    // with no synth plays the clip itself as soon as it is in, so it is never silently skipped.
    const synthPlayed = this.playSynthFallback(ctx, cueId, cue.bus, team);
    const askedAt = performance.now();
    void this.loadAudioBuffer(ctx, clipUrl).then((buffer) => {
      if (!buffer || synthPlayed || document.hidden) return;
      if (performance.now() - askedAt > LATE_CLIP_MAX_SEC * 1000) return;
      this.startBufferSource(ctx, buffer, cue.bus, cue.volume, cue.pitchJitter, cue.loop);
    });
  }

  /**
   * Thins out repeated sounds: a cue never replays inside its minGapSec for the same player,
   * a voice line never starts inside VOICE_GAP_SEC of that player's last one, and routine
   * barks only play `chance` of the time. IMPORTANT_SFX always get through (see
   * IMPORTANT_MERGE_SEC). Records the play when it lets the cue through.
   */
  private passesSpamGuard(cueId: SoundCueId, team: Team | null, force: boolean): boolean {
    const cue = SFX_MANIFEST[cueId];
    const now = performance.now() / 1000;
    const who = team === null ? 'any' : String(team);
    const cueKey = `${cueId}|${who}`;
    const isVoice = cue.bus === 'voice';
    if (!force && IMPORTANT_SFX.has(cueId)) {
      if (now - (this.lastCueAt.get(cueKey) ?? -Infinity) < IMPORTANT_MERGE_SEC) return false;
    } else if (!force) {
      if (cue.minGapSec && now - (this.lastCueAt.get(cueKey) ?? -Infinity) < cue.minGapSec) {
        return false;
      }
      if (isVoice && now - (this.lastVoiceAt.get(who) ?? -Infinity) < VOICE_GAP_SEC) return false;
      if (cue.chance !== undefined && Math.random() >= cue.chance) return false;
    }
    this.lastCueAt.set(cueKey, now);
    if (isVoice) this.lastVoiceAt.set(who, now);
    return true;
  }

  private unlockAndStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.unlocked) {
      this.unlocked = true;
      for (const cueId of PRELOAD_COMBAT_CUE_IDS) {
        for (const clip of SFX_MANIFEST[cueId].clips) {
          void this.loadAudioBuffer(ctx, clip);
        }
      }
      void this.preloadInTurn(ctx);
    }

    if (ctx.state === 'suspended' && !document.hidden) {
      void ctx.resume();
    }

    this.syncBusGains();
    this.ensureBgmState();
  }

  /**
   * The intros (the warrior pick comes first), then the important sound effects. One clip at a time, so
   * they never compete with the core cues and the music for bandwidth.
   */
  private async preloadInTurn(ctx: AudioContext): Promise<void> {
    const important = [...IMPORTANT_SFX].flatMap((cueId) => SFX_MANIFEST[cueId].clips);
    for (const clip of [...Object.values(WARRIOR_INTRO), ...important]) {
      await this.loadAudioBuffer(ctx, clip);
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const sfx = ctx.createGain();
    const voice = ctx.createGain();
    const bgm = ctx.createGain();

    sfx.connect(ctx.destination);
    voice.connect(ctx.destination);
    bgm.connect(ctx.destination);

    this.ctx = ctx;
    this.busGains = { sfx, voice, bgm };
    this.syncBusGains();
    return ctx;
  }

  private isBusEnabled(bus: AudioBus): boolean {
    const s = this.settingsStore.getSnapshot();
    if (bus === 'sfx') return s.sfxEnabled;
    if (bus === 'voice') return s.voiceEnabled;
    return s.bgmEnabled;
  }

  private syncBusGains(): void {
    if (!this.ctx || !this.busGains) return;
    const s = this.settingsStore.getSnapshot();
    const now = this.ctx.currentTime;
    this.busGains.sfx.gain.setTargetAtTime(s.sfxEnabled ? 1 : 0, now, 0.015);
    this.busGains.voice.gain.setTargetAtTime(s.voiceEnabled ? 1 : 0, now, 0.015);
    this.busGains.bgm.gain.setTargetAtTime(s.bgmEnabled ? 1 : 0, now, 0.04);
  }

  private ensureBgmState(): void {
    const s = this.settingsStore.getSnapshot();
    if (!s.bgmEnabled || !this.unlocked || document.hidden) {
      if (!s.bgmEnabled) {
        this.stopBgm();
      }
      return;
    }

    if (this.bgmSource || this.bgmLoading) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const cue = SFX_MANIFEST.bgm_battle;
    const trackUrl = this.pickNonRepeatingClip('bgm_battle', cue.clips);
    if (!trackUrl) return;

    this.bgmLoading = true;
    void this.loadAudioBuffer(ctx, trackUrl).then((buffer) => {
      this.bgmLoading = false;
      if (
        !buffer ||
        !this.settingsStore.getSnapshot().bgmEnabled ||
        this.bgmSource ||
        !this.busGains ||
        // Hidden while it loaded: coming back starts it (handleVisibilityChange)
        document.hidden
      ) {
        return;
      }

      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = cue.volume;

      source.buffer = buffer;
      source.loop = true;
      source.connect(gain);
      gain.connect(this.busGains.bgm);
      source.onended = () => {
        if (this.bgmSource === source) {
          this.bgmSource = null;
        }
      };
      source.start(0);
      this.bgmSource = source;
    });
  }

  private stopBgm(): void {
    if (!this.bgmSource) return;
    try {
      this.bgmSource.stop();
      this.bgmSource.disconnect();
    } catch {
      // Ignore already-stopped nodes
    }
    this.bgmSource = null;
  }

  private handleVisibilityChange = (): void => {
    if (!this.ctx) return;
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else if (this.unlocked) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.ensureBgmState();
    }
  };

  private pickNonRepeatingClip(
    cueId: string,
    clips: readonly string[],
  ): string | null {
    if (clips.length === 0) return null;
    if (clips.length === 1) return clips[0];

    const prev = this.lastPlayedClip.get(cueId);
    const candidates = prev ? clips.filter((c) => c !== prev) : clips;
    const pool = candidates.length > 0 ? candidates : clips;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    this.lastPlayedClip.set(cueId, picked);
    return picked;
  }

  private loadAudioBuffer(
    ctx: AudioContext,
    rawPath: string,
  ): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(rawPath);
    if (cached) return Promise.resolve(cached);

    const existing = this.inflightLoads.get(rawPath);
    if (existing) return existing;

    const encodedUrl = encodeURI(rawPath);
    const promise = fetch(encodedUrl)
      .then(async (res) => {
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();

        // Handle IMA ADPCM WAVs (format 0x0011) directly before decodeAudioData
        const adpcmDecoded = tryDecodeImaAdpcmWav(ctx, arrayBuf);
        if (adpcmDecoded) {
          this.buffers.set(rawPath, adpcmDecoded);
          return adpcmDecoded;
        }

        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        this.buffers.set(rawPath, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        this.inflightLoads.delete(rawPath);
      });

    this.inflightLoads.set(rawPath, promise);
    return promise;
  }

  private startBufferSource(
    ctx: AudioContext,
    buffer: AudioBuffer,
    bus: AudioBus,
    volume: number,
    pitchJitter = 0,
    loop = false,
  ): PlayingClip | null {
    if (!this.busGains) return null;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    if (pitchJitter > 0) {
      const jitter = 1 + (Math.random() * 2 - 1) * pitchJitter;
      source.playbackRate.value = jitter;
    }

    const gain = ctx.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(this.busGains[bus]);
    source.start(0);

    const playing: PlayingClip = { source, gain };
    // Track long one-shots (KO gong, long whooshes) so screen changes can cut them
    if (!loop && buffer.duration > LONG_ONE_SHOT_SEC) {
      this.longOneShots.add(playing);
      source.onended = () => {
        this.longOneShots.delete(playing);
      };
    }
    return playing;
  }

  private fadeOut({ source, gain }: PlayingClip): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.05);
      source.stop(now + 0.3);
    } catch {
      // Already stopped
    }
  }

  /** Quickly fades out lingering long one-shots (e.g. the 10s KO gong) and an intro still being said */
  public stopLongOneShots = (): void => {
    this.stopIntro();
    for (const playing of this.longOneShots) this.fadeOut(playing);
    this.longOneShots.clear();
  };

  /**
   * Lightweight Web Audio synthesized fallback so missing/uncached files never
   * fail silently or break gameplay feedback. Returns false if this cue has no synth (nothing played).
   */
  private playSynthFallback(
    ctx: AudioContext,
    cueId: SoundCueId,
    bus: AudioBus,
    team: Team | null = null,
  ): boolean {
    if (!this.busGains) return false;

    if (this.playSkellySynth(ctx, cueId, this.busGains[bus], SFX_MANIFEST[cueId].volume, team)) return true;

    if (cueId === 'deathmatch_quake') {
      const out = this.busGains[bus];
      const v = SFX_MANIFEST[cueId].volume;
      const t = ctx.currentTime + 0.005;
      const dur = DEATHMATCH_SHRINK_DURATION_SEC;

      // 1. Pre-quake low sub-rumble build-up
      this.tone(ctx, out, t, 'sine', 52, 40, 0.24, 0.2 * v);
      this.noiseBurst(ctx, out, t, 0.26, 0.14 * v, 'lowpass', 180, 120, 0.8);

      // 2. Main collapse grinding rumble + staggered stone cracks
      const mainDur = Math.max(0.4, dur - 0.25);
      this.tone(ctx, out, t + 0.2, 'triangle', 62, 34, mainDur, 0.24 * v, 140);
      this.noiseBurst(ctx, out, t + 0.2, mainDur, 0.24 * v, 'lowpass', 240, 105, 0.9);
      const crackOffsets = [0.24, 0.52, 0.82, 1.12, 1.38];
      for (const offset of crackOffsets) {
        if (offset >= dur - 0.08) break;
        this.noiseBurst(ctx, out, t + offset, 0.09, 0.16 * v, 'bandpass', 950, 420, 1.2);
      }

      // 3. Wall-lock seismic thud + short aftershock rattle
      const lockAt = t + dur;
      this.tone(ctx, out, lockAt, 'sine', 96, 28, 0.45, 0.34 * v);
      this.noiseBurst(ctx, out, lockAt, 0.34, 0.28 * v, 'lowpass', 450, 75, 0.7);
      this.noiseBurst(ctx, out, lockAt + 0.14, 0.18, 0.12 * v, 'bandpass', 520, 180, 1.0);
      return true;
    }

    if (cueId === 'quick_step_zap') {
      // A bug-zapper snap: a bright crackle over a falling buzz, and a last little spit
      const at = ctx.currentTime + 0.005;
      const volume = SFX_MANIFEST[cueId].volume;
      const out = this.busGains[bus];
      this.noiseBurst(ctx, out, at, 0.09, 0.2 * volume, 'bandpass', 5600, 1500, 1.1);
      this.tone(ctx, out, at, 'sawtooth', 1500, 170, 0.1, 0.07 * volume, 3800);
      this.noiseBurst(ctx, out, at + 0.075, 0.05, 0.1 * volume, 'highpass', 4200, 6400, 0.8);
      return true;
    }

    if (cueId === 'victory') {
      // Bright rising C-major arpeggio, timed to land just after the KO gong
      this.playJingle(ctx, bus, 0.42, [
        [523.25, 0, 0.12],
        [659.25, 0.11, 0.12],
        [783.99, 0.22, 0.12],
        [1046.5, 0.33, 0.42],
      ]);
      return true;
    }
    if (cueId === 'defeat') {
      // Short descending minor phrase
      this.playJingle(ctx, bus, 0.42, [
        [392.0, 0, 0.18],
        [349.23, 0.17, 0.18],
        [311.13, 0.34, 0.18],
        [261.63, 0.51, 0.5],
      ]);
      return true;
    }

    let startFreq = 320;
    let endFreq = 160;
    let duration = 0.09;
    let peakGain = 0.14;
    let wave: OscillatorType = 'triangle';

    switch (cueId) {
      case 'throw':
        startFreq = 420;
        endFreq = 180;
        duration = 0.11;
        break;
      case 'hit':
        wave = 'sawtooth';
        startFreq = 190;
        endFreq = 65;
        duration = 0.14;
        peakGain = 0.22;
        break;
      case 'dodge':
        wave = 'sine';
        startFreq = 520;
        endFreq = 880;
        duration = 0.12;
        break;
      case 'jump_start':
      case 'cat_jump':
        wave = 'sine';
        startFreq = 280;
        endFreq = 620;
        duration = 0.14;
        break;
      case 'jump_land':
        wave = 'sine';
        startFreq = 135;
        endFreq = 55;
        duration = 0.08;
        peakGain = 0.16;
        break;
      case 'ko':
        wave = 'triangle';
        startFreq = 220;
        endFreq = 95;
        duration = 0.45;
        peakGain = 0.26;
        break;
      case 'skill_denied':
        // Two-step low buzz: "nuh-uh"
        wave = 'square';
        startFreq = 230;
        endFreq = 150;
        duration = 0.16;
        peakGain = 0.08;
        break;
      case 'ui_click':
        wave = 'sine';
        startFreq = 720;
        endFreq = 540;
        duration = 0.045;
        peakGain = 0.1;
        break;
      case 'block':
        wave = 'square';
        startFreq = 520;
        endFreq = 260;
        duration = 0.12;
        peakGain = 0.12;
        break;
      case 'cat_taunt':
      case 'cat_hurt':
        wave = 'triangle';
        startFreq = 640;
        endFreq = cueId === 'cat_taunt' ? 860 : 420;
        duration = 0.16;
        break;
      default:
        return false;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.busGains[bus]);
    osc.start(now);
    osc.stop(now + duration);
    return true;
  }

  /**
   * Skelly Belly's procedural cues (he has no recorded clips): bone rattles, femur cracks, a
   * dark faux choir, bass pulses and a harp chime. Returns false for any other cue.
   */
  private playSkellySynth(
    ctx: AudioContext,
    cueId: SoundCueId,
    out: AudioNode,
    volume: number,
    team: Team | null,
  ): boolean {
    const t = ctx.currentTime + 0.005;
    const v = volume;
    const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
    switch (cueId) {
      case 'skelly_ball_throw': {
        // A handful of bones rattling through the air, over a soft whoosh
        this.noiseBurst(ctx, out, t, 0.16, 0.05 * v, 'bandpass', 700, 1900, 1.2);
        for (let i = 0; i < 5; i++) this.boneClick(ctx, out, t + i * 0.032 + rand(0, 0.01), rand(900, 1500), (0.1 - i * 0.012) * v);
        return true;
      }
      case 'skelly_ball_land': {
        // Thud, the ball cracks open, bones scatter, a tiny "hup!" as he climbs out
        this.tone(ctx, out, t, 'sine', 170, 70, 0.13, 0.17 * v);
        this.noiseBurst(ctx, out, t, 0.08, 0.12 * v, 'highpass', 1600, 1600, 0.7);
        for (let i = 0; i < 6; i++) this.boneClick(ctx, out, t + 0.02 + rand(0, 0.2), rand(700, 1400), 0.07 * v);
        this.tone(ctx, out, t + 0.2, 'triangle', 520, 900, 0.08, 0.06 * v);
        return true;
      }
      case 'bone_wall_up': {
        // Femurs clattering up in a rising run, then settling with a thump
        for (let i = 0; i < 7; i++) this.boneClick(ctx, out, t + i * 0.04, 600 + i * 130 + rand(-40, 40), 0.09 * v);
        this.tone(ctx, out, t + 0.28, 'sine', 125, 60, 0.15, 0.16 * v);
        return true;
      }
      case 'bone_wall_hit': {
        // Crunchy bone crack: bright snap, dull thock, a couple of splinters
        this.noiseBurst(ctx, out, t, 0.09, 0.24 * v, 'bandpass', 2600, 1800, 1);
        this.tone(ctx, out, t, 'sine', 240, 105, 0.09, 0.15 * v);
        for (let i = 0; i < 3; i++) this.boneClick(ctx, out, t + 0.012 + i * 0.022, rand(1800, 2600), 0.07 * v, 0.03);
        return true;
      }
      case 'bone_wall_break': {
        // Big crunch, then the pile tumbles (falling pitch, fading clicks)
        this.noiseBurst(ctx, out, t, 0.26, 0.22 * v, 'lowpass', 4200, 600, 0.8);
        this.tone(ctx, out, t, 'sine', 200, 65, 0.2, 0.19 * v);
        let at = t + 0.04;
        for (let i = 0; i < 9; i++) {
          at += rand(0.03, 0.06);
          this.boneClick(ctx, out, at, 1500 - i * 95 + rand(-60, 60), (0.1 - i * 0.008) * v);
        }
        return true;
      }
      case 'skeleton_death': {
        // Small clatter and a tiny "eep"
        for (let i = 0; i < 4; i++) this.boneClick(ctx, out, t + i * 0.03 + rand(0, 0.01), rand(1100, 1700), 0.07 * v);
        this.tone(ctx, out, t + 0.02, 'triangle', 760, 360, 0.09, 0.04 * v);
        return true;
      }
      case 'requiem_start': {
        // Aura farming: a sub boom and the aura's rush, then a low dark choir swelling up (D minor)
        this.tone(ctx, out, t, 'sine', 62, 38, 0.7, 0.2 * v);
        this.noiseBurst(ctx, out, t, 0.6, 0.05 * v, 'lowpass', 2400, 300, 0.7);
        const dur = 3.0;
        const peak = 0.11 * v;
        const hum = this.choirSwell(ctx, out, t + 0.04, [73.42, 110.0, 146.83, 174.61], dur, peak, 0.45);
        this.chokeRequiemHum(team, 0.08);
        this.requiemHums[team ?? 0] = { gain: hum, peak, endsAt: t + 0.04 + dur };
        return true;
      }
      case 'requiem_revive': {
        // A bassy pulse as a skull rises, bones snapping together, a short choir stab
        this.tone(ctx, out, t, 'sine', 96, 44, 0.32, 0.24 * v);
        this.tone(ctx, out, t, 'triangle', 48, 40, 0.28, 0.1 * v);
        this.choirSwell(ctx, out, t, [146.83, 220.0], 0.42, 0.05 * v, 0.03);
        for (let i = 0; i < 3; i++) this.boneClick(ctx, out, t + 0.06 + i * 0.04, rand(1100, 1400), 0.05 * v);
        return true;
      }
      case 'requiem_end': {
        // Arms down: the choir sighs down a step and the aura blows out
        this.chokeRequiemHum(team, 0.12);
        this.choirSwell(ctx, out, t, [110.0, 146.83], 0.6, 0.05 * v, 0.04, 0.84);
        this.noiseBurst(ctx, out, t, 0.45, 0.05 * v, 'lowpass', 1600, 260, 0.8);
        return true;
      }
      case 'requiem_empty': {
        // ...for nobody: a record scratch cuts the choir off, the aura deflates, then an awkward "dink... donk"
        this.chokeRequiemHum(team, 0.05);
        this.noiseBurst(ctx, out, t, 0.08, 0.16 * v, 'bandpass', 700, 3200, 3);
        this.noiseBurst(ctx, out, t + 0.08, 0.11, 0.14 * v, 'bandpass', 2800, 500, 3);
        this.tone(ctx, out, t, 'sawtooth', 380, 140, 0.18, 0.05 * v, 1800);
        this.deflate(ctx, out, t + 0.22, 0.75, 0.06 * v);
        this.noiseBurst(ctx, out, t + 0.22, 0.7, 0.04 * v, 'lowpass', 1800, 260, 0.7);
        this.harpPluck(ctx, out, t + 1.05, 1318.51, 0.03 * v);
        this.harpPluck(ctx, out, t + 1.3, 1174.66, 0.025 * v);
        return true;
      }
      case 'heaven_ascension': {
        // Sparkly harp chime: C-major arpeggio up, with two glittery echoes
        const arp = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02];
        arp.forEach((f, i) => this.harpPluck(ctx, out, t + i * 0.055, f, 0.07 * v));
        this.harpPluck(ctx, out, t + 0.31, 2093.0, 0.035 * v);
        this.harpPluck(ctx, out, t + 0.37, 2637.02, 0.03 * v);
        return true;
      }
      case 'skelly_hurt': {
        // Goofy bony "oof" with a rattle
        this.tone(ctx, out, t, 'square', 310, 170, 0.11, 0.05 * v, 1400);
        for (let i = 0; i < 3; i++) this.boneClick(ctx, out, t + 0.02 + i * 0.028, rand(900, 1300), 0.06 * v);
        return true;
      }
      case 'skelly_taunt': {
        // "Nyeh-heh-heh!" and a happy rattle
        [520, 460, 540].forEach((f, i) => this.tone(ctx, out, t + i * 0.11, 'square', f, f * 0.9, 0.085, 0.05 * v, 1600));
        for (let i = 0; i < 6; i++) this.boneClick(ctx, out, t + 0.05 + i * 0.05, rand(1000, 1600), 0.05 * v);
        return true;
      }
      default:
        return false;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.8);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    return buf;
  }

  /** Pitched blip with an exponential glide; an optional lowpass rounds off square waves */
  private tone(
    ctx: AudioContext,
    out: AudioNode,
    t: number,
    wave: OscillatorType,
    fromHz: number,
    toHz: number,
    dur: number,
    peak: number,
    lowpassHz?: number,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(fromHz, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (lowpassHz) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lowpassHz;
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Filtered noise burst whose filter sweeps fromHz -> toHz (snaps, whooshes, breaths) */
  private noiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    t: number,
    dur: number,
    peak: number,
    type: BiquadFilterType,
    fromHz: number,
    toHz: number,
    q: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(fromHz, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, toHz), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.min(0.02, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(t, Math.random() * 0.3, dur + 0.02);
  }

  /** One dry bone "tok": a short woody click plus a bandpassed noise tick */
  private boneClick(ctx: AudioContext, out: AudioNode, t: number, freq: number, peak: number, dur = 0.045): void {
    this.tone(ctx, out, t, 'triangle', freq, freq * 0.55, dur, peak);
    this.noiseBurst(ctx, out, t, 0.025, peak * 0.9, 'bandpass', freq * 2.2, freq * 1.8, 4);
  }

  /**
   * Dark faux-choir "ahh": each note a pair of detuned saws, through "ah" vowel formants and a
   * dark lowpassed body, under one swell envelope (attackSec in, held, faded out by `dur`). An
   * optional glide bends every voice by `glide` (a ratio) over the swell. Returns the envelope
   * gain, so a cue can choke the swell early.
   */
  private choirSwell(
    ctx: AudioContext,
    out: AudioNode,
    t: number,
    notes: readonly number[],
    dur: number,
    peak: number,
    attackSec: number,
    glide?: number,
  ): GainNode {
    const env = ctx.createGain();
    // Silent until the swell starts (a choke before then must not read the default 1.0)
    env.gain.value = 0.0001;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + attackSec);
    env.gain.setValueAtTime(Math.max(0.0002, peak), t + Math.max(attackSec, dur * 0.55));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    env.connect(out);

    const mix = ctx.createGain();
    mix.gain.value = 1 / Math.max(1, notes.length * 2);
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = 900;
    body.Q.value = 0.7;
    const formants: readonly (readonly [number, number, number])[] = [
      [650, 4, 0.9],
      [1080, 5, 0.5],
    ];
    mix.connect(body);
    body.connect(env);
    for (const [hz, q, level] of formants) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = hz;
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      mix.connect(bp);
      bp.connect(g);
      g.connect(env);
    }

    // A slow choral vibrato shared by every voice (in cents)
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 4.6;
    const depth = ctx.createGain();
    depth.gain.value = 7;
    vibrato.connect(depth);
    for (const freq of notes) {
      for (const detune of [-9, 7]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        if (glide) osc.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
        osc.detune.value = detune;
        depth.connect(osc.detune);
        osc.connect(mix);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      }
    }
    vibrato.start(t);
    vibrato.stop(t + dur + 0.05);
    return env;
  }

  /** Fades out a team's Requiem aura hum if it is still sounding (time constant `tau` seconds) */
  private chokeRequiemHum(team: Team | null, tau: number): void {
    const k = team ?? 0;
    const hum = this.requiemHums[k];
    this.requiemHums[k] = null;
    const ctx = this.ctx;
    if (!hum || !ctx || ctx.currentTime >= hum.endsAt) return;
    const now = ctx.currentTime;
    try {
      const level = Math.min(hum.peak, Math.max(0.0001, hum.gain.gain.value));
      hum.gain.gain.cancelScheduledValues(now);
      hum.gain.gain.setValueAtTime(level, now);
      hum.gain.gain.setTargetAtTime(0.0001, now, tau);
    } catch {
      // Already finished
    }
  }

  /** A sagging balloon "pfffft": a buzz drooping in pitch with a flutter, its brightness draining */
  private deflate(ctx: AudioContext, out: AudioNode, t: number, dur: number, peak: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(310, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + dur);
    const flutter = ctx.createOscillator();
    flutter.frequency.value = 13;
    const depth = ctx.createGain();
    depth.gain.value = 45;
    flutter.connect(depth);
    depth.connect(osc.detune);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.03);
    g.gain.setValueAtTime(Math.max(0.0002, peak), t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.03);
    flutter.start(t);
    flutter.stop(t + dur + 0.03);
  }

  /** Plucked harp string: fast attack, ringing decay, two quiet overtones */
  private harpPluck(ctx: AudioContext, out: AudioNode, t: number, freq: number, peak: number): void {
    const overtones: readonly (readonly [number, number, number])[] = [
      [1, 0, 1],
      [2, 5, 0.3],
      [3, -4, 0.1],
    ];
    for (const [mult, detune, level] of overtones) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      osc.detune.value = detune;
      const g = ctx.createGain();
      const dur = 0.9 / Math.sqrt(mult);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * level), t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  /** Plays a sequence of [frequencyHz, offsetSec, durationSec] square-ish notes */
  private playJingle(
    ctx: AudioContext,
    bus: AudioBus,
    delaySec: number,
    notes: readonly (readonly [number, number, number])[],
  ): void {
    if (!this.busGains) return;
    const start = ctx.currentTime + delaySec;
    for (const [freq, offset, dur] of notes) {
      const t = start + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.busGains[bus]);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  private vibrate(durationMs: number): void {
    // Browsers block vibrate() until the user has interacted with the page
    if (!this.unlocked || !this.settingsStore.getSnapshot().hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(durationMs);
      } catch {
        // Ignore restricted WebView vibration errors
      }
    }
  }
}

export const soundManager = new SoundManager();
