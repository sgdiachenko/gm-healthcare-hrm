/**
 * Which named example answers which request (SPEC-04-AC-116, plan D5). The coverage reads are matched by
 * department, week and shift; a request without an entry gets a miss, never another selection's data.
 */
import type { ScenarioKey } from './config.ts';

export type ExampleSet = 'default' | 'overLimit';
export interface MatchRequest { readonly params: Readonly<Record<string, string>>; readonly query: URLSearchParams }
export interface Matcher {
  /** The lookup key of a request, or `undefined` when a needed parameter is absent. */
  readonly key: (request: MatchRequest) => string | undefined;
  readonly entries: Readonly<Record<ExampleSet, Readonly<Record<string, ScenarioKey>>>>;
}

const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
const shift = (suffix: string) => `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
const departmentWeek = ({ params, query }: MatchRequest) => {
  const week = query.get('weekStart');
  return params['departmentId'] && week ? `${params['departmentId'].toLowerCase()} ${week}` : undefined;
};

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
  },
  getDepartmentWorkload: {
    key: departmentWeek,
    entries: {
      default: { [`${ICU} 2026-11-30`]: '200:icuWeekBeforeConfirmation', [`${ICU} 2026-12-07`]: '200:icuNextWeek' },
      overLimit: { [`${ICU} 2026-11-30`]: '200:icuWeekOverLimit' },
    },
  },
  getShiftCandidates: {
    key: ({ params }) => params['shiftId']?.toLowerCase(),
    entries: {
      default: { [shift('1')]: '200:icuNightShift', [shift('5')]: '200:icuFridayEarly', [shift('7')]: '200:weekBoundaryNight', [shift('d')]: '200:dstNight' },
      overLimit: { [shift('1')]: '200:overLimitNight', [shift('3')]: '200:overLimitWednesdayLate', [shift('5')]: '200:overLimitFridayEarly' },
    },
  },
};
