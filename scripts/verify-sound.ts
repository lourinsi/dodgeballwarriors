import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { IMPORTANT_SFX, SFX_MANIFEST, WARRIOR_CUE_CLIPS, WARRIOR_INTRO, type SoundCueId } from '../src/audio/sfxManifest';
import { SoundManager } from '../src/audio/soundManager';
import { computeAiInput } from '../src/engine/ai';
import { SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import type { SimEvent, Team } from '../src/engine/types';
import { WARRIOR_ROSTER } from '../src/engine/warriors/registry';
import { DEFAULT_GAME_SETTINGS, GameSettingsStore, type GameSettings } from '../src/game/settings';

/** A pretend browser audio device: records every clip started, on a clock the test moves by hand */
export interface FakeAudio {
  /** Every sound started, in order: a clip's path, or 'synth' */
  readonly started: string[];
  /** Every clip cut off before its end, in order */
  readonly cut: string[];
  /** Moves the clock on and lets the clips due by then finish loading */
  advance: (sec: number) => Promise<void>;
  /** How long a clip takes to load from now on */
  setLoadSec: (sec: number) => void;
  setRandom: (random: () => number) => void;
  restore: () => void;
}

export function installFakeAudio(): FakeAudio {
  const globals = globalThis as Record<string, unknown>;
  const names = ['window', 'document', 'fetch', 'performance'] as const;
  const previous = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  const previousRandom = Math.random;

  let nowMs = 10_000;
  let loadSec = 0;
  let loading: { readyAt: number; finish: () => void }[] = [];
  const started: string[] = [];
  const cut: string[] = [];

  const param = () => ({
    value: 1,
    setValueAtTime() {},
    setTargetAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  });
  const node = (isSound: boolean) => {
    const self = {
      gain: param(),
      frequency: param(),
      detune: param(),
      Q: param(),
      playbackRate: param(),
      buffer: null as { clip?: string } | null,
      connect() {},
      disconnect() {},
      start() {
        if (isSound) started.push(self.buffer?.clip ?? 'synth');
      },
      stop() {
        if (self.buffer?.clip) cut.push(self.buffer.clip);
      },
    };
    return self;
  };
  class FakeAudioContext {
    state = 'running';
    sampleRate = 8000;
    destination = {};
    get currentTime() {
      return nowMs / 1000;
    }
    createGain = () => node(false);
    createBiquadFilter = () => node(false);
    createOscillator = () => node(true);
    createBufferSource = () => node(true);
    createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
    decodeAudioData = async (raw: ArrayBuffer) => ({ clip: new TextDecoder().decode(raw), duration: 0.4 });
    resume = async () => {};
    suspend = async () => {};
  }

  const define = (name: string, value: unknown) =>
    Object.defineProperty(globals, name, { value, configurable: true, writable: true });
  define('window', { AudioContext: FakeAudioContext, addEventListener() {}, removeEventListener() {} });
  define('document', { hidden: false, addEventListener() {}, removeEventListener() {} });
  define('performance', { now: () => nowMs });
  define('fetch', (url: string) => {
    const response = { ok: true, arrayBuffer: async () => new TextEncoder().encode(decodeURI(url)).buffer };
    if (loadSec === 0) return Promise.resolve(response);
    return new Promise((done) => loading.push({ readyAt: nowMs + loadSec * 1000, finish: () => done(response) }));
  });

  return {
    started,
    cut,
    async advance(sec) {
      nowMs += sec * 1000;
      const due = loading.filter((load) => load.readyAt <= nowMs);
      loading = loading.filter((load) => load.readyAt > nowMs);
      for (const load of due) load.finish();
      await new Promise((done) => setImmediate(done));
    },
    setLoadSec: (sec) => {
      loadSec = sec;
    },
    setRandom: (random) => {
      Math.random = random;
    },
    restore() {
      Math.random = previousRandom;
      names.forEach((name, i) => {
        const descriptor = previous[i];
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else delete globals[name];
      });
    },
  };
}

/** Small seeded generator, so two replays roll the same clips, pitches and chances */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One AI vs AI match's events, tick by tick */
export function recordMatchEvents(warriors: [string, string], maxSec: number): SimEvent[][] {
  const sim = new GameSimulation(warriors);
  sim.reset(warriors, 'playing', 'standard');
  const ticks: SimEvent[][] = [];
  while (ticks.length * SIMULATION_STEP_SEC < maxSec && sim.getState().status === 'playing') {
    const state = sim.getState();
    sim.stepWithInputs([
      computeAiInput(state, 0, SIMULATION_STEP_SEC, 'normal'),
      computeAiInput(state, 1, SIMULATION_STEP_SEC, 'normal'),
    ]);
    ticks.push(sim.drainEvents());
  }
  return ticks;
}

const settingsWith = (patch: Partial<GameSettings>) =>
  new GameSettingsStore({ ...DEFAULT_GAME_SETTINGS, bgmEnabled: false, ...patch });

/** A sound manager after the player's first tap, everything loaded, and the log cleared */
async function readyManager(audio: FakeAudio, patch: Partial<GameSettings> = {}): Promise<SoundManager> {
  const manager = new SoundManager(settingsWith(patch));
  manager.playUiClick();
  await audio.advance(20);
  audio.started.length = 0;
  return manager;
}

const heard = (audio: FakeAudio, cueId: SoundCueId): number =>
  audio.started.filter((clip) => SFX_MANIFEST[cueId].clips.includes(clip)).length;

const hurt = (team: Team, warriorId: string): SimEvent => ({
  type: 'hit',
  attacker: team === 0 ? 1 : 0,
  target: team,
  targetWarriorId: warriorId,
  x: 0,
  z: 0,
  damage: 5,
  damageType: 'standard',
  remainingHp: 50,
});
const parry = (team: Team): SimEvent => ({ type: 'shield_deflect', team, x: 0, z: 0 });

/** IMPORTANT_SFX play however crowded it is, while grunts and chatter are still thinned out */
export async function verifyImportantSfxAlwaysPlay(): Promise<string> {
  const audio = installFakeAudio();
  try {
    // Worst case for every `chance`: a routine bark never rolls its way through
    audio.setRandom(() => 0.999);

    // God's Hand called right after God's Knight grunted: the call and the warning are both heard
    let manager = await readyManager(audio);
    manager.handleSimEvents([hurt(0, 'gods_knight')]);
    await audio.advance(0.1);
    manager.handleSimEvents([{ type: 'gods_hand_start', team: 0, x: 0, z: 0, edge: 0 }]);
    assert.equal(heard(audio, 'gods_hand_call'), 1, "God's Hand's call plays over a recent grunt");
    assert.equal(heard(audio, 'gods_hand_warning'), 1, "God's Hand's warning plays");

    // Both teams' hands landing almost together are two impacts
    const impact = (team: Team): SimEvent => ({ type: 'gods_hand_impact', team, x: 0, z: 0, edge: 0, hit: false });
    manager.handleSimEvents([impact(0)]);
    await audio.advance(0.02);
    manager.handleSimEvents([impact(1)]);
    assert.equal(heard(audio, 'gods_hand_impact'), 2, "one team's God's Hand never swallows the other's");

    // A flurry of parries and blocks is heard hit by hit; copies on one instant are one sound
    manager = await readyManager(audio);
    for (let i = 0; i < 10; i++) {
      manager.handleSimEvents([
        parry(0),
        parry(0),
        { type: 'hide_armor', team: 1, x: 0, z: 0, absorbed: 3, remaining: 9 },
      ]);
      await audio.advance(0.06);
    }
    assert.equal(heard(audio, 'shield_deflect'), 10, 'every parry of a flurry is heard, once');
    assert.equal(heard(audio, 'block'), 10, 'every block of a flurry is heard, once');

    // A tick full of summon noise never uses up an important sound's place
    manager = await readyManager(audio);
    const summons: SimEvent[] = Array.from({ length: 20 }, () => ({ type: 'skeleton_death', team: 0, x: 0, z: 0 }));
    manager.handleSimEvents([...summons, { type: 'winion_death', team: 1, x: 0, z: 0 }]);
    assert.equal(heard(audio, 'winion_death'), 1, 'a block at the end of a crowded tick is heard');

    // Grunts, taunts and chatter are still thinned out
    manager = await readyManager(audio);
    for (let i = 0; i < 20; i++) {
      manager.handleSimEvents(
        [hurt(0, 'boar'), { type: 'taunt', team: 1, warriorId: 'sun', x: 0, z: 0, text: 'ha' }],
        0,
      );
      await audio.advance(0.1);
    }
    const grunts = heard(audio, 'boar_hurt');
    assert.ok(grunts >= 1 && grunts <= 3, `2s of constant hits is a few grunts, not a wall of them (${grunts})`);
    assert.equal(heard(audio, 'sun_taunt'), 1, 'a rival spamming taunts is heard once');

    // The player's own switches still win
    manager = await readyManager(audio, { sfxEnabled: false, voiceEnabled: false });
    manager.handleSimEvents([parry(0), { type: 'gods_hand_start', team: 0, x: 0, z: 0, edge: 0 }]);
    assert.deepEqual(audio.started, [], 'SFX and Voices off mute important sounds too');

    return `${IMPORTANT_SFX.size} important cues, ${grunts} grunts in 2s of constant hits`;
  } finally {
    audio.restore();
  }
}

/** The first use of a clip is heard too: important ones load ahead, the rest play once loaded */
export async function verifyFirstUseIsHeard(): Promise<string> {
  const audio = installFakeAudio();
  try {
    // Everything important is in memory soon after the first tap
    audio.setLoadSec(0.05);
    let manager = new SoundManager(settingsWith({}));
    manager.playUiClick();
    for (let i = 0; i < 100; i++) await audio.advance(0.05);
    audio.started.length = 0;
    audio.setLoadSec(60);
    for (const cueId of IMPORTANT_SFX) {
      const before = audio.started.length;
      manager.playCue(cueId, undefined, 0);
      assert.ok(audio.started.length > before, `${cueId} is heard at once on its first use`);
    }

    // Used before it is loaded: it plays the moment it is in...
    audio.setLoadSec(0.1);
    manager = new SoundManager(settingsWith({}));
    manager.playUiClick();
    audio.started.length = 0;
    manager.handleSimEvents([parry(0)]);
    assert.equal(heard(audio, 'shield_deflect'), 0);
    await audio.advance(0.1);
    assert.equal(heard(audio, 'shield_deflect'), 1, 'a clip still loading plays once it is in');

    // ...unless the moment has passed
    audio.setLoadSec(2);
    manager = new SoundManager(settingsWith({}));
    manager.playUiClick();
    audio.started.length = 0;
    manager.handleSimEvents([parry(0)]);
    await audio.advance(2);
    assert.equal(heard(audio, 'shield_deflect'), 0, 'a clip that took too long stays quiet');

    return 'important clips load ahead, late ones play when in';
  } finally {
    audio.restore();
  }
}

/** The clips picked for particular moments: SOS, Flick, ink, Mud Throw, Mud Puddles, Divine Aegis parries */
export async function verifySkillClips(): Promise<string> {
  // Every clip named anywhere is really in public/sfx, spelled exactly so (servers and Android are case-sensitive)
  const files = new Set(readdirSync(resolve(process.cwd(), 'public/sfx')).map((name) => `/sfx/${name}`));
  const named = [
    ...Object.values(SFX_MANIFEST).flatMap((cue) => cue.clips),
    ...Object.values(WARRIOR_CUE_CLIPS).flatMap((cues) => Object.values(cues).flat()),
    ...Object.values(WARRIOR_INTRO),
  ];
  assert.deepEqual(named.filter((clip) => !files.has(clip)), [], 'every named clip exists');

  const boarMatch = recordMatchEvents(['boar', 'hentopius'], 30);
  const audio = installFakeAudio();
  const count = (clip: string) => audio.started.filter((c) => c === `/sfx/${clip}`).length;
  try {
    // Speed of Sound charged up: "Fast!", even right after a grunt
    audio.setRandom(() => 0.999);
    let manager = await readyManager(audio);
    manager.handleSimEvents([hurt(0, 'fastboy'), { type: 'speed_of_sound', team: 0, x: 0, z: 0 }]);
    assert.equal(count('FastboyVoice Fast!.wav'), 1, 'completing Speed of Sound shouts Fast!');

    // Every Flick has its own sound, not God's Knight's shield
    manager = await readyManager(audio);
    for (let i = 0; i < 5; i++) {
      manager.handleSimEvents([{ type: 'tentacle_deflect', team: 1, x: 0, z: 0, kind: 'projectile' }]);
      await audio.advance(0.1);
    }
    assert.equal(count('Hentopius_Flicked.wav'), 5, 'every Flick is heard');
    assert.equal(heard(audio, 'shield_deflect'), 0, 'a Flick no longer sounds like a shield');

    // Every warrior takes a hit with the same ball smack (Hentopius's flick clip is for his Flick)
    for (const { id } of WARRIOR_ROSTER) {
      manager = await readyManager(audio);
      manager.handleSimEvents([hurt(0, id)]);
      assert.equal(heard(audio, 'hit'), 1, `${id} is hit with the normal smack`);
      assert.equal(count('Hentopius_Flicked.wav'), 0, `${id} being hit does not sound like a Flick`);
    }

    // Ink squirts, both leaving his mouth (every throw of a real match) and landing
    const SQUIRT = '/sfx/Hentopius_Squirt.wav';
    manager = await readyManager(audio);
    for (const events of boarMatch) {
      manager.handleSimEvents(events.filter((ev) => ev.type === 'throw' && ev.warriorId === 'hentopius'));
      await audio.advance(SIMULATION_STEP_SEC);
    }
    assert.ok(audio.started.length >= 5, `Hentopius spat some ink (${audio.started.length})`);
    assert.ok(audio.started.every((clip) => clip === SQUIRT), 'spitting ink squirts');
    audio.started.length = 0;
    manager.handleSimEvents([{ type: 'ink_stack', target: 0, x: 0, z: 0, stacks: 1 }]);
    assert.deepEqual(audio.started, [SQUIRT], 'ink landing squirts');

    // Every Mud Throw of a real match has the basic throw's whoosh
    manager = await readyManager(audio);
    let mudThrows = 0;
    for (const events of boarMatch) {
      const throws = events.filter((ev) => ev.type === 'throw' && ev.warriorId === 'boar');
      mudThrows += throws.length;
      manager.handleSimEvents(throws);
      await audio.advance(SIMULATION_STEP_SEC);
    }
    assert.ok(mudThrows >= 5, `Boar threw some mud (${mudThrows})`);
    assert.deepEqual(audio.started, Array(mudThrows).fill(SFX_MANIFEST.throw.clips[0]), 'every Mud Throw whooshes');

    // Mud Puddles: one of two clips, truly at random (runs of the same one happen)
    audio.setRandom(seededRandom(11));
    manager = await readyManager(audio);
    for (let i = 0; i < 60; i++) {
      manager.handleSimEvents([{ type: 'mud_puddle', team: 0, x: 0, z: 0 }]);
      await audio.advance(0.1);
    }
    const [a, b] = [count('Boar_Flummery.wav'), count('Boar_Flummery1.wav')];
    assert.equal(a + b, 60, 'every Mud Puddle is heard');
    assert.ok(a >= 15 && b >= 15, `both squelches come up (${a} / ${b})`);
    assert.ok(audio.started.some((clip, i) => i > 0 && clip === audio.started[i - 1]), 'they do not just take turns');

    // Quick Step's landing shockwave zapping skeletons: a synthesized snap, one for a bunch zapped at once
    manager = await readyManager(audio);
    const zap: SimEvent = { type: 'quick_step_zap', team: 0, x: 0, z: 0, fromX: 0, fromZ: 1 };
    manager.handleSimEvents([zap]);
    const snap = audio.started.length;
    assert.ok(snap > 0 && heard(audio, 'quick_step_zap') === 0, 'a zapped skeleton snaps (no clip: synthesized)');
    await audio.advance(1);
    manager.handleSimEvents([zap, zap, zap]);
    assert.equal(audio.started.length, snap * 2, 'three at once: one snap');

    // Divine Aegis: raising it is quiet, a parry sometimes gets a "Blocked!", never one after another
    const BLOCKED = "God'sKnightVoice Blocked.wav";
    manager = await readyManager(audio);
    manager.handleSimEvents([{ type: 'skill', team: 0, warriorId: 'gods_knight', skillId: 'divine_aegis', x: 0, z: 0 }]);
    assert.deepEqual(audio.started, [], 'raising Divine Aegis says nothing');
    let blockedLines = 0;
    for (let i = 0; i < 40; i++) {
      manager.handleSimEvents([parry(0)]);
      await audio.advance(6);
    }
    blockedLines = count(BLOCKED);
    assert.ok(blockedLines >= 6 && blockedLines <= 28, `some parries get the line, not all (${blockedLines} of 40)`);
    audio.setRandom(() => 0);
    manager = await readyManager(audio);
    for (let i = 0; i < 40; i++) {
      manager.handleSimEvents([parry(0)]);
      await audio.advance(0.1);
    }
    assert.equal(count(BLOCKED), 1, 'a 4s flurry of parries gets the line once at most');
    assert.equal(heard(audio, 'shield_deflect'), 40, '...while every parry is still heard');
    manager = await readyManager(audio);
    manager.handleSimEvents([{ type: 'shield_deflect', team: 0, x: 0, z: 0, by: 'boar_rage' }]);
    assert.equal(count(BLOCKED), 0, "a raging Boar's parry never speaks in God's Knight's voice");

    return `${mudThrows} Mud Throws whoosh, puddles ${a} / ${b}, "Blocked!" on ${blockedLines} of 40 parries, ${files.size} files on disk`;
  } finally {
    audio.restore();
  }
}

/** Warrior pick: every click says that warrior's intro, cutting off the one before */
export async function verifyPickIntros(): Promise<string> {
  const audio = installFakeAudio();
  try {
    let manager = await readyManager(audio);
    for (const { id } of WARRIOR_ROSTER) {
      for (let click = 1; click <= 2; click++) {
        const before = audio.started.length;
        manager.playIntro(id);
        await audio.advance(0.1);
        const said = audio.started.slice(before);
        assert.ok(said.length > 0, `${id} says something on click ${click}`);
        if (WARRIOR_INTRO[id]) assert.deepEqual(said, [WARRIOR_INTRO[id]], `${id} says their own intro on click ${click}`);
      }
    }

    // The next pick cuts the last one off, and so does leaving the screen
    manager = await readyManager(audio);
    audio.cut.length = 0;
    manager.playIntro('hentopius');
    await audio.advance(0.1);
    manager.playIntro('gods_knight');
    await audio.advance(0.1);
    assert.deepEqual(audio.cut, [WARRIOR_INTRO.hentopius], 'a new pick cuts the intro before it');
    manager.stopLongOneShots();
    assert.deepEqual(audio.cut, [WARRIOR_INTRO.hentopius, WARRIOR_INTRO.gods_knight], 'the match starting cuts it too');

    // Clicked through before anything loaded: only the last one speaks
    audio.setLoadSec(0.5);
    manager = new SoundManager(settingsWith({}));
    manager.playUiClick();
    audio.started.length = 0;
    for (const id of ['cat', 'boar', 'sun']) manager.playIntro(id);
    for (let i = 0; i < 20; i++) await audio.advance(0.5);
    const intros = audio.started.filter((clip) => Object.values(WARRIOR_INTRO).includes(clip));
    assert.deepEqual(intros, [WARRIOR_INTRO.sun], 'only the last warrior clicked speaks');

    // Voices off: no intros
    audio.setLoadSec(0);
    manager = await readyManager(audio, { voiceEnabled: false });
    for (const { id } of WARRIOR_ROSTER) manager.playIntro(id);
    await audio.advance(1);
    assert.deepEqual(audio.started, [], 'the Voices switch mutes intros');

    const silent = WARRIOR_ROSTER.filter(({ id }) => !WARRIOR_INTRO[id]).map(({ id }) => id);
    return `${WARRIOR_ROSTER.length} warriors, taunt stands in for: ${silent.join(', ') || 'none'}`;
  } finally {
    audio.restore();
  }
}

/** Tips Level is text only: the same match sounds exactly the same at Level 1, 2 and 3 */
export async function verifyTipsLevelNeverChangesSound(): Promise<string> {
  const matches = [
    recordMatchEvents(['gods_knight', 'boar'], 40),
    recordMatchEvents(['skelly_belly', 'witch'], 40),
  ];
  let sounds = 0;
  for (const ticks of matches) {
    const logs: string[][] = [];
    for (const tipsLevel of [1, 2, 3] as const) {
      // A fresh device each time: replays must share their start time, or the gap timers round differently
      const audio = installFakeAudio();
      try {
        audio.setRandom(seededRandom(7));
        const manager = await readyManager(audio, { tipsLevel });
        for (const events of ticks) {
          if (events.length > 0) manager.handleSimEvents(events);
          await audio.advance(SIMULATION_STEP_SEC);
        }
        logs.push([...audio.started]);
      } finally {
        audio.restore();
      }
    }
    assert.ok(logs[0].length > 20, 'the match made some noise');
    assert.deepEqual(logs[0], logs[1], 'Tips Level 1 sounds like Level 2');
    assert.deepEqual(logs[2], logs[1], 'Tips Level 3 sounds like Level 2');
    sounds += logs[0].length;
  }
  return `${sounds} sounds over ${matches.length} matches, identical at L1 / L2 / L3`;
}
