/* The deterministic IDs of the seeded assignments of ICU week 2026-11-30. V004 inserted the two of the fixture night shift;
 * V005 numbers the others from 0x101 in shift and roster order. The generated V005 and the examples (`assignmentId` of every
 * assigned entry, CC-R6) both read this one function, so they cannot drift apart. */
import { FIXTURE_NIGHT, WEEK_SHIFTS } from './dataset.ts';

const V004_NIGHT: Readonly<Record<string, string>> = {
  'David Wagner': 'e6000000-0000-4000-8000-000000000001',
  'Greta Neumann': 'e6000000-0000-4000-8000-000000000002',
};

const ids = new Map<string, string>();
const key = (shiftId: string, displayName: string) => `${shiftId} ${displayName}`;
let sequence = 0x100;
for (const shift of WEEK_SHIFTS) {
  for (const name of shift.assigned) {
    if (shift.id === FIXTURE_NIGHT) {
      const id = V004_NIGHT[name];
      if (!id) throw new Error(`The fixture night shift holds ${name}, which V004 did not assign`);
      ids.set(key(shift.id, name), id);
    } else {
      ids.set(key(shift.id, name), `e6000000-0000-4000-8000-${(++sequence).toString(16).padStart(12, '0')}`);
    }
  }
}

/** The ID of the seeded assignment of `displayName` on `shiftId`, or `undefined` when the seed holds none. */
export const seedAssignmentId = (shiftId: string, displayName: string): string | undefined => ids.get(key(shiftId, displayName));
