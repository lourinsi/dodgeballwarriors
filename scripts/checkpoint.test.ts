import assert from 'node:assert/strict';
import { checkpointDecision, checkpointOptions, checkpointTrials } from './checkpoint';
import type { GameplayMode } from '../src/engine/types';

export function verifyCheckpoints(): void {
  assert.throws(() => checkpointOptions({ best: true, 'eval-games': '3' }), /even/);
  assert.throws(() => checkpointOptions({ 'dry-run': true }), /--best/);
  for (const team of [false, true]) {
    const trials = checkpointTrials('sun', team, 8, 7);
    assert.deepEqual(trials, checkpointTrials('sun', team, 8, 7));
    assert.notDeepEqual(trials, checkpointTrials('sun', team, 8, 8));
    for (const { lineup, focus } of trials) {
      assert.equal(lineup[focus], 'sun');
      assert.equal(new Set(lineup).size, team ? 4 : 2);
    }
    for (const mode of ['standard', 'classic']) {
      const matches = trials.filter(t => t.mode === mode);
      for (const slot of matches[0].lineup.keys()) {
        assert.equal(matches.filter(t => t.focus === slot).length, matches.length / matches[0].lineup.length);
      }
    }
  }
  const trials = (mode: GameplayMode, n: number, previous: number, candidate: number) =>
    Array.from({ length: n }, () => ({ mode, previous, candidate }));
  const ties = trials('classic', 16, 0.5, 0.5);
  assert.equal(checkpointDecision([...ties, ...trials('standard', 16, 1, 1)]).promote, false);
  const slight = checkpointDecision([...ties, ...trials('standard', 4, 0, 1)]);
  assert.ok(Math.abs(slight.p - 1 / 16) < 1e-10);
  assert.equal(slight.promote, false);
  const gains = trials('standard', 16, 0, 1);
  assert.equal(checkpointDecision([...ties, ...gains]).promote, true);
  assert.equal(checkpointDecision([...gains, ...trials('classic', 2, 1, 0), ...ties]).promote, false);
  assert.equal(checkpointDecision([...ties, ...gains, ...trials('standard', 1000, 1, 1)]).promote, false);
}
