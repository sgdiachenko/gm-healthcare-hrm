// Shared support of the coverage browser suites: a fake read API served by request interception, a generated large
// department, named assertions and the check that every browser-mock criterion has one.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const root = new URL('../../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const example = (name) => JSON.parse(read(`contracts/examples/icu/${name}.json`)).value;

export const WEEK = '2026-11-30';
export const NEXT_WEEK = '2026-12-07';
export const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
export const CARDIOLOGY = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
export const shiftId = (suffix) => `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
export const NIGHT = shiftId('1');
export const FRIDAY_EARLY = shiftId('5');
export const WEDNESDAY_LATE = shiftId('3');

export const data = {
  departments: [{ id: CARDIOLOGY, name: 'Cardiology' }, { id: ICU, name: 'Intensive Care Unit' }],
  shifts: example('ShiftsIcuWeekBeforeConfirmation'),
  nextShifts: example('ShiftsIcuNextWeek'),
  workload: example('WorkloadIcuWeekBeforeConfirmation'),
  nextWorkload: example('WorkloadIcuNextWeek'),
  overWorkload: example('WorkloadIcuWeekOverLimit'),
  employees: example('EmployeesIcu'),
  night: example('CandidatesIcuNight'),
  fridayEarly: example('CandidatesIcuFridayEarly'),
  overNight: example('CandidatesOverLimitNight'),
  overWednesday: example('CandidatesOverLimitWednesdayLate'),
  overFriday: example('CandidatesOverLimitFridayEarly'),
};

/** Candidates of any example shift: the example where there is one, else the night list at the shift's version. */
function candidatesFor(set, id) {
  const exact = set.candidates?.[id];
  if (exact) return exact;
  const shift = set.shifts.find((entry) => entry.id === id);
  if (!shift) return undefined;
  const assigned = new Set(shift.assignedEmployees.map((entry) => entry.id));
  return { ...data.night, shiftId: id, shiftVersion: shift.version, candidates: data.night.candidates.map((candidate) => ({ ...candidate, eligible: candidate.eligible && !assigned.has(candidate.employee.id), reasonCodes: candidate.eligible && assigned.has(candidate.employee.id) ? ['OVERLAP'] : candidate.reasonCodes })) };
}

export const exampleSet = () => ({ shifts: data.shifts, workload: data.workload, employees: data.employees, candidates: { [NIGHT]: data.night, [FRIDAY_EARLY]: data.fridayEarly } });
export const overLimitSet = () => ({ shifts: data.shifts, workload: data.overWorkload, employees: data.employees, candidates: { [NIGHT]: data.overNight, [WEDNESDAY_LATE]: data.overWednesday, [FRIDAY_EARLY]: data.overFriday } });

/** SPEC-04-AC-316: 200 employees, 21 week shifts of up to 40 places, generated here and nowhere else. */
export function largeSet() {
  const id = (n) => `a2000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const employees = Array.from({ length: 200 }, (_, n) => ({ id: id(n), displayName: `Person ${String(n).padStart(3, '0')} Mustermann`, departmentId: ICU, role: 'NURSE', qualifications: [{ code: 'ICU', validFrom: '2024-01-01T00:00:00Z' }], active: true }));
  const day = (offset, hour) => new Date(Date.UTC(2026, 10, 30 + offset, hour)).toISOString().replace('.000', '');
  const shifts = Array.from({ length: 21 }, (_, n) => {
    const offset = Math.floor(n / 3), type = ['EARLY', 'LATE', 'NIGHT'][n % 3], start = [5, 13, 21][n % 3];
    const people = employees.slice((n * 9) % 160, ((n * 9) % 160) + (n === 0 ? 39 : 40));
    return { id: shiftId(String(100 + n)), departmentId: ICU, startsAt: day(offset, start), endsAt: day(offset, start + 8), shiftType: type, requiredRole: 'NURSE', requiredQualification: 'ICU', requiredHeadcount: 40, assignedHeadcount: people.length, staffingGap: 40 - people.length, version: '1', assignedEmployees: people.map(({ id: person, displayName }, k) => ({ id: person, assignmentId: `e7000000-0000-4000-8000-${String(n * 100 + k).padStart(12, '0')}`, displayName })) };
  });
  const workload = { weekStart: WEEK, zone: data.workload.zone, employees: employees.map((employee, n) => ({ employeeId: employee.id, plannedMinutes: n % 5 === 0 ? 0 : 480 * (1 + (n % 5)), weeklyPlannedLimitMinutes: 2400 })) };
  const first = shifts[0];
  const assigned = new Set(first.assignedEmployees.map((entry) => entry.id));
  const candidates = { [first.id]: { shiftId: first.id, shiftVersion: '1', minimumRestMinutes: 660, candidates: employees.map((employee) => ({ employee, eligible: !assigned.has(employee.id), reasonCodes: assigned.has(employee.id) ? ['OVERLAP'] : [], workloadByWeek: [{ weekStart: WEEK, currentPlannedMinutes: 960, projectedPlannedMinutes: 1440, weeklyPlannedLimitMinutes: 2400 }] })) } };
  return { shifts, workload, employees, candidates, first: first.id };
}

export const MANAGER = ['STAFFING_MANAGER'];
export const READER = ['DEPARTMENT_MANAGER'];

export const launch = () => chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}) });

export const coverageUrl = (base, { department = ICU, week = WEEK, shift } = {}) =>
  new URL(`coverage?department=${department}&week=${week}${shift ? `&shift=${shift}` : ''}`, base).href;

/**
 * A page on the live build whose API is answered here (evidence mode: browser-mock, intercepted).
 * `control.answer[operation]` replaces an answer: `'hang'`, a status number, `'abort'` or a function of the default body.
 */
export async function open(browser, base, { width = 1280, height = 800, set = exampleSet(), roles = MANAGER, departments = data.departments, answer = {}, target, context: contextOptions = {}, displayName = 'Noah Hahn (demo)', now = '2026-12-01T09:00:00Z' } = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width, height }, ...contextOptions });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.clock.setFixedTime(new Date(now));
  const control = { answer: { ...answer }, requests: [], commands: [], removals: [], set, errors: [] };
  page.on('pageerror', (error) => control.errors.push(error.message));
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/v1', '');
    const week = url.searchParams.get('weekStart');
    let operation, body, found;
    if (path === '/auth/session') { operation = 'session'; body = { userId: 'd5000000-0000-4000-8000-000000000001', displayName, roles }; }
    else if (path === '/auth/csrf') return route.fulfill({ status: 204 });
    else if ((found = path.match(/^\/shifts\/([^/]+)\/assignments\/([^/]+)\/removal$/))) return removal(route, control, found[1], found[2]);
    else if ((found = path.match(/^\/shifts\/([^/]+)\/assignments(?:\/([^/]+))?$/))) return assignment(route, control, found[1], found[2]);
    else if (path === '/departments') { operation = 'departments'; body = departments; }
    else if ((found = path.match(/^\/departments\/([^/]+)\/(shifts|workload|employees)$/))) {
      const [, department, kind] = found;
      operation = kind;
      const icu = department === ICU;
      if (kind === 'shifts') body = icu && week === WEEK ? control.set.shifts : icu && week === NEXT_WEEK ? data.nextShifts : [];
      if (kind === 'workload') body = icu && week === WEEK ? control.set.workload : { ...(icu ? data.nextWorkload : { zone: data.workload.zone, employees: [] }), weekStart: week };
      if (kind === 'employees') body = icu ? control.set.employees : [];
    } else if ((found = path.match(/^\/shifts\/([^/]+)\/candidates$/))) { operation = 'candidates'; body = candidatesFor(control.set, found[1]); }
    control.requests.push(operation ?? path);
    const replaced = control.answer[operation];
    if (replaced && typeof replaced === 'object' && replaced.delay) await new Promise((resolve) => setTimeout(resolve, replaced.delay));
    if (replaced === 'hang') return undefined;
    if (replaced === 'abort') return route.abort();
    if (typeof replaced === 'number') return route.fulfill({ status: replaced, contentType: 'application/problem+json', json: { type: 'about:blank', title: 'internal detail that must not be shown', status: replaced, code: replaced === 404 ? 'NOT_FOUND' : 'SERVICE_TEMPORARILY_UNAVAILABLE', traceId: 'feedbeef0123456789abcdef01234567' } });
    if (typeof replaced === 'function') body = replaced(body, url);
    if (body === undefined) return route.fulfill({ status: 404, json: { status: 404, code: 'NOT_FOUND' } });
    return route.fulfill({ status: 200, json: body });
  });
  if (target !== null) await page.goto(coverageUrl(base, target));
  return { page, context, control, close: () => context.close() };
}

/**
 * `confirmAssignment` (no `id`) and `getAssignment`. `control.answer.confirm` and `.assignment`: nothing (201, or 404 for
 * the read), `'hang'`, `'abort'`, `{ status, code, reasonCodes, receipt }`, or a function returning one of these.
 * `then` is the example set the reads serve afterwards.
 */
async function assignment(route, control, shift, id) {
  const operation = id ? 'assignment' : 'confirm';
  const command = id ? { assignmentId: id } : route.request().postDataJSON();
  control.requests.push(operation);
  if (!id) control.commands.push(command);
  let answer = control.answer[operation] ?? (id ? { status: 404, code: 'RESOURCE_NOT_FOUND' } : { status: 201 });
  if (typeof answer === 'function') answer = answer(command);
  if (answer.delay) await new Promise((resolve) => setTimeout(resolve, answer.delay));
  if (answer === 'hang') return undefined;
  if (answer === 'abort') return route.abort();
  if (answer.then) control.set = answer.then;
  if (id && !control.answer.assignment && control.removed?.assignmentId === id) return route.fulfill({ status: 200, json: { ...control.removed, confirmedAt: '2026-11-29T09:00:00Z' } });
  const { status, code, reasonCodes } = answer;
  if (status < 300) return route.fulfill({ status, json: { assignmentId: command.assignmentId, shiftId: shift, employeeId: command.employeeId ?? control.commands.at(-1)?.employeeId, confirmedAt: '2026-11-29T10:00:00Z' } });
  return route.fulfill({ status, contentType: 'application/problem+json', json: { type: 'about:blank', title: 'internal detail that must not be shown', status, code, ...(reasonCodes ? { reasonCodes } : {}), traceId: TRACE } });
}

/**
 * `removeAssignment`: `control.answer.remove` as for `confirm`, with `{ status, code, then, lost }` (`lost`: committed, the answer never arrives); the default is 201
 * with the receipt of the entry that is on the shift. `control.removals` keeps the commands (`{ shiftId, assignmentId, body }`).
 * After a removal, `getAssignment` answers 200 with `removedAt` unless `control.answer.assignment` says otherwise.
 */
async function removal(route, control, shift, id) {
  const body = route.request().postDataJSON();
  control.requests.push('remove');
  control.removals.push({ shiftId: shift, assignmentId: id, body });
  const entry = control.set.shifts.flatMap((s) => s.assignedEmployees).find((e) => e.assignmentId === id);
  let answer = control.answer.remove ?? { status: 201 };
  if (typeof answer === 'function') answer = answer({ shiftId: shift, assignmentId: id, body });
  if (answer.delay) await new Promise((resolve) => setTimeout(resolve, answer.delay));
  if (answer === 'hang') return undefined;
  if (answer === 'abort') return route.abort();
  if (answer.then) control.set = answer.then;
  if (answer.lost) { control.removed = { assignmentId: id, shiftId: shift, employeeId: entry?.id ?? '', removedAt: '2026-11-29T10:00:00Z' }; return route.abort(); }
  if (answer.status < 300) control.removed = { assignmentId: id, shiftId: shift, employeeId: entry?.id ?? '', removedAt: '2026-11-29T10:00:00Z' };
  if (answer.status < 300) return route.fulfill({ status: answer.status, json: control.removed });
  return route.fulfill({ status: answer.status, contentType: 'application/problem+json', json: { type: 'about:blank', title: 'internal detail that must not be shown', status: answer.status, code: answer.code, traceId: TRACE } });
}

export const TRACE = 'feedbeef0123456789abcdef01234567';

/** Waits for the full version's calendar (or the Day view) and the summary figures. */
export async function loaded(page) {
  await page.locator('app-shift-element, app-phone-overview .card').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

const results = [];
/** One named assertion for the listed criteria; a failure is recorded and the suite continues. */
export async function check(ids, title, body) {
  const only = process.env.HRM_ONLY;
  if (only && !new RegExp(only).test(ids.join(' '))) return;
  try {
    await body();
    results.push({ ids, title, ok: true });
  } catch (error) {
    const where = String(error.stack ?? '').match(/(acceptance|volume|shell|mock|live|confirm|confirm-live)\.mjs:\d+:\d+/g)?.slice(0, 2).join(' < ') ?? '';
    results.push({ ids, title, ok: false, error: `${where}\n    ${String(error.message ?? error).split('\n').slice(0, 12).join('\n    ')}` });
  }
}

/** The criteria of a spec that name browser-mock as their verification. */
export function browserMockIds(file, spec) {
  return [...read(file).matchAll(new RegExp(`^- (${spec}-AC-(\\d+)) \\[[^\\]]*verify: browser-mock`, 'gm'))].map((match) => `AC-${match[2]}`);
}

export function report(required = []) {
  const failed = results.filter((result) => !result.ok);
  for (const result of failed) console.error(`FAIL ${result.ids.join(', ')} — ${result.title}\n    ${result.error}`);
  const covered = new Set(results.flatMap((result) => result.ids));
  const missing = process.env.HRM_ONLY ? [] : required.filter((id) => !covered.has(id));
  if (missing.length) console.error(`Criteria without a named assertion: ${missing.join(', ')}`);
  console.log(`${results.length - failed.length}/${results.length} named assertions passed; ${covered.size} criteria named.`);
  if (failed.length || missing.length) process.exitCode = 1;
}
