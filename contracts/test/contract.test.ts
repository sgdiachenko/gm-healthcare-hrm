import { describe, expect, it } from 'vitest';
import {
  checkAllSchemas, checkEnums, checkExampleOrders, checkExampleSchemas, checkExamples, checkFixture, checkHeaders, checkLocation,
  checkMatrix, checkOperationSet, checkProblemHeaderRules, checkProblemResponses, checkProposalStale, checkProposalStaleInline,
  checkResultInvariants, checkSchemas, checkSharedErrorComponents, checkStatusKeys, checkValidationDetails, checkWeekStates, clone, loadSpec, type Spec,
} from './support/checks.ts';
import { ENUMS, MATRIX, OPERATIONS } from './support/expected.ts';

const spec = loadSpec();
const OWN_OPTIMIZATION_IDS = ['d785b6d9-f335-4c96-a7a7-197f41ddc22d'];
const path = (s: Spec, p: string, m = 'get') => s['paths'][p][m];
const example = (s: Spec, n: string) => s['components']['examples'][n].value;

/** Each check must pass on the contract and fail on a deliberately broken copy (negative control). */
const cases: Array<{ name: string; check: (s: Spec) => string[]; breakIt: (s: Spec) => void }> = [
  { name: 'OPT-AC-07: every media, header and parameter example validates against its schema', check: checkExamples,
    breakIt: (s) => { s['components']['headers']['RetryAfter'].example = 'zero'; } },
  { name: 'F8: examples always come with a schema', check: checkExampleSchemas,
    breakIt: (s) => { delete path(s, '/departments').responses['200'].content['application/json'].schema; } },
  { name: 'problem responses: problem+json, listed codes, one example per code, static detail', check: checkProblemResponses,
    breakIt: (s) => { s['components']['responses']['NotFound']['x-hrm-problem-codes'].push('SHIFT_FULL'); } },
  { name: 'SPEC-01-AC-361/363, AC-022: Cache-Control and the mock label declared everywhere, no ETag or Last-Modified', check: checkHeaders,
    breakIt: (s) => { path(s, '/departments').responses['200'].headers.ETag = { schema: { type: 'string' } }; } },
  { name: 'SPEC-01-AC-88: exactly the 15 designed operations, GET and POST only', check: (s) => checkOperationSet(s, OPERATIONS),
    breakIt: (s) => { s['paths']['/departments/{departmentId}/employees'].put = { operationId: 'updateEmployee', responses: {} }; } },
  { name: 'plan D1: status and code matrix per operation', check: (s) => checkMatrix(s, MATRIX),
    breakIt: (s) => { delete path(s, '/shifts/{shiftId}/assignments', 'post').responses['503']; } },
  { name: 'F2: response keys are concrete statuses', check: checkStatusKeys,
    breakIt: (s) => { path(s, '/departments').responses.default = { $ref: '#/components/responses/InternalError' }; } },
  { name: 'SPEC-01-AC-211, D10: closed component schemas, no null, no internal planning fields', check: checkSchemas,
    breakIt: (s) => { s['components']['schemas']['OptimizationResult'].properties.contextFingerprint = { type: ['string', 'null'] }; } },
  { name: 'F3: the same schema rules for inline path, parameter and header schemas', check: checkAllSchemas,
    breakIt: (s) => { path(s, '/departments').responses['200'].content['application/json'].schema = { type: 'object', properties: { affectedWindowStart: { type: 'string' } } }; } },
  { name: 'SPEC-01-AC-213/AC-410: PROPOSAL_STALE has no category and no foreign ID or instant', check: (s) => checkProposalStale(s, OWN_OPTIMIZATION_IDS),
    breakIt: (s) => { example(s, 'ProblemProposalStale').detail = 'Shift 5e000000-0000-4000-8000-000000000001 changed at 2026-11-29T10:00:00Z.'; } },
  { name: 'F4: the AC-410 rule also covers inline response examples', check: (s) => checkProposalStaleInline(s, OWN_OPTIMIZATION_IDS),
    breakIt: (s) => { path(s, '/schedule-optimizations/{optimizationId}/apply', 'post').responses['409'].content['application/problem+json'].examples.inlineStale = { value: { ...example(s, 'ProblemProposalStale'), instance: '/api/v1/shifts/5e000000-0000-4000-8000-000000000001' } }; } },
  { name: 'AC-248/AC-249: a 400 detail names the field, never the value', check: checkValidationDetails,
    breakIt: (s) => { example(s, 'ValidationFailedWeekStart').detail = "The query parameter 'weekStart' is invalid: 2026-12-01."; } },
  { name: 'D1: Location only on success (201, 202 and replays), never on errors', check: checkLocation,
    breakIt: (s) => { path(s, '/shifts/{shiftId}/assignments', 'post').responses['409'].headers.Location = { schema: { type: 'string' } }; } },
  { name: 'F17: 401 (except login), 403 and 404 use the shared components (concealment)', check: checkSharedErrorComponents,
    breakIt: (s) => { path(s, '/departments/{departmentId}/employees').responses['404'] = clone(s['components']['responses']['NotFound']); } },
  { name: 'F58: per-code header rules name listed codes and declared headers', check: checkProblemHeaderRules,
    breakIt: (s) => { delete path(s, '/departments/{departmentId}/schedule-optimizations', 'post').responses['503']['x-hrm-problem-headers']; } },
  { name: 'plan D1: pinned enums', check: (s) => checkEnums(s, ENUMS),
    breakIt: (s) => { s['components']['schemas']['ShiftType'].enum.push('DAY'); } },
  { name: 'F25/F26: examples follow the documented orders, and name order differs from ID order somewhere', check: checkExampleOrders,
    breakIt: (s) => { example(s, 'EmployeesIcu').reverse(); } },
  { name: 'F43: ICU night candidates follow the approved fixture; confirm names an eligible candidate', check: checkFixture,
    breakIt: (s) => { const eva = example(s, 'CandidatesIcuNight').candidates.find((c: any) => c.employee.displayName === 'Eva Fischer'); eva.eligible = true; eva.reasonCodes = []; } },
  { name: 'F44/F45/F49/F56: coverage arithmetic, result invariants, timeouts and versions', check: checkResultInvariants,
    breakIt: (s) => { example(s, 'OptimizationResultInfeasible').changes = []; } },
  { name: 'round 2: a shared error response refers to the component for its status', check: checkSharedErrorComponents,
    breakIt: (s) => { path(s, '/departments/{departmentId}/employees').responses['404'] = { $ref: '#/components/responses/InternalError' }; } },
  { name: 'round 2: an object schema without `type` is still checked (closed, AC-211)', check: checkAllSchemas,
    breakIt: (s) => { s['components']['schemas']['Foo'] = { properties: { contextFingerprint: { type: 'string' } } }; } },
  { name: 'round 2: the matrix covers every operation and nothing else', check: (s) => checkMatrix(s, MATRIX),
    breakIt: (s) => { s['paths']['/extra'] = { get: { operationId: 'extraRead', responses: {} } }; } },
  { name: 'round 2: headers and parameters use `example`, not `examples`', check: checkExampleSchemas,
    breakIt: (s) => { s['components']['headers']['RetryAfter'].examples = { a: { value: 'zero' } }; } },
  { name: 'round 2: every 200 example of the list operations follows DM-27 (AC-452)', check: checkExampleOrders,
    breakIt: (s) => { path(s, '/departments/{departmentId}/employees').responses['200'].content['application/json'].examples.unsorted = { value: [...example(s, 'EmployeesIcu')].reverse() }; } },
  { name: 'CR-003: each workload example counts the whole shifts that start in its week, per employee', check: checkWeekStates,
    breakIt: (s) => { example(s, 'WorkloadIcuWeek').employees[1].plannedMinutes += 480; } },
  { name: 'CR-003: minutes clipped at the week end are rejected (Sunday night counted as 120)', check: checkWeekStates,
    breakIt: (s) => {
      const night = example(s, 'ShiftsIcuWeekBeforeConfirmation').find((x: any) => x.id.endsWith('007'));
      example(s, 'WorkloadIcuWeekBeforeConfirmation').employees.find((e: any) => e.employeeId === night.assignedEmployees[0].id).plannedMinutes -= 360;
    } },
  { name: 'CR-003: the Sunday night shift does not count in the following week', check: checkWeekStates,
    breakIt: (s) => { example(s, 'WorkloadIcuNextWeek').employees[0].plannedMinutes = 360; } },
  { name: 'CR-003: a shift of the previous week is not listed in the next one', check: checkWeekStates,
    breakIt: (s) => { example(s, 'ShiftsIcuNextWeek').push(clone(example(s, 'ShiftsIcuWeekBeforeConfirmation').at(-1))); } },
  { name: 'CC-1: assigned employees match the assigned headcount', check: checkWeekStates,
    breakIt: (s) => { example(s, 'ShiftsIcuWeek')[0].assignedEmployees.pop(); } },
  { name: 'CC-1: assigned employees follow the name order', check: checkExampleOrders,
    breakIt: (s) => { example(s, 'ShiftsIcuWeek')[0].assignedEmployees.reverse(); } },
  { name: 'SPEC-01-AC-487: workload changes add whole minutes in the job week', check: checkResultInvariants,
    breakIt: (s) => { example(s, 'OptimizationResultFeasible').workloadChanges[1].afterPlannedMinutes = 1080; } },
  { name: 'CC-2: a candidate example carries the workload and limit of its state', check: checkFixture,
    breakIt: (s) => { example(s, 'CandidatesOverLimitNight').candidates[0].workloadByWeek[0].weeklyPlannedLimitMinutes = 2400; } },
  { name: 'SPEC-04-AC-312: shifts other than the fixture night require 24–36 staff', check: checkFixture,
    breakIt: (s) => { example(s, 'ShiftsIcuWeekBeforeConfirmation')[0].requiredHeadcount = 1; } },
  { name: 'round 3: AC-477 — staff already on the target shift are OVERLAP with projected = current', check: checkFixture,
    breakIt: (s) => { example(s, 'CandidatesIcuNight').candidates.find((c: any) => c.employee.displayName === 'David Wagner').workloadByWeek[0].projectedPlannedMinutes = 1440; } },
  { name: 'round 3: null via `const` or `enum` is rejected too', check: checkAllSchemas,
    breakIt: (s) => { s['components']['schemas']['ShiftType'] = { type: 'string', enum: [null, 'EARLY'] }; } },
  { name: 'round 3: replay 200s of confirm and start keep Location', check: checkLocation,
    breakIt: (s) => { delete path(s, '/shifts/{shiftId}/assignments', 'post').responses['200'].headers.Location; } },
  { name: 'round 3: parameters declared on the path item are validated too', check: checkExamples,
    breakIt: (s) => { s['paths']['/departments/{departmentId}/shifts'].parameters = [{ name: 'weekStart', in: 'query', schema: { type: 'string', format: 'date' }, example: '2026-13-40' }]; } },
  { name: 'plan D4: info.version is 1.x after the owner approved 1.0.0 (2026-11-30)', check: (s) => (/^1\.\d+\.\d+$/.test(s['info'].version) ? [] : [`info.version ${s['info'].version}`]),
    breakIt: (s) => { s['info'].version = '2.0.0'; } },
];

describe('contract structure', () => {
  for (const c of cases) {
    it(c.name, () => expect(c.check(spec)).toEqual([]));
    it(`${c.name} (negative control)`, () => {
      const broken = clone(spec);
      c.breakIt(broken);
      expect(c.check(broken).length).toBeGreaterThan(0);
    });
  }
});
