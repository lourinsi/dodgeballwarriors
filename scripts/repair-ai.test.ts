import assert from 'node:assert/strict';
import { confirmsRepair, improvesFidelity } from './repair-ai';

const before = {
  teacher: { standard: 0.7, classic: 0.6 },
  student: { standard: 0.45, classic: 0.5 },
};

export function verifyRepairSelection(): void {
  assert.equal(improvesFidelity(before, {
    teacher: before.teacher,
    student: { standard: 0.5, classic: 0.5 },
  }), true);
  assert.equal(improvesFidelity(before, {
    teacher: before.teacher,
    student: { standard: 0.5, classic: 0.44 },
  }), false);
  assert.equal(improvesFidelity(before, {
    teacher: before.teacher,
    student: { standard: 0.45, classic: 0.5 },
  }), false);

  assert.equal(confirmsRepair(before.student, { standard: 0.5, classic: 0.5 }), true);
  assert.equal(confirmsRepair(before.student, { standard: 0.5, classic: 0.44 }), false);
  assert.equal(confirmsRepair(before.student, before.student), false);
}
