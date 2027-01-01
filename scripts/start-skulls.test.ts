/**
 * Requiem's head start: the SKELLY_START_SKULLS Skull Markers a Skelly Belly starts every match with. The
 * other engine suites play on a court without them (bareStart in verify-skill-entity.mjs), so these run in a
 * bundle of their own, on the real numbers.
 */
import assert from 'node:assert/strict';
import { computeHeuristicAiInput } from '../src/engine/ai';
import { revivableSkulls } from '../src/engine/ai/tactics';
import { SIMULATION_STEP_SEC } from '../src/engine/constants';
import { getCourtBounds } from '../src/engine/deathmatch';
import { GameSimulation } from '../src/engine/simulation';
import type { MatchWarriorIds } from '../src/engine/simulation';
import { ownerSlotOf, teamOfSlot } from '../src/engine/teams';
import { createEmptyPlayerInput } from '../src/engine/types';
import type { FighterId, GameplayMode, PlayerInput, SkullMarker } from '../src/engine/types';
import {
  REQUIEM_REVIVE_INTERVAL_SEC,
  SKELLY_START_SKULLS,
  SKULL_LIFESPAN_SEC,
  SKULL_MAX_PER_TEAM,
  SKULL_RADIUS,
} from '../src/engine/warriors/constants/skelly_belly_skills';
import { getWarriorDefinition } from '../src/engine/warriors/registry';
import { boneWallLineZ } from '../src/engine/warriors/skellyBelly';

const DT = SIMULATION_STEP_SEC;
const IDLE: PlayerInput = createEmptyPlayerInput();
const E: PlayerInput = { ...IDLE, ult: true };

/** The engine's private method the cap scene calls */
interface Private {
  spawnSkullMarker(owner: FighterId, x: number, z: number): SkullMarker | null;
}

const skullsOf = (sim: GameSimulation, slot: FighterId): SkullMarker[] =>
  sim.getState().skulls.filter((s) => s.active && ownerSlotOf(s) === slot);

/** Steps nobody does anything in, except `slot` holding `input` */
function run(sim: GameSimulation, seconds: number, slot = -1, input: PlayerInput = IDLE): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.stepWithInputs(sim.getState().fighters.map((f) => (f.id === slot ? input : IDLE)), DT);
  }
}

/** Fighter `slot`'s start skulls, all there: buried, revivable, whole lifespan, spread over his Bone Wall's line */
function assertHeadStart(sim: GameSimulation, slot: FighterId, label: string): void {
  const state = sim.getState();
  const team = teamOfSlot(slot);
  const court = getCourtBounds(state);
  const skulls = skullsOf(sim, slot);
  assert.equal(skulls.length, SKELLY_START_SKULLS, `${label}: ${SKELLY_START_SKULLS} skulls`);
  for (const s of skulls) {
    assert.deepEqual(
      [s.ownerTeam, s.state, s.transitionTimer, s.airTimer, s.airSec, s.burnTimer, s.lifeTimer],
      [team, 'skull', 0, 0, 0, 0, SKULL_LIFESPAN_SEC],
      `${label}: buried and whole`,
    );
    assert.equal(s.z, boneWallLineZ(team, undefined, court.p1BaselineZ), `${label}: on the Bone Wall's line`);
    assert.ok(s.x - SKULL_RADIUS >= court.minX && s.x + SKULL_RADIUS <= court.maxX, `${label}: clear of the side walls`);
  }
  // Left to right: one in each equal share of the court, so as far from each wall as from each other's half-way line
  const xs = skulls.map((s) => s.x).sort((a, b) => a - b);
  const share = (court.maxX - court.minX - 2 * SKULL_RADIUS) / SKELLY_START_SKULLS;
  xs.forEach((x, k) => {
    assert.ok(Math.abs(x + xs[xs.length - 1 - k]) < 1e-9, `${label}: the same left and right`);
    if (k > 0) assert.ok(Math.abs(x - xs[k - 1] - share) < 1e-9, `${label}: evenly spread`);
  });
  assert.equal(revivableSkulls(state, team), SKELLY_START_SKULLS, `${label}: ready to raise`);
  assert.equal(state.fightersHud[slot].skullCount, SKELLY_START_SKULLS, `${label}: on the HUD`);
}

function verifyStart(): string {
  assert.ok(SKELLY_START_SKULLS > 0 && SKELLY_START_SKULLS <= SKULL_MAX_PER_TEAM);
  const lineups: [MatchWarriorIds, FighterId[]][] = [
    [['skelly_belly', 'cat'], [0]],
    [['cat', 'skelly_belly'], [1]],
    [['skelly_belly', 'skelly_belly'], [0, 1]],
    [['sun', 'cat'], []],
    [['skelly_belly', 'cat', 'sun', 'boar'], [0]],
    [['sun', 'cat', 'boar', 'skelly_belly'], [3]],
    [['sun', 'skelly_belly', 'skelly_belly', 'boar'], [1, 2]],
  ];
  let matches = 0;
  for (const [lineup, owners] of lineups) {
    for (const deathmatch of [false, true]) {
      for (const mode of ['standard', 'classic'] as const) {
        const label = `${lineup.join(' / ')}${deathmatch ? ' Deathmatch' : ''} ${mode}`;
        const sim = new GameSimulation(lineup, { deathmatch });
        const check = (when: string) => {
          for (const slot of owners) assertHeadStart(sim, slot, `${label}, ${when}`);
          const active = sim.getState().skulls.filter((s) => s.active);
          assert.equal(active.length, owners.length * SKELLY_START_SKULLS, `${label}, ${when}: nobody else has any`);
          assert.equal(new Set(active.map((s) => s.id)).size, active.length, `${label}: an id each`);
          assert.ok(active.every((s) => s.id > 0 && s.id < sim.getState().nextEntityId), `${label}: ids taken from the counter`);
        };
        check('a new simulation');
        const rng = sim.getState().rngState;
        sim.reset(lineup, 'countdown', mode);
        check('a reset');
        assert.equal(sim.getState().rngState, rng, `${label}: no random number drawn`);
        assert.ok(sim.drainEvents().every((e) => e.type === 'countdown'), `${label}: nothing announced`);
        // They wait out the countdown whole, and a rematch has them again
        run(sim, 1);
        assert.equal(sim.getState().phase, 'countdown');
        check('mid-countdown');
        sim.reset(undefined, 'playing');
        run(sim, 2);
        for (const slot of owners) assert.ok(skullsOf(sim, slot).every((s) => s.lifeTimer < SKULL_LIFESPAN_SEC), `${label}: time runs in play`);
        sim.reset(undefined, 'playing');
        check('a rematch');
        matches += 1;
      }
    }
  }
  return `${SKELLY_START_SKULLS} on the line at z = +/-${Math.abs(boneWallLineZ(0))}, ${matches} set-ups (1v1, mirror, 2v2, Deathmatch)`;
}

/** They are Requiem's: gone with E off, both ways the report switches it off, there with Q or W off */
function verifySkillOff(): string {
  const counts = (sim: GameSimulation) => [0, 1].map((slot) => skullsOf(sim, slot).length);
  const both = ['skelly_belly', 'skelly_belly'] as const;
  const all = SKELLY_START_SKULLS;
  for (const slot of ['q', 'w'] as const) {
    const sim = new GameSimulation(both);
    sim.reset(both, 'countdown', 'standard');
    sim.setSkillEnabled(0, slot, false);
    assert.deepEqual(counts(sim), [all, all], `${slot} off: still there`);
    assertHeadStart(sim, 0, `${slot} off`);
  }
  const sim = new GameSimulation(both);
  sim.reset(both, 'countdown', 'standard');
  sim.setSkillEnabled(0, 'e', false);
  assert.deepEqual(counts(sim), [0, all], 'E off: none for him, his mirror keeps his');
  assert.equal(sim.getState().fightersHud[0].skullCount, 0, 'nor on the HUD');
  assert.equal(revivableSkulls(sim.getState(), 0), 0);
  run(sim, 4);
  assert.deepEqual(counts(sim), [0, all], 'nor later on');
  sim.reset(both, 'countdown', 'standard');
  assert.deepEqual(counts(sim), [all, all], 'a reset turns every skill, and them, back on');
  sim.setSkillEnabled(1, 'e', false);
  sim.setSkillEnabled(1, 'e', true);
  assertHeadStart(sim, 1, 'E off and on again before the match');
  // Once the match runs, switching E leaves the court alone
  sim.reset(both, 'playing', 'standard');
  run(sim, 1);
  sim.setSkillEnabled(0, 'e', false);
  assert.deepEqual(counts(sim), [all, all], 'mid-match: what lies there stays');
  // The report's other switch: the whole kit's ultimate off
  const def = getWarriorDefinition('skelly_belly');
  const enabled = def.ultimate.enabled;
  def.ultimate.enabled = false;
  try {
    const off = new GameSimulation(both);
    off.reset(both, 'countdown', 'standard');
    assert.deepEqual(counts(off), [0, 0], 'the kit without E');
  } finally {
    def.ultimate.enabled = enabled;
  }
  return 'E off: 0; Q or W off: as ever; per fighter';
}

/** Ordinary skulls from then on: Requiem raises them one a beat as E's hunters; unraised they time out; they fill the cap */
function verifyLife(): string {
  const start = () => {
    const sim = new GameSimulation(['skelly_belly', 'cat']);
    sim.reset(undefined, 'playing', 'classic');
    const skelly = sim.getFighterById(0);
    skelly.ultCooldown = 0;
    sim.getFighterById(1).hp = sim.getFighterById(1).maxHp = 5000;
    return { sim, skelly };
  };
  {
    const { sim, skelly } = start();
    const spots = skullsOf(sim, 0).map((s) => s.x);
    run(sim, DT, 0, E);
    assert.ok(skelly.skellyRequiem);
    const revives: { x: number; beat: number }[] = [];
    const seen = new Set<number>();
    for (let i = 1; revives.length < SKELLY_START_SKULLS; i++) {
      assert.ok(i < 60 * 10, 'every start skull is raised');
      run(sim, DT);
      for (const e of sim.drainEvents()) if (e.type === 'requiem_revive') revives.push({ x: e.x, beat: i * DT });
      for (const s of sim.getState().skeletons) {
        if (!s.active || seen.has(s.id)) continue;
        seen.add(s.id);
        assert.deepEqual([s.sourceSlot, s.revived, s.noSkull], ['e', true, false], "E's hunter, on its second life");
      }
    }
    assert.deepEqual(revives.map((r) => r.x), spots, 'the same lifespan: lowest id first');
    revives.forEach((r, k) => assert.ok(Math.abs(r.beat - (k + 1) * REQUIEM_REVIVE_INTERVAL_SEC) < 0.05, `revive ${k + 1} at ${r.beat.toFixed(2)} s`));
    assert.equal(skullsOf(sim, 0).length, 0);
  }
  {
    const { sim } = start();
    run(sim, SKULL_LIFESPAN_SEC - 0.1);
    assert.equal(skullsOf(sim, 0).length, SKELLY_START_SKULLS, 'there to the end of their lifespan');
    sim.drainEvents();
    run(sim, 0.2);
    assert.equal(skullsOf(sim, 0).length, 0, 'then to heaven');
    assert.equal(sim.drainEvents().filter((e) => e.type === 'heaven_ascension').length, SKELLY_START_SKULLS);
  }
  {
    const { sim } = start();
    const ids = skullsOf(sim, 0).map((s) => s.id);
    const drop = () => (sim as unknown as Private).spawnSkullMarker(0, 0, 4);
    for (let k = SKELLY_START_SKULLS; k < SKULL_MAX_PER_TEAM; k++) assert.ok(drop());
    assert.ok(ids.every((id) => skullsOf(sim, 0).some((s) => s.id === id)), 'up to the cap they stay');
    assert.ok(drop());
    assert.equal(skullsOf(sim, 0).length, SKULL_MAX_PER_TEAM);
    assert.ok(!skullsOf(sim, 0).some((s) => s.id === ids[0]), 'one more: the oldest makes room, a start skull');
  }
  return `raised one every ${REQUIEM_REVIVE_INTERVAL_SEC} s, heaven after ${SKULL_LIFESPAN_SEC} s, counted in the cap of ${SKULL_MAX_PER_TEAM}`;
}

/** They travel in snapshots, and the same match plays out the same, fresh or after a reset */
function verifySnapshotsAndReplays(): string {
  const play = (sim: GameSimulation, steps = Infinity): string => {
    for (let i = 0; i < steps && sim.getState().status === 'playing'; i++) {
      const state = sim.getState();
      sim.stepWithInputs(
        [computeHeuristicAiInput(state, 0, DT, 'sweaty'), computeHeuristicAiInput(state, 1, DT, 'sweaty')],
        DT,
      );
    }
    return JSON.stringify(sim.exportSnapshot());
  };
  let matches = 0;
  for (const pair of [['skelly_belly', 'demzo'], ['witch', 'skelly_belly'], ['skelly_belly', 'skelly_belly']] as const) {
    for (const mode of ['standard', 'classic'] as GameplayMode[]) {
      const label = `${pair.join(' vs ')} ${mode}`;
      const fresh = new GameSimulation(pair);
      fresh.reset(pair, 'playing', mode);
      const sent = JSON.parse(JSON.stringify(fresh.exportSnapshot()));
      const guest = new GameSimulation(['cat', 'cat']);
      guest.applySnapshot(sent);
      assert.deepEqual(
        guest.getState().skulls.filter((s) => s.active),
        fresh.getState().skulls.filter((s) => s.active),
        `${label}: in the snapshot`,
      );
      const end = play(fresh);
      const again = new GameSimulation(pair);
      again.reset(pair, 'playing', mode);
      play(again, 400);
      again.reset(pair, 'playing', mode);
      assert.equal(play(again), end, `${label}: the same match after a reset`);
      matches += 1;
    }
  }
  return `${matches} matches bit-identical`;
}

const SUITES: readonly (readonly [string, () => string])[] = [
  ["Requiem's head start: buried, revivable and evenly spread on his Bone Wall's line, in every format", verifyStart],
  ["Requiem's head start belongs to E: none with it switched off, as ever with Q or W off", verifySkillOff],
  ["Requiem's head start: ordinary skulls once the match runs (revive, lifespan, cap)", verifyLife],
  ["Requiem's head start: snapshots and same-seed replays", verifySnapshotsAndReplays],
];

/** Returns 0 if every suite passed */
export function main(): number {
  console.log("\n  REQUIEM'S HEAD START (scripts/start-skulls.test.ts)\n");
  let failed = 0;
  for (const [name, verify] of SUITES) {
    try {
      console.log(`  [PASS] ${name} (${verify()})`);
    } catch (err) {
      failed += 1;
      console.error(`  [FAIL] ${name}:`, err);
    }
  }
  console.log(failed === 0 ? `\n  ALL ${SUITES.length}/${SUITES.length} HEAD START SUITES PASSED.\n` : `\n  [FAIL] ${failed} head start suite(s) failed.\n`);
  return failed === 0 ? 0 : 1;
}
