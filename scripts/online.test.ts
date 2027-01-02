import assert from 'node:assert/strict';
import { MATCH_DURATION_SEC, SIMULATION_STEP_SEC } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import type { GameState, NetMatchSnapshot } from '../src/engine/types';
import { closeNewestPopover, pushBackHandler } from '../src/game/backStack';
import { GameInputController } from '../src/game/input';
import { GameSession } from '../src/game/session';
import { PredictionHistory } from '../src/net/prediction';
import {
  SNAPSHOT_KEYFRAME_EVERY,
  SnapshotDecoder,
  SnapshotEncoder,
  isPlausibleSnapshot,
  type SnapshotFrame,
} from '../src/net/protocol';
import { matchRestarted } from '../src/scene/matchRestart';
import type { OnlineSession } from '../src/net/onlineSession';

/**
 * Online play, input and screen flow: the wire format, taps between two ticks, and two whole online sessions
 * playing each other over a link that loses messages, on a clock of their own.
 */

const DT = SIMULATION_STEP_SEC;
type Check = readonly [name: string, run: () => void | Promise<void>];

/** Sets globals for the length of `run`, restoring the real ones after */
async function withGlobals(values: Readonly<Record<string, unknown>>, run: () => void | Promise<void>): Promise<void> {
  const old = Object.keys(values).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  try {
    await run();
  } finally {
    for (const [key, descriptor] of old) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  }
}

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
    removeItem: (key: string) => void store.delete(key),
  };
}

const viaJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

// ------------------------------------------------------------------ wire format

function liveSim(): GameSimulation {
  const sim = new GameSimulation(['boar', 'cat'], { seed: 3 });
  sim.reset(['boar', 'cat'], 'playing', 'standard');
  return sim;
}

function stepIdle(sim: GameSimulation): void {
  const idle = { moveX: 0, ult: false, taunt: null, q: false, w: false };
  sim.stepWithInputs([idle, idle], DT);
}

export const PROTOCOL_REGRESSIONS: readonly Check[] = [
  [
    'deltas rebuild the very snapshot they were cut from, fields that went away included',
    () => {
      const sim = liveSim();
      const encoder = new SnapshotEncoder();
      const decoder = new SnapshotDecoder();
      const fighter = (sim.getState() as GameState).fighters[0] as unknown as Record<string, unknown>;
      let cleared = 0;
      for (let k = 0; k < 90; k++) {
        stepIdle(sim);
        if (k % 7 === 2) fighter.demzoGulpSunSlot = 1;
        if (k % 7 === 5) delete fighter.demzoGulpSunSlot;
        const frame = encoder.encode(sim.exportSnapshot());
        if (!frame.key && frame.cleared) cleared += 1;
        const full = viaJson((encoder as unknown as { last: NetMatchSnapshot }).last);
        const decoded = decoder.decode(viaJson(frame));
        assert.ok(decoded, `Frame ${k}`);
        assert.deepEqual(viaJson(decoded), full, `Frame ${k}`);
      }
      assert.ok(cleared > 5, `${cleared} frames cleared a field`);
    },
  ],
  [
    'nothing that sat still is sent again in a delta',
    () => {
      const sim = liveSim();
      const encoder = new SnapshotEncoder();
      encoder.encode(sim.exportSnapshot());
      const frame = encoder.encode(sim.exportSnapshot());
      assert.equal(frame.key, false);
      assert.deepEqual(frame.snapshot.fighters.map((f) => Object.keys(f)), [[], []]);
    },
  ],
  [
    'a lost frame asks for a full one, a late or malformed one changes nothing',
    () => {
      const sim = liveSim();
      const encoder = new SnapshotEncoder();
      const decoder = new SnapshotDecoder();
      const next = (): SnapshotFrame => {
        stepIdle(sim);
        return viaJson(encoder.encode(sim.exportSnapshot()));
      };
      const first = next();
      assert.ok(decoder.decode(first));
      const second = next();
      assert.ok(decoder.decode(second));
      assert.equal(decoder.decode(second), null, 'The same frame twice');
      assert.equal(decoder.decode(first), null, 'An older one, a keyframe too');
      assert.equal(decoder.needsKeyframe, false);
      next();
      assert.equal(decoder.decode(next()), null, 'Its base never arrived');
      assert.equal(decoder.needsKeyframe, true);
      encoder.forceKeyframe();
      const full = next();
      assert.equal(full.key, true, 'Asked for');
      assert.ok(decoder.decode(full));
      assert.equal(decoder.needsKeyframe, false);
      assert.equal(next().key, false, 'Back to deltas');

      const snapshot = viaJson(sim.exportSnapshot()) as unknown as Record<string, unknown>;
      assert.equal(isPlausibleSnapshot(snapshot), true);
      const broken: Record<string, unknown>[] = [
        { fighters: [] },
        { phase: 'lunch' },
        { tick: null },
        { projectiles: {} },
        { lastInputs: [null, null] },
        { fighters: viaJson(snapshot.fighters as { warriorId: string }[]).map((f) => ({ ...f, warriorId: 'constructor' })) },
      ];
      for (const patch of broken) {
        assert.equal(isPlausibleSnapshot({ ...snapshot, ...patch }), false, `Broken ${Object.keys(patch)[0]}`);
      }
      for (const junk of [null, 3, 'x', {}, { seq: 'a', key: true }, { seq: 1e9, key: true }, { seq: 1e9, key: false }]) {
        assert.equal(decoder.decode(junk as unknown as SnapshotFrame), null);
      }
    },
  ],
  [
    'a full frame at least once a second',
    () => {
      const sim = liveSim();
      const encoder = new SnapshotEncoder();
      const keys = Array.from({ length: SNAPSHOT_KEYFRAME_EVERY * 3 }, () => encoder.encode(sim.exportSnapshot()).key);
      assert.deepEqual(keys.flatMap((key, i) => (key ? [i] : [])), [0, 1, 2].map((i) => i * SNAPSHOT_KEYFRAME_EVERY));
    },
  ],
  [
    'predicted positions stay in time order whatever the clock does',
    () => {
      const history = new PredictionHistory();
      assert.ok(Number.isNaN(history.sampleAt(0)));
      history.record(100, 0);
      history.record(116, 1);
      history.record(110, 2);
      history.record(132, 3);
      assert.equal(history.sampleAt(108), 0.5);
      assert.equal(history.sampleAt(124), 2.5);
      assert.equal(history.sampleAt(500), 3);
      assert.equal(history.sampleAt(0), 0);
    },
  ],
];

// ------------------------------------------------------------------ input and screen flow

interface KeyHandlers {
  handleKeyDown(event: unknown): void;
  handleKeyUp(event: unknown): void;
}

export const INPUT_REGRESSIONS: readonly Check[] = [
  [
    'taps, modifier keys and mixed keyboard + touch',
    () =>
      withGlobals({ window: { innerWidth: 1280, localStorage: memoryStorage() } }, () => {
        const input = new GameInputController(0);
        input.setGameplayMode('classic', false);
        const state = liveSim().getState();
        const keys = input as unknown as KeyHandlers;
        const event = (code: string, extra: object = {}) => ({ code, key: code, repeat: false, target: null, preventDefault: () => {}, ...extra });
        const tap = (code: string, extra: object = {}) => {
          keys.handleKeyDown(event(code, extra));
          keys.handleKeyUp(event(code));
        };
        const sample = () => input.sampleInputs(state)[0];

        tap('KeyQ');
        assert.equal(sample().q, true, 'A tap shorter than a tick counts');
        assert.equal(sample().q, false, '...once');
        tap('KeyQ');
        input.dropLatches();
        assert.equal(sample().q, false, 'Not one made before the fight');
        keys.handleKeyDown(event('KeyD'));
        input.dropLatches();
        assert.equal(sample().moveX, 1, 'A key still held stays held');
        keys.handleKeyUp(event('KeyD'));

        for (const extra of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { target: { tagName: 'SELECT' } }]) {
          tap('KeyW', extra);
          assert.equal(sample().w, false, `Not a skill: ${JSON.stringify(extra)}`);
        }
        keys.handleKeyDown(event('KeyA'));
        keys.handleKeyUp(event('MetaLeft', { key: 'Meta' }));
        assert.equal(sample().moveX, 0, 'macOS drops the keyup of a key let go under Cmd');

        for (const mode of ['pc', 'mobile'] as const) {
          input.setControlMode(mode);
          input.setTouchMoveX(-0.5);
          assert.equal(sample().moveX, -0.5, `${mode}: touch`);
          keys.handleKeyDown(event('KeyD'));
          assert.equal(sample().moveX, 1, `${mode}: a key held wins over the pad`);
          keys.handleKeyUp(event('KeyD'));
          input.setTouchMoveX(0);
          input.setTouchUlt(true);
          input.setTouchUlt(false);
          assert.deepEqual([sample().ult, sample().ult], [true, false], `${mode}: a touch tap, once`);
        }
      }),
  ],
  [
    'Back closes the newest popover first, then leaves the screen its turn',
    () => {
      const closed: string[] = [];
      const offA = pushBackHandler(() => closed.push('a'));
      const offB = pushBackHandler(() => closed.push('b'));
      assert.equal(closeNewestPopover(), true);
      offB();
      assert.equal(closeNewestPopover(), true);
      offA();
      offA();
      assert.equal(closeNewestPopover(), false);
      assert.deepEqual(closed, ['b', 'a']);
    },
  ],
  [
    'a rematch is told from a guest stepping back to the host',
    () => {
      assert.equal(matchRestarted(3600, 0), true);
      assert.equal(matchRestarted(3600, 3590), false);
      assert.equal(matchRestarted(0, 0), false);
      assert.equal(matchRestarted(100, 101), false);
    },
  ],
];

// ------------------------------------------------------------------ two peers over a lossy link

/** Timers, the clock and the link between two tabs, all on one timeline that only moves when told to */
class VirtualWorld {
  public now = 1000;
  /** Share of the messages that never arrive (the presence list always does) */
  public loss = 0;
  public lost = 0;
  public delivered = 0;
  private nextId = 1;
  private seed: number;
  private readonly timers = new Map<number, { at: number; every: number | null; run: () => void }>();
  private readonly channels = new Map<string, Set<{ onmessage: ((event: { data: unknown }) => void) | null }>>();

  constructor(seed: number) {
    this.seed = seed;
  }

  /** mulberry32 */
  private random(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private add(run: () => void, ms: number, every: number | null): number {
    this.timers.set(this.nextId, { at: this.now + ms, every, run });
    return this.nextId++;
  }

  public globals(): Record<string, unknown> {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const world = this;
    const events = { addEventListener: () => {}, removeEventListener: () => {} };
    const clear = (id: number) => void this.timers.delete(id);
    return {
      performance: { now: () => this.now },
      document: { hidden: false, ...events },
      window: {
        innerWidth: 1280,
        location: { search: '?net=local' },
        localStorage: memoryStorage(),
        setTimeout: (run: () => void, ms = 0) => this.add(run, ms, null),
        setInterval: (run: () => void, ms = 0) => this.add(run, ms, ms),
        clearTimeout: clear,
        clearInterval: clear,
        ...events,
      },
      BroadcastChannel: class {
        public onmessage: ((event: { data: unknown }) => void) | null = null;
        private readonly peers: Set<{ onmessage: ((event: { data: unknown }) => void) | null }>;
        constructor(name: string) {
          this.peers = world.channels.get(name) ?? new Set();
          world.channels.set(name, this.peers);
          this.peers.add(this);
        }
        public postMessage(data: { k: string }): void {
          // As text, the way a real connection carries it
          const text = JSON.stringify(data);
          if (data.k === 'msg' && world.random() < world.loss) {
            world.lost += 1;
            return;
          }
          world.delivered += 1;
          for (const peer of this.peers) {
            if (peer !== this) world.add(() => this.peers.has(peer) && peer.onmessage?.({ data: JSON.parse(text) }), 30, null);
          }
        }
        public close(): void {
          this.peers.delete(this);
        }
      },
    };
  }

  /** Moves the clock `ms` on, running what falls due in order */
  public advance(ms: number): void {
    const end = this.now + ms;
    for (;;) {
      let due: number | null = null;
      let at = end;
      for (const [id, timer] of this.timers) {
        if (timer.at < at || (timer.at === at && due === null)) {
          due = id;
          at = timer.at;
        }
      }
      if (due === null) break;
      const timer = this.timers.get(due)!;
      this.now = Math.max(this.now, timer.at);
      if (timer.every === null) this.timers.delete(due);
      else timer.at += Math.max(1, timer.every);
      timer.run();
    }
    this.now = end;
  }
}

interface Peer {
  readonly session: GameSession;
  readonly online: OnlineSession;
}

/** Runs both tabs frame by frame until `done`, or fails after `maxSec` of their time */
async function playUntil(world: VirtualWorld, peers: readonly Peer[], maxSec: number, what: string, done: () => boolean): Promise<void> {
  for (let frame = 0; frame < maxSec * 60; frame++) {
    if (done()) return;
    world.advance(1000 / 60);
    for (const { session } of peers) session.advanceFrame(1 / 60);
    // Lets the promises of the lobby's own flow run (a match has none)
    if (peers[0].session.getFlow().phase === 'menu' || peers[0].session.getFlow().phase === 'lobby') {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }
  const views = peers.map((p) => `${p.session.getFlow().phase} ${JSON.stringify(p.online.getView())}`);
  assert.fail(`${what}: not within ${maxSec}s\n${views.join('\n')}`);
}

/** Every step has to come through however many messages get lost on the way */
export const lossyMatch = (loss: number, seed: number): Check => [
  `two peers, ${loss * 100}% of the messages lost (seed ${seed}): room, match, rematch, back to Warrior Select, leaving`,
  () => {
    const world = new VirtualWorld(seed);
    return withGlobals(world.globals(), async () => {
      // (loaded in here: it reads ?net=local from the page as it loads, and must never reach a real server)
      const { OnlineSession } = await import('../src/net/onlineSession');
      const peers = [0, 1].map((): Peer => {
        const session = new GameSession();
        return { session, online: new OnlineSession(session) };
      });
      const [host, guest] = peers;
      const undo = peers.map((p) => p.online.attach());
      const phases = (phase: string) => peers.every((p) => p.session.getFlow().phase === phase);
      const until = (sec: number, what: string, done: () => boolean) => playUntil(world, peers, sec, what, done);
      host.online.openLobby();
      guest.online.openLobby();
      assert.deepEqual(peers.map((p) => p.online.getView().transport), ['local', 'local'], 'Never a real server');

      void host.online.createRoom();
      await until(5, 'Room open', () => host.online.getView().status === 'hosting');
      void guest.online.joinRoom(host.online.getView().roomCode!);
      await until(5, 'Joined', () => guest.online.getView().status === 'connected');
      world.loss = loss;
      await until(5, 'Both in Warrior Select', () => phases('select'));

      host.online.setCombatMode('classic');
      await until(10, 'The mode reaches the guest', () => guest.online.getView().combatMode === 'classic');
      host.session.choosePlayerWarrior('demzo');
      guest.session.choosePlayerWarrior('cat');
      host.online.setReady(true);
      guest.online.setReady(true);
      await until(20, 'Match 1 starts', () => phases('playing'));
      assert.deepEqual(peers.map((p) => p.session.simulation.getState().fighters.map((f) => f.warriorId)), [
        ['demzo', 'cat'],
        ['demzo', 'cat'],
      ]);

      const fighters = (peer: Peer) => peer.session.simulation.getState().fighters;
      // The guest walks to a wall on their own screen: the host sees it
      guest.session.input.setTouchMoveX(1);
      await until(5, 'The host sees the guest walk', () => Math.abs(fighters(host)[1].x) > 3);
      guest.session.input.setTouchMoveX(0);
      await until(10, 'Both agree where they stand', () => Math.abs(fighters(host)[1].x - fighters(guest)[1].x) < 0.05);
      // One tap, however short, gets through as soon as one input message does
      const taps = () => guest.session.input.setTouchUlt(true);
      for (let tries = 0; tries < 12 && fighters(host)[1].jumpTimer <= 0; tries++) {
        taps();
        guest.session.input.setTouchUlt(false);
        for (let k = 0; k < 15 && fighters(host)[1].jumpTimer <= 0; k++) await until(1, 'a frame', oneFrame());
      }
      assert.ok(fighters(host)[1].jumpTimer > 0, "The guest's Cat Leap");

      fighters(host)[1].hp = 40;
      await until(3, 'HP follows the host', () => fighters(guest)[1].hp === fighters(host)[1].hp);
      (host.session.simulation.getState() as GameState).timeRemaining = 0.5;
      await until(8, 'Both see the end', () => phases('ended'));
      await until(5, 'The same result', () => {
        const [a, b] = peers.map((p) => p.session.simulation.getState());
        return a.winner === b.winner && a.fighters.every((f, i) => f.hp === b.fighters[i].hp);
      });

      host.online.voteRematch();
      guest.online.voteRematch();
      await until(20, 'Match 2 starts', () => phases('playing'));
      assert.ok(peers.every((p) => p.session.simulation.getState().timeRemaining > MATCH_DURATION_SEC - 5), 'A fresh clock');
      (host.session.simulation.getState() as GameState).timeRemaining = 0.2;
      await until(8, 'Both see its end', () => phases('ended'));
      guest.online.voteReturnSelect();
      host.online.voteReturnSelect();
      await until(20, 'Both back in Warrior Select', () => phases('select'));
      await until(5, 'Nobody Ready', () => peers.every((p) => !p.online.getView().opponentReady && !p.online.getView().localReady));

      world.loss = 0;
      guest.online.leaveToLobby();
      await until(3, 'The host hears of it', () => host.online.getView().opponentLeft === 'left');
      for (const off of undo) off();
      assert.equal(guest.session.isOnline(), false);
      const share = world.lost / (world.lost + world.delivered);
      assert.ok(loss === 0 ? share === 0 : share > loss / 2, `${world.lost} messages lost, ${world.delivered} delivered`);
    });
  },
];

export const LINK_REGRESSIONS: readonly Check[] = [lossyMatch(0, 1), lossyMatch(0.3, 1), lossyMatch(0.3, 2)];

/** True from its second call on */
function oneFrame(): () => boolean {
  let calls = 0;
  return () => ++calls > 1;
}

async function runAll(checks: readonly Check[]): Promise<string> {
  for (const [name, run] of checks) {
    try {
      await run();
    } catch (err) {
      if (err instanceof Error) err.message = `${name}: ${err.message}`;
      throw err;
    }
  }
  return `${checks.length} checks`;
}

export const verifyNetProtocol = (): Promise<string> => runAll(PROTOCOL_REGRESSIONS);
export const verifyInputAndFlow = (): Promise<string> => runAll(INPUT_REGRESSIONS);
export const verifyOnlineMatches = (): Promise<string> => runAll(LINK_REGRESSIONS);
