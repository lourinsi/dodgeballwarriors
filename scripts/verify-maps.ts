import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BufferGeometry, Group, InstancedMesh, Material, Mesh, Texture, type InstancedBufferGeometry } from 'three';
import { computeHeuristicAiInput } from '../src/engine/ai';
import {
  ARENA_HALF_LENGTH,
  ARENA_HALF_WIDTH,
  P1_BASELINE_Z,
  PLAYER_MAX_X,
  PROJECTILE_SPAWN_Y,
  SIMULATION_STEP_SEC,
} from '../src/engine/constants';
import { courtForFighterCount } from '../src/engine/court';
import {
  CONCRETE_MAP_IDS,
  DEFAULT_MAP_ID,
  MAP_LIST,
  getMapDefinition,
  isConcreteMapId,
  resolveMapId,
  type ConcreteMapId,
  type MapId,
} from '../src/engine/maps';
import { GameSimulation, type GameSimulationOptions } from '../src/engine/simulation';
import { createEmptyPlayerInput, type NetMatchSnapshot, type PlayerInput } from '../src/engine/types';
import { MapSelection } from '../src/game/mapSelection';
import { GameSession, type MatchNetLink } from '../src/game/session';
import { createRandom } from '../src/scene/maps/arenaLayout';
import { ArenaView } from '../src/scene/maps/arenaView';
import { buildArena, disposeArena, type ArenaModel } from '../src/scene/maps/buildArena';
import { courtBoundsKey, resolveCourtBounds, type CourtBoundsSource, type MapCourtBounds } from '../src/scene/maps/courtBounds';

/* The arenas (src/engine/maps.ts, src/game/mapSelection.ts, src/scene/maps/): run by npm test, on its own
   bundle (scripts/verify-skill-entity.mjs), because it brings three.js in. */

// =====================================================================================
// The registry
// =====================================================================================

/** WCAG relative luminance of a #rrggbb color */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Every string that starts with # anywhere in a value */
function colorsIn(value: unknown): string[] {
  if (typeof value === 'string') return value.startsWith('#') ? [value] : [];
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(colorsIn) : [];
}

function verifyMapRegistry(): string {
  assert.equal(DEFAULT_MAP_ID, 'random');
  assert.deepEqual(
    MAP_LIST.map((m) => [m.id, m.name]),
    [
      ['random', 'Random Arena'],
      ['colosseum_classic', 'Classic Colosseum'],
      ['colosseum_night', 'Night Colosseum'],
      ['colosseum_ruins', 'Overgrown Ruins'],
      ['colosseum_golden', 'Imperial Golden'],
      ['colosseum_infernal', 'Infernal Pit'],
    ],
    'Random first, then the five arenas (a Random roll indexes this order)',
  );
  assert.deepEqual(MAP_LIST.slice(1).map((m) => m.id), [...CONCRETE_MAP_IDS]);
  for (const key of ['name', 'subtitle', 'tag'] as const) {
    const texts = MAP_LIST.map((m) => m[key]);
    assert.ok(texts.every((t) => t.length > 0), `every map has a ${key}`);
    assert.equal(new Set(texts).size, texts.length, `no two maps share a ${key}`);
  }

  for (const { id, preview, theme } of MAP_LIST) {
    const picture = readFileSync(resolve(process.cwd(), `public${preview.image}`));
    assert.equal(picture.toString('latin1', 0, 4) + picture.toString('latin1', 8, 12), 'RIFFWEBP', `${id}: ${preview.image} is a webp picture`);
    assert.ok(preview.icon.length > 0, `${id} has an icon`);
    for (const color of colorsIn({ preview, theme })) assert.match(color, /^#[0-9a-f]{6}$/i, `${id}: color ${color}`);
    if (id === 'random') {
      assert.equal(theme, null, 'Random has no look of its own');
      continue;
    }
    assert.ok(theme, `${id} has a theme`);
    assert.equal(getMapDefinition(id).theme, theme);
    const { lighting, court, crowd } = theme;
    assert.ok(lighting.fog.near < lighting.fog.far);
    assert.ok(crowd.density > 0 && crowd.density <= 1 && crowd.palette.length > 0 && crowd.skin.length > 0);
    // Telegraphs come in pale gold and in near black: the floor stays between the two, the lines stand off it
    const floor = luminance(court.surface);
    assert.ok(floor > 0.1 && floor < 0.42, `${id}: the court is a mid-tone (luminance ${floor.toFixed(2)})`);
    assert.ok(contrast(court.line, court.surface) > 2, `${id}: its lines stand out (${contrast(court.line, court.surface).toFixed(1)} : 1)`);
  }

  const source = readFileSync(resolve(process.cwd(), 'src/engine/maps.ts'), 'utf8');
  assert.ok(!/^\s*import\s/m.test(source), 'maps.ts stays pure data: no React, three.js or DOM');
  return `Random + ${CONCRETE_MAP_IDS.length} arenas, each with a name, tag, picture and theme`;
}

// =====================================================================================
// Which arena a match is played in
// =====================================================================================

const arenaOf = (sim: GameSimulation): [MapId, ConcreteMapId] => [sim.getState().selectedMapId, sim.getState().activeMapId];

function verifyMapDefaultsToRandom(): string {
  const callers: readonly (readonly [string, GameSimulation])[] = [
    ['no arguments', new GameSimulation()],
    ['warriors only', new GameSimulation(['cat', 'boar'])],
    ['four warriors', new GameSimulation(['cat', 'sun', 'boar', 'witch'])],
    ['only a seed', new GameSimulation(['cat', 'boar'], { seed: 7 })],
    ['an undefined pick', new GameSimulation(['cat', 'boar'], { selectedMapId: undefined })],
    ['an unknown pick', new GameSimulation(['cat', 'boar'], { selectedMapId: 'stadium' as MapId })],
  ];
  for (const [name, sim] of callers) {
    const [selected, active] = arenaOf(sim);
    assert.equal(selected, 'random', `${name}: the pick is Random`);
    assert.ok(isConcreteMapId(active), `${name}: played in a real arena (${active})`);
    assert.equal(active, resolveMapId('random', sim.getState().rngState), `${name}: drawn from the match's RNG state`);
    sim.reset();
    assert.deepEqual(arenaOf(sim), [selected, active], `${name}: the next match from the same seed`);
  }
  return `${callers.length} kinds of callers without a pick play in a Random arena`;
}

function verifyEachMapLoads(): string {
  for (const id of CONCRETE_MAP_IDS) {
    for (const seed of [1, 2, 99, 123456]) {
      const sim = new GameSimulation(['cat', 'boar'], { selectedMapId: id, seed, mapSeed: seed * 7 });
      assert.deepEqual(arenaOf(sim), [id, id], `${id}, seed ${seed}`);
      sim.reset(['sun', 'witch'], 'playing', 'classic');
      assert.deepEqual(arenaOf(sim), [id, id], `${id}: still on after a reset`);
      assert.deepEqual([sim.getSnapshot().selectedMapId, sim.getSnapshot().activeMapId], [id, id], `${id}: in the HUD's copy`);
    }
    const sim = new GameSimulation(['cat', 'boar']);
    sim.setMap(id);
    assert.deepEqual(arenaOf(sim), [id, id], `${id}: setMap shows it at once`);
    sim.reset();
    assert.deepEqual(arenaOf(sim), [id, id], `${id}: and keeps it`);
    sim.setMap();
    assert.equal(sim.getState().selectedMapId, 'random', 'setMap() is back to Random');
  }
  return `${CONCRETE_MAP_IDS.length} arenas go straight into activeMapId`;
}

function verifyRandomIsDeterministic(): string {
  const rolls = 1500;
  const share = (counts: ReadonlyMap<ConcreteMapId, number>, what: string) => {
    for (const id of CONCRETE_MAP_IDS) {
      const part = (counts.get(id) ?? 0) / rolls;
      assert.ok(part > 0.15 && part < 0.25, `${what}: ${id} comes up ${(part * 100).toFixed(1)}% of the time`);
    }
  };
  const bySeed = new Map<ConcreteMapId, number>();
  const byMapSeed = new Map<ConcreteMapId, number>();
  for (let i = 0; i < rolls; i++) {
    const first = new GameSimulation(['cat', 'boar'], { seed: i });
    const again = new GameSimulation(['cat', 'boar'], { seed: i, selectedMapId: 'random' });
    const active = first.getState().activeMapId;
    assert.equal(again.getState().activeMapId, active, `seed ${i} rolls the same arena twice`);
    bySeed.set(active, (bySeed.get(active) ?? 0) + 1);
    // The roll reads the RNG and never moves it on: the fight starts from the same state on any pick
    const picked = new GameSimulation(['cat', 'boar'], { seed: i, selectedMapId: 'colosseum_ruins' });
    assert.equal(first.getState().rngState, picked.getState().rngState, `seed ${i}: the match RNG is untouched`);

    const live = resolveMapId('random', 1, i);
    assert.equal(resolveMapId('random', 1, i), live);
    byMapSeed.set(live, (byMapSeed.get(live) ?? 0) + 1);
  }
  share(bySeed, 'Random over match seeds');
  share(byMapSeed, 'Random over map seeds');
  return `${rolls} seeds roll the same arena every time, all five about equally often`;
}

/** The whole of a match (every field of the state, every event) but for the arena it is played in, as one hash */
function digestMatch(
  warriors: readonly string[],
  options: GameSimulationOptions,
  ticks: number,
  inputs: (sim: GameSimulation, tick: number) => readonly PlayerInput[],
  during?: (sim: GameSimulation, tick: number) => void,
): { hash: string; events: number } {
  const ids = warriors as ConstructorParameters<typeof GameSimulation>[0];
  const sim = new GameSimulation(ids, options);
  sim.reset(ids, 'playing', 'standard');
  const hash = createHash('sha256');
  let events = 0;
  for (let tick = 0; tick < ticks; tick++) {
    during?.(sim, tick);
    sim.stepWithInputs(inputs(sim, tick), SIMULATION_STEP_SEC);
    const drained = sim.drainEvents();
    events += drained.length;
    if (drained.length > 0) hash.update(JSON.stringify(drained));
    if (tick % 6 === 0 || tick === ticks - 1) hash.update(JSON.stringify({ ...sim.exportSnapshot(), selectedMapId: 0, activeMapId: 0 }));
  }
  return { hash: hash.digest('hex'), events };
}

function verifyPhysicsSameOnEveryMap(): string {
  const duel = (sim: GameSimulation) => [0, 1].map((team) => computeHeuristicAiInput(sim.getState(), team as 0 | 1, SIMULATION_STEP_SEC, 'sweaty'));
  /** Every slot runs about and presses everything it has */
  const mash = () => {
    const random = createRandom(77);
    const held = Array.from({ length: 4 }, createEmptyPlayerInput);
    return (_: GameSimulation, tick: number) => {
      if (tick % 12 === 0) {
        for (const input of held) Object.assign(input, { moveX: Math.floor(random() * 3) - 1, ult: random() < 0.3, q: random() < 0.5, w: random() < 0.5 });
      }
      return held;
    };
  };
  const matches = [
    { warriors: ['cat', 'boar'], inputs: () => duel },
    { warriors: ['skelly_belly', 'gods_knight'], inputs: () => duel },
    { warriors: ['sun', 'hentopius'], inputs: () => duel },
    { warriors: ['witch', 'demzo', 'fastboy', 'skelly_belly'], inputs: mash },
  ];
  const ticks = 1200;
  let events = 0;
  for (const { warriors, inputs } of matches) {
    const base = digestMatch(warriors, { seed: 5 }, ticks, inputs());
    assert.ok(base.events > 30, `${warriors.join(' vs ')}: a real fight (${base.events} events)`);
    events += base.events;
    for (const { id } of MAP_LIST) {
      const run = digestMatch(warriors, { seed: 5, selectedMapId: id, mapSeed: 41 }, ticks, inputs());
      assert.equal(run.hash, base.hash, `${warriors.join(' vs ')} plays out the same on ${id}`);
    }
    // Even an arena swapped in the middle of a fight leaves no trace in it
    const swapped = digestMatch(warriors, { seed: 5 }, ticks, inputs(), (sim, tick) => {
      if (tick % 90 === 0) sim.setMap(MAP_LIST[(tick / 90) % MAP_LIST.length].id, tick);
    });
    assert.equal(swapped.hash, base.hash, `${warriors.join(' vs ')}: swapping arenas mid-match changes nothing`);
  }
  return `${matches.length} matches of ${ticks} ticks, bit-identical on all ${MAP_LIST.length} picks (${events} events)`;
}

function verifyMapInSnapshots(): string {
  const wire = (sim: GameSimulation) => JSON.parse(JSON.stringify(sim.exportSnapshot())) as NetMatchSnapshot;
  const guest = new GameSimulation(['cat', 'boar'], { selectedMapId: 'colosseum_ruins' });
  for (const id of CONCRETE_MAP_IDS) {
    guest.applySnapshot(wire(new GameSimulation(['cat', 'boar'], { selectedMapId: id })));
    assert.deepEqual(arenaOf(guest), [id, id], `the guest plays in the host's ${id}`);
  }
  // A host on Random: the guest gets the arena it rolled, never a roll of its own
  for (let mapSeed = 0; mapSeed < 12; mapSeed++) {
    const host = new GameSimulation(['cat', 'boar'], { mapSeed });
    guest.applySnapshot(wire(host));
    assert.deepEqual(arenaOf(guest), arenaOf(host), `map seed ${mapSeed}`);
  }
  // Snapshots without the fields (an older build), or with something unknown in them, change nothing
  guest.setMap('colosseum_golden');
  const old = wire(new GameSimulation(['cat', 'boar'], { selectedMapId: 'colosseum_night' }));
  delete old.selectedMapId;
  delete old.activeMapId;
  guest.applySnapshot(old);
  assert.deepEqual(arenaOf(guest), ['colosseum_golden', 'colosseum_golden'], 'a snapshot without an arena');
  guest.applySnapshot({ ...old, activeMapId: 'stadium' as ConcreteMapId });
  assert.equal(guest.getState().activeMapId, 'colosseum_golden', 'a snapshot with an unknown arena');
  return 'a guest always shows the arena the host plays in';
}

// =====================================================================================
// The pick in the match setup
// =====================================================================================

/** Runs `fn` with a fake browser window (in-memory localStorage), restoring the real one after */
function withStorage(fn: (store: Map<string, string>) => void): void {
  const store = new Map<string, string>();
  const host = globalThis as { window?: unknown };
  const hadWindow = 'window' in host;
  const oldWindow = host.window;
  host.window = {
    innerWidth: 1280,
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
    },
  };
  try {
    fn(store);
  } finally {
    if (hadWindow) host.window = oldWindow;
    else delete host.window;
  }
}

const MAP_KEY = 'dodgeball-warriors:map:v1';

function verifyMapSelection(): string {
  assert.equal(new MapSelection().getSelected(), 'random', 'Random without any storage');
  let matches = 0;
  withStorage((store) => {
    const selection = new MapSelection();
    assert.equal(selection.getSelected(), 'random', 'Random on a new device');
    let told = 0;
    const stop = selection.subscribe(() => (told += 1));
    assert.equal(selection.select('colosseum_golden'), true);
    assert.equal(selection.select('colosseum_golden'), false, 'the pick it already is');
    assert.equal(selection.select('stadium' as MapId), false, 'an unknown pick');
    assert.deepEqual([selection.getSelected(), told, store.get(MAP_KEY)], ['colosseum_golden', 1, 'colosseum_golden']);
    stop();
    selection.select('random');
    assert.equal(told, 1, 'nobody listens any more');
    store.set(MAP_KEY, 'colosseum_night');
    assert.equal(new MapSelection().getSelected(), 'colosseum_night', 'the saved pick is back');
    store.set(MAP_KEY, '{broken');
    assert.equal(new MapSelection().getSelected(), 'random', 'a broken one is Random');
    store.delete(MAP_KEY);

    const session = new GameSession();
    const active = () => session.simulation.getState().activeMapId;
    const phase = () => session.getFlow().phase;
    assert.equal(session.simulation.getState().selectedMapId, 'random', 'the match setup starts on Random');

    // A pick shows behind the menu at once, and every format plays in it
    session.goToSelect();
    for (const format of ['1v1', '2v2'] as const) {
      session.setMatchFormat(format);
      for (const id of CONCRETE_MAP_IDS) {
        session.setSelectedMap(id);
        assert.deepEqual([phase(), active(), session.getHudSnapshot().activeMapId], ['select', id, id], `${format}: ${id} behind the menu`);
        session.startMatch();
        assert.deepEqual([phase(), active()], ['countdown', id], `${format}: the match is in ${id}`);
        // A live match keeps its arena; the new pick is for the next one
        const next = CONCRETE_MAP_IDS[(CONCRETE_MAP_IDS.indexOf(id) + 1) % CONCRETE_MAP_IDS.length];
        session.setSelectedMap(next);
        assert.equal(active(), id, `${format}: ${id} stays until the match is over`);
        session.goToSelect();
        assert.equal(active(), next, `${format}: then ${next} comes`);
        matches += 1;
      }
    }

    // Random: a new arena every match, though every match starts from the same RNG state
    session.setSelectedMap('random');
    session.setMatchFormat('1v1');
    const seen = new Set<ConcreteMapId>();
    const states = new Set<number>();
    for (let m = 0; m < 60; m++) {
      session.goToSelect();
      session.startMatch();
      seen.add(active());
      states.add(session.simulation.getState().rngState);
      // Starting the live match over stays put
      const arena = active();
      session.rematch();
      assert.equal(active(), arena, 'a restart in the middle of a match keeps the arena');
      matches += 1;
    }
    assert.equal(seen.size, CONCRETE_MAP_IDS.length, `60 Random matches saw all arenas (${[...seen].join(', ')})`);
    assert.equal(states.size, 1, 'the fight itself still starts from the one seed');
    // A rematch once a match is over is a new match
    const rematches = new Set<ConcreteMapId>();
    for (let m = 0; m < 60; m++) {
      session.simulation.setPhase('ended');
      session.advanceFrame(SIMULATION_STEP_SEC);
      assert.equal(phase(), 'ended');
      session.rematch();
      rematches.add(active());
    }
    assert.equal(rematches.size, CONCRETE_MAP_IDS.length, 'rematches roll again');

    // An online guest plays where the host says
    session.goToMenu();
    session.setSelectedMap('colosseum_classic');
    session.setNetLink({ role: 'guest' } as MatchNetLink);
    session.setSelectedMap('colosseum_infernal');
    assert.deepEqual([active(), session.mapSelection.getSelected()], ['colosseum_classic', 'colosseum_classic'], 'a guest cannot pick');
    session.setNetLink(null);
  });
  return `saved on the device, applied to ${matches} matches in both formats; Random rolls each new match`;
}

// =====================================================================================
// The arenas themselves, built round courts of any size
// =====================================================================================

/** The standard courts, and both 20% shorter and narrower with everything a court object may carry */
const COURTS: readonly (readonly [string, CourtBoundsSource])[] = [
  ['1v1', courtForFighterCount(2)],
  ['2v2', courtForFighterCount(4)],
  ['1v1 at 0.8x', smallCourt(2)],
  ['2v2 at 0.8x', smallCourt(4)],
];

function smallCourt(fighters: number): CourtBoundsSource {
  const court = courtForFighterCount(fighters);
  return {
    ...court,
    halfWidth: court.halfWidth * 0.8,
    playerMaxX: court.playerMaxX * 0.8,
    halfLength: ARENA_HALF_LENGTH * 0.8,
    p1BaselineZ: P1_BASELINE_Z * 0.8,
  };
}

/** What a player could walk into or see hanging over the court */
const SOLID_PARTS = ['stone', 'frame', 'metal', 'glow', 'divider', 'cloth', 'end', 'lava'] as const;
const ALL_PARTS = ['floor', 'zones', 'lines', 'rings', 'light', 'sky', ...SOLID_PARTS] as const;

type Triangle = readonly [ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number];

/** Visits every triangle; `turned` as drawn on the other side of the court (the near end's building) */
function eachTriangle(geometry: BufferGeometry, visit: (t: Triangle) => void, turned = false): void {
  const { array } = geometry.getAttribute('position');
  const { index } = geometry;
  const count = index ? index.count : array.length / 3;
  const s = turned ? -1 : 1;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k) * 3);
    visit([
      s * array[a], array[a + 1], s * array[a + 2],
      s * array[b], array[b + 1], s * array[b + 2],
      s * array[c], array[c + 1], s * array[c + 2],
    ]);
  }
}

function eachSolidTriangle(model: ArenaModel, visit: (t: Triangle, part: string) => void): void {
  for (const part of SOLID_PARTS) eachTriangle(model[part], (t) => visit(t, part));
  eachTriangle(model.end, (t) => visit(t, 'near end'), true);
}

/** The heights a triangle has within |x| <= halfX, |z| <= halfZ, or null when it stays out of there */
function heightsInside(t: Triangle, halfX: number, halfZ: number): [number, number] | null {
  if (Math.min(t[0], t[3], t[6]) > halfX || Math.max(t[0], t[3], t[6]) < -halfX) return null;
  if (Math.min(t[2], t[5], t[8]) > halfZ || Math.max(t[2], t[5], t[8]) < -halfZ) return null;
  let shape: number[][] = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]];
  for (const [axis, side, limit] of [[0, 1, halfX], [0, -1, halfX], [2, 1, halfZ], [2, -1, halfZ]] as const) {
    const kept: number[][] = [];
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length];
      const [dp, dq] = [limit - side * p[axis], limit - side * q[axis]];
      if (dp >= 0) kept.push(p);
      if (dp >= 0 !== dq >= 0) kept.push(p.map((v, k) => v + ((q[k] - v) * dp) / (dp - dq)));
    });
    shape = kept;
  }
  if (shape.length === 0) return null;
  const heights = shape.map((p) => p[1]);
  return [Math.min(...heights), Math.max(...heights)];
}

/** Is a mark painted at (x, z)? */
function painted(geometry: BufferGeometry, x: number, z: number): boolean {
  let hit = false;
  eachTriangle(geometry, (t) => {
    if (hit) return;
    const side = (x0: number, z0: number, x1: number, z1: number) => (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
    const [a, b, c] = [side(t[0], t[2], t[3], t[5]), side(t[3], t[5], t[6], t[8]), side(t[6], t[8], t[0], t[2])];
    hit = (a >= 0 && b >= 0 && c >= 0) || (a <= 0 && b <= 0 && c <= 0);
  });
  return hit;
}

/** Everything drawn is made of real numbers, and within what a phone can take */
function checkGeometry(model: ArenaModel, at: string): number {
  let triangles = 0;
  for (const part of ALL_PARTS) {
    const geometry = model[part];
    const vertices = geometry.getAttribute('position').count;
    for (const [name, { array, count }] of Object.entries(geometry.attributes)) {
      assert.equal(count, vertices, `${at}: ${part}.${name} covers every vertex`);
      assert.ok(array.every(Number.isFinite), `${at}: ${part}.${name} is all numbers`);
    }
    if (geometry.index) assert.ok(geometry.index.array.every((i) => i < vertices), `${at}: ${part} points at real vertices`);
    triangles += (geometry.index?.count ?? vertices) / 3;
  }
  assert.ok(triangles < 60_000, `${at}: ${triangles} triangles without its crowd`);
  assert.ok(model.kit.seats.length < 450, `${at}: ${model.kit.seats.length} spectators`);
  return triangles;
}

/** The lines are where the engine's court ends, and nowhere else */
function checkCourtLines(model: ArenaModel, bounds: MapCourtBounds, at: string): void {
  const { halfWidth, halfLength, baselineZ, laneHalfWidth, spawnXs } = bounds;
  for (const [part, geometry] of Object.entries({ lines: model.lines, zones: model.zones })) {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    assert.ok(box, `${at}: has ${part}`);
    for (const [edge, limit] of [[box.max.x, halfWidth], [-box.min.x, halfWidth], [box.max.z, halfLength], [-box.min.z, halfLength]]) {
      assert.ok(edge <= limit + 0.06 && edge > limit - 0.12, `${at}: ${part} end at the court's edge (${edge.toFixed(2)} of ${limit})`);
    }
  }
  const line = (x: number, z: number) => painted(model.lines, x, z);
  for (const t of [-0.83, -0.37, 0.29, 0.71]) {
    for (const side of [-1, 1]) {
      assert.ok(line(side * (halfWidth - 0.07), t * halfLength), `${at}: side line`);
      assert.ok(line(t * halfWidth, side * (halfLength - 0.07)), `${at}: end line`);
      assert.ok(line(t * laneHalfWidth, side * baselineZ), `${at}: baseline`);
    }
    assert.ok(line(t * halfWidth, 0), `${at}: center line`);
  }
  for (const side of [-1, 1]) {
    assert.ok(!line(halfWidth * 0.8, side * halfLength * 0.4), `${at}: the open court is clear`);
    for (const x of spawnXs) assert.ok(painted(model.rings, side * x, side * baselineZ), `${at}: spawn ring at ${side * x}`);
  }
}

/** Nothing stands on, hangs over or reaches into the playable court, but for the low rope or chain on the center line */
function checkCourtIsClear(model: ArenaModel, bounds: MapCourtBounds, at: string): void {
  const inside = 0.02;
  eachSolidTriangle(model, (t, part) => {
    const heights = heightsInside(t, bounds.halfWidth - inside, bounds.halfLength - inside);
    if (!heights) return;
    // Only the rope or chain over the center line may, under the balls that cross it
    const onCenterLine = Math.max(Math.abs(t[2]), Math.abs(t[5]), Math.abs(t[8])) < 0.2;
    const underTheBalls = heights[1] < PROJECTILE_SPAWN_Y - 0.15;
    assert.ok(part === 'divider' && onCenterLine && underTheBalls, `${at}: ${part} reaches into the court at (${t[0].toFixed(2)}, ${heights[0].toFixed(2)}, ${t[2].toFixed(2)})`);
  });
  for (const f of model.kit.flames) assert.ok(Math.abs(f.x) > bounds.halfWidth || Math.abs(f.z) > bounds.halfLength, `${at}: a fire on the court`);
}

/** The low walls stand right at the lines on all four sides; props, arena wall and crowd follow outside them */
function checkSurroundings(model: ArenaModel, bounds: MapCourtBounds, at: string): void {
  const { halfWidth, halfLength } = bounds;
  let side = Infinity;
  let end = Infinity;
  eachTriangle(model.frame, (t) => {
    for (const [x, y, z] of [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]]) {
      if (y > 0.7) continue;
      if (Math.abs(z) > 1 && Math.abs(z) < halfLength - 1) side = Math.min(side, Math.abs(x));
      if (Math.abs(x) < halfWidth - 1) end = Math.min(end, Math.abs(z) > 1 ? Math.abs(z) : Infinity);
    }
  });
  assert.ok(side >= halfWidth - 0.02 && side < halfWidth + 0.1, `${at}: side walls at ${side.toFixed(2)}, the court ends at ${halfWidth}`);
  assert.ok(end >= halfLength - 0.02 && end < halfLength + 0.1, `${at}: end walls at ${end.toFixed(2)}, the court ends at ${halfLength}`);

  const { oval, wallHeight } = model.kit.layout;
  /** Below 1 inside the arena wall, above it outside */
  const outward = (x: number, z: number) => (Math.abs(x) / oval.halfWidth) ** 3 + (Math.abs(z) / oval.halfLength) ** 3;
  eachTriangle(model.frame, (t) => {
    for (let k = 0; k < 9; k += 3) assert.ok(outward(t[k], t[k + 2]) < 1, `${at}: the arena wall cuts through something at (${t[k].toFixed(2)}, ${t[k + 2].toFixed(2)})`);
  });
  for (const [x, z, radius] of model.kit.shadows) {
    assert.ok(outward(x, z) < 1, `${at}: a prop at (${x.toFixed(1)}, ${z.toFixed(1)}) stands behind the arena wall`);
    assert.ok(Math.abs(x) > halfWidth + 0.8 || Math.abs(z) > halfLength + 0.8, `${at}: a prop at (${x.toFixed(1)}, ${z.toFixed(1)}) stands in the low walls`);
    for (const [x2, z2, radius2] of model.kit.shadows) {
      const apart = Math.hypot(x - x2, z - z2);
      if (apart > 0) assert.ok(apart > 0.55 * (radius + radius2), `${at}: props at (${x.toFixed(1)}, ${z.toFixed(1)}) and (${x2.toFixed(1)}, ${z2.toFixed(1)}) overlap`);
    }
  }
  for (const seat of model.kit.seats) {
    assert.ok(outward(seat.x, seat.z) > 1 && seat.y > wallHeight - 0.5, `${at}: a spectator at (${seat.x.toFixed(1)}, ${seat.z.toFixed(1)}) is off the stands`);
  }
}

/** Every part touches something that stands on the ground, and every spectator has a step to stand on */
function checkNothingFloats(model: ArenaModel, at: string): void {
  const boxes: number[] = [];
  const partOf: number[] = [];
  const parents: number[] = [];
  const find = (i: number): number => {
    while (parents[i] !== i) i = parents[i] = parents[parents[i]];
    return i;
  };
  // Triangles that share a corner are one part
  const corners = new Map<number, number>();
  const cornerKey = (x: number, y: number, z: number) => ((Math.round(x * 1000) + 65536) * 131072 + Math.round(y * 1000) + 65536) * 131072 + Math.round(z * 1000) + 65536;
  eachSolidTriangle(model, (t) => {
    const part = parents.length;
    parents.push(part);
    for (let k = 0; k < 9; k += 3) {
      const key = cornerKey(t[k], t[k + 1], t[k + 2]);
      const known = corners.get(key);
      if (known === undefined) corners.set(key, part);
      else parents[find(part)] = find(known);
    }
    partOf.push(part);
    boxes.push(
      Math.min(t[0], t[3], t[6]), Math.max(t[0], t[3], t[6]),
      Math.min(t[1], t[4], t[7]), Math.max(t[1], t[4], t[7]),
      Math.min(t[2], t[5], t[8]), Math.max(t[2], t[5], t[8]),
    );
  });
  // (single quads are ivy leaves, which hang loose)
  const sizes = new Map<number, number>();
  for (const part of partOf) sizes.set(find(part), (sizes.get(find(part)) ?? 0) + 1);
  const isLeaf = partOf.map((part) => (sizes.get(find(part)) ?? 0) <= 2);
  // Parts that touch (triangle by triangle) hold each other up; whatever touches the ground is held up by it
  const ground = parents.length;
  parents.push(ground);
  const reach = 0.04;
  const cellSize = 0.75;
  const cells = new Map<number, number[]>();
  const cellsOf = (b: number, grow: number, visit: (key: number) => void) => {
    const range = (k: number) => [Math.floor((boxes[b + k] - grow) / cellSize), Math.floor((boxes[b + k + 1] + grow) / cellSize)];
    const [[x0, x1], [y0, y1], [z0, z1]] = [range(0), range(2), range(4)];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) visit(((x + 512) * 1024 + y + 512) * 1024 + z + 512);
  };
  partOf.forEach((part, i) => {
    const b = i * 6;
    if (boxes[b + 2] < 0.05) parents[find(part)] = find(ground);
    cellsOf(b, reach, (key) => {
      const others = cells.get(key);
      if (!others) return;
      for (const o of others) {
        if (find(partOf[o / 6]) === find(part)) continue;
        if (boxes[o] > boxes[b + 1] + reach || boxes[o + 1] < boxes[b] - reach) continue;
        if (boxes[o + 2] > boxes[b + 3] + reach || boxes[o + 3] < boxes[b + 2] - reach) continue;
        if (boxes[o + 4] > boxes[b + 5] + reach || boxes[o + 5] < boxes[b + 4] - reach) continue;
        parents[find(part)] = find(partOf[o / 6]);
      }
    });
    cellsOf(b, 0, (key) => {
      const list = cells.get(key);
      if (list) list.push(b);
      else cells.set(key, [b]);
    });
  });
  // The lowest triangle of whatever is left. Trees and lava falls behind the stands start below the rim, out of sight
  const lowest = new Map<number, number>();
  partOf.forEach((part, i) => {
    if (isLeaf[i] || find(part) === find(ground)) return;
    const known = lowest.get(find(part));
    if (known === undefined || boxes[i * 6 + 2] < boxes[known + 2]) lowest.set(find(part), i * 6);
  });
  const { oval, standsDepth, standsHeight } = model.kit.layout;
  for (const b of lowest.values()) {
    const [x, y, z] = [boxes[b], boxes[b + 2], boxes[b + 4]];
    const behindStands = (x / (oval.halfWidth + standsDepth)) ** 2 + (z / (oval.halfLength + standsDepth)) ** 2 > 1;
    assert.ok(behindStands && y < standsHeight, `${at}: something floats at (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`);
  }
  for (const seat of model.kit.seats) {
    const under = [0, -1].some((dy) =>
      cells
        .get(((Math.floor(seat.x / cellSize) + 512) * 1024 + Math.floor(seat.y / cellSize) + dy + 512) * 1024 + Math.floor(seat.z / cellSize) + 512)
        ?.some((b) => boxes[b] <= seat.x && boxes[b + 1] >= seat.x && boxes[b + 4] <= seat.z && boxes[b + 5] >= seat.z && Math.abs(boxes[b + 3] - seat.y) < 0.12),
    );
    assert.ok(under, `${at}: a spectator at (${seat.x.toFixed(1)}, ${seat.y.toFixed(1)}, ${seat.z.toFixed(1)}) has nothing to stand on`);
  }
}

function verifyArenasFitEveryCourt(): string {
  assert.deepEqual(
    resolveCourtBounds(),
    { halfWidth: ARENA_HALF_WIDTH, halfLength: ARENA_HALF_LENGTH, baselineZ: P1_BASELINE_Z, laneHalfWidth: PLAYER_MAX_X, spawnXs: [0], scale: 1 },
    'without a court it is the standard one',
  );
  assert.equal(new Set(COURTS.map(([, court]) => courtBoundsKey(resolveCourtBounds(court)))).size, COURTS.length, 'every size is an arena of its own');
  // Only courtBounds.ts knows the standard size: whatever is built takes the bounds it is given
  const folder = resolve(process.cwd(), 'src/scene/maps');
  for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file) || file.endsWith('courtBounds.ts')) continue;
    assert.ok(!/ARENA_HALF_|ARENA_WIDTH|ARENA_LENGTH|BASELINE_Z|PLAYER_M(AX|IN)_X/.test(readFileSync(resolve(folder, file), 'utf8')), `${file} uses a fixed court size`);
  }

  let triangles = 0;
  let built = 0;
  for (const id of CONCRETE_MAP_IDS) {
    for (const [name, court] of COURTS) {
      const at = `${id}, ${name}`;
      const bounds = resolveCourtBounds(court);
      assert.equal(bounds.halfWidth, court.halfWidth, `${at}: takes the court it is given`);
      const model = buildArena(id, bounds);
      triangles = Math.max(triangles, checkGeometry(model, at));
      checkCourtLines(model, bounds, at);
      checkCourtIsClear(model, bounds, at);
      checkSurroundings(model, bounds, at);
      checkNothingFloats(model, at);
      disposeArena(model);
      built += 1;
    }
  }
  return `${built} builds (1.0x and 0.8x, 1v1 and 2v2): lines and walls on the bounds, court clear, nothing floats, at most ${triangles} triangles`;
}

/** Paints every floor on a pretend canvas: only real numbers, the court exactly on its bounds, and each spot of the painting where it lies on the floor */
function verifyFloorPainting(): string {
  const host = globalThis as { document?: unknown };
  const hadDocument = 'document' in host;
  const oldDocument = host.document;
  let calls = 0;
  let clips: number[][] = [];
  let fills: number[][] = [];
  let worldToCanvas: number[] = [];
  let lastRect: number[] = [];
  const context = (canvas: object) =>
    new Proxy({ canvas } as Record<string, unknown>, {
      get: (own, name) => {
        if (typeof name !== 'string' || name in own) return own[name as string];
        return (...args: unknown[]) => {
          calls += 1;
          for (const arg of args) if (typeof arg === 'number') assert.ok(Number.isFinite(arg), `${name}(${args.join(', ')})`);
          if (name === 'rect') lastRect = args as number[];
          if (name === 'clip') clips.push(lastRect);
          if (name === 'fillRect') fills.push(args as number[]);
          if (name === 'setTransform' && worldToCanvas.length === 0) worldToCanvas = args as number[];
          if (name === 'createImageData') return { data: new Uint8ClampedArray((args[0] as number) * (args[1] as number) * 4) };
          return { addColorStop: (stop: number) => assert.ok(stop >= 0 && stop <= 1, `color stop ${stop}`) };
        };
      },
    });
  host.document = {
    createElement: () => {
      const canvas: Record<string, unknown> = { width: 0, height: 0 };
      const g = context(canvas);
      canvas.getContext = () => g;
      return canvas;
    },
  };
  try {
    for (const id of CONCRETE_MAP_IDS) {
      for (const [name, court] of COURTS) {
        clips = [];
        fills = [];
        worldToCanvas = [];
        const at = `${id}, ${name}`;
        const bounds = resolveCourtBounds(court);
        const model = buildArena(id, bounds);
        assert.ok(model.floorTexture, `${at}: has a painted floor`);
        const { width, height } = model.floorTexture.image as { width: number; height: number };
        assert.ok(width > 0 && width <= 2048 && height > 0 && height <= 2048, `${at}: ${width} x ${height}`);

        const isCourt = ([x, z, w, l]: number[]) => x === -bounds.halfWidth && z === -bounds.halfLength && w === bounds.halfWidth * 2 && l === bounds.halfLength * 2;
        assert.ok(clips.length > 0 && clips.every(isCourt), `${at}: the court is painted exactly inside its bounds`);
        assert.ok(fills.some(isCourt), `${at}: and filled from edge to edge`);

        const [scaleX, , , scaleZ, middleX, middleZ] = worldToCanvas;
        const { position, uv } = model.floor.attributes;
        for (let i = 0; i < position.count; i++) {
          const off = [uv.getX(i) * width - (position.getX(i) * scaleX + middleX), (1 - uv.getY(i)) * height - (position.getZ(i) * scaleZ + middleZ)];
          assert.ok(off.every((pixels) => Math.abs(pixels) < 0.01), `${at}: the painting lies askew on the floor (${off.join(', ')} pixels)`);
        }
        disposeArena(model);
      }
    }
  } finally {
    if (hadDocument) host.document = oldDocument;
    else delete host.document;
  }
  return `${CONCRETE_MAP_IDS.length * COURTS.length} floors painted edge to edge (${calls} brush strokes)`;
}

/** Whatever an arena puts on the GPU goes when it does, so swapping arenas leaves nothing behind */
function verifyArenasCleanUp(): string {
  let freed = 0;
  for (const id of CONCRETE_MAP_IDS) {
    for (const [name, court] of COURTS.slice(0, 3)) {
      const view = new ArenaView(buildArena(id, resolveCourtBounds(court)));
      const waiting = new Map<object, string>();
      const watch = (item: unknown, what: string) => {
        if (item instanceof BufferGeometry || item instanceof Material || item instanceof Texture || item instanceof InstancedMesh) {
          if (waiting.has(item)) return;
          waiting.set(item, what);
          (item as BufferGeometry).addEventListener('dispose', () => waiting.delete(item));
        }
      };
      view.group.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        watch(object, object.name);
        watch(object.geometry, `${object.name} geometry`);
        const material = object.material as Material & { map?: unknown; uniforms?: Record<string, { value: unknown }> };
        watch(material, `${object.name} material`);
        watch(material.map, `${object.name} texture`);
        for (const uniform of Object.values(material.uniforms ?? {})) watch(uniform.value, `${object.name} uniform`);
      });
      for (const part of ALL_PARTS) watch(view.model[part], part);
      assert.ok(waiting.size > 20, `${id}, ${name}: ${waiting.size} things to free`);
      freed += waiting.size;

      // Blue's match camera, Red's, the select camera and the menu's circle: only the building underfoot hides
      const ends = ['end-near', 'end-far'].map((n) => view.group.getObjectByName(n));
      for (const [cameraZ, near, far] of [[15.5, false, true], [-15.5, true, false], [9.7, true, true], [-3, true, true]] as const) {
        view.update(1 / 60, cameraZ, false);
        assert.deepEqual(ends.map((e) => e?.visible), [near, far], `${id}, ${name}: camera at z = ${cameraZ}`);
      }
      // What lies on the court or hangs over it is drawn before every skill's marks and labels (their order is 0 and up), and hides none
      for (const part of ['zones', 'lines', 'rings', 'light', 'divider']) {
        const mesh = view.group.getObjectByName(part);
        assert.ok(mesh instanceof Mesh, `${id}, ${name}: has ${part}`);
        const { transparent, depthWrite } = mesh.material as Material;
        assert.ok(transparent && !depthWrite && mesh.renderOrder < 0, `${id}, ${name}: ${part} would cover a skill`);
      }
      const particles = view.group.getObjectByName('particles');
      view.update(1 / 60, 0, true);
      assert.equal(particles?.visible, false, 'Less Animation: no particles');
      view.update(1 / 60, 0, false);
      assert.equal(particles?.visible, true);

      view.dispose();
      assert.deepEqual([...waiting.values()], [], `${id}, ${name}: left behind`);
    }
  }
  return `${freed} geometries, materials and meshes freed with their arenas`;
}

/** What three.js tells shaders apart by, as far as the arenas' materials differ in it */
function shaderOf(mesh: Mesh): string {
  const material = mesh.material as Material & { fog?: boolean; map?: unknown; vertexShader?: string; fragmentShader?: string };
  const { type, vertexColors, transparent, blending, side, toneMapped, fog, map, vertexShader, fragmentShader } = material;
  const colorSize = vertexColors ? mesh.geometry.getAttribute('color')?.itemSize : 0;
  return JSON.stringify([type, colorSize, transparent, blending, side, toneMapped, fog, Boolean(map), mesh instanceof InstancedMesh, material.customProgramCacheKey(), vertexShader, fragmentShader]);
}

/** Every arena uses the same shaders: the next one finds all of them ready, and a match in a new arena starts without a hitch (see MapArena) */
function verifyArenasShareShaders(): string {
  /** Per arena: its shaders, each with a part that is drawn with it */
  const shaders = new Map<ConcreteMapId, Map<string, string>>();
  for (const id of CONCRETE_MAP_IDS) {
    const view = new ArenaView(buildArena(id, resolveCourtBounds()));
    const own = new Map<string, string>();
    // (the sky on its own, the rest under the root a Deathmatch shrinks)
    const meshes: Mesh[] = [];
    view.group.traverse((part) => {
      if (part instanceof Mesh) meshes.push(part);
      else assert.ok(part instanceof Group, `${id}: ${part.name} is a mesh or a group of them`);
    });
    assert.ok(meshes.length > 1, `${id}: has its parts`);
    for (const mesh of meshes) {
      own.set(shaderOf(mesh), mesh.name);
      const geometry = mesh.geometry as BufferGeometry & Partial<InstancedBufferGeometry>;
      const any = geometry.getAttribute('position').count > 0 && geometry.instanceCount !== 0;
      // (the Deathmatch rim, fissures & breakaway slabs stay hidden until overtime)
      const drawn = mesh.name.startsWith('deathmatch-') ? false : any;
      assert.equal(mesh.visible, drawn, `${id}: ${mesh.name} is drawn only if there is any`);
    }
    shaders.set(id, own);
    view.dispose();
  }
  for (const [id, own] of shaders) {
    for (const [other, theirs] of shaders) {
      const missing = [...theirs].filter(([shader]) => !own.has(shader)).map(([, part]) => part);
      assert.deepEqual(missing, [], `from ${id} to ${other}: shaders to build`);
    }
  }
  return `${shaders.get('colosseum_classic')?.size} shaders for all of them`;
}

/** Deathmatch earthquake phases drive rim, fissure, breakaway slabs and settle back to exact 0 */
function verifyArenaDeathmatchQuake(): string {
  const view = new ArenaView(buildArena('colosseum_classic', resolveCourtBounds()));
  const root = view.group.getObjectByName('arena-root');
  const rim = view.group.getObjectByName('deathmatch-rim');
  const fissure = view.group.getObjectByName('deathmatch-fissure');
  const breakaway = view.group.getObjectByName('deathmatch-breakaway');
  assert.ok(root && rim && fissure && breakaway, 'Deathmatch meshes exist');
  assert.equal(rim.visible, false);
  assert.equal(fissure.visible, false);
  assert.equal(breakaway.visible, false);

  // Pre-quake tremor
  view.update(0.05, 16, false);
  view.setDeathmatchShrink(1, 1, true, 0.08, false, 0.05);
  assert.equal(rim.visible, true);
  assert.equal(fissure.visible, true);
  assert.equal(breakaway.visible, true);

  // Main collapse
  view.update(0.05, 16, false);
  view.setDeathmatchShrink(0.85, 0.85, true, 0.5, false, 0.05);
  assert.equal(fissure.visible, true);
  assert.equal(breakaway.visible, true);

  // Wall-lock trigger
  view.update(0.05, 16, false);
  view.setDeathmatchShrink(0.7, 0.7, true, 1.0, false, 0.05);
  assert.equal(rim.visible, true);

  // Aftershock settles cleanly back to exact zero offset/rotation
  for (let i = 0; i < 20; i++) {
    view.update(0.05, 16, false);
    view.setDeathmatchShrink(0.7, 0.7, true, 1.0, false, 0.05);
  }
  assert.equal(root.position.x, 0);
  assert.equal(root.position.y, 0);
  assert.equal(root.position.z, 0);
  assert.equal(root.rotation.x, 0);
  assert.equal(root.rotation.z, 0);
  assert.equal(fissure.visible, false, 'fissure cools and hides after settle');
  assert.equal(breakaway.visible, false, 'breakaway slabs hide after settle');

  // Reset returns rim to hidden
  view.setDeathmatchShrink(1, 1, false, 0, false, 0.016);
  assert.equal(rim.visible, false);
  view.dispose();
  return 'pre-quake -> collapse -> aftershock settles to exact 0, fissure/slabs hide, dispose clean';
}

const SUITES: readonly (readonly [string, () => string])[] = [
  ['Map registry: Random and five arenas, complete themes, readable courts', verifyMapRegistry],
  ['Without a pick a match is in a Random arena', verifyMapDefaultsToRandom],
  ['Each of the five arenas loads directly', verifyEachMapLoads],
  ['Same seed, same Random arena', verifyRandomIsDeterministic],
  ['Physics and match RNG are the same on every map', verifyPhysicsSameOnEveryMap],
  ["Online: the guest is in the host's arena", verifyMapInSnapshots],
  ['Map pick: saved, shown at once, kept while a match is live', verifyMapSelection],
  ['Arenas fit any court, standard and 0.8x', verifyArenasFitEveryCourt],
  ['Arena floors are painted on the court bounds', verifyFloorPainting],
  ['Arenas share their shaders, so a new arena has none to build', verifyArenasShareShaders],
  ['Arena Deathmatch quake phases animate and settle cleanly', verifyArenaDeathmatchQuake],
  ['Arenas free everything they put on the GPU', verifyArenasCleanUp],
];

export function main(): number {
  console.log('\n  MAPS (scripts/verify-maps.ts)\n');
  let failed = 0;
  for (const [name, verify] of SUITES) {
    try {
      console.log(`  [PASS] ${name} (${verify()})`);
    } catch (err) {
      failed += 1;
      console.error(`  [FAIL] ${name}:`, err);
    }
  }
  console.log(failed === 0 ? `\n  ALL ${SUITES.length}/${SUITES.length} MAP SUITES PASSED.\n` : `\n  [FAIL] ${failed} map suite(s) failed.\n`);
  return failed === 0 ? 0 : 1;
}
