/**
 * Which named example answers which request (SPEC-04-AC-116, plan D5). The coverage reads are matched by
 * department, week and shift; a request without an entry gets a miss, never another selection's data.
 */
import type { ScenarioKey } from './config.ts';

export type ExampleSet = 'default' | 'overLimit';
/**
 * What the mock last answered to `confirmAssignment` or `removeAssignment` (CC-1, CC-R5, SPEC-05-AC-70): a committed write (201, or a 200 replay) or the
 * business conflict of a 409. The matched reads of the default set then serve the state that follows it.
 */
export type WriteOutcome = 'none' | 'confirmed' | 'removed' | 'shiftFull' | 'shiftChanged' | 'candidateIneligible';
export interface MatchRequest { readonly params: Readonly<Record<string, string>>; readonly query: URLSearchParams }
export interface Matcher {
  /** The lookup key of a request, or `undefined` when a needed parameter is absent. */
  readonly key: (request: MatchRequest) => string | undefined;
  readonly entries: Readonly<Record<ExampleSet, Readonly<Record<string, ScenarioKey>>>>;
  /** The default set after a write outcome other than `none`; a lookup without an entry here falls back to `entries`. */
  readonly afterWrite?: Readonly<Partial<Record<Exclude<WriteOutcome, 'none'>, Readonly<Record<string, ScenarioKey>>>>>;
}

const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const shift = (suffix: string) => `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
const departmentWeek = ({ params, query }: MatchRequest) => {
  const week = query.get('weekStart');
  return params['departmentId'] && week ? `${params['departmentId'].toLowerCase()} ${week}` : undefined;
};

const WEEK_KEY = `${ICU} 2026-11-30`;
const NIGHT = shift('1');
export const MATCHERS: Readonly<Record<string, Matcher>> = {
  listDepartmentEmployees: {
    key: ({ params }) => params['departmentId']?.toLowerCase(),
    entries: { default: { [ICU]: '200:icuNurses' }, overLimit: { [ICU]: '200:icuNurses' } },
  },
  listDepartmentShifts: {
    key: departmentWeek,
    entries: {
      default: { [`${ICU} 2026-11-30`]: '200:icuWeekBeforeConfirmation', [`${ICU} 2026-12-07`]: '200:icuNextWeek' },
      overLimit: { [`${ICU} 2026-11-30`]: '200:icuWeekBeforeConfirmation' },
    },
    afterWrite: {
      confirmed: { [WEEK_KEY]: '200:icuWeek' }, removed: { [WEEK_KEY]: '200:icuWeekAfterRemoval' }, shiftFull: { [WEEK_KEY]: '200:icuWeekShiftFull' },
      shiftChanged: { [WEEK_KEY]: '200:icuWeekShiftChanged' }, candidateIneligible: { [WEEK_KEY]: '200:icuWeekCandidateIneligible' },
    },
  },
  getDepartmentWorkload: {
    key: departmentWeek,
    entries: {
      default: { [`${ICU} 2026-11-30`]: '200:icuWeekBeforeConfirmation', [`${ICU} 2026-12-07`]: '200:icuNextWeek' },
      overLimit: { [`${ICU} 2026-11-30`]: '200:icuWeekOverLimit' },
    },
    afterWrite: {
      confirmed: { [WEEK_KEY]: '200:icuWeek' }, removed: { [WEEK_KEY]: '200:icuWeekAfterRemoval' }, shiftFull: { [WEEK_KEY]: '200:icuWeekShiftFull' },
      shiftChanged: { [WEEK_KEY]: '200:icuWeekShiftChanged' }, candidateIneligible: { [WEEK_KEY]: '200:icuWeekCandidateIneligible' },
    },
  },
  getShiftCandidates: {
    key: ({ params }) => params['shiftId']?.toLowerCase(),
    entries: {
      default: { [shift('1')]: '200:icuNightShift', [shift('5')]: '200:icuFridayEarly', [shift('7')]: '200:weekBoundaryNight', [shift('d')]: '200:dstNight' },
      overLimit: { [shift('1')]: '200:overLimitNight', [shift('3')]: '200:overLimitWednesdayLate', [shift('5')]: '200:overLimitFridayEarly' },
    },
    afterWrite: {
      confirmed: { [NIGHT]: '200:icuNightAfterConfirmation' }, removed: { [NIGHT]: '200:icuNightAfterRemoval' }, shiftFull: { [NIGHT]: '200:icuNightShiftFull' },
      shiftChanged: { [NIGHT]: '200:icuNightShiftChanged' }, candidateIneligible: { [NIGHT]: '200:icuNightCandidateIneligible' },
    },
  },
};
