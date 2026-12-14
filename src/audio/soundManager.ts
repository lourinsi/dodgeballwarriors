import type { SimEvent, Team } from '../engine/types';
import { gameSettings, type GameSettingsStore } from '../game/settings';
import {
  PRELOAD_COMBAT_CUE_IDS,
  SFX_MANIFEST,
  THROW_CUE_BY_VISUAL,
  WARRIOR_CUE_CLIPS,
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

/**
 * A character never starts a voice line within this long of their last one (barks, grunts
 * and summon chatter queue up behind each other instead of stacking into a wall of voices)
 */
const VOICE_GAP_SEC = 0.9;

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
  private busGains: Record<AudioBus, GainNode> | null = null;

  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly inflightLoads = new Map<string, Promise<AudioBuffer | null>>();
  private readonly lastPlayedClip = new Map<string, string>();
  /** When each cue last played per player (`cueId|team`, seconds), for SoundCueConfig.minGapSec */
  private readonly lastCueAt = new Map<string, number>();
  /** When each player's last voice line started (seconds), for VOICE_GAP_SEC */
  private readonly lastVoiceAt = new Map<string, number>();

  private readonly longOneShots = new Set<{ source: AudioBufferSourceNode; gain: GainNode }>();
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
      this.stopBgm();
    };
  }

  public playUiClick = (): void => {
    this.unlockAndStart();
    this.playCue('ui_click');
  };

  /**
   * @param perspectiveTeam The local player's team (solo / online) used to pick
   *   a victory vs defeat sting on KO, or null for shared-screen local 2P.
   */
  public handleSimEvents(
    events: readonly SimEvent[],
    perspectiveTeam: Team | null = null,
  ): void {
    let poopCried = false;
    let burnTicked = false;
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
          else if (ev.skillId === 'divine_aegis') this.playCue('gk_aegis_up', undefined, ev.team);
          else if (ev.skillId === 'boar_rage') {
            // Rage is rare and big: its roar always plays
            this.playCue('boar_taunt', undefined, ev.team, true);
            this.vibrate(25);
          }
          else if (ev.skillId === 'witch_ritual') {
            this.playCue('witch_regen_start', undefined, ev.team);
            this.playCue('witch_regen_voice', undefined, ev.team);
          } else if (ev.skillId === 'witch_ritual_end') this.playCue('witch_regen_stop', undefined, ev.team);
          break;
        }

        case 'winion_summon': {
          this.playCue('winion_summon', undefined, ev.team);
          this.playCue('winion_summon_voice', undefined, ev.team);
          break;
        }

        case 'winion_death': {
          // Every Mr. Eyeball times out on its own: that gets a faint crack, not the full
          // death sound and voice line (those are for one that took a ball for the Witch)
          if (ev.expired) {
            this.playCue('winion_expire', undefined, ev.team);
            break;
          }
          this.playCue('winion_death', undefined, ev.team);
          this.playCue('winion_death_voice', undefined, ev.team);
          this.vibrate(20);
          break;
        }

        case 'witch_heal': {
          // Low-blood Ritual heals 4x a second: one shimmer per ~0.45s is plenty
          const now = performance.now();
          if (now - this.lastWitchHealCueAt >= 450) {
            this.lastWitchHealCueAt = now;
            this.playCue('witch_heal_tick');
          }
          break;
        }

        case 'soul_eat':
        case 'sunray_gulp_start': {
          this.playCue('soul_eat');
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

        case 'shield_deflect':
        case 'tentacle_deflect': {
          this.playCue('shield_deflect', undefined, ev.team);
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
          this.playCue('gods_hand_impact');
          this.vibrate(ev.hit ? 50 : 25);
          break;
        }

        case 'wall_slam': {
          this.playCue('wall_slam');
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
          // Hellfire burn ticks: one crackle per step + the hurt voice
          if (ev.damageType === 'burn') {
            if (!burnTicked) {
              burnTicked = true;
              this.playCue('burn_tick', undefined, ev.target);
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
    const clipUrl = this.pickNonRepeatingClip(
      override ? `${cueId}:${warriorId}` : cueId,
      clips,
    );
    if (!clipUrl) {
      this.playSynthFallback(ctx, cueId, cue.bus);
      return;
    }

    const cached = this.buffers.get(clipUrl);
    if (cached) {
      this.startBufferSource(ctx, cached, cue.bus, cue.volume, cue.pitchJitter, cue.loop);
      return;
    }

    // Play lightweight synth immediately on first uncached trigger while loading buffer
    if (cue.bus !== 'bgm') {
      this.playSynthFallback(ctx, cueId, cue.bus);
    }
    void this.loadAudioBuffer(ctx, clipUrl);
  }

  /**
   * Thins out repeated sounds: a cue never replays inside its minGapSec for the same player,
   * a voice line never starts inside VOICE_GAP_SEC of that player's last one, and routine
   * barks only play `chance` of the time. Records the play when it lets the cue through.
   */
  private passesSpamGuard(cueId: SoundCueId, team: Team | null, force: boolean): boolean {
    const cue = SFX_MANIFEST[cueId];
    const now = performance.now() / 1000;
    const who = team === null ? 'any' : String(team);
    const cueKey = `${cueId}|${who}`;
    const isVoice = cue.bus === 'voice';
    if (!force) {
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
    }

    if (ctx.state === 'suspended' && !document.hidden) {
      void ctx.resume();
    }

    this.syncBusGains();
    this.ensureBgmState();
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
        !this.busGains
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
  ): void {
    if (!this.busGains) return;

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

    // Track long one-shots (KO gong, long whooshes) so screen changes can cut them
    if (!loop && buffer.duration > LONG_ONE_SHOT_SEC) {
      const entry = { source, gain };
      this.longOneShots.add(entry);
      source.onended = () => {
        this.longOneShots.delete(entry);
      };
    }
  }

  /** Quickly fades out lingering long one-shots (e.g. the 10s KO gong) */
  public stopLongOneShots = (): void => {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const { source, gain } of this.longOneShots) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, 0.05);
        source.stop(now + 0.3);
      } catch {
        // Already stopped
      }
    }
    this.longOneShots.clear();
  };

  /**
   * Lightweight Web Audio synthesized fallback so missing/uncached files never
   * fail silently or break gameplay feedback.
   */
  private playSynthFallback(
    ctx: AudioContext,
    cueId: SoundCueId,
    bus: AudioBus,
  ): void {
    if (!this.busGains) return;

    if (cueId === 'victory') {
      // Bright rising C-major arpeggio, timed to land just after the KO gong
      this.playJingle(ctx, bus, 0.42, [
        [523.25, 0, 0.12],
        [659.25, 0.11, 0.12],
        [783.99, 0.22, 0.12],
        [1046.5, 0.33, 0.42],
      ]);
      return;
    }
    if (cueId === 'defeat') {
      // Short descending minor phrase
      this.playJingle(ctx, bus, 0.42, [
        [392.0, 0, 0.18],
        [349.23, 0.17, 0.18],
        [311.13, 0.34, 0.18],
        [261.63, 0.51, 0.5],
      ]);
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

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
        return;
    }

    osc.type = wave;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.busGains[bus]);
    osc.start(now);
    osc.stop(now + duration);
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
