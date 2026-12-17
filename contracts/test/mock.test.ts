import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { setupServer } from 'msw/node';
import * as Z from '../generated/zod/hrm-api.zod.ts';
import { createHandlers, listScenarios, resetMockSequences, resetMockState, type Scenario } from '../mock/handlers.ts';
import { MOCK_DATA_SOURCE, MOCK_MISS, MOCK_MISS_HEADER, NETWORK_ERROR, NEVER_ANSWERS, type MockConfig } from '../mock/config.ts';
import { MATCHERS } from '../mock/matches.ts';
import { compile, deref, loadSpec, makeAjv, responses, type Spec } from './support/checks.ts';

/* Contract mode, mock only: the mock answers exactly what the contract documents. Says nothing about the live API. */

const spec = loadSpec();
const ajv = makeAjv(spec);
const scenarios = listScenarios();
const server = setupServer();
const ORIGIN = 'http://mock.local';
const SAMPLE_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

/* A real loopback server answers 200 to anything that slips past MSW, so "rejected" proves MSW stopped the request. */
let loopback: Server;
let LOOPBACK = '';
beforeAll(async () => {
  loopback = createServer((_req, res) => { res.writeHead(200); res.end('reached the network'); });
  await new Promise<void>((resolve) => loopback.listen(0, '127.0.0.1', resolve));
  LOOPBACK = `http://127.0.0.1:${(loopback.address() as AddressInfo).port}`;
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => { server.resetHandlers(); resetMockSequences(); });
afterAll(async () => { server.close(); await new Promise((resolve) => loopback.close(resolve)); });

const concrete = (path: string) => path.replace(/\{[^}]+\}/g, SAMPLE_ID);
const call = (s: Pick<Scenario, 'path' | 'method'>, origin = ORIGIN) =>
  fetch(`${origin}/api/v1${concrete(s.path)}`, { method: s.method.toUpperCase(), body: s.method === 'post' ? '{}' : null });
const schemaFor = (s: Scenario) => {
  const r = deref(spec, spec['paths'][s.path][s.method].responses[String(s.status)], 'responses');
  return r.content?.[s.mediaType ?? '']?.schema;
};
const pascal = (id: string) => id[0]!.toUpperCase() + id.slice(1);
const zodFor = (s: Scenario) => (Z as Record<string, any>)[`${pascal(s.operationId)}${s.status}Response`];

/** Documented (operation, status, code) triples without a mock scenario. */
function uncovered(s: Spec, list: readonly Scenario[]): string[] {
  return responses(s).flatMap((x) => (x.r['x-hrm-problem-codes'] ?? [])
    .filter((code: string) => !list.some((sc) => sc.operationId === x.o.op.operationId && String(sc.status) === x.status && (sc.body as { code?: string })?.code === code))
    .map((code: string) => `${x.o.op.operationId} ${x.status} ${code}`));
}

describe('mock scenarios cover the contract', () => {
  it('every documented response example (and every empty response) is a scenario', () => {
    const documented = responses(spec).flatMap((x) => {
      const ex = Object.values<any>(x.r.content ?? {}).flatMap((m) => Object.keys(m.examples ?? {}));
      return (ex.length ? ex : ['empty']).map((n) => `${x.o.op.operationId} ${x.status}:${n}`);
    }).sort();
    expect(scenarios.map((s) => `${s.operationId} ${s.key}`).sort()).toEqual(documented);
  });

  it('every listed problem code of every operation has a scenario', () => expect(uncovered(spec, scenarios)).toEqual([]));

  it('every listed problem code of every operation has a scenario (negative control: one scenario removed)', () => {
    const fewer = scenarios.filter((s) => !(s.operationId === 'confirmAssignment' && s.key === '409:shiftFull'));
    expect(uncovered(spec, fewer)).toEqual(['confirmAssignment 409 SHIFT_FULL']);
  });

  it('refuses a configuration that is not explicitly the mock (AC-022)', () => {
    expect(() => createHandlers({ dataSource: 'live' } as unknown as MockConfig)).toThrow(/mock/);
  });

  it('F1: refuses an unknown operationId or scenario key instead of serving the default', () => {
    expect(() => createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssigment: '409:shiftVersionConflict' } })).toThrow(/Unknown operationId/);
    expect(() => createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssignment: '409:noSuchExample' } })).toThrow(/Unknown scenario/);
  });

  it('round 3: refuses an origin without an http(s) scheme instead of matching nothing', () => {
    expect(() => createHandlers({ dataSource: MOCK_DATA_SOURCE, origin: 'localhost:4200' })).toThrow(/http\(s\) URL/);
  });
});

describe('mock behaviour', () => {
  const statusOp = scenarios.find((s) => s.operationId === 'getScheduleOptimization')!;
  const confirmOp = scenarios.find((s) => s.operationId === 'confirmAssignment')!;

  it('F31: status polling reaches a terminal state by default (queued → running → completed, then repeats)', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE }));
    const seen = [];
    for (let i = 0; i < 4; i++) seen.push(((await (await call(statusOp)).json()) as { status: string }).status);
    expect(seen).toEqual(['QUEUED', 'RUNNING', 'COMPLETED', 'COMPLETED']);
  });

  it('F31: a sequence simulates a lost response and its reconciliation (AC-017 flow)', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssignment: [NETWORK_ERROR, '200:replay'] } }));
    await expect(call(confirmOp)).rejects.toThrow();
    const replay = await call(confirmOp);
    expect(replay.status).toBe(200);
  });

  it('F7: with an explicit origin (normalized), requests to another origin are not answered with mock data', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, origin: `${ORIGIN}/app/` }));
    expect((await call(statusOp)).status).toBe(200);
    await expect(call(statusOp, LOOPBACK)).rejects.toThrow();
  });

  it('F23: an unhandled request fails instead of reaching the network unlabelled', async () => {
    expect((await fetch(`${LOOPBACK}/health`, { headers: {} }).catch(() => null))).toBeNull();
    await expect(fetch(`${LOOPBACK}/api/v1/not-in-contract`)).rejects.toThrow();
  });

  it('round 2: each request path has its own sequence, and resetMockSequences restarts them', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE }));
    const status = async (id: string) => ((await (await fetch(`${ORIGIN}/api/v1/schedule-optimizations/${id}`)).json()) as { status: string }).status;
    const a = 'd785b6d9-f335-4c96-a7a7-197f41ddc22d', b = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
    expect([await status(a), await status(a), await status(b)]).toEqual(['QUEUED', 'RUNNING', 'QUEUED']);
    resetMockSequences();
    expect(await status(a)).toBe('QUEUED');
  });
});

describe('D5: coverage reads are matched by department, week and shift (SPEC-04-AC-116)', () => {
  const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', CARDIOLOGY = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
  const shiftId = (suffix: string) => `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
  const get = async (path: string, config: Partial<MockConfig> = {}) => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, ...config }));
    const response = await fetch(`${ORIGIN}/api/v1${path}`);
    return { status: response.status, miss: response.headers.get(MOCK_MISS_HEADER), label: response.headers.get('x-hrm-data-source'), body: (await response.json()) as any };
  };

  it('serves the selected week: pre-confirmation week 2026-11-30, empty week 2026-12-07', async () => {
    const week = await get(`/departments/${ICU}/shifts?weekStart=2026-11-30`);
    expect(week.body).toHaveLength(10);
    expect(week.body.find((s: any) => s.id === shiftId('1'))).toMatchObject({ assignedHeadcount: 2, staffingGap: 1, version: '3' });
    expect((await get(`/departments/${ICU}/shifts?weekStart=2026-12-07`)).body).toEqual([]);
    const workload = (await get(`/departments/${ICU}/workload?weekStart=2026-12-07`)).body;
    expect(workload.weekStart).toBe('2026-12-07');
    expect(workload.employees.every((e: any) => e.plannedMinutes === 0)).toBe(true);
  });

  it('serves the candidates of the requested shift, all of them from the same state as the shift list', async () => {
    const shifts = (await get(`/departments/${ICU}/shifts?weekStart=2026-11-30`)).body;
    for (const suffix of ['1', '5', '7']) {
      const body = (await get(`/shifts/${shiftId(suffix)}/candidates`)).body;
      expect(body.shiftId).toBe(shiftId(suffix));
      expect(body.shiftVersion).toBe(shifts.find((s: any) => s.id === shiftId(suffix)).version);
    }
  });

  it.each([
    ['another department', `/departments/${CARDIOLOGY}/shifts?weekStart=2026-11-30`],
    ['another week', `/departments/${ICU}/shifts?weekStart=2026-12-14`],
    ['workload of another week', `/departments/${ICU}/workload?weekStart=2026-11-23`],
    ['employees of another department', `/departments/${CARDIOLOGY}/employees`],
    ['a shift without a candidate example', `/shifts/${shiftId('2')}/candidates`],
    ['a missing weekStart', `/departments/${ICU}/shifts`],
  ])('answers %s with a conforming, labelled miss', async (_name, path) => {
    const result = await get(path);
    expect([result.status, result.miss, result.label, result.body.code]).toEqual([404, MOCK_MISS, 'mock', 'RESOURCE_NOT_FOUND']);
    const validate = compile(ajv, { $ref: '#/components/schemas/Problem' });
    expect(validate(result.body)).toBe(true);
  });

  it('a configured 404 scenario is not marked as a miss, and a configured scenario wins over matching', async () => {
    const notFound = await get(`/shifts/${shiftId('1')}/candidates`, { scenarios: { getShiftCandidates: '404:resourceNotFound' } });
    expect([notFound.status, notFound.miss]).toEqual([404, null]);
    const after = await get(`/departments/${ICU}/shifts?weekStart=2026-12-07`, { scenarios: { listDepartmentShifts: '200:icuWeek' } });
    expect(after.body).toHaveLength(10);
  });

  it('the over-limit set serves a lowered limit, only when the bootstrap selects it (SPEC-04-AC-299)', async () => {
    const path = `/departments/${ICU}/workload?weekStart=2026-11-30`;
    expect((await get(path)).body.employees[0].weeklyPlannedLimitMinutes).toBe(2400);
    expect((await get(path, { exampleSet: 'overLimit' })).body.employees[0].weeklyPlannedLimitMinutes).toBe(2100);
    expect((await get(`/shifts/${shiftId('7')}/candidates`, { exampleSet: 'overLimit' })).miss).toBe(MOCK_MISS);
  });

  it('every matcher entry answers with an example about the requested resource', async () => {
    for (const [operationId, matcher] of Object.entries(MATCHERS)) {
      const tables = [...Object.values(matcher.entries), ...Object.values(matcher.afterWrite ?? {})];
      for (const table of tables) {
        for (const [lookup, key] of Object.entries(table)) {
          const body = scenarios.find((s) => s.operationId === operationId && s.key === key)!.body as any;
          const [id, week] = lookup.split(' ');
          if (operationId === 'getShiftCandidates') expect(body.shiftId).toBe(id);
          if (operationId === 'listDepartmentEmployees') expect(body.every((e: any) => e.departmentId === id)).toBe(true);
          if (operationId === 'getDepartmentWorkload') expect(body.weekStart).toBe(week);
          if (operationId === 'listDepartmentShifts') expect(body.every((s: any) => s.departmentId === id && s.startsAt >= '2026-11-29T23' && (week === '2026-11-30') === (s.startsAt < '2026-12-06T23'))).toBe(true);
        }
      }
    }
  });
});

describe('F10: Problem schema couples reasonCodes to CANDIDATE_INELIGIBLE (Ajv)', () => {
  const validate = compile(ajv, { $ref: '#/components/schemas/Problem' });
  const ineligible = spec['components']['examples']['ProblemCandidateIneligible'].value;
  const notFound = spec['components']['examples']['ProblemResourceNotFound'].value;
  it('accepts the documented bodies', () => {
    expect(validate(ineligible)).toBe(true);
    expect(validate(notFound)).toBe(true);
  });
  it('rejects reasonCodes on another code and a CANDIDATE_INELIGIBLE without them (negative controls)', () => {
    expect(validate({ ...notFound, reasonCodes: ['ABSENCE'] })).toBe(false);
    const { reasonCodes: _r, ...withoutReasons } = ineligible;
    expect(validate(withoutReasons)).toBe(false);
  });
});

describe('F28: generated zod schemas accept every contract body', () => {
  const withBody = scenarios.filter((s) => s.mediaType !== undefined);
  it.each(withBody.map((s) => [`${s.operationId} ${s.key}`, s] as const))('%s', (_l, s) => {
    const schema = zodFor(s);
    expect(schema, `${pascal(s.operationId)}${s.status}Response`).toBeDefined();
    const result = schema.safeParse(s.body);
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
  });

  it('zod stays non-strict, rejects unknown enum values and non-RFC-9562 UUIDs (negative controls)', () => {
    const receipt = spec['components']['examples']['AssignmentReceiptAnna'].value;
    expect(Z.ConfirmAssignment201Response.safeParse({ ...receipt, futureMember: 1 }).success).toBe(true);
    expect(Z.ConfirmAssignment201Response.safeParse({ ...receipt, employeeId: '00000000-0000-0000-0000-000000000101' }).success).toBe(false);
    const queued = spec['components']['examples']['OptimizationStatusQueued'].value;
    expect(Z.GetScheduleOptimization200Response.safeParse({ ...queued, status: 'PAUSED' }).success).toBe(false);
  });
});

describe.each(scenarios.map((s) => [`${s.operationId} ${s.key}`, s] as const))('mock %s', (_label, s) => {
  it('answers the documented status, headers and a conforming body', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { [s.operationId]: s.key } }));
    const res = await call(s);

    expect(res.status).toBe(s.status);
    expect(res.headers.get('x-hrm-data-source')).toBe('mock');
    expect(res.headers.get('cache-control')).toMatch(/(^|,)\s*no-store\s*(,|$)/);
    expect(res.headers.has('etag')).toBe(false);
    expect(res.headers.has('last-modified')).toBe(false);
    for (const [name, value] of Object.entries(s.headers)) expect(res.headers.get(name)).toBe(value);
    if (s.status === 201 || s.status === 202 || (s.status === 200 && s.method === 'post' && s.operationId !== 'applyScheduleOptimization')) {
      expect(res.headers.get('location')).toMatch(/^\/api\/v1\//);
    }
    // Optional headers per problem code come from x-hrm-problem-headers; cookies are not simulated by the mock.
    const response = deref(spec, spec['paths'][s.path][s.method].responses[String(s.status)], 'responses');
    const code = (s.body as { code?: string } | undefined)?.code;
    const perCode: string[] = (code && response['x-hrm-problem-headers']?.[code]) ?? [];
    for (const name of Object.keys(response.headers ?? {})) {
      if (name === 'Set-Cookie' || response.headers[name].$ref === '#/components/headers/CacheControl' || name === 'X-HRM-Data-Source' || name === 'Location') continue;
      const required = deref(spec, response.headers[name], 'headers').required === true;
      expect(res.headers.has(name.toLowerCase()), `${name}`).toBe(required || perCode.includes(name));
    }
    expect(res.headers.has('set-cookie')).toBe(false);

    if (s.mediaType === undefined) {
      expect(await res.text()).toBe('');
      return;
    }
    expect(res.headers.get('content-type')).toBe(s.mediaType);
    const body = await res.json();
    const validate = compile(ajv, schemaFor(s));
    expect(validate(body), ajv.errorsText(validate.errors)).toBe(true);
  });
});

describe('CC-1: the matched reads follow the last confirmation (SPEC-05-AC-70)', () => {
  const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
  const ANNA = 'a1000000-0000-4000-8000-000000000001';
  const shiftId = (suffix: string) => `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
  const read = async (path: string) => ((await fetch(`${ORIGIN}/api/v1${path}`)).json()) as Promise<any>;
  const week = () => read(`/departments/${ICU}/shifts?weekStart=2026-11-30`);
  const workload = async () => (await read(`/departments/${ICU}/workload?weekStart=2026-11-30`)).employees.find((e: any) => e.employeeId === ANNA).plannedMinutes;
  const night = async () => (await week()).find((s: any) => s.id === shiftId('1'));
  const anna = async (shift = '1') => (await read(`/shifts/${shiftId(shift)}/candidates`)).candidates.find((c: any) => c.employee.id === ANNA);
  const post = (body: unknown = { assignmentId: '7b0e8f2c-3a51-4d0e-9c1a-2f6b8e4d5a10', employeeId: ANNA, expectedShiftVersion: '3' }) =>
    fetch(`${ORIGIN}/api/v1/shifts/${shiftId('1')}/assignments`, { method: 'POST', body: JSON.stringify(body) });
  const use = (config: Partial<MockConfig> = {}) => server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, ...config }));

  it('answers a confirmation with the identity of that command, and the read of it with the same (SPEC-05-AC-44, -60)', async () => {
    use();
    const command = { assignmentId: '1c9d4a7e-5b2f-4c8a-9e3d-6f1a2b3c4d5e', employeeId: 'a1000000-0000-4000-8000-000000000002', expectedShiftVersion: '3' };
    const identity = { assignmentId: command.assignmentId, shiftId: shiftId('1'), employeeId: command.employeeId };
    const created = await post(command);
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject(identity);
    expect(await read(`/shifts/${shiftId('1')}/assignments/${command.assignmentId}`)).toMatchObject(identity);
    // Negative control: an identity that was never confirmed gets the example as written.
    expect((await read(`/shifts/${shiftId('1')}/assignments/2d8e5b6f-4a3c-4d9b-8f2e-7a0b1c2d3e4f`)).assignmentId).toBe('7b0e8f2c-3a51-4d0e-9c1a-2f6b8e4d5a10');
    resetMockState();
    expect((await read(`/shifts/${shiftId('1')}/assignments/${command.assignmentId}`)).assignmentId).toBe('7b0e8f2c-3a51-4d0e-9c1a-2f6b8e4d5a10');
  });

  it('serves the before-state until a confirmation, then the after-state of all three reads (201)', async () => {
    use();
    expect(await night()).toMatchObject({ assignedHeadcount: 2, staffingGap: 1, version: '3' });
    expect(await workload()).toBe(1440);
    expect((await anna()).eligible).toBe(true);
    expect((await post()).status).toBe(201);
    expect(await night()).toMatchObject({ assignedHeadcount: 3, staffingGap: 0, version: '4' });
    expect((await night()).assignedEmployees.map((e: any) => e.id)).toContain(ANNA);
    expect(await workload()).toBe(1920);
    const after = await read(`/shifts/${shiftId('1')}/candidates`);
    expect(after.shiftVersion).toBe('4');
    expect(await anna()).toMatchObject({ eligible: false, reasonCodes: ['OVERLAP'] });
  });

  it('leaves other shifts, other weeks and the over-limit set as they were', async () => {
    use();
    const friday = await read(`/shifts/${shiftId('5')}/candidates`);
    await post();
    expect(await read(`/shifts/${shiftId('5')}/candidates`)).toEqual(friday);
    expect((await read(`/departments/${ICU}/shifts?weekStart=2026-12-07`))).toEqual([]);
    server.resetHandlers();
    use({ exampleSet: 'overLimit' });
    await post();
    expect((await night())).toMatchObject({ assignedHeadcount: 2, version: '3' });
  });

  it.each([
    ['409:shiftFull', { assignedHeadcount: 3, requiredHeadcount: 3, version: '4' }, { eligible: true }],
    ['409:shiftVersionConflict', { assignedHeadcount: 2, requiredHeadcount: 4, staffingGap: 2, version: '4' }, { eligible: true }],
    ['409:candidateIneligible', { assignedHeadcount: 2, requiredHeadcount: 3, version: '3' }, { eligible: false, reasonCodes: ['REST_VIOLATION'] }],
  ] as const)('%s moves the reads to its follow-up state', async (scenario, shape, candidate) => {
    use({ scenarios: { confirmAssignment: scenario } });
    expect((await post()).status).toBe(409);
    expect(await night()).toMatchObject(shape);
    expect(await anna()).toMatchObject(candidate);
    expect((await anna()).employee.id).toBe(ANNA);
    expect((await read(`/shifts/${shiftId('1')}/candidates`)).shiftVersion).toBe((await night()).version);
  });

  it('keeps the state when a request decides nothing (400, 404, 409 ASSIGNMENT_ID_REUSED, a lost or unanswered request) and ignores request bodies', async () => {
    use({ scenarios: { confirmAssignment: ['201:created', '400:validationFailedShiftId', '404:resourceNotFound', '409:assignmentIdReused', NETWORK_ERROR, NEVER_ANSWERS] } });
    expect((await post({ anything: true })).status).toBe(201);
    for (const status of [400, 404, 409]) {
      expect((await post({})).status).toBe(status);
      expect((await night()).version).toBe('4');
    }
    await expect(post()).rejects.toThrow();
    await expect(fetch(`${ORIGIN}/api/v1/shifts/${shiftId('1')}/assignments`, { method: 'POST', body: '{}', signal: AbortSignal.timeout(100) })).rejects.toThrow();
    expect((await night()).version).toBe('4');
  });

  it('resetMockState restores the before-state; resetMockSequences alone does not (negative control)', async () => {
    use();
    await post();
    resetMockSequences();
    expect((await night()).version).toBe('4');
    resetMockState();
    expect((await night()).version).toBe('3');
    expect(await workload()).toBe(1440);
  });

  it('a configured scenario for a read wins over the after-state, and two handler sets do not share a state', async () => {
    use({ scenarios: { listDepartmentShifts: '200:icuWeekBeforeConfirmation' } });
    await post();
    expect((await night()).version).toBe('3');
    server.resetHandlers();
    use();
    expect((await night()).version).toBe('3');
  });
});

describe('CC-R5: the matched reads and getAssignment follow a removal (SPEC-06)', () => {
  const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
  const DAVID = 'a1000000-0000-4000-8000-000000000004';
  const DAVID_ASSIGNMENT = 'e6000000-0000-4000-8000-000000000001';
  const GRETA_ASSIGNMENT = 'e6000000-0000-4000-8000-000000000002';
  const shiftId = (suffix: string) => `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
  const read = async (path: string) => ((await fetch(`${ORIGIN}/api/v1${path}`)).json()) as Promise<any>;
  const night = async () => (await read(`/departments/${ICU}/shifts?weekStart=2026-11-30`)).find((s: any) => s.id === shiftId('1'));
  const remove = (assignmentId = DAVID_ASSIGNMENT, body: unknown = { expectedShiftVersion: '3', reasonCategory: 'UNAVAILABLE' }) =>
    fetch(`${ORIGIN}/api/v1/shifts/${shiftId('1')}/assignments/${assignmentId}/removal`, { method: 'POST', body: JSON.stringify(body) });
  const use = (config: Partial<MockConfig> = {}) => server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, ...config }));

  it('gives every assigned entry the assignmentId of its seeded assignment (CC-R6, SPEC-06-AC-160)', async () => {
    use();
    const entries = (await night()).assignedEmployees;
    expect(entries).toEqual([
      { id: DAVID, assignmentId: DAVID_ASSIGNMENT, displayName: 'David Wagner' },
      { id: 'a1000000-0000-4000-8000-000000000007', assignmentId: GRETA_ASSIGNMENT, displayName: 'Greta Neumann' },
    ]);
  });

  it('answers a removal with the identity of the path and the fixture employee, then serves the removed state', async () => {
    use();
    const created = await remove();
    expect(created.status).toBe(201);
    expect(created.headers.get('Location')).toMatch(/^\/api\/v1\//);
    expect(await created.json()).toMatchObject({ assignmentId: DAVID_ASSIGNMENT, shiftId: shiftId('1'), employeeId: DAVID });
    expect(await night()).toMatchObject({ assignedHeadcount: 1, staffingGap: 2, version: '4' });
    expect((await night()).assignedEmployees.map((e: any) => e.id)).not.toContain(DAVID);
    const candidates = await read(`/shifts/${shiftId('1')}/candidates`);
    expect(candidates.shiftVersion).toBe('4');
    expect(candidates.candidates.some((c: any) => c.employee.id === DAVID)).toBe(true);
    const removed = await read(`/shifts/${shiftId('1')}/assignments/${DAVID_ASSIGNMENT}`);
    expect(removed).toMatchObject({ assignmentId: DAVID_ASSIGNMENT, shiftId: shiftId('1'), employeeId: DAVID });
    expect(removed.removedAt).toEqual(expect.any(String));
    // Negative controls: another assignment has no removedAt, and a reset restores the before-state.
    expect((await read(`/shifts/${shiftId('1')}/assignments/${GRETA_ASSIGNMENT}`)).removedAt).toBeUndefined();
    resetMockState();
    expect(await night()).toMatchObject({ assignedHeadcount: 2, version: '3' });
    expect((await read(`/shifts/${shiftId('1')}/assignments/${DAVID_ASSIGNMENT}`)).removedAt).toBeUndefined();
  });

  it('moves the reads to the changed-shift state on a 409 version conflict and decides nothing on SHIFT_STARTED, a lost request or an error', async () => {
    use({ scenarios: { removeAssignment: ['409:shiftStarted', '400:validationFailedShiftId', '404:resourceNotFound', NETWORK_ERROR, '409:shiftVersionConflict'] } });
    for (const status of [409, 400, 404]) {
      expect((await remove()).status).toBe(status);
      expect(await night()).toMatchObject({ assignedHeadcount: 2, version: '3' });
    }
    await expect(remove()).rejects.toThrow();
    expect(await night()).toMatchObject({ assignedHeadcount: 2, version: '3' });
    expect((await remove()).status).toBe(409);
    expect(await night()).toMatchObject({ assignedHeadcount: 2, requiredHeadcount: 4, version: '4' });
    expect((await night()).assignedEmployees.map((e: any) => e.id)).toContain(DAVID);
  });
});

describe('CC-2: a request that never gets a response (SPEC-05-AC-58)', () => {
  const confirm = scenarios.find((s) => s.operationId === 'confirmAssignment')!;
  const timed = async (config: Partial<MockConfig>) => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, ...config }));
    const started = Date.now();
    const outcome = await fetch(`${ORIGIN}/api/v1${confirm.path.replace(/\{[^}]+\}/g, SAMPLE_ID)}`, { method: 'POST', body: '{}', signal: AbortSignal.timeout(250) }).then(() => 'answered', (e: Error) => e.name);
    return { outcome, elapsed: Date.now() - started };
  };

  it('stays pending until the client gives up, unlike network-error, which fails at once', async () => {
    const never = await timed({ scenarios: { confirmAssignment: NEVER_ANSWERS } });
    expect(never.outcome).toBe('TimeoutError');
    expect(never.elapsed).toBeGreaterThanOrEqual(200);
    const lost = await timed({ scenarios: { confirmAssignment: NETWORK_ERROR } });
    expect(lost.outcome).not.toBe('TimeoutError');
    expect(lost.elapsed).toBeLessThan(200);
  });

  it('works in a sequence: unanswered first, then the stored command is answered with the replay', async () => {
    server.use(...createHandlers({ dataSource: MOCK_DATA_SOURCE, scenarios: { confirmAssignment: [NEVER_ANSWERS, '200:replay'] } }));
    const url = `${ORIGIN}/api/v1${confirm.path.replace(/\{[^}]+\}/g, SAMPLE_ID)}`;
    await expect(fetch(url, { method: 'POST', body: '{}', signal: AbortSignal.timeout(100) })).rejects.toThrow();
    expect((await fetch(url, { method: 'POST', body: '{}' })).status).toBe(200);
  });
});
